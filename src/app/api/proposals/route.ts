import { NextResponse } from 'next/server';
import { getDb, recordAuditLog } from '@/lib/db';
import { PROPOSAL_CHANNELS, PROPOSAL_TONES } from '@/lib/db/models';
import { requireRole } from '@/lib/authz';

type ProposalTone = (typeof PROPOSAL_TONES)[number];
type ProposalChannel = (typeof PROPOSAL_CHANNELS)[number];

// GET /api/proposals - List custom plan proposals (scoped to gym for `gym` role; all for `admin`/`staff`)
export async function GET() {
  try {
    const guard = await requireRole('admin', 'staff', 'gym');
    if (!guard.ok) return guard.response;

    const { PlanProposal } = await getDb();
    const proposals = await PlanProposal.findAll({
      ...(guard.role === 'gym' && guard.gymId ? { where: { gymId: guard.gymId } } : {}),
      order: [['createdAt', 'DESC']],
      limit: 200,
    });

    return NextResponse.json({ success: true, data: proposals });
  } catch (error) {
    console.error('GET /api/proposals error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/proposals - Record a custom service plan proposal pitched/sent to a member
export async function POST(request: Request) {
  try {
    const guard = await requireRole('admin', 'staff', 'gym');
    if (!guard.ok) return guard.response;

    const body = await request.json();
    const {
      screeningId,
      bundleTitle,
      tierLabel,
      tierTone,
      selectedServices,
      quotedTotalInr,
      sentVia,
      notes,
    } = body;

    if (!screeningId || !bundleTitle || !Array.isArray(selectedServices) || selectedServices.length === 0) {
      return NextResponse.json(
        { error: 'screeningId, bundleTitle, and selectedServices are required' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const screening = await db.Screening.findOne({ where: { screeningId: String(screeningId) } });
    if (!screening) {
      return NextResponse.json({ error: 'Screening not found' }, { status: 404 });
    }

    const existingGymId = (screening.get('gymId') as string | null) ?? null;
    if (guard.role === 'gym' && guard.gymId && existingGymId && existingGymId !== guard.gymId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const gymId = guard.gymId ?? existingGymId;
    const memberId = (screening.get('memberId') as string | null) ?? null;
    const screeningRecordId = screening.get('id') as string;
    const validTone: ProposalTone =
      typeof tierTone === 'string' && (PROPOSAL_TONES as readonly string[]).includes(tierTone)
        ? (tierTone as ProposalTone)
        : 'upgrade';
    const validChannel: ProposalChannel =
      typeof sentVia === 'string' && (PROPOSAL_CHANNELS as readonly string[]).includes(sentVia)
        ? (sentVia as ProposalChannel)
        : 'whatsapp_link';
    const now = new Date();

    const proposal = await db.PlanProposal.create({
      gymId,
      memberId,
      screeningRecordId,
      createdByUserId: guard.userId,
      bundleTitle: String(bundleTitle).slice(0, 160),
      tierLabel: String(tierLabel || 'Guided Upgrade Fit').slice(0, 80),
      tierTone: validTone,
      selectedServices,
      quotedTotalInr: typeof quotedTotalInr === 'number' && quotedTotalInr >= 0 ? quotedTotalInr : null,
      status: 'sent_whatsapp',
      sentVia: validChannel,
      sentAt: now,
      notes: notes ? String(notes).slice(0, 500) : null,
    });

    if (memberId) {
      const member = await db.Member.findByPk(memberId);
      if (member) {
        const currentLeadStatus = member.get('leadStatus') as string;
        await member.update({
          lastContactedAt: now,
          ...(currentLeadStatus === 'enquiry' || currentLeadStatus === 'measured'
            ? { leadStatus: 'plan_pitched' }
            : {}),
        });
      }
    }

    await db.CommunicationLog.create({
      gymId,
      memberId,
      screeningRecordId,
      sentByUserId: guard.userId,
      channel: validChannel === 'whatsapp_api' ? 'whatsapp_api' : 'whatsapp_link',
      messageType: 'plan_proposal',
      recipientPhone: String(screening.get('whatsappNumber') || ''),
      messagePreview: `${bundleTitle} (${selectedServices.length} services)`.slice(0, 500),
      deliveryStatus: validChannel === 'whatsapp_api' ? 'sent' : 'link_generated',
    }).catch(() => {});

    await recordAuditLog(db, {
      gymId,
      actorUserId: guard.userId,
      actorRole: guard.role,
      action: 'proposal.sent',
      entityType: 'plan_proposal',
      entityId: String(proposal.get('id')),
      metadata: {
        screeningId,
        bundleTitle,
        servicesCount: selectedServices.length,
      },
    });

    return NextResponse.json({ success: true, data: proposal }, { status: 201 });
  } catch (error) {
    console.error('POST /api/proposals error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
