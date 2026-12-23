'use client';

import { useState } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';

export default function GymLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await signIn('gym-credentials', {
      email,
      password,
      redirect: false,
    });

    setLoading(false);

    if (result?.error) {
      setError('Invalid email or password. Please try again.');
    } else {
      router.push('/gym/dashboard');
    }
  };

  return (
    <div className="reg-page">
      <div className="reg-wrapper">
        <div className="reg-card login-card">
          <div className="login-hero">
            <div className="login-badge">
              <img src="/dumbbell-icon.jpg" alt="" width={58} height={58} />
            </div>
            <div className="reg-eyebrow login-eyebrow">Partner Portal</div>
            <h1 className="reg-title login-title">Gym Login</h1>
            <p className="reg-sub login-sub">
              Manage walk-in enquiries, member profiles &amp; profit growth.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="login-form">
            <div className="reg-field">
              <label htmlFor="gym-email" className="reg-label">
                Email <span className="required">*</span>
              </label>
              <input
                id="gym-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                className={`reg-input ${error ? 'field-error' : ''}`}
                placeholder="you@yourgym.com"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(''); }}
                required
              />
            </div>

            <div className="reg-field">
              <label htmlFor="gym-password" className="reg-label">
                Password <span className="required">*</span>
              </label>
              <div className="login-pw-wrap">
                <input
                  id="gym-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className={`reg-input login-pw-input ${error ? 'field-error' : ''}`}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(''); }}
                  required
                />
                <button
                  type="button"
                  className="login-pw-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="login-error" role="alert">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-next reg-submit login-submit"
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Sign In →'}
            </button>
          </form>

          <Link href="/" className="login-back-link">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Back to Registration
          </Link>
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
