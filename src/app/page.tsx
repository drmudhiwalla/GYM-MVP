'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ValidationModal from '@/components/ValidationModal';
import { generateScreeningId } from '@/lib/utils';

export default function HomePage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showModal, setShowModal] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);

  const validate = () => {
    const errs: Record<string, string> = {};
    const missing: string[] = [];
    if (!name.trim()) { errs.name = 'Required'; missing.push('Full Name'); }
    if (!age.trim()) { errs.age = 'Required'; missing.push('Age'); }
    if (!gender) { errs.gender = 'Required'; missing.push('Gender'); }
    if (!whatsapp.trim()) { errs.whatsapp = 'Required'; missing.push('WhatsApp Number'); }
    if (!consent) { errs.consent = 'Required'; missing.push('Consent'); }
    setErrors(errs);
    if (missing.length > 0) {
      setMissingFields(missing);
      setShowModal(true);
    }
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setLoading(true);

    const screeningId = generateScreeningId();
    const gymSlug =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('gym')?.trim() || undefined
        : undefined;

    try {
      const res = await fetch('/api/screening', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          screeningId,
          gymSlug,
          name: name.trim(),
          age: parseInt(age),
          gender,
          whatsappNumber: whatsapp.trim(),
          consentGiven: consent,
          status: 'REGISTERED',
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Registration failed (${res.status})`);
      }

      router.push(`/registered?id=${screeningId}`);
    } catch (err) {
      console.error('Registration failed:', err);
      alert(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    }
    setLoading(false);
  };

  return (
    <div className="reg-page">
      <div className="reg-wrapper">
        <div className="reg-card">
          <div className="reg-hero">
            <div className="reg-hero-top">
              <div className="reg-badge">
                <img src="/dumbbell-icon.jpg" alt="" width={50} height={50} />
              </div>
              <div className="reg-hero-copy">
                <div className="reg-eyebrow">Gym Enquiry &amp; Welcome Check-In</div>
                <h1 className="reg-title">Start Your Fitness Journey</h1>
              </div>
            </div>
            <p className="reg-sub">
              Share a few quick details for membership info and get your complimentary fitness profile.
            </p>
            <div className="reg-chips">
              <span className="reg-chip">
                <svg viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15 14" /></svg>
                Takes 1 min
              </span>
              <span className="reg-chip">
                <svg viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
                Free Profile
              </span>
            </div>
          </div>

          <div className="reg-fields">
            <div className="reg-field">
              <div className="reg-label">
                Full Name <span className="required">*</span>
              </div>
              <input
                type="text"
                autoComplete="name"
                className={`reg-input ${errors.name ? 'field-error' : ''}`}
                placeholder="Enter full name"
                value={name}
                onChange={(e) => { setName(e.target.value); setErrors((p) => ({ ...p, name: '' })); }}
              />
              {errors.name && <div className="reg-error">{errors.name}</div>}
            </div>

            <div className="reg-field">
              <div className="reg-label">
                WhatsApp Number <span className="required">*</span>
              </div>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                className={`reg-input ${errors.whatsapp ? 'field-error' : ''}`}
                placeholder="10-digit WhatsApp number"
                value={whatsapp}
                onChange={(e) => { setWhatsapp(e.target.value); setErrors((p) => ({ ...p, whatsapp: '' })); }}
              />
              {errors.whatsapp && <div className="reg-error">{errors.whatsapp}</div>}
            </div>

            <div className="reg-row-2">
              <div className="reg-field">
                <div className="reg-label">
                  Age <span className="required">*</span>
                </div>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="120"
                  className={`reg-input ${errors.age ? 'field-error' : ''}`}
                  placeholder="Age"
                  value={age}
                  onChange={(e) => { setAge(e.target.value); setErrors((p) => ({ ...p, age: '' })); }}
                />
                {errors.age && <div className="reg-error">{errors.age}</div>}
              </div>

              <div className="reg-field">
                <div className="reg-label">
                  Gender <span className="required">*</span>
                </div>
                <select
                  className={`reg-input reg-select ${errors.gender ? 'field-error' : ''}`}
                  value={gender}
                  onChange={(e) => { setGender(e.target.value); setErrors((p) => ({ ...p, gender: '' })); }}
                  style={{ color: gender ? '#0f172a' : '#94a3b8' }}
                >
                  <option value="">Select gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                {errors.gender && <div className="reg-error">{errors.gender}</div>}
              </div>
            </div>
          </div>

          <div className="reg-consents">
            <div className={`reg-consent-item ${errors.consent ? 'has-error' : ''}`}>
              <label className="reg-consent-label">
                <input
                  type="checkbox"
                  className="reg-checkbox"
                  checked={consent}
                  onChange={(e) => { setConsent(e.target.checked); setErrors((p) => ({ ...p, consent: '' })); }}
                />
                <span className="reg-consent-text">
                  I agree to share my details for a WhatsApp fitness profile (awareness only, not medical advice). <span style={{ color: '#ef4444' }}>*</span>
                </span>
              </label>
              {errors.consent && <div className="reg-error">{errors.consent}</div>}
            </div>
          </div>

          <button
            className="btn btn-next reg-submit"
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? 'Registering...' : 'Register →'}
          </button>
        </div>
      </div>

      <footer className="reg-footer">
        <div className="reg-powered">
          Powered by <strong>DrMudhiwalla HealthTech</strong>
        </div>
        <Link href="/gym/login" className="reg-gym-link">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          Gym Login
        </Link>
      </footer>
      <ValidationModal isOpen={showModal} onClose={() => setShowModal(false)} missingFields={missingFields} />
    </div>
  );
}
