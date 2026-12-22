'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Footer from '@/components/Footer';

export default function GymLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
      setError('Invalid email or password');
    } else {
      router.push('/gym/dashboard');
    }
  };

  return (
    <div className="form-wrapper">
      <div className="form-container" style={{ maxWidth: 440 }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: '2.6rem', marginBottom: 10 }}>{'\u{1F3CB}\u{FE0F}'}</div>
          <h1 style={{ fontSize: 'clamp(20px, 5.5vw, 24px)', fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>
            GYM Login
          </h1>
          <p style={{ fontSize: 14, color: '#64748b' }}>{'\u091C\u093F\u092E \u0932\u0949\u0917\u093F\u0928'}</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field-group">
            <div className="field-label">
              Email <span className="required">*</span>
            </div>
            <input
              type="email"
              autoComplete="email"
              className="text-input"
              placeholder="Enter email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(''); }}
              required
            />
          </div>

          <div className="field-group">
            <div className="field-label">
              Password <span className="required">*</span>
            </div>
            <input
              type="password"
              autoComplete="current-password"
              className="text-input"
              placeholder="Enter password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(''); }}
              required
            />
          </div>

          {error && (
            <div style={{
              background: '#fee2e2', border: '1px solid #fecaca', borderRadius: 10,
              padding: '10px 16px', marginBottom: 16, color: '#dc2626', fontSize: 13,
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-next"
            style={{ width: '100%', justifyContent: 'center' }}
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Login'}
          </button>
        </form>
      </div>
      <Footer />
    </div>
  );
}
