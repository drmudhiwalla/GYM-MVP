import { NextResponse } from 'next/server';
import { getDb, recordAuditLog } from '@/lib/db';
import { currentActor, requireRole } from '@/lib/authz';
import { Role } from '@/lib/roles';
import { calculateFinalCategory } from '@/lib/classification';
import { normalizePhoneDigits } from '@/lib/phone';
import { Category } from '@/lib/types';

const MEASUREMENT_FIELDS = [
  'bpSystolic', 'bpDiastolic', 'bpCategory', 'restingHeartRate',
  'heightCm', 'weightKg', 'bmiValue', 'bmiCategory',
  'waistCm', 'hipCm', 'briValue', 'briCategory',
  'bodyFatPct', 'muscleMassKg',
];

// Part 2 (candidate self-assessment via the link): sleep & stress assessments (+ raw JSON breakdown)
const PART2_FIELDS = [
  'sleepScore', 'sleepCategory', 'sleepAnswers',
  'stressScore', 'stressCategory', 'stressAnswers',
  'finalCategory', 'status',
];

const STAFF_ONLY_FIELDS = ['name', 'age', 'gender', 'whatsappNumber', 'status'];

function allowedFields(role: Role | null): string[] {
  if (role === 'admin' || role === 'staff') {
    return [...MEASUREMENT_FIELDS, ...PART2_FIELDS, ...STAFF_ONLY_FIELDS];
  }
  if (role === 'gym') return [...MEASUREMENT_FIELDS, ...PART2_FIELDS];
  return PART2_FIELDS;
}

