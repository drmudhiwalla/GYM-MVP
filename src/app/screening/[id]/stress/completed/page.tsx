'use client';

import { use } from 'react';
import { useRouter } from 'next/navigation';
import Footer from '@/components/Footer';
import { useScreening } from '@/lib/screening-api';

export default function StressCompleted({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { screening, loading } = useScreening(id);

  if (loading) {
    return (
      <div className="form-wrapper">
        <div className="form-container" style={{ textAlign: 'center', padding: 60 }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>⏳</div>
          <p style={{ color: '#64748b' }}>Loading...</p>
        </div>
      </div>
    );
  }

  if (!screening) {
    return (
      <div className="form-wrapper">
        <div className="form-container" style={{ textAlign: 'center' }}>
          <p style={{ color: '#64748b' }}>Screening not found.</p>
        </div>
        <Footer />
      </div>
    );
  }

  const sleepDone = !!screening.sleepCategory;
  const stressDone = !!screening.stressCategory;
  const bothDone = sleepDone && stressDone;

  // Stress saved first, Sleep still remaining
  if (stressDone && !sleepDone) {
    return (
      <div className="form-wrapper">
        <div className="form-container" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 56, marginBottom: 14 }}>✅</div>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
            Stress Assessment Saved!
          </h2>
          <p style={{ fontSize: 14, color: '#64748b', marginBottom: 28, lineHeight: 1.65 }}>
            One quick step left — please complete the Sleep Quality Assessment (~3 min).
          </p>
          <button
            className="btn btn-next"
            style={{ width: '100%' }}
            onClick={() => router.push(`/screening/${id}/sleep`)}
          >
            Continue to Sleep Assessment →
          </button>
        </div>
        <Footer />
      </div>
    );
  }

  // Neither done (visited URL directly)
  if (!bothDone) {
    return (
      <div className="form-wrapper">
        <div className="form-container" style={{ textAlign: 'center' }}>
          <p style={{ color: '#64748b' }}>Assessment not yet complete.</p>
          <button
            className="btn btn-next"
            onClick={() => router.push(`/screening/${id}`)}
            style={{ marginTop: 16 }}
          >
            Go to Assessment
          </button>
        </div>
        <Footer />
      </div>
    );
  }

  // Both Sleep & Stress saved (no scores shown to candidates)
  return (
    <div className="form-wrapper">
      <div className="form-container" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 58, marginBottom: 14 }}>🎉</div>
        <h2 style={{ fontSize: 22, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
          Responses Saved!
        </h2>
        <p style={{ fontSize: 14, color: '#475569', marginBottom: 24, lineHeight: 1.65 }}>
          Thank you, <strong>{screening.name}</strong>! Your Sleep and Stress responses have been saved. Our gym team will review them and connect with you shortly.
        </p>

        <div className="disclaimer" style={{ textAlign: 'left', marginBottom: 24 }}>
          <strong>All set!</strong> You can safely close this page now.
        </div>

        <button
          className="btn btn-back"
          style={{ width: '100%' }}
          onClick={() => router.push('/')}
        >
          Back to Home
        </button>
      </div>
      <Footer />
    </div>
  );
}
