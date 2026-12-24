/**
 * Production-grade Database Setup, Upgrade & Status CLI for GYM-MVP.
 *
 * Commands:
 *   npm run db:reset     -> Drop all old tables & build all 8 normalized tables cleanly from scratch + seed accounts
 *   npm run db:setup     -> Non-destructive create/upgrade of all 8 tables, indexes, FKs & seed accounts
 *   npm run db:status    -> Read-only inspection of live MySQL tables, columns, indexes, FKs & row counts
 *   npm run db:seed      -> Run db:setup + insert sample demo members & screenings (if empty)
 *   node --no-warnings --env-file-if-exists=.env scripts/db-setup.ts --dry-run
 */

import { QueryTypes } from 'sequelize';
import type {
  ModelAttributeColumnOptions,
  ModelStatic,
  Model,
  QueryInterface,
  Sequelize,
} from 'sequelize';
import {
  createSequelizeInstance,
  ensureDatabase,
  readDbConfig,
} from '../src/lib/db/index.ts';
import { defineModels } from '../src/lib/db/models.ts';
import type { Models } from '../src/lib/db/models.ts';
import {
  backfillExistingScreenings,
  ensureSampleScreenings,
  ensureSeedUsers,
} from '../src/lib/db/seed.ts';

interface ModelEntry {
  key: keyof Models;
  tableName: string;
  model: ModelStatic<Model>;
}

interface ForeignKeySpec {
  constraintName: string;
  tableName: string;
  columnName: string;
  targetTable: string;
  targetColumn: string;
  onDelete: string;
  onUpdate: string;
}

function getOrderedModels(models: Models): ModelEntry[] {
  return [
    { key: 'Gym', tableName: 'gyms', model: models.Gym },
    { key: 'User', tableName: 'users', model: models.User },
    { key: 'GymService', tableName: 'gym_services', model: models.GymService },
    { key: 'Member', tableName: 'members', model: models.Member },
    { key: 'Screening', tableName: 'screenings', model: models.Screening },
    { key: 'PlanProposal', tableName: 'plan_proposals', model: models.PlanProposal },
    { key: 'CommunicationLog', tableName: 'communication_logs', model: models.CommunicationLog },
    { key: 'AuditLog', tableName: 'audit_logs', model: models.AuditLog },
  ];
}

function collectForeignKeys(entries: ModelEntry[]): ForeignKeySpec[] {
  const specs: ForeignKeySpec[] = [];
  for (const { tableName, model } of entries) {
    const rawAttrs = model.getAttributes();
    for (const [attrName, attr] of Object.entries(rawAttrs)) {
      if (!attr.references) continue;
      const columnName = attr.field || attrName;
      const refModel =
        typeof attr.references === 'string'
          ? attr.references
          : String(attr.references.model);
      const refKey =
        typeof attr.references === 'string'
          ? 'id'
          : String(attr.references.key || 'id');
      specs.push({
        constraintName: `fk_${tableName}_${columnName}`,
        tableName,
        columnName,
        targetTable: refModel,
        targetColumn: refKey,
        onDelete: attr.onDelete || 'SET NULL',
        onUpdate: attr.onUpdate || 'CASCADE',
      });
    }
  }
  return specs;
}

async function fetchExistingTables(qi: QueryInterface): Promise<Set<string>> {
  const raw = await qi.showAllTables();
  const names = raw.map((t) =>
    typeof t === 'string' ? t : String(Object.values(t as Record<string, unknown>)[0])
  );
  return new Set(names.map((n) => n.toLowerCase()));
}

async function fetchExistingFkColumns(
  sequelize: Sequelize,
  database: string
): Promise<Set<string>> {
  const rows = await sequelize.query<{
    TABLE_NAME: string;
    COLUMN_NAME: string;
  }>(
    `SELECT TABLE_NAME, COLUMN_NAME
     FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = :database
       AND REFERENCED_TABLE_NAME IS NOT NULL`,
    {
      replacements: { database },
      type: QueryTypes.SELECT,
    }
  );
  return new Set(
    rows.map((r) => `${r.TABLE_NAME.toLowerCase()}.${r.COLUMN_NAME.toLowerCase()}`)
  );
}

/** Sanitizes legacy VARCHAR category/status values on `screenings` before upgrading columns to strict ENUMs. */
async function sanitizeLegacyScreeningsEnums(sequelize: Sequelize) {
  const validRisk = "'GREEN','YELLOW','RED'";
  const riskCols = [
    'bp_category',
    'bmi_category',
    'bri_category',
    'sleep_category',
    'stress_category',
    'final_category',
  ];

  const desc = await sequelize.getQueryInterface().describeTable('screenings');
  for (const col of riskCols) {
    if (!desc[col]) continue;
    await sequelize.query(
      `UPDATE \`screenings\` SET \`${col}\` = UPPER(TRIM(\`${col}\`)) WHERE \`${col}\` IS NOT NULL`
    );
    await sequelize.query(
      `UPDATE \`screenings\` SET \`${col}\` = NULL WHERE \`${col}\` IS NOT NULL AND \`${col}\` NOT IN (${validRisk})`
    );
  }

  if (desc.status) {
    await sequelize.query(
      `UPDATE \`screenings\` SET \`status\` = UPPER(TRIM(\`status\`)) WHERE \`status\` IS NOT NULL`
    );
    await sequelize.query(
      `UPDATE \`screenings\`
       SET \`status\` = 'REGISTERED'
       WHERE \`status\` IS NULL
          OR \`status\` NOT IN ('PARTIAL','REGISTERED','LINK_SENT','COMPLETED','ARCHIVED')`
    );
  }
}

