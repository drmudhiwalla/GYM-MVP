'use client';

import { use } from 'react';
import { useRouter } from 'next/navigation';
import Footer from '@/components/Footer';
import { useScreening } from '@/lib/screening-api';

export default function ScreeningLanding({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { screening, loading } = useScreening(id);

  if (loading) {
    return (
      <div className="form-wrapper">
        <div className="form-container" style={{ textAlign: 'center', padding: 60 }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>⏳</div>
          <p style={{ color: '#64748b' }}>Loading screening...</p>
        </div>
      </div>
    );
  }

  if (!screening) {
    return (
      <div className="form-wrapper">
        <div className="form-container" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>❌</div>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>Screening Not Found</h2>
          <p style={{ fontSize: 14, color: '#64748b', marginBottom: 24 }}>
            This screening link is invalid or has expired. Please request a new link from the gym staff.
          </p>
          <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 24 }}>
            यह स्क्रीनिंग लिंक अमान्य है या समाप्त हो गया है। कृपया जिम स्टाफ से नया लिंक प्राप्त करें।
          </p>
        </div>
        <Footer />
      </div>
    );
  }

  if (screening.status === 'COMPLETED') {
    router.replace(`/screening/${id}/results`);
    return null;
  }

  return (
    <div className="form-wrapper">
      <div className="form-container" style={{ textAlign: 'center' }}>
        <div style={{
          background: 'linear-gradient(135deg, #35AEF4 0%, #0ea5e9 100%)',
          borderRadius: 12, padding: '16px 16px', marginBottom: 22,
          color: '#fff',
        }}>
          <div style={{ fontSize: 11, opacity: 0.85, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>Screening ID</div>
          <div style={{ fontSize: 'clamp(18px, 6vw, 24px)', fontWeight: 700, fontFamily: 'monospace', letterSpacing: 1, wordBreak: 'break-all' }}>{id}</div>
        </div>

        <div style={{ fontSize: 44, marginBottom: 12 }}>📋</div>
        <h2 style={{ fontSize: 'clamp(19px, 5vw, 22px)', fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>Complete Your Health Screening</h2>
        <p style={{ fontSize: 14, color: '#64748b', marginBottom: 8, lineHeight: 1.7 }}>
          Welcome, <strong>{screening.name}</strong>! You have 3 quick assessments to complete.
        </p>
        <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 20, lineHeight: 1.7 }}>
          स्वागत है, <strong>{screening.name}</strong>! आपके पास 3 त्वरित आकलन पूरे करने हैं।
        </p>

        <div style={{ textAlign: 'left', marginBottom: 24 }}>
          {[
            { icon: '🌙', title: 'Sleep Quality Assessment', titleHi: 'नींद गुणवत्ता आकलन', time: '~3 min' },
            { icon: '🧠', title: 'Stress Level Assessment', titleHi: 'तनाव स्तर आकलन', time: '~2 min' },
            { icon: '📋', title: 'Medical History', titleHi: 'चिकित्सा इतिहास', time: '~1 min' },
          ].map((step, i) => (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '13px 14px', background: '#f8fafc', borderRadius: 10,
              marginBottom: 8, border: '1px solid #e2e8f0',
            }}>
              <span style={{ fontSize: 22, flexShrink: 0 }}>{step.icon}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#0f172a', lineHeight: 1.3 }}>{step.title}</div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 1 }}>{step.titleHi}</div>
              </div>
              <span style={{ fontSize: 11, color: '#64748b', background: '#e2e8f0', padding: '3px 8px', borderRadius: 12, whiteSpace: 'nowrap', flexShrink: 0 }}>
                {step.time}
              </span>
            </div>
          ))}
        </div>

        <button
          className="btn btn-next"
          style={{ width: '100%', padding: '14px 32px', fontSize: 16 }}
          onClick={() => router.push(`/screening/${id}/sleep`)}
        >
          Start Assessments &rarr;
        </button>
      </div>
      <Footer />
    </div>
  );
}
