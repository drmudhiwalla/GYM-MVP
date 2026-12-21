import { NextResponse } from 'next/server';
import { UniqueConstraintError } from 'sequelize';
import { getDb } from '@/lib/db';
import { requireRole } from '@/lib/authz';

// POST /api/screening - Save screening data (public, Part 1 flow)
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

    const { Screening } = await getDb();

    // Public registration only creates a REGISTERED/PARTIAL record with registration data.
    // Measurements and results can only be written later through PATCH (role-checked).
    const screening = await Screening.create({
      screeningId: body.screeningId,
      whatsappNumber: String(body.whatsappNumber),
      name: String(body.name),
      age,
      gender: String(body.gender),
      workingStatus: body.workingStatus || '',
      consent1: !!body.consent1,
      consent2: !!body.consent2,
      consent3: !!body.consent3,
      status: body.status === 'PARTIAL' ? 'PARTIAL' : 'REGISTERED',
    });

    return NextResponse.json({ success: true, id: screening.get('id') });
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      return NextResponse.json({ error: 'This screening ID is already registered' }, { status: 409 });
    }
    console.error('POST /api/screening error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/screening - Bulk delete screenings (admin, staff)
export async function DELETE(request: Request) {
  try {
    const guard = await requireRole('admin', 'staff');
    if (!guard.ok) return guard.response;

    const { ids } = await request.json();
    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: 'No IDs provided' }, { status: 400 });
    }

    const { Screening } = await getDb();
    await Screening.destroy({ where: { screeningId: ids.map(String) } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/screening error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// GET /api/screening - List all screenings (admin, staff, gym)
export async function GET() {
  try {
    const guard = await requireRole('admin', 'staff', 'gym');
    if (!guard.ok) return guard.response;

    const { Screening } = await getDb();
    const screenings = await Screening.findAll({ order: [['createdAt', 'DESC']] });

    return NextResponse.json({ success: true, data: screenings });
  } catch (error) {
    console.error('GET /api/screening error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