async function upgradeExistingTableColumnsAndIndexes(
  sequelize: Sequelize,
  qi: QueryInterface,
  entry: ModelEntry
) {
  const { tableName, model } = entry;
  const existingCols = await qi.describeTable(tableName);
  const existingColNames = new Set(Object.keys(existingCols).map((c) => c.toLowerCase()));
  const rawAttrs = model.getAttributes();

  // 1. Add any missing columns (without inline references so FKs are added cleanly with deterministic names)
  for (const [attrName, attr] of Object.entries(rawAttrs)) {
    const colName = attr.field || attrName;
    if (existingColNames.has(colName.toLowerCase())) continue;

    const cleanSpec: ModelAttributeColumnOptions<Model> = {
      type: attr.type,
      allowNull: attr.allowNull ?? true,
    };
    if (attr.defaultValue !== undefined && typeof attr.defaultValue !== 'function') {
      cleanSpec.defaultValue = attr.defaultValue;
    }

    await qi.addColumn(tableName, colName, cleanSpec);
    console.log(`  + Added column ${tableName}.${colName}`);
  }

  // 2. Upgrade legacy VARCHAR(16) enum columns on `screenings` to strict MySQL ENUMs
  if (tableName === 'screenings') {
    await sanitizeLegacyScreeningsEnums(sequelize);
    const refreshedCols = await qi.describeTable('screenings');
    const enumCols = [
      'bpCategory',
      'bmiCategory',
      'briCategory',
      'sleepCategory',
      'stressCategory',
      'finalCategory',
      'status',
    ];
    for (const attrName of enumCols) {
      const attr = rawAttrs[attrName];
      if (!attr) continue;
      const colName = attr.field || attrName;
      const currentType = String(refreshedCols[colName]?.type || '').toUpperCase();
      if (!currentType.startsWith('ENUM')) {
        await qi.changeColumn('screenings', colName, {
          type: attr.type,
          allowNull: attr.allowNull ?? true,
          ...(attr.defaultValue !== undefined ? { defaultValue: attr.defaultValue } : {}),
        });
        console.log(`  ~ Upgraded column screenings.${colName} -> ENUM`);
      }
    }
  }

  // 3. Add any missing named indexes (idempotent by index name -> never hits MySQL 64-key duplicate bug)
  const rawIndexes = (await qi.showIndex(tableName)) as Array<{ name: string }>;
  const existingIdxNames = new Set(rawIndexes.map((idx) => idx.name.toLowerCase()));
  const modelIndexes = (model.options.indexes || []) as Array<{
    name?: string;
    unique?: boolean;
    fields?: Array<string | { name: string }>;
  }>;

  for (const idx of modelIndexes) {
    if (!idx.name || !idx.fields || idx.fields.length === 0) continue;
    if (existingIdxNames.has(idx.name.toLowerCase())) continue;

    const fieldNames = idx.fields.map((f) => (typeof f === 'string' ? f : f.name));
    await qi.addIndex(tableName, fieldNames, {
      name: idx.name,
      unique: Boolean(idx.unique),
    });
    console.log(`  + Added index ${idx.name} on ${tableName} (${fieldNames.join(', ')})`);
  }
}

async function ensureForeignKeys(
  sequelize: Sequelize,
  qi: QueryInterface,
  database: string,
  specs: ForeignKeySpec[]
) {
  const existingFkCols = await fetchExistingFkColumns(sequelize, database);

  for (const fk of specs) {
    const key = `${fk.tableName.toLowerCase()}.${fk.columnName.toLowerCase()}`;
    if (existingFkCols.has(key)) continue;

    await qi.addConstraint(fk.tableName, {
      fields: [fk.columnName],
      type: 'foreign key',
      name: fk.constraintName,
      references: {
        table: fk.targetTable,
        field: fk.targetColumn,
      },
      onDelete: fk.onDelete,
      onUpdate: fk.onUpdate,
    });
    existingFkCols.add(key);
    console.log(
      `  + Added FK ${fk.constraintName}: ${fk.tableName}.${fk.columnName} -> ${fk.targetTable}.${fk.targetColumn}`
    );
  }
}

