'use client';

import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import Footer from '@/components/Footer';
import { useScreening, patchScreening } from '@/lib/screening-api';
import { calculateSleepScore, SleepAnswers } from '@/lib/sleep';
import { classifySleep } from '@/lib/classification';

const HOUR_OPTIONS = Array.from({ length: 12 }, (_, i) => i + 1);
const BED_HOUR_OPTIONS = [...HOUR_OPTIONS].reverse();

const LATENCY_OPTIONS = [
  { label: '15 min or less', sub: 'Fall asleep fast', value: 10 },
  { label: '16 – 30 min', sub: 'Average', value: 25 },
  { label: '31 – 60 min', sub: 'Takes a while', value: 45 },
  { label: 'Over 60 min', sub: 'Hard to fall asleep', value: 75 },
];

const DURATION_PRESETS = [
  { label: 'Over 7 hrs', sub: 'Restful', value: 8 },
  { label: '6 – 7 hrs', sub: 'Moderate', value: 6.5 },
  { label: '5 – 6 hrs', sub: 'Short', value: 5.5 },
  { label: 'Under 5 hrs', sub: 'Very short', value: 4.5 },
];

const WAKING_OPTIONS = [
  { value: 0, label: 'Not at all' },
  { value: 1, label: 'Less than once a week' },
  { value: 2, label: '1 – 2 times a week' },
  { value: 3, label: '3 or more times a week' },
];

const QUALITY_OPTIONS = [
  { value: 0, label: 'Very Good', emoji: '😊' },
  { value: 1, label: 'Fairly Good', emoji: '🙂' },
  { value: 2, label: 'Fairly Bad', emoji: '😕' },
  { value: 3, label: 'Very Bad', emoji: '😫' },
];

function toHour24(hour12: number, amPm: 'AM' | 'PM'): number {
  if (amPm === 'AM') return hour12 === 12 ? 0 : hour12;
  return hour12 === 12 ? 12 : hour12 + 12;
}

function getHoursInBed(
  bedHour: string,
  bedAmPm: 'AM' | 'PM',
  wakeHour: string,
  wakeAmPm: 'AM' | 'PM'
): number | null {
  if (!bedHour || !wakeHour) return null;
  const bed24 = toHour24(parseInt(bedHour, 10), bedAmPm);
  const wake24 = toHour24(parseInt(wakeHour, 10), wakeAmPm);
  let diff = wake24 - bed24;
  if (diff <= 0) diff += 24;
  return diff;
}