// GET /api/screening/[id] - Get single screening (public for Part 2 flow)
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { Screening } = await getDb();

    const screening = await Screening.findOne({ where: { screeningId: id } });
    if (!screening) {
      return NextResponse.json({ error: 'Screening not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: screening });
  } catch (error) {
    console.error('GET /api/screening/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/screening/[id] - Soft-delete screening (admin, staff)
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await requireRole('admin', 'staff');
    if (!guard.ok) return guard.response;

    const { id } = await params;
    const db = await getDb();

    const existing = await db.Screening.findOne({ where: { screeningId: id } });
    if (!existing) {
      return NextResponse.json({ error: 'Screening not found' }, { status: 404 });
    }

    const gymId = (existing.get('gymId') as string | null) ?? null;
    await existing.destroy();

    await recordAuditLog(db, {
      gymId,
      actorUserId: guard.userId,
      actorRole: guard.role,
      action: 'screening.deleted',
      entityType: 'screening',
      entityId: id,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/screening/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH /api/screening/[id] - Update measurements, assessments & lifecycle status
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const actor = await currentActor();
    const role = actor?.role ?? null;
    const allowed = allowedFields(role);

    const updates: Record<string, unknown> = {};
    for (const key of allowed) {
      if (key in body) updates[key] = body[key];
    }

    if (role === null && updates.status !== undefined && updates.status !== 'COMPLETED') {
      delete updates.status;
    }
    if (role === 'gym' && updates.status !== undefined && updates.status !== 'LINK_SENT' && updates.status !== 'COMPLETED') {
      delete updates.status;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No updatable fields provided' }, { status: 400 });
    }

    const db = await getDb();
    const { Member, Screening } = db;
    const existing = await Screening.findOne({ where: { screeningId: id } });
    if (!existing) {
      return NextResponse.json({ error: 'Screening not found' }, { status: 404 });
    }

    const existingGymId = (existing.get('gymId') as string | null) ?? null;
    // Prevent one partner gym from modifying another partner gym's screening
    if (role === 'gym' && actor?.gymId && existingGymId && existingGymId !== actor.gymId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Claim unassigned walk-in for the gym that records measurements on it
    if (role === 'gym' && actor?.gymId && !existingGymId) {
      updates.gymId = actor.gymId;
    }

    const currentStatus = existing.get('status') as string | undefined;
    if (role === 'gym' && updates.status === 'LINK_SENT' && currentStatus && currentStatus !== 'REGISTERED') {
      delete updates.status;
    }

    const now = new Date();
    const touchedMeasurement = MEASUREMENT_FIELDS.some((f) => f in updates);
    if (touchedMeasurement) {
      updates.measuredAt = now;
      if (actor?.userId) updates.measuredByUserId = actor.userId;
    }
    if (updates.status === 'LINK_SENT' && !existing.get('linkSentAt')) {
      updates.linkSentAt = now;
    }
    if ('sleepCategory' in updates && updates.sleepCategory) {
      updates.sleepCompletedAt = now;
    }
    if ('stressCategory' in updates && updates.stressCategory) {
      updates.stressCompletedAt = now;
    }
    if (typeof updates.whatsappNumber === 'string') {
      updates.phoneNormalized = normalizePhoneDigits(updates.whatsappNumber);
    }

    // Auto-finalize when vitals (including BP) and Sleep + Stress assessments are all present
    const merged = {
      bpCategory: (updates.bpCategory ?? existing.get('bpCategory')) as Category | null,
      bmiCategory: (updates.bmiCategory ?? existing.get('bmiCategory')) as Category | null,
      sleepCategory: (updates.sleepCategory ?? existing.get('sleepCategory')) as Category | null,
      stressCategory: (updates.stressCategory ?? existing.get('stressCategory')) as Category | null,
    };

    const canFinalize =
      !!merged.bpCategory &&
      !!merged.bmiCategory &&
      !!merged.sleepCategory &&
      !!merged.stressCategory;

    if (canFinalize) {
      updates.finalCategory = calculateFinalCategory({
        bpCategory: merged.bpCategory!,
        bmiCategory: merged.bmiCategory!,
        sleepCategory: merged.sleepCategory!,
        stressCategory: merged.stressCategory!,
      });
      updates.status = 'COMPLETED';
      if (!existing.get('completedAt')) {
        updates.completedAt = now;
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ success: true, data: existing });
    }

    await existing.update(updates);

    // Synchronize master Member profile lifecycle & risk summary
    const memberId = (existing.get('memberId') as string | null) ?? null;
    if (memberId) {
      const member = await Member.findByPk(memberId);
      if (member) {
        const memberUpdates: Record<string, unknown> = {};
        if (updates.gymId && !member.get('gymId')) memberUpdates.gymId = updates.gymId;
        if (typeof updates.name === 'string') memberUpdates.name = updates.name;
        if (typeof updates.age === 'number') memberUpdates.age = updates.age;
        if (typeof updates.gender === 'string') memberUpdates.gender = updates.gender;
        if (typeof updates.whatsappNumber === 'string') {
          memberUpdates.whatsappNumber = updates.whatsappNumber;
          memberUpdates.phoneNormalized = updates.phoneNormalized;
        }
        if (updates.finalCategory) {
          memberUpdates.latestRiskCategory = updates.finalCategory;
        }
        if (touchedMeasurement && member.get('leadStatus') === 'enquiry') {
          memberUpdates.leadStatus = 'measured';
        }
        if (Object.keys(memberUpdates).length > 0) {
          await member.update(memberUpdates);
        }
      }
    }

    await recordAuditLog(db, {
      gymId: ((existing.get('gymId') as string | null) ?? actor?.gymId) ?? null,
      actorUserId: actor?.userId ?? null,
      actorRole: role ?? 'candidate',
      action:
        updates.status === 'COMPLETED'
          ? 'screening.completed'
          : touchedMeasurement
            ? 'screening.measured'
            : 'screening.assessed',
      entityType: 'screening',
      entityId: id,
      metadata: { updatedFields: Object.keys(updates) },
    });

    return NextResponse.json({ success: true, data: existing });
  } catch (error) {
    console.error('PATCH /api/screening/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
