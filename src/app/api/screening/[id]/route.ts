import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { currentRole, requireRole } from '@/lib/authz';
import { Role } from '@/lib/roles';

const MEASUREMENT_FIELDS = [
  'bpSystolic', 'bpDiastolic', 'bpCategory',
  'heightCm', 'weightKg', 'bmiValue', 'bmiCategory',
  'waistCm', 'briValue', 'briCategory',
];

// Part 2 (participant self-assessment via the link): sleep, stress, history, smoking, result
const PART2_FIELDS = [
  'sleepScore', 'sleepCategory',
  'stressScore', 'stressCategory',
  'familyHistory', 'medicalHistory',
  'smokingCurrent', 'smokingPast', 'smokingCategory',
  'finalCategory', 'status',
];

const STAFF_ONLY_FIELDS = ['name', 'age', 'gender', 'whatsappNumber', 'workingStatus', 'status'];

/** Which fields each caller may write. Anonymous callers (participants) only get Part 2 fields. */
function allowedFields(role: Role | null): string[] {
  if (role === 'admin' || role === 'staff') {
    return [...MEASUREMENT_FIELDS, ...PART2_FIELDS, ...STAFF_ONLY_FIELDS];
  }
  if (role === 'gym') return MEASUREMENT_FIELDS; // gyms only save measurements
  return PART2_FIELDS;
}

// GET /api/screening/[id] - Get single screening (public for Part 2 flow)
export async function GET(
  request: Request,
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

// DELETE /api/screening/[id] - Delete screening (admin, staff)
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await requireRole('admin', 'staff');
    if (!guard.ok) return guard.response;

    const { id } = await params;
    const { Screening } = await getDb();

    const existing = await Screening.findOne({ where: { screeningId: id } });
    if (!existing) {
      return NextResponse.json({ error: 'Screening not found' }, { status: 404 });
    }

    await existing.destroy();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/screening/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH /api/screening/[id] - Update screening
//   admin/staff: measurements, results, details, status
//   gym:         measurements only
//   anonymous:   Part 2 fields only (participant link), and only COMPLETED as a status
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const role = await currentRole();
    const allowed = allowedFields(role);

    const updates: Record<string, unknown> = {};
    for (const key of allowed) {
      if (key in body) updates[key] = body[key];
    }

    if (role === null && updates.status !== undefined && updates.status !== 'COMPLETED') {
      delete updates.status;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No updatable fields provided' }, { status: 400 });
    }

    const { Screening } = await getDb();
    const existing = await Screening.findOne({ where: { screeningId: id } });
    if (!existing) {
      return NextResponse.json({ error: 'Screening not found' }, { status: 404 });
    }

    await existing.update(updates);

    return NextResponse.json({ success: true, data: existing });
  } catch (error) {
    console.error('PATCH /api/screening/[id] error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
