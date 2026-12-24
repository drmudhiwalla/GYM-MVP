'use client';

import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import Footer from '@/components/Footer';
import { useScreening, patchScreening } from '@/lib/screening-api';
import { stressQuestions, stressOptions, calculateStressScore } from '@/lib/stress';
import { calculateFinalCategory, classifyStress } from '@/lib/classification';

export default function ScreeningStress({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { screening, loading } = useScreening(id);

  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number | null>>({
    q1: null, q2: null, q3: null, q4: null,
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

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
          <p style={{ color: '#64748b' }}>Screening not found. Please check the link.</p>
        </div>
        <Footer />
      </div>
    );
  }

  const isLastStep = step === stressQuestions.length - 1;

  const handleSelect = (qId: string, value: number) => {
    if (saving) return;
    setError('');
    setAnswers((prev) => ({ ...prev, [qId]: value }));
  };

  const handleBack = () => {
    if (saving) return;
    setError('');
    if (step === 0) {
      router.push(`/screening/${id}/sleep`);
    } else {
      setStep(step - 1);
    }
  };

  const handleNext = () => {
    if (saving) return;
    if (answers[stressQuestions[step].id] === null) {
      setError('Please select an answer before continuing.');
      return;
    }
    setError('');
    setStep((s) => Math.min(s + 1, stressQuestions.length - 1));
  };

  const handleSave = async () => {
    if (saving) return;
    const { q1, q2, q3, q4 } = answers;
    if (q1 === null || q2 === null || q3 === null || q4 === null) {
      setError('Please answer this question before saving.');
      return;
    }

    const stressScore = calculateStressScore({ q1, q2, q3, q4 });
    const stressCategory = classifyStress(stressScore);
    const payload: Record<string, unknown> = {
      stressScore,
      stressCategory,
    };

    if (screening.bpCategory && screening.bmiCategory && screening.sleepCategory) {
      payload.finalCategory = calculateFinalCategory({
        bpCategory: screening.bpCategory,
        bmiCategory: screening.bmiCategory,
        sleepCategory: screening.sleepCategory,
        stressCategory,
        medicalHistory: screening.medicalHistory,
        familyHistory: screening.familyHistory,
      });
      payload.status = 'COMPLETED';
    }

    setSaving(true);
    setError('');
    try {
      await patchScreening(id, payload);
      router.push(`/screening/${id}/stress/completed`);
    } catch {
      setSaving(false);
      setError('Could not save your responses. Please try again.');
    }
  };

  const currentQ = stressQuestions[step];
  const currentVal = answers[currentQ.id];
  const pct = ((step + 1) / stressQuestions.length) * 100;

  return (
    <div className="form-wrapper">
      <div className="form-container">
        <div className="assess-top">
          <div className="assess-meta-row">
            <span>🧠 <strong>Stress Check</strong> · Step 2 of 2</span>
            <span>Question {step + 1} of {stressQuestions.length}</span>
          </div>
          <div className="assess-sub-bar">
            <div className="assess-sub-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div key={currentQ.id} className="assess-step-card">
          <div className="assess-q-title" style={{ fontSize: 17, marginBottom: 6 }}>
            {currentQ.en}
          </div>
          <div className="assess-q-hint" style={{ marginBottom: 16 }}>
            Tap the first answer that comes to mind.
          </div>

          <div className="assess-option-list">
            {stressOptions.map((opt) => {
              const selected = currentVal === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`assess-option-card ${selected ? 'selected' : ''}`}
                  onClick={() => handleSelect(currentQ.id, opt.value)}
                  disabled={saving}
                >
                  <span className="assess-option-left">
                    <span className="assess-dots" aria-hidden="true">
                      {[0, 1, 2, 3, 4].map((dotIdx) => (
                        <span key={dotIdx} className={`assess-dot ${dotIdx <= opt.value ? 'filled' : ''}`} />
                      ))}
                    </span>
                    <span>{opt.en}</span>
                  </span>
                  <span className="assess-check" aria-hidden="true">
                    {selected && (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error && <div className="assess-inline-error">{error}</div>}

        <div className="btn-row" style={{ marginTop: 22 }}>
          <button type="button" className="btn btn-back" onClick={handleBack} disabled={saving}>
            ← Back
          </button>
          {isLastStep ? (
            <button
              type="button"
              className="btn btn-submit"
              onClick={handleSave}
              disabled={saving || currentVal === null}
              style={{ opacity: saving || currentVal === null ? 0.55 : 1 }}
            >
              {saving ? 'Saving...' : 'Save & Finish →'}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-next"
              onClick={handleNext}
              disabled={currentVal === null}
              style={{ opacity: currentVal === null ? 0.55 : 1 }}
            >
              Next →
            </button>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
}
