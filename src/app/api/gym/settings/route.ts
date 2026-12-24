import { NextResponse } from 'next/server';
import { getDb, recordAuditLog } from '@/lib/db';
import { ensureGymForUser } from '@/lib/db/seed';
import { requireRole } from '@/lib/authz';

// GET /api/gym/settings - Fetch the signed-in gym's organization profile, Profit Calculator defaults & service catalog
export async function GET() {
  try {
    const guard = await requireRole('gym');
    if (!guard.ok) return guard.response;

    const db = await getDb();
    const user = await db.User.findByPk(guard.userId);
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    let gymId = guard.gymId;
    let gym = gymId ? await db.Gym.findByPk(gymId) : null;
    if (!gym) {
      gym = await ensureGymForUser(db, user);
      gymId = (gym?.get('id') as string | undefined) ?? null;
    }

    if (!gym || !gymId) {
      return NextResponse.json({ error: 'Gym organization not found' }, { status: 404 });
    }

    const services = await db.GymService.findAll({
      where: { gymId },
      order: [['sortOrder', 'ASC'], ['createdAt', 'ASC']],
    });

    return NextResponse.json({
      success: true,
      data: {
        gym: {
          id: gymId,
          name: gym.get('name'),
          slug: gym.get('slug'),
          defaultMembershipFee: Number(gym.get('defaultMembershipFee')) || 2000,
          expectedJoinPct: Number(gym.get('expectedJoinPct')) || 30,
          expectedServicePct: Number(gym.get('expectedServicePct')) || 25,
        },
        services: services.map((s) => ({
          id: s.get('id'),
          name: s.get('name'),
          price: Number(s.get('priceInr')) || 0,
          enabled: Boolean(s.get('isEnabled')),
          tier: s.get('tier'),
          category: s.get('category'),
        })),
      },
    });
  } catch (error) {
    console.error('GET /api/gym/settings error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH /api/gym/settings - Persist Profit Calculator fee, conversion rates & custom service catalog to MySQL
export async function PATCH(request: Request) {
  try {
    const guard = await requireRole('gym');
    if (!guard.ok) return guard.response;

    const body = await request.json();
    const db = await getDb();
    const user = await db.User.findByPk(guard.userId);
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    let gym = guard.gymId ? await db.Gym.findByPk(guard.gymId) : null;
    if (!gym) {
      gym = await ensureGymForUser(db, user);
    }
    if (!gym) {
      return NextResponse.json({ error: 'Gym organization not found' }, { status: 404 });
    }

    const gymId = gym.get('id') as string;
    const gymUpdates: Record<string, unknown> = {};

    if (typeof body.membershipFee === 'number' && body.membershipFee >= 0) {
      gymUpdates.defaultMembershipFee = body.membershipFee;
    }
    if (typeof body.joinPct === 'number' && body.joinPct >= 0 && body.joinPct <= 100) {
      gymUpdates.expectedJoinPct = Math.round(body.joinPct);
    }
    if (typeof body.serviceBuyPct === 'number' && body.serviceBuyPct >= 0 && body.serviceBuyPct <= 100) {
      gymUpdates.expectedServicePct = Math.round(body.serviceBuyPct);
    }

    await db.sequelize.transaction(async (transaction) => {
      if (Object.keys(gymUpdates).length > 0) {
        await gym!.update(gymUpdates, { transaction });
      }

      if (Array.isArray(body.services)) {
        await db.GymService.destroy({ where: { gymId }, transaction });
        let order = 1;
        for (const raw of body.services) {
          const name = typeof raw?.name === 'string' ? raw.name.trim().slice(0, 160) : '';
          if (!name) continue;
          const price = typeof raw?.price === 'number' && raw.price >= 0 ? raw.price : 0;
          await db.GymService.create(
            {
              gymId,
              name,
              priceInr: price,
              isEnabled: Boolean(raw?.enabled),
              sortOrder: order++,
              category: 'other',
              tier: price >= 3500 ? 'Premium' : 'Upgrade',
              billingCycle: 'monthly',
            },
            { transaction }
          );
        }
      }
    });

    await recordAuditLog(db, {
      gymId,
      actorUserId: guard.userId,
      actorRole: guard.role,
      action: 'gym.settings_updated',
      entityType: 'gym',
      entityId: gymId,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('PATCH /api/gym/settings error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
