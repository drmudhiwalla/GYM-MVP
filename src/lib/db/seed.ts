import { Op, UniqueConstraintError } from 'sequelize';
import type { Model } from 'sequelize';
import type { Models } from './models.ts';
import { hashPassword, verifyPassword } from '../password.ts';
import { normalizePhoneDigits, toGymSlug } from '../phone.ts';
import type { Role } from '../roles.ts';

const isProd = () => process.env.NODE_ENV === 'production';

interface SeedUser {
  name: string;
  email: string;
  password: string;
  role: Role;
}

const DEFAULT_GYM_SERVICES = [
  {
    code: 'pt',
    name: 'Personal Training (PT)',
    category: 'pt',
    tier: 'Premium',
    description: '1-on-1 Personal Training (including Special Population & Strength coaching) tailored to member screening.',
    priceInr: 5000,
    billingCycle: 'monthly',
    defaultFrequency: '3 sessions / week',
    defaultDuration: '45 min',
    isEnabled: true,
    sortOrder: 1,
  },
  {
    code: 'weight_loss_bca',
    name: 'Weight Loss Program + BCA',
    category: 'cardio',
    tier: 'Upgrade',
    description: 'Structured Cardio & Weight Training, Circuit/Zone workouts, and monthly Body Composition Analysis (BCA).',
    priceInr: 3000,
    billingCycle: 'monthly',
    defaultFrequency: '5 days / week',
    defaultDuration: '60 min',
    isEnabled: true,
    sortOrder: 2,
  },
  {
    code: 'diet',
    name: 'Diet & Nutrition Counselling',
    category: 'nutrition',
    tier: 'Upgrade',
    description: 'Personalized fat-loss, muscle-gain, and heart-safe low-sodium diet counselling.',
    priceInr: 1500,
    billingCycle: 'monthly',
    defaultFrequency: 'Fortnightly review',
    defaultDuration: '20 min',
    isEnabled: true,
    sortOrder: 3,
  },
  {
    code: 'group_yoga_dance',
    name: 'Zumba, Aerobics, Bollywood & Power Yoga',
    category: 'yoga_recovery',
    tier: 'Upgrade',
    description: 'Group batches including Zumba, Aerobics, Bollywood Dance, Power Yoga, Pilates, and Spin Bikes.',
    priceInr: 1200,
    billingCycle: 'monthly',
    defaultFrequency: '3 days / week',
    defaultDuration: '45 min',
    isEnabled: true,
    sortOrder: 4,
  },
  {
    code: 'crossfit_combat',
    name: 'CrossFit, Functional & Kickboxing / MMA',
    category: 'core',
    tier: 'Upgrade',
    description: 'Coach-led CrossFit classes, Functional Training, Tabata/Circuit workouts, Kickboxing, and MMA.',
    priceInr: 2500,
    billingCycle: 'monthly',
    defaultFrequency: '3-4 days / week',
    defaultDuration: '45-60 min',
    isEnabled: false,
    sortOrder: 5,
  },
  {
    code: 'steam_spa_recovery',
    name: 'Steam Bath, Spa, Chiller Shower & Recovery Room',
    category: 'yoga_recovery',
    tier: 'Upgrade',
    description: 'Post-workout Steam Room / Steam Bath, Hot & Cold / Chiller Shower, Spa, and Recovery Room access.',
    priceInr: 1500,
    billingCycle: 'monthly',
    defaultFrequency: '2-3 days / week',
    defaultDuration: '20-30 min',
    isEnabled: false,
    sortOrder: 6,
  },
] as const;

function norm(email: string) {
  return email.trim().toLowerCase();
}

