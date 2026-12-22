'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Footer from '@/components/Footer';
import ValidationModal from '@/components/ValidationModal';
import { generateScreeningId } from '@/lib/utils';

export default function HomePage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [consent1, setConsent1] = useState(false);
  const [consent2, setConsent2] = useState(false);
  const [consent3, setConsent3] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showModal, setShowModal] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);

  const [loginBtnOpacity, setLoginBtnOpacity] = useState(1);

  const handleScroll = useCallback(() => {
    const fade = Math.max(0, 1 - window.scrollY / 150);
    setLoginBtnOpacity(fade);
  }, []);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  const validate = () => {
    const errs: Record<string, string> = {};
    const missing: string[] = [];
    if (!name.trim()) { errs.name = 'Required'; missing.push('Full Name'); }
    if (!age.trim()) { errs.age = 'Required'; missing.push('Age'); }
    if (!gender) { errs.gender = 'Required'; missing.push('Gender'); }
    if (!whatsapp.trim()) { errs.whatsapp = 'Required'; missing.push('WhatsApp Number'); }
    if (!consent1) { errs.consent1 = 'Required'; missing.push('Consent 1'); }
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

    try {
      const res = await fetch('/api/screening', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          screeningId,
          name: name.trim(),
          age: parseInt(age),
          gender,
          whatsappNumber: whatsapp.trim(),
          workingStatus: '',
          consent1,
          consent2,
          consent3,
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
    <div style={{ width: '100%', minHeight: '100dvh', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      <button
        className="staff-login-btn"
        onClick={() => router.push('/gym/login')}
        style={{
          opacity: loginBtnOpacity,
          pointerEvents: loginBtnOpacity <= 0.05 ? 'none' : 'auto',
        }}
      >
        🔐 GYM Login
      </button>

      <div className="form-wrapper" style={{ flex: 1 }}>
        <div className="form-container">
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div style={{ fontSize: '2.6rem', marginBottom: 10 }}>🏥</div>
            <h1 style={{ fontSize: 'clamp(20px, 5.5vw, 24px)', fontWeight: 700, color: '#0f172a', marginBottom: 4, lineHeight: 1.2 }}>
              Gym Health Screening
            </h1>
            <p style={{ fontSize: 15, fontWeight: 600, color: '#334155', marginBottom: 10 }}>
              जिम स्वास्थ्य जांच
            </p>
            <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6 }}>
              Register to start your preventive health screening.
            </p>
            <p style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.6 }}>
              अपनी निवारक स्वास्थ्य जांच शुरू करने के लिए रजिस्टर करें।
            </p>
          </div>

          <div className="field-group">
            <div className="field-label">
              Full Name <span className="hindi">पूरा नाम</span> <span className="required">*</span>
            </div>
            <input
              type="text"
              autoComplete="name"
              className={`text-input ${errors.name ? 'field-error' : ''}`}
              placeholder="Enter full name"
              value={name}
              onChange={(e) => { setName(e.target.value); setErrors((p) => ({ ...p, name: '' })); }}
            />
            {errors.name && <div className="error-msg show">{errors.name}</div>}
          </div>

          <div className="field-group">
            <div className="field-label">
              WhatsApp Number <span className="hindi">व्हाट्सएप नंबर</span> <span className="required">*</span>
            </div>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              className={`text-input ${errors.whatsapp ? 'field-error' : ''}`}
              placeholder="10-digit WhatsApp number"
              value={whatsapp}
              onChange={(e) => { setWhatsapp(e.target.value); setErrors((p) => ({ ...p, whatsapp: '' })); }}
            />
            {errors.whatsapp && <div className="error-msg show">{errors.whatsapp}</div>}
          </div>

          <div className="field-group">
            <div className="field-label">
              Age <span className="hindi">आयु</span> <span className="required">*</span>
            </div>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max="120"
              className={`text-input ${errors.age ? 'field-error' : ''}`}
              placeholder="Enter age"
              value={age}
              onChange={(e) => { setAge(e.target.value); setErrors((p) => ({ ...p, age: '' })); }}
            />
            {errors.age && <div className="error-msg show">{errors.age}</div>}
          </div>

          <div className="field-group">
            <div className="field-label">
              Gender <span className="hindi">लिंग</span> <span className="required">*</span>
            </div>
            <select
              className={`text-input ${errors.gender ? 'field-error' : ''}`}
              value={gender}
              onChange={(e) => { setGender(e.target.value); setErrors((p) => ({ ...p, gender: '' })); }}
              style={{
                appearance: 'none',
                WebkitAppearance: 'none',
                paddingRight: 40,
                color: gender ? '#0f172a' : '#94a3b8',
                backgroundImage:
                  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E\")",
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 14px center',
                cursor: 'pointer',
              }}
            >
              <option value="">Select gender / लिंग चुनें</option>
              <option value="Male">Male / पुरुष</option>
              <option value="Female">Female / महिला</option>
              <option value="Other">Other / अन्य</option>
            </select>
            {errors.gender && <div className="error-msg show">{errors.gender}</div>}
          </div>

          <div className="consent-box">
            <label className="consent-label">
              <input
                type="checkbox"
                className="consent-checkbox"
                checked={consent1}
                onChange={(e) => { setConsent1(e.target.checked); setErrors((p) => ({ ...p, consent1: '' })); }}
              />
              <span style={{ fontSize: 13, color: '#475569', lineHeight: 1.55 }}>
                I consent to the collection of my health data for screening purposes. <span className="required" style={{ color: '#ef4444' }}>*</span>
                <br /><span className="hindi" style={{ fontSize: 12, color: '#64748b' }}>मैं स्क्रीनिंग उद्देश्यों के लिए अपने स्वास्थ्य डेटा के संग्रह की सहमति देता हूं।</span>
              </span>
            </label>
            {errors.consent1 && <div className="error-msg show">{errors.consent1}</div>}
          </div>

          <div className="consent-box">
            <label className="consent-label">
              <input
                type="checkbox"
                className="consent-checkbox"
                checked={consent2}
                onChange={(e) => setConsent2(e.target.checked)}
              />
              <span style={{ fontSize: 13, color: '#475569', lineHeight: 1.55 }}>
                I agree to receive my results via WhatsApp.
                <br /><span className="hindi" style={{ fontSize: 12, color: '#64748b' }}>मैं व्हाट्सएप के माध्यम से अपने परिणाम प्राप्त करने के लिए सहमत हूं।</span>
              </span>
            </label>
          </div>

          <div className="consent-box" style={{ marginBottom: 20 }}>
            <label className="consent-label">
              <input
                type="checkbox"
                className="consent-checkbox"
                checked={consent3}
                onChange={(e) => setConsent3(e.target.checked)}
              />
              <span style={{ fontSize: 13, color: '#475569', lineHeight: 1.55 }}>
                I understand this screening is for awareness only and not a medical diagnosis.
                <br /><span className="hindi" style={{ fontSize: 12, color: '#64748b' }}>मैं समझता हूं कि यह स्क्रीनिंग केवल जागरूकता के लिए है और यह चिकित्सा निदान नहीं है।</span>
              </span>
            </label>
          </div>

          <button
            className="btn btn-next"
            style={{ width: '100%', padding: '14px 32px', fontSize: 16, marginTop: 4 }}
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? 'Registering...' : 'Register →'}
          </button>
        </div>
      </div>
      <Footer />
      <ValidationModal isOpen={showModal} onClose={() => setShowModal(false)} missingFields={missingFields} />
    </div>
  );
}
