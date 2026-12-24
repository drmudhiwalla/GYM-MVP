'use client';

import { use, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Footer from '@/components/Footer';
import { useScreening } from '@/lib/screening-api';

export default function ScreeningLanding({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { screening, loading } = useScreening(id);

  useEffect(() => {
    if (screening?.status === 'COMPLETED' && screening.finalCategory) {
      router.replace(`/screening/${id}/stress/completed`);
    }
  }, [screening, id, router]);

  if (loading) {
    return (
      <div className="form-wrapper">
        <div className="form-container" style={{ textAlign: 'center', padding: 60 }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>⏳</div>
          <p style={{ color: '#64748b' }}>Loading assessment...</p>
        </div>
      </div>
    );
  }

  if (!screening) {
    return (
      <div className="form-wrapper">
        <div className="form-container" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>❌</div>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>Assessment Link Not Found</h2>
          <p style={{ fontSize: 14, color: '#64748b', marginBottom: 24 }}>
            This screening link is invalid or has expired. Please request a new link from the gym staff.
          </p>
        </div>
        <Footer />
      </div>
    );
  }

  if (screening.status === 'COMPLETED' && screening.finalCategory) {
    return null;
  }

  const sleepDone = !!screening.sleepCategory;
  const stressDone = !!screening.stressCategory;
  const bothDone = sleepDone && stressDone;

  const steps = [
    {
      key: 'sleep',
      icon: '🌙',
      title: 'Sleep Quality Assessment',
      time: '~3 min',
      done: sleepDone,
      href: `/screening/${id}/sleep`,
    },
    {
      key: 'stress',
      icon: '🧠',
      title: 'Stress Level Assessment',
      time: '~2 min',
      done: stressDone,
      href: `/screening/${id}/stress`,
    },
  ];

  const completedCount = Number(sleepDone) + Number(stressDone);
  const nextHref = !sleepDone ? `/screening/${id}/sleep` : `/screening/${id}/stress`;
  const ctaLabel =
    bothDone ? 'View Submission Status →'
      : sleepDone ? 'Continue to Stress Assessment →'
      : stressDone ? 'Continue to Sleep Assessment →'
      : 'Start Assessment →';

  return (
    <div className="form-wrapper">
      <div className="form-container" style={{ textAlign: 'center' }}>
        <div style={{
          background: '#0284c7',
          borderRadius: 12,
          padding: '15px 16px',
          marginBottom: 22,
          color: '#fff',
        }}>
          <div style={{ fontSize: 11, opacity: 0.88, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>
            Screening ID
          </div>
          <div style={{ fontSize: 'clamp(17px, 5.5vw, 22px)', fontWeight: 700, fontFamily: 'monospace', letterSpacing: 0.8, wordBreak: 'break-all' }}>
            {id}
          </div>
        </div>

        <div style={{ fontSize: 42, marginBottom: 10 }}>
          {bothDone ? '✅' : '🌙'}
        </div>
        <h2 style={{ fontSize: 'clamp(19px, 5vw, 22px)', fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
          {bothDone ? 'Assessments Submitted' : 'Sleep & Stress Assessment'}
        </h2>
        <p style={{ fontSize: 14, color: '#475569', marginBottom: 18, lineHeight: 1.65 }}>
          {bothDone ? (
            <>
              Thank you, <strong>{screening.name}</strong>! Your Sleep &amp; Stress assessments are saved. Gym staff will finalize your report shortly.
            </>
          ) : (
            <>
              Welcome, <strong>{screening.name}</strong>! Complete <strong>2 quick assessments</strong> (~5 min total) to finish your screening.
            </>
          )}
        </p>

        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '4px 12px',
          borderRadius: 999,
          background: bothDone ? '#dcfce7' : '#e0f2fe',
          color: bothDone ? '#15803d' : '#0369a1',
          fontSize: 12,
          fontWeight: 600,
          marginBottom: 18,
        }}>
          {completedCount} of 2 completed
        </div>

        <div style={{ textAlign: 'left', marginBottom: 24 }}>
          {steps.map((step) => (
            <button
              key={step.key}
              type="button"
              onClick={() => router.push(step.done && bothDone ? `/screening/${id}/stress/completed` : step.href)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '14px 14px',
                background: step.done ? '#f0fdf4' : '#f8fafc',
                borderRadius: 12,
                marginBottom: 10,
                border: `1.5px solid ${step.done ? '#86efac' : '#e2e8f0'}`,
                cursor: 'pointer',
                textAlign: 'left',
                fontFamily: 'inherit',
              }}
            >
              <span style={{ fontSize: 22, flexShrink: 0 }}>{step.icon}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#0f172a', lineHeight: 1.3 }}>{step.title}</div>
              </div>
              {step.done ? (
                <span style={{ fontSize: 11, fontWeight: 700, color: '#15803d', background: '#dcfce7', padding: '4px 9px', borderRadius: 999, whiteSpace: 'nowrap', flexShrink: 0 }}>
                  Done ✓
                </span>
              ) : (
                <span style={{ fontSize: 11, fontWeight: 600, color: '#64748b', background: '#e2e8f0', padding: '4px 9px', borderRadius: 999, whiteSpace: 'nowrap', flexShrink: 0 }}>
                  {step.time}
                </span>
              )}
            </button>
          ))}
        </div>

        <button
          className="btn btn-next"
          style={{ width: '100%' }}
          onClick={() => router.push(bothDone ? `/screening/${id}/stress/completed` : nextHref)}
        >
          {ctaLabel}
        </button>
      </div>
      <Footer />
    </div>
  );
}