async function printDatabaseStatus(
  sequelize: Sequelize,
  database: string,
  entries: ModelEntry[]
) {
  const qi = sequelize.getQueryInterface();
  const existingTables = await fetchExistingTables(qi);
  const existingFkCols = await fetchExistingFkColumns(sequelize, database);

  console.log('\n┌──────────────────────┬──────────┬─────────┬─────────┬──────┬──────────┐');
  console.log('│ Table                │ Status   │ Columns │ Indexes │ FKs  │ Rows     │');
  console.log('├──────────────────────┼──────────┼─────────┼─────────┼──────┼──────────┤');

  for (const { tableName, model } of entries) {
    const exists = existingTables.has(tableName.toLowerCase());
    if (!exists) {
      console.log(
        `│ ${tableName.padEnd(20)} │ ${'MISSING'.padEnd(8)} │ ${'-'.padStart(7)} │ ${'-'.padStart(7)} │ ${'-'.padStart(4)} │ ${'-'.padStart(8)} │`
      );
      continue;
    }

    const cols = await qi.describeTable(tableName);
    const idxs = (await qi.showIndex(tableName)) as Array<{ name: string }>;
    const uniqueIdxNames = new Set(idxs.map((i) => i.name));
    const fkCount = [...existingFkCols].filter((k) =>
      k.startsWith(`${tableName.toLowerCase()}.`)
    ).length;
    const rows = await model.count({ paranoid: false });

    console.log(
      `│ ${tableName.padEnd(20)} │ ${'READY'.padEnd(8)} │ ${String(Object.keys(cols).length).padStart(7)} │ ${String(uniqueIdxNames.size).padStart(7)} │ ${String(fkCount).padStart(4)} │ ${String(rows).padStart(8)} │`
    );
  }

  console.log('└──────────────────────┴──────────┴─────────┴─────────┴──────┴──────────┘\n');
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const isDryRun = args.has('--dry-run');
  const isStatusOnly = args.has('--status');
  const isReset = args.has('--reset');
  const isConfirmed = args.has('--confirm');
  const isSeedSample = args.has('--seed-sample');

  const cfg = readDbConfig();
  const sequelize = createSequelizeInstance(cfg);
  const models = defineModels(sequelize);
  const entries = getOrderedModels(models);
  const fkSpecs = collectForeignKeys(entries);

  console.log(`\n[db:setup] Target MySQL: ${cfg.host}:${cfg.port}/${cfg.database} (SSL: ${cfg.useSsl})`);

  if (isDryRun) {
    console.log('[db:setup] --dry-run mode: validating 8 Sequelize models & relational graph (no DB queries sent).\n');
    for (const { tableName, model } of entries) {
      const attrCount = Object.keys(model.getAttributes()).length;
      const idxCount = (model.options.indexes || []).length;
      const fks = fkSpecs.filter((f) => f.tableName === tableName);
      console.log(
        `  ✓ ${tableName.padEnd(20)} | ${String(attrCount).padStart(2)} columns | ${String(idxCount).padStart(2)} indexes | ${fks.length} FKs`
      );
    }
    await sequelize.close();
    console.log('\n[db:setup] Dry-run validation passed.');
    return;
  }

  if (isReset && process.env.NODE_ENV === 'production' && !isConfirmed) {
    await sequelize.close();
    console.error(
      '\n[db:setup] Refusing to drop tables in production without --confirm.\n' +
        'Run: npm run db:reset -- --confirm\n'
    );
    process.exit(1);
  }

  await ensureDatabase(cfg);
  await sequelize.authenticate();
  const qi = sequelize.getQueryInterface();

  if (isStatusOnly) {
    await printDatabaseStatus(sequelize, cfg.database, entries);
    await sequelize.close();
    return;
  }

  if (isReset) {
    console.log('[db:setup] Building database cleanly from scratch (--reset)...');
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0');
    const allExisting = await fetchExistingTables(qi);
    for (const tbl of allExisting) {
      await qi.dropTable(tbl, { cascade: true }).catch(() => {});
      console.log(`  - Dropped ${tbl}`);
    }
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');
  }

  const existingTables = await fetchExistingTables(qi);

  console.log('[db:setup] Synchronizing tables, columns & indexes...');
  for (const entry of entries) {
    if (!existingTables.has(entry.tableName.toLowerCase())) {
      await entry.model.sync();
      console.log(`  + Created table ${entry.tableName}`);
    } else {
      await upgradeExistingTableColumnsAndIndexes(sequelize, qi, entry);
    }
  }

  console.log('[db:setup] Ensuring foreign-key constraints...');
  await ensureForeignKeys(sequelize, qi, cfg.database, fkSpecs);

  console.log('[db:setup] Seeding accounts, gym organizations & default service catalogs...');
  await ensureSeedUsers(models);

  console.log('[db:setup] Backfilling member profiles for existing screenings...');
  const linked = await backfillExistingScreenings(models);
  if (linked > 0) {
    console.log(`  ✓ Linked ${linked} screening(s) to normalized member profiles.`);
  }

  await ensureSampleScreenings(models, isSeedSample);

  await printDatabaseStatus(sequelize, cfg.database, entries);
  await sequelize.close();
  console.log('[db:setup] Database setup completed successfully!');
}

main().catch((err) => {
  console.error('\n[db:setup] FAILED:', err);
  process.exit(1);
});