/** Resolves a unique URL-safe slug for a new Gym record. */
async function resolveUniqueGymSlug(Gym: Models['Gym'], desiredName: string): Promise<string> {
  const base = toGymSlug(desiredName);
  let candidate = base;
  let suffix = 2;
  while (await Gym.findOne({ where: { slug: candidate }, paranoid: false })) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

/** Ensures a Gym organization + starter service catalog exist for a `role='gym'` User. */
export async function ensureGymForUser(models: Models, user: Model): Promise<Model | null> {
  if (user.get('role') !== 'gym') return null;

  const { Gym, GymService } = models;
  const existingGymId = user.get('gymId') as string | null;
  let gym: Model | null = null;

  if (existingGymId) {
    gym = await Gym.findByPk(existingGymId);
  }

  const userName = String(user.get('name') || 'Partner Gym').trim();
  const userEmail = String(user.get('email') || '').trim().toLowerCase();

  if (!gym) {
    gym = await Gym.findOne({
      where: {
        [Op.or]: [
          ...(userEmail ? [{ email: userEmail }] : []),
          { name: userName },
        ],
      },
    });
  }

  if (!gym) {
    const slug = await resolveUniqueGymSlug(Gym, userName);
    gym = await Gym.create({
      name: userName,
      slug,
      contactName: userName,
      email: userEmail || null,
      defaultMembershipFee: 2000,
      expectedJoinPct: 30,
      expectedServicePct: 25,
      subscriptionTier: 'starter',
      subscriptionStatus: 'active',
      isActive: Boolean(user.get('isActive')),
    });
    console.log(`[db] created gym organization: ${userName} (slug: ${slug})`);
  }

  const gymId = gym.get('id') as string;
  const updates: Record<string, unknown> = {};
  if (user.get('gymId') !== gymId) updates.gymId = gymId;
  if (!user.get('gymRole')) updates.gymRole = 'owner';
  if (Object.keys(updates).length > 0) {
    await user.update(updates);
  }

  // Seed default service catalog once if the gym has zero services configured
  const serviceCount = await GymService.count({ where: { gymId } });
  if (serviceCount === 0) {
    for (const svc of DEFAULT_GYM_SERVICES) {
      try {
        await GymService.create({ ...svc, gymId });
      } catch (err) {
        if (!(err instanceof UniqueConstraintError)) throw err;
      }
    }
  }

  return gym;
}

/** Accounts created automatically when the database is initialized or seeded. */
function seedUsers(): SeedUser[] {
  const out: SeedUser[] = [];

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

  if (process.env.STAFF_SEED_EMAIL && process.env.STAFF_SEED_PASSWORD) {
    out.push({
      name: process.env.STAFF_SEED_NAME || 'Staff',
      email: process.env.STAFF_SEED_EMAIL,
      password: process.env.STAFF_SEED_PASSWORD,
      role: 'staff',
    });
  }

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

export async function ensureSeedUsers(models: Models) {
  const { User } = models;

  for (const s of seedUsers()) {
    const email = norm(s.email);
    let user = await User.findOne({ where: { email }, paranoid: false });

    if (!user) {
      try {
        user = await User.create({
          name: s.name,
          email,
          passwordHash: hashPassword(s.password),
          role: s.role,
          gymRole: s.role === 'gym' ? 'owner' : null,
          isActive: true,
        });
        console.log(`[db] created ${s.role} account: ${email}`);
      } catch (err) {
        if (!(err instanceof UniqueConstraintError)) throw err;
        user = await User.findOne({ where: { email }, paranoid: false });
      }
    } else {
      if (user.get('deletedAt')) {
        await (user as Model & { restore?: () => Promise<void> }).restore?.();
      }
      if (s.role === 'admin' && !verifyPassword(s.password, user.get('passwordHash') as string)) {
        await user.update({ passwordHash: hashPassword(s.password), role: 'admin', isActive: true });
        console.log(`[db] admin password updated from env: ${email}`);
      }
    }

    if (user && s.role === 'gym') {
      await ensureGymForUser(models, user);
    }
  }

  // Also ensure any pre-existing gym accounts created via /api/users have a Gym organization
  const unlinkedGymUsers = await User.findAll({
    where: { role: 'gym', gymId: null },
  });
  for (const u of unlinkedGymUsers) {
    await ensureGymForUser(models, u);
  }
}

/**
 * Backfills normalized `Member` profiles and `phone_normalized` / `screening_number`
 * for any pre-existing flat `screenings` rows in the database.
 */
export async function backfillExistingScreenings(models: Models): Promise<number> {
  const { Member, Screening } = models;

  const rows = await Screening.findAll({
    order: [['createdAt', 'ASC']],
  });
  if (rows.length === 0) return 0;

  let linkedCount = 0;
  for (const row of rows) {
    const rawPhone = String(row.get('whatsappNumber') || '');
    const phoneNormalized = normalizePhoneDigits(rawPhone);
    const gymId = (row.get('gymId') as string | null) ?? null;
    const existingMemberId = (row.get('memberId') as string | null) ?? null;

    let member: Model | null = existingMemberId ? await Member.findByPk(existingMemberId) : null;

    if (!member && phoneNormalized) {
      member = await Member.findOne({
        where: {
          phoneNormalized,
          ...(gymId ? { gymId } : {}),
        },
      });
    }

    const hasVitals = Boolean(row.get('bmiCategory') || row.get('bpCategory'));
    const createdAt = (row.get('createdAt') as Date) || new Date();
    const finalCat = (row.get('finalCategory') as string | null) ?? null;

    if (!member) {
      const consented = Boolean(row.get('consentGiven'));
      member = await Member.create({
        gymId,
        name: String(row.get('name') || 'Member'),
        whatsappNumber: rawPhone,
        phoneNormalized: phoneNormalized || rawPhone.slice(0, 20),
        age: Number(row.get('age')) || 25,
        gender: String(row.get('gender') || 'Other'),
        leadStatus: hasVitals ? 'measured' : 'enquiry',
        leadSource: 'walk_in',
        consentGiven: consented,
        consentAt: (row.get('consentAt') as Date | null) ?? (consented ? createdAt : null),
        totalScreenings: 1,
        latestScreeningCode: String(row.get('screeningId')),
        latestRiskCategory: finalCat,
        lastScreenedAt: createdAt,
      });
    } else {
      const priorCount = await Screening.count({
        where: {
          memberId: member.get('id') as string,
          id: { [Op.ne]: row.get('id') as string },
        },
      });
      await member.update({
        totalScreenings: priorCount + 1,
        latestScreeningCode: String(row.get('screeningId')),
        latestRiskCategory: finalCat ?? member.get('latestRiskCategory'),
        lastScreenedAt: createdAt,
        ...(hasVitals && member.get('leadStatus') === 'enquiry' ? { leadStatus: 'measured' } : {}),
      });
    }

    const memberId = member.get('id') as string;
    const screeningUpdates: Record<string, unknown> = {};

    if (!row.get('phoneNormalized') && phoneNormalized) {
      screeningUpdates.phoneNormalized = phoneNormalized;
    }
    if (row.get('memberId') !== memberId) {
      const siblingCount = await Screening.count({
        where: {
          memberId,
          createdAt: { [Op.lt]: createdAt },
        },
      });
      screeningUpdates.memberId = memberId;
      screeningUpdates.screeningNumber = siblingCount + 1;
      linkedCount += 1;
    }
    if (hasVitals && !row.get('measuredAt')) {
      screeningUpdates.measuredAt = (row.get('updatedAt') as Date) || createdAt;
    }
    if (row.get('sleepCategory') && !row.get('sleepCompletedAt')) {
      screeningUpdates.sleepCompletedAt = (row.get('updatedAt') as Date) || createdAt;
    }
    if (row.get('stressCategory') && !row.get('stressCompletedAt')) {
      screeningUpdates.stressCompletedAt = (row.get('updatedAt') as Date) || createdAt;
    }
    if (row.get('status') === 'COMPLETED' && !row.get('completedAt')) {
      screeningUpdates.completedAt = (row.get('updatedAt') as Date) || createdAt;
    }

    if (Object.keys(screeningUpdates).length > 0) {
      await row.update(screeningUpdates);
    }
  }

  return linkedCount;
}

/** Optional demo data: set SEED_SAMPLE_DATA=true or pass force=true via `npm run db:seed`. */
export async function ensureSampleScreenings(models: Models, force = false) {
  const { Gym, Screening } = models;
  if (!force && process.env.SEED_SAMPLE_DATA !== 'true') return;
  if ((await Screening.count()) > 0) {
    if (force) console.log('[db] screenings table already has records — skipping sample screening insert.');
    return;
  }

  const defaultGym = await Gym.findOne({ order: [['createdAt', 'ASC']] });
  const gymId = (defaultGym?.get('id') as string | undefined) ?? null;
  const now = new Date();

  try {
    await Screening.bulkCreate([
      {
        screeningId: 'DMW-SEED-0001',
        gymId,
        name: 'Aarav Sharma',
        age: 28,
        gender: 'Male',
        whatsappNumber: '9876500001',
        phoneNormalized: '919876500001',
        consentGiven: true,
        consentAt: now,
        status: 'REGISTERED',
      },
      {
        screeningId: 'DMW-SEED-0002',
        gymId,
        name: 'Priya Patel',
        age: 35,
        gender: 'Female',
        whatsappNumber: '9876500002',
        phoneNormalized: '919876500002',
        consentGiven: true,
        consentAt: now,
        bpSystolic: 135,
        bpDiastolic: 85,
        bpCategory: 'YELLOW',
        heightCm: 162,
        weightKg: 68,
        bmiValue: 25.9,
        bmiCategory: 'RED',
        waistCm: 88,
        briValue: 8.2,
        briCategory: 'YELLOW',
        measuredAt: now,
        linkSentAt: now,
        status: 'LINK_SENT',
      },
      {
        screeningId: 'DMW-SEED-0003',
        gymId,
        name: 'Rohan Verma',
        age: 42,
        gender: 'Male',
        whatsappNumber: '9876500003',
        phoneNormalized: '919876500003',
        consentGiven: true,
        consentAt: now,
        bpSystolic: 118,
        bpDiastolic: 78,
        bpCategory: 'GREEN',
        heightCm: 178,
        weightKg: 70,
        bmiValue: 22.1,
        bmiCategory: 'GREEN',
        waistCm: 82,
        briValue: 4.2,
        briCategory: 'GREEN',
        measuredAt: now,
        linkSentAt: now,
        sleepScore: 3,
        sleepCategory: 'GREEN',
        sleepCompletedAt: now,
        stressScore: 3,
        stressCategory: 'GREEN',
        stressCompletedAt: now,
        finalCategory: 'GREEN',
        completedAt: now,
        status: 'COMPLETED',
      },
    ]);
    await backfillExistingScreenings(models);
    console.log('[db] seeded 3 sample members & screenings');
  } catch (err) {
    if (!(err instanceof UniqueConstraintError)) throw err;
  }
}
