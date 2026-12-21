'use client';

import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import Footer from '@/components/Footer';
import { classifyBP, classifyBMI, calculateBRI } from '@/lib/classification';
import { Category } from '@/lib/types';
import { hasMeasurements, getBpPlan, getBmiPlan, getBriPlan, getAllPlans, ParameterPlan } from '@/lib/gym-services';

interface Member {
  id: string;
  screeningId: string;
  name: string;
  age: number;
  gender: string;
  whatsappNumber: string;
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
  const [plan, setPlan] = useState<Member | null>(null);
  const [bpSys, setBpSys] = useState('');
  const [bpDia, setBpDia] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [waist, setWaist] = useState('');
  const [saving, setSaving] = useState(false);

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

  const openMeasure = (m: Member) => {
    setMeasure(m);
    setBpSys(m.bpSystolic?.toString() || '');
    setBpDia(m.bpDiastolic?.toString() || '');
    setHeight(m.heightCm?.toString() || '');
    setWeight(m.weightKg?.toString() || '');
    setWaist(m.waistCm?.toString() || '');
  };

  const handleSave = async () => {
    if (!measure) return;
    const sys = parseInt(bpSys);
    const dia = parseInt(bpDia);
    const h = parseFloat(height);
    const w = parseFloat(weight);
    const wc = parseFloat(waist);

    if (!sys || !dia || !h || !w || !wc) {
      alert('Please fill all fields');
      return;
    }

    setSaving(true);
    const bmi = classifyBMI(h, w);
    const bri = calculateBRI(wc, h);

    try {
      // Measurements only: no status change, no WhatsApp link
      const res = await fetch(`/api/screening/${measure.screeningId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bpSystolic: sys,
          bpDiastolic: dia,
          bpCategory: classifyBP(sys, dia),
          heightCm: h,
          weightKg: w,
          bmiValue: bmi.value,
          bmiCategory: bmi.category,
          waistCm: wc,
          briValue: bri.value,
          briCategory: bri.category,
        }),
      });
      if (!res.ok) throw new Error('save failed');

      const saved = { ...measure, bpSystolic: sys, bpDiastolic: dia, bpCategory: classifyBP(sys, dia),
        heightCm: h, weightKg: w, bmiValue: bmi.value, bmiCategory: bmi.category,
        waistCm: wc, briValue: bri.value, briCategory: bri.category };
      setMeasure(null);
      fetchMembers();
      setPlan(saved); // show the recommended services right away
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
      <div className="form-container" style={{ maxWidth: 1600, padding: '40px 44px', minHeight: '75vh' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ fontSize: 30, fontWeight: 700, color: '#0f172a', marginBottom: 2 }}>GYM Dashboard</h1>
            <p style={{ fontSize: 15, color: '#64748b' }}>Welcome, {session.user?.name}</p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ padding: '4px 12px', borderRadius: 20, fontSize: 13, fontWeight: 600, background: '#dbeafe', color: '#2563eb' }}>GYM</span>
            <button
              className="btn btn-back"
              style={{ padding: '8px 16px', fontSize: 14 }}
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
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 20 }}>
          {([
            { key: 'PENDING', label: 'Pending Measurements', color: '#ca8a04' },
            { key: 'MEASURED', label: 'Measured', color: '#16a34a' },
            { key: 'ALL', label: 'Total', color: '#0f172a' },
          ] as const).map(({ key, label: l, color }) => (
            <div key={key} onClick={() => setFilter(key)} style={{
              padding: '22px 8px', borderRadius: 12, cursor: 'pointer', textAlign: 'center',
              border: filter === key ? `2px solid ${color}` : '1px solid #e2e8f0',
              background: filter === key ? `${color}11` : '#fff',
            }}>
              <div style={{ fontSize: 36, fontWeight: 700, color }}>{counts[key]}</div>
              <div style={{ fontSize: 13, color: '#94a3b8' }}>{l}</div>
            </div>
          ))}
        </div>

        <input type="text" className="text-input" placeholder="Search by name, WhatsApp, or Screening ID..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ marginBottom: 16 }} />

        {/* Table */}
        <div style={{ overflowX: 'auto' }}>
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
                            {c.plan && (
                              <span style={{ fontSize: 11, padding: '3px 10px', borderRadius: 12, background: '#eff6ff', color: '#1d4ed8', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                {c.plan.icon} {c.plan.short}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span style={{ fontSize: 11, color: '#cbd5e1' }}>—</span>
                        )}
                      </td>
                    ))}
                    <td style={{ padding: '16px 8px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: 3, justifyContent: 'center', flexWrap: 'wrap' }}>
                        <button onClick={() => openMeasure(m)} style={{ padding: '8px 16px', borderRadius: 8, fontSize: 11, fontWeight: 600, background: '#35AEF4', color: '#fff', border: 'none', cursor: 'pointer' }}>
                          {measured ? 'Edit' : 'Measure'}
                        </button>
                        {measured && (
                          <button onClick={() => setPlan(m)} style={{ padding: '8px 16px', borderRadius: 8, fontSize: 11, fontWeight: 600, background: '#8b5cf6', color: '#fff', border: 'none', cursor: 'pointer' }}>
                            Services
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

        {/* Measure Modal */}
        {measure && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 16 }}
            onClick={(e) => { if (e.target === e.currentTarget) setMeasure(null); }}>
            <div style={{ background: '#fff', borderRadius: 16, padding: 28, maxWidth: 480, width: '100%', maxHeight: '90vh', overflow: 'auto' }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>Enter Measurements</h3>
              <p style={{ fontSize: 15, color: '#64748b', marginBottom: 20 }}>{measure.name} ({measure.screeningId})</p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={label}>BP Systolic (mmHg)</label>
                  <input type="number" className="text-input" placeholder="e.g. 120" value={bpSys} onChange={(e) => setBpSys(e.target.value)} style={{ fontSize: 14 }} />
                </div>
                <div>
                  <label style={label}>BP Diastolic (mmHg)</label>
                  <input type="number" className="text-input" placeholder="e.g. 80" value={bpDia} onChange={(e) => setBpDia(e.target.value)} style={{ fontSize: 14 }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={label}>Height (cm)</label>
                  <input type="number" className="text-input" placeholder="e.g. 175" value={height} onChange={(e) => setHeight(e.target.value)} style={{ fontSize: 14 }} />
                </div>
                <div>
                  <label style={label}>Weight (kg)</label>
                  <input type="number" className="text-input" placeholder="e.g. 70" value={weight} onChange={(e) => setWeight(e.target.value)} style={{ fontSize: 14 }} />
                </div>
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={label}>Waist Circumference (cm)</label>
                <input type="number" className="text-input" placeholder="e.g. 85" value={waist} onChange={(e) => setWaist(e.target.value)} style={{ fontSize: 14 }} />
              </div>

              {bpSys && bpDia && height && weight && waist && (
                <div style={{ background: '#f8fafc', borderRadius: 10, padding: 12, marginBottom: 16, fontSize: 14 }}>
                  <div style={{ fontWeight: 600, marginBottom: 6 }}>Preview:</div>
                  <div>BP: {classifyBP(parseInt(bpSys), parseInt(bpDia))}</div>
                  <div>BMI: {classifyBMI(parseFloat(height), parseFloat(weight)).value} → {classifyBMI(parseFloat(height), parseFloat(weight)).category}</div>
                  <div>BRI: {calculateBRI(parseFloat(waist), parseFloat(height)).value} → {calculateBRI(parseFloat(waist), parseFloat(height)).category}</div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-back" style={{ flex: 1 }} onClick={() => setMeasure(null)}>Cancel</button>
                <button className="btn btn-next" style={{ flex: 1 }} onClick={handleSave} disabled={saving}>
                  {saving ? 'Saving...' : 'Save Measurements'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Services Modal: detailed services per measurement */}
        {plan && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 16 }}
            onClick={(e) => { if (e.target === e.currentTarget) setPlan(null); }}>
            <div style={{ background: '#fff', borderRadius: 16, padding: 28, maxWidth: 720, width: '100%', maxHeight: '90vh', overflow: 'auto' }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>Services for {plan.name}</h3>
              <p style={{ fontSize: 15, color: '#64748b', marginBottom: 16 }}>
                {plan.screeningId} · {plan.age} yrs · {plan.gender}
                {plan.heightCm ? ` · ${plan.heightCm} cm` : ''}{plan.weightKg ? ` · ${plan.weightKg} kg` : ''}{plan.waistCm ? ` · waist ${plan.waistCm} cm` : ''}
              </p>

              {getAllPlans(plan).flatMap((p) => p.precautions).length > 0 && (
                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '10px 14px', marginBottom: 16, fontSize: 14, color: '#92400e' }}>
                  <div style={{ fontWeight: 700, marginBottom: 4 }}>⚠️ Precautions</div>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {getAllPlans(plan).flatMap((p) => p.precautions.map((t) => <li key={`${p.parameter}-${t}`}>{t}</li>))}
                  </ul>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginBottom: 20 }}>
                {getAllPlans(plan).map((p) => {
                  const cat = p.parameter === 'BP' ? plan.bpCategory : p.parameter === 'BMI' ? plan.bmiCategory : plan.briCategory;
                  return (
                    <div key={p.parameter} style={{ border: '1px solid #e2e8f0', borderRadius: 14, overflow: 'hidden' }}>
                      <div style={{ background: '#f8fafc', padding: '12px 16px', borderBottom: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 18 }}>{p.icon}</span>
                          <span style={{ fontWeight: 700, fontSize: 14, color: '#0f172a' }}>{p.title}</span>
                          {cat && <span className={`param-badge ${cat}`} style={{ fontSize: 11, padding: '1px 6px' }}>{cat}</span>}
                        </div>
                        <div style={{ fontSize: 14, color: '#64748b', marginTop: 4 }}>{p.summary}</div>
                      </div>
                      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {p.services.map((s) => (
                          <div key={s.name} style={{ display: 'flex', gap: 12 }}>
                            <div style={{ fontSize: 24, lineHeight: 1.2 }}>{s.icon}</div>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: 700, fontSize: 15, color: '#0f172a' }}>{s.name}</div>
                              <div style={{ fontSize: 14, color: '#64748b', margin: '2px 0 6px' }}>{s.description}</div>
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                                <span style={{ fontSize: 12, padding: '2px 8px', borderRadius: 10, background: '#eff6ff', color: '#1d4ed8', fontWeight: 600 }}>📅 {s.frequency}</span>
                                <span style={{ fontSize: 12, padding: '2px 8px', borderRadius: 10, background: '#f0fdf4', color: '#15803d', fontWeight: 600 }}>⏱ {s.duration}</span>
                              </div>
                              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, color: '#475569' }}>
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
