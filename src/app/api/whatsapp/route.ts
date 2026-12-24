import { NextResponse } from 'next/server';
import { sendWhatsAppTemplate, getWhatsAppLink } from '@/lib/whatsapp';
import { requireRole } from '@/lib/authz';
import { getDb } from '@/lib/db';
import { COMM_MESSAGE_TYPES } from '@/lib/db/models';

type MessageType = (typeof COMM_MESSAGE_TYPES)[number];

function resolveMessageType(raw: unknown, templateName?: string): MessageType {
  if (typeof raw === 'string' && (COMM_MESSAGE_TYPES as readonly string[]).includes(raw)) {
    return raw as MessageType;
  }
  if (templateName === 'gymmvpr') return 'results_report';
  if (templateName === 'gymmvp') return 'assessment_link';
  return 'other';
}

export async function POST(request: Request) {
  const guard = await requireRole('admin', 'staff', 'gym');
  if (!guard.ok) return guard.response;

  try {
    const body = await request.json();
    const { to, templateName, variables, fallbackMessage, screeningId, messageType } = body;

    if (!to) {
      return NextResponse.json({ error: 'Phone number required' }, { status: 400 });
    }

    const db = await getDb();
    let screeningRecordId: string | null = null;
    let memberId: string | null = null;
    let gymId: string | null = guard.gymId;

    if (typeof screeningId === 'string' && screeningId.trim()) {
      const scr = await db.Screening.findOne({ where: { screeningId: screeningId.trim() } });
      if (scr) {
        screeningRecordId = scr.get('id') as string;
        memberId = (scr.get('memberId') as string | null) ?? null;
        gymId = gymId ?? ((scr.get('gymId') as string | null) ?? null);
      }
    }

    const msgType = resolveMessageType(messageType, templateName);
    const msg91Key = process.env.MSG91_AUTH_KEY || '';
    const hasMsg91 = msg91Key.length > 10 && !msg91Key.startsWith('your_');
    let apiErrorMsg: string | null = null;

    if (hasMsg91 && templateName) {
      try {
        const result = (await sendWhatsAppTemplate({
          to,
          templateName,
          variables: variables || [],
        })) as Record<string, unknown> | undefined;

        const providerRequestId =
          typeof result?.request_id === 'string' ? result.request_id : null;

        await db.CommunicationLog.create({
          gymId,
          memberId,
          screeningRecordId,
          sentByUserId: guard.userId,
          channel: 'whatsapp_api',
          messageType: msgType,
          recipientPhone: String(to),
          templateName: String(templateName),
          messagePreview: fallbackMessage ? String(fallbackMessage).slice(0, 500) : null,
          providerRequestId,
          deliveryStatus: 'sent',
        }).catch(() => {});

        if (memberId) {
          await db.Member.update({ lastContactedAt: new Date() }, { where: { id: memberId } }).catch(() => {});
        }

        return NextResponse.json({ success: true, method: 'api', data: result });
      } catch (apiError) {
        apiErrorMsg = (apiError as Error).message || 'MSG91 API failed';
        console.error('MSG91 API failed:', apiError);
      }
    }

    const link = getWhatsAppLink(to, fallbackMessage || '');

    await db.CommunicationLog.create({
      gymId,
      memberId,
      screeningRecordId,
      sentByUserId: guard.userId,
      channel: 'whatsapp_link',
      messageType: msgType,
      recipientPhone: String(to),
      templateName: templateName ? String(templateName) : null,
      messagePreview: fallbackMessage ? String(fallbackMessage).slice(0, 500) : null,
      deliveryStatus: 'link_generated',
      errorMessage: apiErrorMsg ? apiErrorMsg.slice(0, 500) : null,
    }).catch(() => {});

    if (memberId) {
      await db.Member.update({ lastContactedAt: new Date() }, { where: { id: memberId } }).catch(() => {});
    }

    return NextResponse.json({ success: true, method: 'link', link });
  } catch (error) {
    console.error('POST /api/whatsapp error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
