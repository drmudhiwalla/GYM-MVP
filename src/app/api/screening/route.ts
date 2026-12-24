import { NextResponse } from 'next/server';
import { Op, UniqueConstraintError } from 'sequelize';
import { getDb, recordAuditLog } from '@/lib/db';
import { requireRole } from '@/lib/authz';
import { normalizePhoneDigits } from '@/lib/phone';

// POST /api/screening - Register a walk-in enquiry & create/link Member profile (public)
export async function POST(request: Request) {
  try {
    const body = await request.json();

    const requiredFields = ['whatsappNumber', 'name', 'age', 'gender'];
    for (const field of requiredFields) {
      if (!body[field]) {
        return NextResponse.json(
          { error: `Missing required field: ${field}` },
          { status: 400 }
        );
      }
    }

    if (!body.screeningId || typeof body.screeningId !== 'string' || body.screeningId.length > 64) {
      return NextResponse.json({ error: 'Invalid screeningId' }, { status: 400 });
    }

    const age = Number(body.age);
    if (!Number.isInteger(age) || age < 1 || age > 150) {
      return NextResponse.json({ error: 'Invalid age' }, { status: 400 });
    }

    const db = await getDb();
    const { sequelize, Gym, Member, Screening } = db;

    // Resolve optional partner gym via `gymSlug` (e.g. /?gym=apex-gym) or `gymId`
    let gymId: string | null = null;
    if (typeof body.gymSlug === 'string' && body.gymSlug.trim()) {
      const gym = await Gym.findOne({
        where: { slug: body.gymSlug.trim().toLowerCase(), isActive: true },
      });
      if (gym) gymId = gym.get('id') as string;
    } else if (typeof body.gymId === 'string' && body.gymId.trim()) {
      const gym = await Gym.findOne({
        where: { id: body.gymId.trim(), isActive: true },
      });
      if (gym) gymId = gym.get('id') as string;
    }

    const name = String(body.name).trim();
    const whatsappNumber = String(body.whatsappNumber).trim();
    const phoneNormalized = normalizePhoneDigits(whatsappNumber);
    const gender = String(body.gender).trim();
    const consentGiven = Boolean(body.consentGiven ?? body.consent1);
    const now = new Date();

    const screening = await sequelize.transaction(async (transaction) => {
      // Upsert normalized master Member profile so repeat screenings link cleanly over time
      let member = phoneNormalized
        ? await Member.findOne({
            where: {
              phoneNormalized,
              ...(gymId ? { gymId } : {}),
            },
            transaction,
          })
        : null;

      let screeningNumber = 1;

      if (!member) {
        member = await Member.create(
          {
            gymId,
            name,
            whatsappNumber,
            phoneNormalized: phoneNormalized || whatsappNumber.slice(0, 20),
            age,
            gender,
            leadStatus: 'enquiry',
            leadSource: gymId ? 'qr_link' : 'walk_in',
            consentGiven,
            consentAt: consentGiven ? now : null,
            totalScreenings: 1,
            latestScreeningCode: body.screeningId,
            lastScreenedAt: now,
          },
          { transaction }
        );
      } else {
        const previousCount = await Screening.count({
          where: { memberId: member.get('id') as string },
          transaction,
        });
        screeningNumber = previousCount + 1;
        await member.update(
          {
            name,
            age,
            gender,
            whatsappNumber,
            ...(gymId && !member.get('gymId') ? { gymId } : {}),
            consentGiven: consentGiven || Boolean(member.get('consentGiven')),
            ...(consentGiven && !member.get('consentAt') ? { consentAt: now } : {}),
            totalScreenings: screeningNumber,
            latestScreeningCode: body.screeningId,
            lastScreenedAt: now,
          },
          { transaction }
        );
      }

      return Screening.create(
        {
          screeningId: body.screeningId,
          gymId: gymId ?? ((member.get('gymId') as string | null) ?? null),
          memberId: member.get('id') as string,
          screeningNumber,
          whatsappNumber,
          phoneNormalized: phoneNormalized || whatsappNumber.slice(0, 20),
          name,
          age,
          gender,
          consentGiven,
          consentAt: consentGiven ? now : null,
          status: body.status === 'PARTIAL' ? 'PARTIAL' : 'REGISTERED',
        },
        { transaction }
      );
    });

    await recordAuditLog(db, {
      gymId,
      actorRole: 'candidate',
      action: 'screening.registered',
      entityType: 'screening',
      entityId: body.screeningId,
      metadata: {
        memberId: screening.get('memberId'),
        screeningNumber: screening.get('screeningNumber'),
      },
    });

    return NextResponse.json({
      success: true,
      id: screening.get('id'),
      memberId: screening.get('memberId'),
      screeningNumber: screening.get('screeningNumber'),
    });
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      return NextResponse.json({ error: 'This screening ID is already registered' }, { status: 409 });
    }
    console.error('POST /api/screening error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/screening - Bulk soft-delete screenings (admin, staff)
export async function DELETE(request: Request) {
  try {
    const guard = await requireRole('admin', 'staff');
    if (!guard.ok) return guard.response;

    const { ids } = await request.json();
    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: 'No IDs provided' }, { status: 400 });
    }

    const db = await getDb();
    const targetIds = ids.map(String);
    await db.Screening.destroy({ where: { screeningId: targetIds } });

    await recordAuditLog(db, {
      actorUserId: guard.userId,
      actorRole: guard.role,
      action: 'screening.bulk_deleted',
      entityType: 'screening',
      entityId: targetIds[0],
      metadata: { count: targetIds.length, screeningIds: targetIds },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/screening error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// GET /api/screening - List screenings (scoped to tenant gym for `gym` role; all for `admin`/`staff`)
export async function GET() {
  try {
    const guard = await requireRole('admin', 'staff', 'gym');
    if (!guard.ok) return guard.response;

    const { Gym, Screening } = await getDb();

    let gymSlug: string | null = null;
    if (guard.role === 'gym' && guard.gymId) {
      const gym = await Gym.findByPk(guard.gymId);
      gymSlug = (gym?.get('slug') as string | undefined) ?? null;
    }

    // Gyms see their own enquiries plus unassigned walk-ins (legacy `/` link without ?gym=slug)
    const whereClause =
      guard.role === 'gym' && guard.gymId
        ? { [Op.or]: [{ gymId: guard.gymId }, { gymId: null }] }
        : undefined;

    const screenings = await Screening.findAll({
      ...(whereClause ? { where: whereClause } : {}),
      order: [['createdAt', 'DESC']],
    });

    return NextResponse.json({ success: true, gymSlug, data: screenings });
  } catch (error) {
    console.error('GET /api/screening error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
