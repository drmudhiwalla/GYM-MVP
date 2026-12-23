import { UniqueConstraintError } from 'sequelize';
import { Models } from './models';
import { hashPassword, verifyPassword } from '../password';
import { Role } from '../roles';

const isProd = () => process.env.NODE_ENV === 'production';

interface SeedUser {
  name: string;
  email: string;
  password: string;
  role: Role;
}

function norm(email: string) {
  return email.trim().toLowerCase();
}

/** Accounts created automatically when the database is built. */
function seedUsers(): SeedUser[] {
  const out: SeedUser[] = [];

  // Admin: ADMIN_EMAIL / ADMIN_PASSWORD (env is the source of truth for this account)
  let adminEmail = process.env.ADMIN_EMAIL;
  let adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    if (!isProd()) {
      adminEmail = 'admin@drmudhiwalla.com';
      adminPassword = 'admin987';
    } else {
      console.warn('[db] ADMIN_EMAIL / ADMIN_PASSWORD not set: no admin account was created.');
    }
  }
  if (adminEmail && adminPassword) {
    out.push({ name: 'Admin', email: adminEmail, password: adminPassword, role: 'admin' });
  }

  // Optional staff account
  if (process.env.STAFF_SEED_EMAIL && process.env.STAFF_SEED_PASSWORD) {
    out.push({
      name: process.env.STAFF_SEED_NAME || 'Staff',
      email: process.env.STAFF_SEED_EMAIL,
      password: process.env.STAFF_SEED_PASSWORD,
      role: 'staff',
    });
  }

  // GYM account(s)
  if (process.env.GYM_SEED_EMAIL && process.env.GYM_SEED_PASSWORD) {
    out.push({
      name: process.env.GYM_SEED_NAME || 'Gym',
      email: process.env.GYM_SEED_EMAIL,
      password: process.env.GYM_SEED_PASSWORD,
      role: 'gym',
    });
  } else if (!isProd() || process.env.SEED_DEMO_USERS === 'true') {
    out.push(
      { name: 'Apex Gym', email: 'gym@demo.com', password: 'Gym@12345', role: 'gym' },
      { name: 'FitZone Gym', email: 'fitzone@demo.com', password: 'Fitzone@12345', role: 'gym' }
    );
  }

  return out;
}

export async function ensureSeedUsers({ User }: Models) {
  for (const s of seedUsers()) {
    const email = norm(s.email);
    const existing = await User.findOne({ where: { email } });

    if (!existing) {
      try {
        await User.create({
          name: s.name,
          email,
          passwordHash: hashPassword(s.password),
          role: s.role,
          isActive: true,
        });
        console.log(`[db] created ${s.role} account: ${email}`);
      } catch (err) {
        if (!(err instanceof UniqueConstraintError)) throw err;
      }
      continue;
    }

    // The env-defined admin always follows the env password
    if (s.role === 'admin' && !verifyPassword(s.password, existing.get('passwordHash') as string)) {
      await existing.update({ passwordHash: hashPassword(s.password), role: 'admin', isActive: true });
      console.log(`[db] admin password updated from env: ${email}`);
    }
  }
}

/** Optional demo data: set SEED_SAMPLE_DATA=true */
export async function ensureSampleScreenings({ Screening }: Models) {
  if (process.env.SEED_SAMPLE_DATA !== 'true') return;
  if ((await Screening.count()) > 0) return;

  try {
    await Screening.bulkCreate([
      {
        screeningId: 'DMW-SEED-0001', name: 'Aarav Sharma', age: 28, gender: 'Male',
        whatsappNumber: '9876500001', workingStatus: '', consent1: true, consent2: true, consent3: true,
        status: 'REGISTERED',
      },
      {
        screeningId: 'DMW-SEED-0002', name: 'Priya Patel', age: 35, gender: 'Female',
        whatsappNumber: '9876500002', workingStatus: '', consent1: true, consent2: true, consent3: true,
        bpSystolic: 135, bpDiastolic: 85, bpCategory: 'YELLOW',
        heightCm: 162, weightKg: 68, bmiValue: 25.9, bmiCategory: 'RED',
        waistCm: 88, briValue: 8.2, briCategory: 'YELLOW', status: 'LINK_SENT',
      },
      {
        screeningId: 'DMW-SEED-0003', name: 'Rohan Verma', age: 42, gender: 'Male',
        whatsappNumber: '9876500003', workingStatus: '', consent1: true, consent2: true, consent3: true,
        bpSystolic: 118, bpDiastolic: 78, bpCategory: 'GREEN',
        heightCm: 178, weightKg: 74, bmiValue: 23.4, bmiCategory: 'GREEN',
        waistCm: 82, briValue: 4.2, briCategory: 'GREEN',
        sleepScore: 4, sleepCategory: 'YELLOW', stressScore: 3, stressCategory: 'GREEN',
        familyHistory: false, medicalHistory: false, finalCategory: 'GREEN', status: 'COMPLETED',
      },
    ]);
    console.log('[db] seeded 3 sample screenings');
  } catch (err) {
    if (!(err instanceof UniqueConstraintError)) throw err;
  }
}
