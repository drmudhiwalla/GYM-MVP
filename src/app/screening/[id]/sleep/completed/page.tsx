'use client';

import { use } from 'react';
import { useRouter } from 'next/navigation';
import Footer from '@/components/Footer';
import { useScreening } from '@/lib/screening-api';

export default function SleepCompleted({ params }: { params: Promise<{ id: string }> }) {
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

  const stressDone = !!screening.stressCategory;

  return (
    <div className="form-wrapper">
      <div className="form-container" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 56, marginBottom: 14 }}>✅</div>
        <h2 style={{ fontSize: 22, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
          Sleep Assessment Saved!
        </h2>
        <p style={{ fontSize: 14, color: '#64748b', marginBottom: 28, lineHeight: 1.65 }}>
          {stressDone
            ? 'Thank you! Both your Sleep and Stress responses have been saved.'
            : 'Just 1 quick step left — Stress Check (~2 min).'}
        </p>

        <button
          className="btn btn-next"
          style={{ width: '100%' }}
          onClick={() => router.push(stressDone ? `/screening/${id}/stress/completed` : `/screening/${id}/stress`)}
        >
          {stressDone ? 'Done →' : 'Continue to Stress Check →'}
        </button>
      </div>
      <Footer />
    </div>
  );
}