export default function ScreeningSleep({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { screening, loading } = useScreening(id);

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [bedHour, setBedHour] = useState('');
  const [bedAmPm, setBedAmPm] = useState<'AM' | 'PM'>('PM');
  const [wakeHour, setWakeHour] = useState('');
  const [wakeAmPm, setWakeAmPm] = useState<'AM' | 'PM'>('AM');
  const [latency, setLatency] = useState<number | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [waking, setWaking] = useState<number | null>(null);
  const [quality, setQuality] = useState<number | null>(null);

  const [stepError, setStepError] = useState('');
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

  const timeInBed = getHoursInBed(bedHour, bedAmPm, wakeHour, wakeAmPm);

  const handleNext = async () => {
    if (saving) return;
    setStepError('');

    if (step === 0) {
      if (!bedHour || !wakeHour) {
        setStepError('Please select both your usual bedtime and wake-up time.');
        return;
      }
      setStep(1);
      return;
    }

    if (step === 1) {
      if (latency === null || duration === null) {
        setStepError('Please select how long it takes to fall asleep and your sleep hours.');
        return;
      }
      setStep(2);
      return;
    }

    if (waking === null || quality === null) {
      setStepError('Please answer both questions before saving.');
      return;
    }
    if (!bedHour || !wakeHour) {
      setStep(0);
      return;
    }
    if (latency === null || duration === null) {
      setStep(1);
      return;
    }

    const answers: SleepAnswers = {
      bedHour: parseInt(bedHour, 10),
      bedMinute: 0,
      bedAmPm,
      wakeHour: parseInt(wakeHour, 10),
      wakeMinute: 0,
      wakeAmPm,
      latency,
      duration,
      waking,
      quality,
    };
    const res = calculateSleepScore(answers);
    const cat = classifySleep(res.globalScore);

    setSaving(true);
    try {
      await patchScreening(id, {
        sleepScore: res.globalScore,
        sleepCategory: cat,
        sleepAnswers: {
          ...answers,
          timeInBedHrs: timeInBed,
          components: res.components,
        },
      });
      router.push(`/screening/${id}/sleep/completed`);
    } catch {
      setSaving(false);
      setStepError('Could not save your responses. Please try again.');
    }
  };

  const handleBack = () => {
    if (saving) return;
    setStepError('');
    if (step === 0) {
      router.push(`/screening/${id}`);
    } else {
      setStep((s) => (s - 1) as 0 | 1 | 2);
    }
  };

  const pct = ((step + 1) / 3) * 100;

  return (
    <div className="form-wrapper">
      <div className="form-container">
        <div className="assess-top">
          <div className="assess-meta-row">
            <span>🌙 <strong>Sleep Quality</strong> · Step 1 of 2</span>
            <span>Part {step + 1} of 3</span>
          </div>
          <div className="assess-sub-bar">
            <div className="assess-sub-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div key={step} className="assess-step-card">
          {step === 0 && (
            <>
              <div className="assess-q-block">
                <div className="assess-q-title">When do you usually go to bed?</div>
                <div className="assess-q-hint">Choose an hour (12–1) and AM / PM.</div>
                <div className="assess-time-row">
                  <select
                    aria-label="Bedtime hour"
                    className="assess-hour-select"
                    value={bedHour}
                    onChange={(e) => { setBedHour(e.target.value); setStepError(''); }}
                  >
                    <option value="">Select hour</option>
                    {BED_HOUR_OPTIONS.map((h) => (
                      <option key={h} value={String(h)}>{h}:00</option>
                    ))}
                  </select>
                  <div className="assess-ampm-toggle" role="group" aria-label="Bedtime AM or PM">
                    {(['AM', 'PM'] as const).map((period) => (
                      <button
                        key={period}
                        type="button"
                        className={`assess-ampm-btn ${bedAmPm === period ? 'active' : ''}`}
                        onClick={() => { setBedAmPm(period); setStepError(''); }}
                        aria-pressed={bedAmPm === period}
                      >
                        {period}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="assess-q-block">
                <div className="assess-q-title">When do you usually wake up?</div>
                <div className="assess-q-hint">Choose an hour (1–12) and AM / PM.</div>
                <div className="assess-time-row">
                  <select
                    aria-label="Wake-up hour"
                    className="assess-hour-select"
                    value={wakeHour}
                    onChange={(e) => { setWakeHour(e.target.value); setStepError(''); }}
                  >
                    <option value="">Select hour</option>
                    {HOUR_OPTIONS.map((h) => (
                      <option key={h} value={String(h)}>{h}:00</option>
                    ))}
                  </select>
                  <div className="assess-ampm-toggle" role="group" aria-label="Wake-up AM or PM">
                    {(['AM', 'PM'] as const).map((period) => (
                      <button
                        key={period}
                        type="button"
                        className={`assess-ampm-btn ${wakeAmPm === period ? 'active' : ''}`}
                        onClick={() => { setWakeAmPm(period); setStepError(''); }}
                        aria-pressed={wakeAmPm === period}
                      >
                        {period}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {timeInBed !== null && (
                <div className="assess-info-pill">
                  <span>🛏 Time in bed: ~{timeInBed} hrs</span>
                </div>
              )}
            </>
          )}

          {step === 1 && (
            <>
              <div className="assess-q-block">
                <div className="assess-q-title">How long does it take to fall asleep?</div>
                <div className="assess-q-hint">Usually on a normal night.</div>
                <div className="assess-chip-grid cols-2">
                  {LATENCY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`assess-chip ${latency === opt.value ? 'selected' : ''}`}
                      onClick={() => { setLatency(opt.value); setStepError(''); }}
                    >
                      <span>{opt.label}</span>
                      <span className="assess-chip-sub">{opt.sub}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="assess-q-block">
                <div className="assess-q-title">Actual hours of sleep per night?</div>
                <div className="assess-q-hint">
                  {timeInBed !== null
                    ? `Not counting time awake in bed (you spend ~${timeInBed} hrs in bed).`
                    : 'Not counting time spent lying awake.'}
                </div>
                <div className="assess-chip-grid cols-2">
                  {DURATION_PRESETS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`assess-chip ${duration === opt.value ? 'selected' : ''}`}
                      onClick={() => { setDuration(opt.value); setStepError(''); }}
                    >
                      <span>{opt.label}</span>
                      <span className="assess-chip-sub">{opt.sub}</span>
                    </button>
                  ))}
                </div>
                {timeInBed !== null && duration !== null && duration > timeInBed && (
                  <div className="assess-info-pill warn" style={{ marginTop: 10 }}>
                    That&apos;s more than your ~{timeInBed} hrs in bed — double-check if needed.
                  </div>
                )}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="assess-q-block">
                <div className="assess-q-title">How often do you wake up at night or too early?</div>
                <div className="assess-q-hint">Over the past month.</div>
                <div className="assess-option-list">
                  {WAKING_OPTIONS.map((opt) => {
                    const selected = waking === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        className={`assess-option-card ${selected ? 'selected' : ''}`}
                        onClick={() => { setWaking(opt.value); setStepError(''); }}
                      >
                        <span>{opt.label}</span>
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

              <div className="assess-q-block">
                <div className="assess-q-title">Overall, how would you rate your sleep?</div>
                <div className="assess-q-hint">Pick what best describes most nights.</div>
                <div className="assess-chip-grid cols-2">
                  {QUALITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`assess-chip ${quality === opt.value ? 'selected' : ''}`}
                      style={{ minHeight: 62 }}
                      onClick={() => { setQuality(opt.value); setStepError(''); }}
                    >
                      <span className="assess-chip-emoji">{opt.emoji}</span>
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {stepError && <div className="assess-inline-error">{stepError}</div>}

        <div className="btn-row" style={{ marginTop: 22 }}>
          <button type="button" className="btn btn-back" onClick={handleBack} disabled={saving}>← Back</button>
          <button
            type="button"
            className={step === 2 ? 'btn btn-submit' : 'btn btn-next'}
            onClick={handleNext}
            disabled={saving}
          >
            {saving ? 'Saving...' : step === 2 ? 'Save & Continue →' : 'Next →'}
          </button>
        </div>
      </div>
      <Footer />
    </div>
  );
}
