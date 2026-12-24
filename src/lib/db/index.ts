import mysql2 from 'mysql2';
import { Sequelize } from 'sequelize';
import { defineModels } from './models.ts';
import type { Models } from './models.ts';
import { ensureSampleScreenings, ensureSeedUsers } from './seed.ts';

const DB_SSL_DEFAULT = true;
const DB_SSL_REJECT_UNAUTHORIZED_DEFAULT = false;
const DB_ALLOW_PUBLIC_KEY_RETRIEVAL_DEFAULT = false;
const DB_AUTO_SYNC_DEFAULT = false;
const DB_LOGGING_DEFAULT = false;

export function envBool(name: string, fallback: boolean): boolean {
  const val = process.env[name];
  if (val === undefined || val === '') return fallback;
  return val === 'true';
}

export interface DbConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  useSsl: boolean;
  rejectUnauthorized: boolean;
  allowPublicKeyRetrieval: boolean;
}

/** Reads DATABASE_URL (mysql://user:pass@host:3306/db) or DB_HOST / DB_PORT / DB_NAME / DB_USER / DB_PASSWORD. */
export function readDbConfig(): DbConfig {
  const rejectUnauthorized = envBool('DB_SSL_REJECT_UNAUTHORIZED', DB_SSL_REJECT_UNAUTHORIZED_DEFAULT);
  const url = process.env.DATABASE_URL;
  if (url && /^mysql2?:\/\//i.test(url)) {
    const u = new URL(url);
    const database = decodeURIComponent(u.pathname.replace(/^\//, ''));
    if (!database) {
      throw new Error('DATABASE_URL must include a database name, e.g. mysql://user:password@host:3306/gym_mvp');
    }
    const sslParam = (u.searchParams.get('ssl-mode') || u.searchParams.get('ssl') || '').toLowerCase();
    const useSsl =
      sslParam === 'disable' || sslParam === 'false'
        ? false
        : sslParam === 'true' || sslParam === 'required' || sslParam === 'verify_ca' || sslParam === 'verify_identity'
          ? true
          : envBool('DB_SSL', DB_SSL_DEFAULT);
    const allowPublicKeyRetrieval =
      u.searchParams.get('allowPublicKeyRetrieval') === 'true' ||
      envBool('DB_ALLOW_PUBLIC_KEY_RETRIEVAL', DB_ALLOW_PUBLIC_KEY_RETRIEVAL_DEFAULT);
    return {
      host: u.hostname,
      port: Number(u.port) || 3306,
      user: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password),
      database,
      useSsl,
      rejectUnauthorized,
      allowPublicKeyRetrieval,
    };
  }

  const { DB_HOST, DB_NAME, DB_USER } = process.env;
  if (!DB_HOST || !DB_NAME || !DB_USER) {
    throw new Error(
      'MySQL is not configured. Set DATABASE_URL="mysql://user:password@host:3306/dbname" ' +
        'or DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD in your environment.'
    );
  }
  return {
    host: DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: DB_NAME,
    useSsl: envBool('DB_SSL', DB_SSL_DEFAULT),
    rejectUnauthorized,
    allowPublicKeyRetrieval: envBool('DB_ALLOW_PUBLIC_KEY_RETRIEVAL', DB_ALLOW_PUBLIC_KEY_RETRIEVAL_DEFAULT),
  };
}

export function mysqlConnectionOptions(cfg: DbConfig): Record<string, unknown> {
  const opts: Record<string, unknown> = {};
  if (cfg.useSsl) {
    opts.ssl = { rejectUnauthorized: cfg.rejectUnauthorized };
  }
  if (cfg.allowPublicKeyRetrieval) {
    opts.allowPublicKeyRetrieval = true;
  }
  return opts;
}

/** Creates the MySQL database itself if it does not exist yet (needs CREATE privilege; ignored if not allowed). */
export async function ensureDatabase(cfg: DbConfig) {
  try {
    const conn = await mysql2
      .createConnection({
        host: cfg.host,
        port: cfg.port,
        user: cfg.user,
        password: cfg.password,
        ...mysqlConnectionOptions(cfg),
      })
      .promise();
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${cfg.database.replace(/`/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await conn.end();
  } catch (error) {
    console.warn('[db] could not auto-create the database (it must already exist):', (error as Error).message);
  }
}

export function createSequelizeInstance(cfg: DbConfig): Sequelize {
  const extra = mysqlConnectionOptions(cfg);
  return new Sequelize(cfg.database, cfg.user, cfg.password, {
    host: cfg.host,
    port: cfg.port,
    dialect: 'mysql',
    dialectModule: mysql2,
    dialectOptions: Object.keys(extra).length > 0 ? extra : undefined,
    logging: envBool('DB_LOGGING', DB_LOGGING_DEFAULT) ? console.log : false,
    timezone: '+00:00',
    define: { underscored: true, charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' },
    pool: { max: 10, min: 0, idle: 10_000, acquire: 30_000 },
  });
}

export interface Db extends Models {
  sequelize: Sequelize;
}

const globalForDb = globalThis as unknown as { __gymDb?: Promise<Db> };

async function init(): Promise<Db> {
  const cfg = readDbConfig();
  const sequelize = createSequelizeInstance(cfg);
  const models = defineModels(sequelize);

  await sequelize.authenticate();

  // Schema creation/migration is managed explicitly via `npm run db:setup`.
  // Set DB_AUTO_SYNC=true only if you explicitly want runtime sync on startup.
  if (envBool('DB_AUTO_SYNC', DB_AUTO_SYNC_DEFAULT)) {
    await ensureDatabase(cfg);
    await sequelize.sync();
    await ensureSeedUsers(models);
    await ensureSampleScreenings(models);
  }

  console.log(`[db] MySQL connected (${cfg.host}:${cfg.port}/${cfg.database})`);
  return { sequelize, ...models };
}

/** Returns the shared Sequelize instance + models. */
export function getDb(): Promise<Db> {
  if (!globalForDb.__gymDb) {
    globalForDb.__gymDb = init().catch((error) => {
      globalForDb.__gymDb = undefined;
      throw error;
    });
  }
  return globalForDb.__gymDb;
}

/** Non-blocking audit helper so operational logging never breaks a primary API response. */
export async function recordAuditLog(
  models: Pick<Models, 'AuditLog'>,
  entry: {
    gymId?: string | null;
    actorUserId?: string | null;
    actorRole?: string | null;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Record<string, unknown> | null;
  }
): Promise<void> {
  try {
    await models.AuditLog.create({
      gymId: entry.gymId ?? null,
      actorUserId: entry.actorUserId ?? null,
      actorRole: entry.actorRole ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadata: entry.metadata ?? null,
    });
  } catch (err) {
    console.warn('[audit] could not write audit log:', (err as Error).message);
  }
}
