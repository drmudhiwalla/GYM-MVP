'use client';

import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import Footer from '@/components/Footer';
import { classifyBP, classifyBMI, calculateBRI } from '@/lib/classification';
import { Category } from '@/lib/types';
import { hasMeasurements, hasBodyMeasurements, needsBp, getBpPlan, getBmiPlan, getBriPlan, getAllPlans, ParameterPlan } from '@/lib/gym-services';

interface Member {
  id: string;
  screeningId: string;
  name: string;
  age: number;
  gender: string;
  whatsappNumber: string;
  status?: string;
  bpSystolic: number | null;
  bpDiastolic: number | null;
  bpCategory: Category | null;
  heightCm: number | null;
  weightKg: number | null;
  bmiValue: number | null;
  bmiCategory: Category | null;
  waistCm: number | null;
  briValue: number | null;
  briCategory: Category | null;
  createdAt: string;
}

type Filter = 'PENDING' | 'MEASURED' | 'ALL';

export default function GymDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [members, setMembers] = useState<Member[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('PENDING');
  const [measure, setMeasure] = useState<Member | null>(null);
  const [measureMode, setMeasureMode] = useState<'body' | 'bp'>('body');
  const [plan, setPlan] = useState<Member | null>(null);
  const [bpSys, setBpSys] = useState('');
  const [bpDia, setBpDia] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [waist, setWaist] = useState('');
  const [saving, setSaving] = useState(false);
  const [resending, setResending] = useState<string | null>(null);

  const role = session?.user?.role;

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/gym/login');
    // Staff accounts use the staff dashboard
    if (status === 'authenticated' && role !== 'gym') router.push('/staff/dashboard');
  }, [status, role, router]);

  const fetchMembers = () => {
    fetch('/api/screening')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) setMembers(data.data as Member[]);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  };

  useEffect(() => { fetchMembers(); }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return members.filter((m) => {
      const matchSearch =
        m.name.toLowerCase().includes(q) ||
        m.whatsappNumber.includes(search) ||
        m.screeningId.toLowerCase().includes(q);
      const measured = hasMeasurements(m);
      const matchFilter = filter === 'ALL' || (filter === 'MEASURED' ? measured : !measured);
      return matchSearch && matchFilter;
    });
  }, [members, search, filter]);

  const openMeasure = (m: Member, mode: 'body' | 'bp' = 'body') => {
    setMeasure(m);
    setMeasureMode(mode);
    setBpSys(m.bpSystolic?.toString() || '');
    setBpDia(m.bpDiastolic?.toString() || '');
    setHeight(m.heightCm?.toString() || '');
    setWeight(m.weightKg?.toString() || '');
    setWaist(m.waistCm?.toString() || '');
  };

  const sendPart2WhatsApp = async (m: Pick<Member, 'name' | 'screeningId' | 'whatsappNumber'>) => {
    const part2Link = `${window.location.origin}/screening/${m.screeningId}`;
    const fallbackMessage = `Hi ${m.name}! Your gym health screening (ID: ${m.screeningId}) is ready for Part 2. Please complete the remaining assessments (Sleep, Stress & Medical History) here: ${part2Link}`;

    const waRes = await fetch('/api/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: m.whatsappNumber,
        templateName: 'gymmvp',
        variables: [m.name, m.screeningId, part2Link],
        fallbackMessage,
      }),
    });

    if (!waRes.ok) {
      throw new Error('WhatsApp request failed');
    }

    const data = await waRes.json();
    if (data.method === 'link') {
      try {
        await navigator.clipboard.writeText(data.link);
        alert('Saved! WhatsApp link copied to clipboard — paste it in WhatsApp to send.');
      } catch {
        window.open(data.link, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    alert(`Saved! Questionnaire link sent to ${m.whatsappNumber} on WhatsApp.`);
  };

  const handleResendLink = async (m: Member) => {
    setResending(m.screeningId);
    try {
      await sendPart2WhatsApp(m);
    } catch {
      alert('Failed to send WhatsApp link. Please try again.');
    }
    setResending(null);
  };

  const handleSave = async () => {
    if (!measure) return;
    const h = parseFloat(height);
    const w = parseFloat(weight);
    const wc = parseFloat(waist);
    const hasSys = bpSys.trim() !== '';
    const hasDia = bpDia.trim() !== '';

    if (!h || !w || !wc) {
      alert('Please fill Height, Weight, and Waist Circumference.');
      return;
    }

    if (hasSys !== hasDia) {
      alert('Please enter both BP Systolic and Diastolic, or leave both empty to add BP later.');
      return;
    }

    const sys = hasSys ? parseInt(bpSys) : null;
    const dia = hasDia ? parseInt(bpDia) : null;
    if ((hasSys && (!sys || sys <= 0)) || (hasDia && (!dia || dia <= 0))) {
      alert('Please enter valid Blood Pressure values.');
      return;
    }

    setSaving(true);
    const bmi = classifyBMI(h, w);
    const bri = calculateBRI(wc, h);
    const bpCat = sys && dia ? classifyBP(sys, dia) : null;
    const shouldSendLink = !measure.status || measure.status === 'REGISTERED';

    const payload: Record<string, unknown> = {
      heightCm: h,
      weightKg: w,
      bmiValue: bmi.value,
      bmiCategory: bmi.category,
      waistCm: wc,
      briValue: bri.value,
      briCategory: bri.category,
    };

    if (sys && dia && bpCat) {
      payload.bpSystolic = sys;
      payload.bpDiastolic = dia;
      payload.bpCategory = bpCat;
    }

    if (shouldSendLink) {
      payload.status = 'LINK_SENT';
    }

    try {
      const res = await fetch(`/api/screening/${measure.screeningId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('save failed');
      const result = await res.json();
      const updated = result.data as Member | undefined;

      if (shouldSendLink) {
        try {
          await sendPart2WhatsApp(measure);
        } catch {
          alert('Measurements saved, but could not send the WhatsApp link. You can tap "Resend" to try again.');
        }
      }

      const saved: Member = {
        ...measure,
        status: updated?.status ?? (shouldSendLink ? 'LINK_SENT' : measure.status),
        bpSystolic: sys ?? measure.bpSystolic,
        bpDiastolic: dia ?? measure.bpDiastolic,
        bpCategory: bpCat ?? measure.bpCategory,
        heightCm: h,
        weightKg: w,
        bmiValue: bmi.value,
        bmiCategory: bmi.category,
        waistCm: wc,
        briValue: bri.value,
        briCategory: bri.category,
      };
      setMeasure(null);
      fetchMembers();
      // Only show suggested services once all measurements (including BP) are recorded
      if (hasMeasurements(saved)) {
        setPlan(saved);
      }
    } catch {
      alert('Error saving measurements');
    }
    setSaving(false);
  };

  if (status === 'loading' || status === 'unauthenticated' || (status === 'authenticated' && role !== 'gym')) {
    return (
      <div className="form-wrapper">
        <div className="form-container" style={{ textAlign: 'center', padding: 60 }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>⏳</div>
          <p style={{ color: '#64748b' }}>Loading...</p>
        </div>
      </div>
    );
  }

  if (!session) return null;

  const counts = {
    PENDING: members.filter((m) => !hasMeasurements(m)).length,
    MEASURED: members.filter((m) => hasMeasurements(m)).length,
    ALL: members.length,
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  const label = { fontSize: 14, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 } as const;

  return (
    <div className="form-wrapper">
      <div className="form-container dash-container-wide">
        {/* Header */}
        <div className="dash-header">
          <div className="dash-header-text">
            <h1 className="dash-title dash-title-wide">GYM Dashboard</h1>
            <p className="dash-subtitle">Welcome, {session.user?.name}</p>
          </div>
          <div className="dash-header-actions">
            <button
              className="btn btn-back dash-logout-btn"
              onClick={async () => {
                await signOut({ redirect: false });
                router.replace('/gym/login');
              }}
            >
              Logout
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="dash-stats-3">
          {([
            { key: 'PENDING', label: 'Pending', color: '#ca8a04' },
            { key: 'MEASURED', label: 'Measured', color: '#16a34a' },
            { key: 'ALL', label: 'Total', color: '#0f172a' },
          ] as const).map(({ key, label: l, color }) => {
            const active = filter === key;
            return (
              <button
                type="button"
                key={key}
                onClick={() => setFilter(key)}
                className="dash-stat-card"
                style={{
                  border: active ? `1.5px solid ${color}` : '1px solid #e2e8f0',
                  background: active ? `${color}14` : '#fff',
                  fontFamily: 'inherit',
                }}
              >
                <span className="dash-stat-num" style={{ color }}>{counts[key]}</span>
                <span className="dash-stat-label" style={{ color: active ? color : '#64748b' }}>{l}</span>
              </button>
            );
          })}
        </div>

        <input
          type="text"
          className="text-input dash-search"
          placeholder="Search name, WhatsApp, or ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {/* Desktop Table */}
        <div className="desktop-only" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e2e8f0' }}>
                {['ID', 'Name', 'Age', 'Date', 'Height', 'Weight', 'Waist', 'BP', 'BMI', 'BRI', 'Actions'].map((h) => (
                  <th key={h} style={{ padding: '14px 8px', textAlign: 'center', color: '#64748b', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => {
                const measured = hasMeasurements(m);
                const bodyDone = hasBodyMeasurements(m);
                const bpWaiting = needsBp(m);
                const canResend = bodyDone && m.status !== 'COMPLETED';
                const cells: { value: string | null; cat: Category | null; plan: ParameterPlan | null }[] = [
                  { value: m.bpSystolic && m.bpDiastolic ? `${m.bpSystolic}/${m.bpDiastolic}` : null, cat: m.bpCategory, plan: getBpPlan(m) },
                  { value: m.bmiValue !== null ? String(m.bmiValue) : null, cat: m.bmiCategory, plan: getBmiPlan(m) },
                  { value: m.briValue !== null ? String(m.briValue) : null, cat: m.briCategory, plan: getBriPlan(m) },
                ];
                return (
                  <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '16px 8px', fontFamily: 'monospace', fontSize: 12, color: '#35AEF4', fontWeight: 600, textAlign: 'center' }}>{m.screeningId}</td>
                    <td style={{ padding: '16px 8px', fontWeight: 500, color: '#0f172a' }}>{m.name}</td>
                    <td style={{ padding: '16px 8px', textAlign: 'center', color: '#64748b' }}>{m.age}</td>
                    <td style={{ padding: '16px 8px', color: '#64748b', fontSize: 12 }}>{formatDate(m.createdAt)}</td>
                    {[m.heightCm !== null ? `${m.heightCm} cm` : null, m.weightKg !== null ? `${m.weightKg} kg` : null, m.waistCm !== null ? `${m.waistCm} cm` : null].map((v, i) => (
                      <td key={`raw-${i}`} style={{ padding: '16px 8px', textAlign: 'center', color: '#334155', fontSize: 14, whiteSpace: 'nowrap' }}>
                        {v ?? <span style={{ fontSize: 11, color: '#cbd5e1' }}>—</span>}
                      </td>
                    ))}
                    {cells.map((c, i) => (
                      <td key={i} style={{ padding: '16px 8px', textAlign: 'center', verticalAlign: 'top' }}>
                        {c.cat ? (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                            <span style={{ fontSize: 14, fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap' }}>{c.value}</span>
                            <span className={`param-badge ${c.cat}`} style={{ fontSize: 11, padding: '2px 8px' }}>{c.cat}</span>
                            {measured && c.plan && (
                              <span style={{ fontSize: 11, padding: '3px 10px', borderRadius: 12, background: '#eff6ff', color: '#1d4ed8', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                {c.plan.icon} {c.plan.short}
                              </span>
                            )}
                          </div>
                        ) : i === 0 && bpWaiting ? (
                          <span style={{ fontSize: 11, padding: '3px 8px', borderRadius: 12, background: '#fef9c3', color: '#a16207', fontWeight: 600, whiteSpace: 'nowrap' }}>BP Pending</span>
                        ) : (
                          <span style={{ fontSize: 11, color: '#cbd5e1' }}>—</span>
                        )}
                      </td>
                    ))}
                    <td style={{ padding: '16px 8px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: 4, justifyContent: 'center', flexWrap: 'wrap' }}>
                        <button
                          onClick={() => openMeasure(m, bpWaiting ? 'bp' : 'body')}
                          style={{ padding: '8px 14px', borderRadius: 8, fontSize: 11, fontWeight: 600, background: '#35AEF4', color: '#fff', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }}
                        >
                          {measured ? 'Edit' : bpWaiting ? 'Add BP' : 'Measure'}
                        </button>
                        {measured && (
                          <button onClick={() => setPlan(m)} style={{ padding: '8px 14px', borderRadius: 8, fontSize: 11, fontWeight: 600, background: '#8b5cf6', color: '#fff', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                            Services
                          </button>
                        )}
                        {canResend && (
                          <button
                            onClick={() => handleResendLink(m)}
                            disabled={resending === m.screeningId}
                            style={{ padding: '8px 12px', borderRadius: 8, fontSize: 11, fontWeight: 600, background: '#25D366', color: '#fff', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap', opacity: resending === m.screeningId ? 0.6 : 1 }}
                          >
                            {resending === m.screeningId ? '...' : 'Resend'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={11} style={{ padding: 24, textAlign: 'center', color: '#94a3b8' }}>{loaded ? 'No members found' : 'Loading...'}</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card List */}
        <div className="dash-card-list mobile-only">
          {filtered.map((m) => {
            const measured = hasMeasurements(m);
            const bodyDone = hasBodyMeasurements(m);
            const bpWaiting = needsBp(m);
            const canResend = bodyDone && m.status !== 'COMPLETED';
            const metrics: { name: string; value: string | null; cat: Category | null; plan: ParameterPlan | null }[] = [
              { name: 'BP', value: m.bpSystolic && m.bpDiastolic ? `${m.bpSystolic}/${m.bpDiastolic}` : null, cat: m.bpCategory, plan: getBpPlan(m) },
              { name: 'BMI', value: m.bmiValue !== null ? String(m.bmiValue) : null, cat: m.bmiCategory, plan: getBmiPlan(m) },
              { name: 'BRI', value: m.briValue !== null ? String(m.briValue) : null, cat: m.briCategory, plan: getBriPlan(m) },
            ];
            return (
              <div key={m.id} className="dash-member-card">
                <div className="dash-card-head">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="dash-card-name">{m.name}</div>
                    <div className="dash-card-meta">
                      {m.age} yrs · {formatDate(m.createdAt)}
                    </div>
                    <div className="dash-card-id">{m.screeningId}</div>
                  </div>
                  <span style={{
                    fontSize: 10, padding: '3px 9px', borderRadius: 12, fontWeight: 600, flexShrink: 0,
                    background: measured ? '#dcfce7' : bpWaiting ? '#e0f2fe' : '#fef9c3',
                    color: measured ? '#16a34a' : bpWaiting ? '#0369a1' : '#ca8a04',
                  }}>
                    {measured ? 'Measured' : bpWaiting ? 'BP Pending' : 'Pending'}
                  </span>
                </div>

                {bodyDone && (
                  <>
                    <div className="dash-raw-row">
                      <div className="dash-raw-pill">
                        <div className="dash-raw-label">Height</div>
                        <div className="dash-raw-val">{m.heightCm !== null ? `${m.heightCm} cm` : '—'}</div>
                      </div>
                      <div className="dash-raw-pill">
                        <div className="dash-raw-label">Weight</div>
                        <div className="dash-raw-val">{m.weightKg !== null ? `${m.weightKg} kg` : '—'}</div>
                      </div>
                      <div className="dash-raw-pill">
                        <div className="dash-raw-label">Waist</div>
                        <div className="dash-raw-val">{m.waistCm !== null ? `${m.waistCm} cm` : '—'}</div>
                      </div>
                    </div>

                    <div className="dash-metrics-grid">
                      {metrics.map((c) => (
                        <div key={c.name} className="dash-metric-box">
                          <span className="dash-metric-label">{c.name}</span>
                          <span className="dash-metric-val">{c.value ?? (c.name === 'BP' ? 'Pending' : '—')}</span>
                          {c.cat && (
                            <span className={`param-badge ${c.cat}`} style={{ fontSize: 9, padding: '1px 6px', minWidth: 0 }}>{c.cat}</span>
                          )}
                          {measured && c.plan && (
                            <span className="dash-plan-chip">{c.plan.icon} {c.plan.short}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}

                <div className="dash-card-actions">
                  <button
                    onClick={() => openMeasure(m, bpWaiting ? 'bp' : 'body')}
                    className="dash-action-btn"
                    style={{ background: '#35AEF4', color: '#fff' }}
                  >
                    {measured ? 'Edit' : bpWaiting ? 'Add BP' : 'Measure'}
                  </button>
                  {measured && (
                    <button
                      onClick={() => setPlan(m)}
                      className="dash-action-btn"
                      style={{ background: '#8b5cf6', color: '#fff' }}
                    >
                      Services
                    </button>
                  )}
                  {canResend && (
                    <button
                      onClick={() => handleResendLink(m)}
                      disabled={resending === m.screeningId}
                      className="dash-action-btn compact"
                      style={{ background: '#25D366', color: '#fff', padding: '8px 12px' }}
                    >
                      {resending === m.screeningId ? '...' : 'WA'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div style={{ padding: 28, textAlign: 'center', color: '#94a3b8', background: 'rgba(255,255,255,0.8)', borderRadius: 12 }}>
              {loaded ? 'No members found' : 'Loading...'}
            </div>
          )}
        </div>

        {/* Measure Modal */}
        {measure && (() => {
          const isFirstSend = !measure.status || measure.status === 'REGISTERED';
          const bodySection = (
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#0284c7', marginBottom: 8 }}>
                1. Body Measurements {measureMode === 'bp' ? '' : '(Required)'}
              </div>
              <div className="dash-modal-grid">
                <div>
                  <label style={label}>Height (cm)</label>
                  <input type="number" inputMode="decimal" className="text-input" placeholder="e.g. 175" value={height} onChange={(e) => setHeight(e.target.value)} />
                </div>
                <div>
                  <label style={label}>Weight (kg)</label>
                  <input type="number" inputMode="decimal" className="text-input" placeholder="e.g. 70" value={weight} onChange={(e) => setWeight(e.target.value)} />
                </div>
              </div>
              <div>
                <label style={label}>Waist Circumference (cm)</label>
                <input type="number" inputMode="decimal" className="text-input" placeholder="e.g. 85" value={waist} onChange={(e) => setWaist(e.target.value)} />
              </div>
            </div>
          );

          const bpSection = (
            <div style={{
              marginBottom: 14,
              padding: 12,
              borderRadius: 12,
              background: measureMode === 'bp' ? '#f0f9ff' : '#f8fafc',
              border: measureMode === 'bp' ? '1.5px solid #35AEF4' : '1px solid #e2e8f0',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: measureMode === 'bp' ? '#0284c7' : '#64748b' }}>
                  {measureMode === 'bp' ? 'Blood Pressure' : '2. Blood Pressure (Optional now)'}
                </span>
                {measureMode !== 'bp' && (
                  <span style={{ fontSize: 10, color: '#64748b', background: '#e2e8f0', padding: '1px 7px', borderRadius: 10, fontWeight: 600 }}>
                    Add later
                  </span>
                )}
              </div>
              <div className="dash-modal-grid" style={{ marginBottom: 0 }}>
                <div>
                  <label style={label}>BP Systolic (mmHg)</label>
                  <input type="number" inputMode="numeric" autoFocus={measureMode === 'bp'} className="text-input" placeholder="e.g. 120" value={bpSys} onChange={(e) => setBpSys(e.target.value)} />
                </div>
                <div>
                  <label style={label}>BP Diastolic (mmHg)</label>
                  <input type="number" inputMode="numeric" className="text-input" placeholder="e.g. 80" value={bpDia} onChange={(e) => setBpDia(e.target.value)} />
                </div>
              </div>
              {measureMode !== 'bp' && isFirstSend && (
                <p style={{ fontSize: 11.5, color: '#64748b', marginTop: 8, lineHeight: 1.4 }}>
                  Leave blank to send the WhatsApp link right away, then update BP once measured.
                </p>
              )}
            </div>
          );

          const hasBodyPreview = height && weight && waist && parseFloat(height) > 0 && parseFloat(weight) > 0 && parseFloat(waist) > 0;
          const hasBpPreview = bpSys && bpDia && parseInt(bpSys) > 0 && parseInt(bpDia) > 0;

          return (
            <div className="dash-modal-overlay"
              onClick={(e) => { if (e.target === e.currentTarget) setMeasure(null); }}>
              <div className="dash-modal-card">
                <h3 style={{ fontSize: 18, fontWeight: 700, color: '#0f172a', marginBottom: 2 }}>
                  {measureMode === 'bp' ? 'Add Blood Pressure' : 'Enter Measurements'}
                </h3>
                <p style={{ fontSize: 13.5, color: '#64748b', marginBottom: 16 }}>{measure.name} ({measure.screeningId})</p>

                {measureMode === 'bp' ? (
                  <>
                    {bpSection}
                    {bodySection}
                  </>
                ) : (
                  <>
                    {bodySection}
                    {bpSection}
                  </>
                )}

                {(hasBodyPreview || hasBpPreview) && (
                  <div style={{ background: '#f8fafc', borderRadius: 10, padding: 11, marginBottom: 14, fontSize: 13, border: '1px solid #e2e8f0' }}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>Preview:</div>
                    {hasBpPreview && <div>BP: {classifyBP(parseInt(bpSys), parseInt(bpDia))}</div>}
                    {hasBodyPreview && (
                      <>
                        <div>BMI: {classifyBMI(parseFloat(height), parseFloat(weight)).value} → {classifyBMI(parseFloat(height), parseFloat(weight)).category}</div>
                        <div>BRI: {calculateBRI(parseFloat(waist), parseFloat(height)).value} → {calculateBRI(parseFloat(waist), parseFloat(height)).category}</div>
                      </>
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-back" style={{ flex: '0 0 auto' }} onClick={() => setMeasure(null)}>Cancel</button>
                  <button className="btn btn-next" style={{ flex: 1 }} onClick={handleSave} disabled={saving}>
                    {saving
                      ? 'Saving...'
                      : isFirstSend
                        ? 'Save & Send Link'
                        : hasBpPreview && hasBodyPreview
                          ? 'Save & View Services'
                          : 'Save Measurements'}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Services Modal: detailed services per measurement */}
        {plan && (
          <div className="dash-modal-overlay"
            onClick={(e) => { if (e.target === e.currentTarget) setPlan(null); }}>
            <div className="dash-modal-card wide">
              <h3 style={{ fontSize: 18, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>Services for {plan.name}</h3>
              <p style={{ fontSize: 13, color: '#64748b', marginBottom: 14, lineHeight: 1.5 }}>
                {plan.screeningId} · {plan.age} yrs · {plan.gender}
                {plan.heightCm ? ` · ${plan.heightCm} cm` : ''}{plan.weightKg ? ` · ${plan.weightKg} kg` : ''}{plan.waistCm ? ` · waist ${plan.waistCm} cm` : ''}
              </p>

              {getAllPlans(plan).flatMap((p) => p.precautions).length > 0 && (
                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '10px 14px', marginBottom: 14, fontSize: 13, color: '#92400e' }}>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>⚠️ Precautions</div>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {getAllPlans(plan).flatMap((p) => p.precautions.map((t) => <li key={`${p.parameter}-${t}`}>{t}</li>))}
                  </ul>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 18 }}>
                {getAllPlans(plan).map((p) => {
                  const cat = p.parameter === 'BP' ? plan.bpCategory : p.parameter === 'BMI' ? plan.bmiCategory : plan.briCategory;
                  return (
                    <div key={p.parameter} style={{ border: '1px solid #e2e8f0', borderRadius: 14, overflow: 'hidden' }}>
                      <div style={{ background: '#f8fafc', padding: '12px 14px', borderBottom: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 18 }}>{p.icon}</span>
                          <span style={{ fontWeight: 700, fontSize: 14, color: '#0f172a' }}>{p.title}</span>
                          {cat && <span className={`param-badge ${cat}`} style={{ fontSize: 10, padding: '1px 6px', minWidth: 0 }}>{cat}</span>}
                        </div>
                        <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>{p.summary}</div>
                      </div>
                      <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {p.services.map((s) => (
                          <div key={s.name} style={{ display: 'flex', gap: 10 }}>
                            <div style={{ fontSize: 22, lineHeight: 1.2, flexShrink: 0 }}>{s.icon}</div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a' }}>{s.name}</div>
                              <div style={{ fontSize: 13, color: '#64748b', margin: '2px 0 6px', lineHeight: 1.45 }}>{s.description}</div>
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                                <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 10, background: '#eff6ff', color: '#1d4ed8', fontWeight: 600 }}>📅 {s.frequency}</span>
                                <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 10, background: '#f0fdf4', color: '#15803d', fontWeight: 600 }}>⏱ {s.duration}</span>
                              </div>
                              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: '#475569', lineHeight: 1.45 }}>
                                {s.includes.map((inc) => <li key={inc}>{inc}</li>)}
                              </ul>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button className="btn btn-back" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setPlan(null)}>Close</button>
            </div>
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
}
