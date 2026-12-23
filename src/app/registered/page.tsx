'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { Suspense } from 'react';

function RegisteredContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const screeningId = searchParams.get('id');

  return (
    <div className="reg-page">
      <div className="reg-wrapper">
        <div className="reg-card conf-card">
          <div className="conf-hero">
            <div className="conf-icon-badge" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div className="reg-eyebrow conf-eyebrow">Check-In Complete</div>
            <h1 className="reg-title conf-title">You&apos;re All Set!</h1>
            <p className="reg-sub conf-sub">
              Thanks for your enquiry. Our team will connect with you shortly with membership plans and your complimentary fitness profile.
            </p>
          </div>

          <div className="conf-steps">
            <div className="conf-steps-title">What happens next</div>
            <div className="conf-step-item">
              <span className="conf-step-num">1</span>
              <div className="conf-step-copy">
                <strong>Quick Desk Check</strong>
                <span>Height, weight &amp; waist check with our trainer.</span>
              </div>
            </div>
            <div className="conf-step-item">
              <span className="conf-step-num">2</span>
              <div className="conf-step-copy">
                <strong>Quick WhatsApp Link</strong>
                <span>Answer a few short questions to personalize your plan.</span>
              </div>
            </div>
            <div className="conf-step-item">
              <span className="conf-step-num">3</span>
              <div className="conf-step-copy">
                <strong>Your Fitness Profile</strong>
                <span>Get tailored goals &amp; recommended gym programs.</span>
              </div>
            </div>
          </div>

          {screeningId && (
            <div className="conf-ref-pill">
              <span>Check-in Ref</span>
              <strong>{screeningId}</strong>
            </div>
          )}

          <button
            type="button"
            className="btn btn-next reg-submit conf-home-btn"
            onClick={() => router.push('/')}
          >
            Back to Home
          </button>
        </div>
      </div>

      <footer className="gym-dash-footer">
        <div className="gym-footer-brand">
          <span className="gym-footer-powered">Powered by</span>
          <span className="gym-footer-logo">DrMudhiwalla</span>
          <span className="gym-footer-sub">HealthTech Pvt Ltd</span>
        </div>
      </footer>
    </div>
  );
}

export default function RegisteredPage() {
  return (
    <Suspense
      fallback={
        <div className="reg-page">
          <div className="reg-wrapper">
            <div className="reg-card conf-card" style={{ textAlign: 'center', padding: 48 }}>
              <p className="reg-sub">Loading...</p>
            </div>
          </div>
        </div>
      }
    >
      <RegisteredContent />
    </Suspense>
  );
}
