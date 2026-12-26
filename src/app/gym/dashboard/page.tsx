'use client';

import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import ProfitCalculator from '@/components/ProfitCalculator';
import { classifyBP, classifyBMI, calculateBRI } from '@/lib/classification';
import { Category } from '@/lib/types';
import {
  hasMeasurements,
  hasBodyMeasurements,
  hasLifestyleReview,
  hasAllAssessments,
  needsBp,
  getBpPlan,
  getBmiPlan,
  getBriPlan,
  getSleepPlan,
  getStressPlan,
  getAllPlans,
  getServiceKey,
  getDefaultSelectedKeys,
  getRecommendedBundle,
  buildPlanWhatsAppText,
  ParameterPlan,
} from '@/lib/gym-services';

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
  sleepScore: number | null;
  sleepCategory: Category | null;
  stressScore: number | null;
  stressCategory: Category | null;
  finalCategory: Category | null;
  createdAt: string;
}

type Filter = 'PENDING' | 'MEASURED' | 'ALL';
type DashboardTab = 'ENQUIRIES' | 'CALCULATOR';
type ToastTone = 'success' | 'info' | 'error';

const AVATAR_TONES = [
  { bg: '#e0f2fe', color: '#0369a1' },
  { bg: '#dcfce7', color: '#15803d' },
  { bg: '#ede9fe', color: '#6d28d9' },
  { bg: '#fef3c7', color: '#b45309' },
  { bg: '#ffe4e6', color: '#be123c' },
  { bg: '#ccfbf1', color: '#0f766e' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getAvatarTone(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function getWhatsAppFollowUpUrl(m: Pick<Member, 'name' | 'whatsappNumber'>): string {
  const text = encodeURIComponent(
    `Hi ${m.name}, thanks for your gym enquiry! Reply here for membership plans or to book a visit.`
  );
  return `https://wa.me/${normalizePhone(m.whatsappNumber)}?text=${text}`;
}

function SignalBadge({ category }: { category: Category }) {
  return (
    <span className={`param-badge ${category} gym-signal-badge`}>
      <span className={`gym-signal-dot ${category}`} aria-hidden="true" />
      {category}
    </span>
  );
}

export default function GymDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [members, setMembers] = useState<Member[]>([]);
  const [gymSlug, setGymSlug] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<DashboardTab>('ENQUIRIES');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('PENDING');
  const [measure, setMeasure] = useState<Member | null>(null);
  const [measureMode, setMeasureMode] = useState<'body' | 'bp'>('body');
  const [plan, setPlan] = useState<Member | null>(null);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [bpSys, setBpSys] = useState('');
  const [bpDia, setBpDia] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [waist, setWaist] = useState('');
  const [saving, setSaving] = useState(false);
  const [resending, setResending] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(null);

  const role = session?.user?.role;

  const showToast = (message: string, tone: ToastTone = 'success') => {
    setToast({ message, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/gym/login');
    // Staff accounts use the staff dashboard
    if (status === 'authenticated' && role !== 'gym') router.push('/staff/dashboard');
  }, [status, role, router]);

  const fetchMembers = (isManual = false) => {
    if (isManual) setRefreshing(true);
    fetch('/api/screening')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) setMembers(data.data as Member[]);
        if (typeof data.gymSlug === 'string') setGymSlug(data.gymSlug);
      })
      .catch(() => {
        if (isManual) showToast('Could not refresh enquiries.', 'error');
      })
      .finally(() => {
        setLoaded(true);
        setRefreshing(false);
      });
  };

  useEffect(() => {
    let active = true;
    fetch('/api/screening')
      .then((res) => res.json())
      .then((data) => {
        if (active && data.success && data.data) setMembers(data.data as Member[]);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      const matchSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.whatsappNumber.includes(search.trim()) ||
        m.screeningId.toLowerCase().includes(q);
      const measured = hasMeasurements(m);
      const matchFilter = filter === 'ALL' || (filter === 'MEASURED' ? measured : !measured);
      return matchSearch && matchFilter;
    });
  }, [members, search, filter]);

  const counts = useMemo(() => ({
    PENDING: members.filter((m) => !hasMeasurements(m)).length,
    MEASURED: members.filter((m) => hasMeasurements(m)).length,
    ALL: members.length,
  }), [members]);

  const [monthCutoff] = useState(() => Date.now() - 30 * 24 * 60 * 60 * 1000);

  const monthlyEnquiries = useMemo(() => {
    return members.filter((m) => {
      const ts = new Date(m.createdAt).getTime();
      return !Number.isNaN(ts) && ts >= monthCutoff;
    }).length;
  }, [members, monthCutoff]);

  const openMeasure = (m: Member, mode: 'body' | 'bp' = 'body') => {
    setMeasure(m);
    setMeasureMode(mode);
    setBpSys('');
    setBpDia('');
    setHeight('');
    setWeight('');
    setWaist('');
  };

  const openPlan = (m: Member) => {
    setPlan(m);
    setSelectedServices(getDefaultSelectedKeys(getAllPlans(m)));
  };

  const toggleServiceKey = (key: string) => {
    setSelectedServices((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleCopyRegLink = async () => {
    const url = gymSlug
      ? `${window.location.origin}/?gym=${encodeURIComponent(gymSlug)}`
      : `${window.location.origin}/`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Enquiry form link copied! Share with walk-ins.', 'success');
    } catch {
      showToast(`Enquiry form: ${url}`, 'info');
    }
  };

  const sendPart2WhatsApp = async (
    m: Pick<Member, 'name' | 'screeningId' | 'whatsappNumber'>,
    isResend = false
  ) => {
    const part2Link = `${window.location.origin}/screening/${m.screeningId}`;
    const fallbackMessage = `Hi ${m.name}! Your gym health screening (ID: ${m.screeningId}) is ready. Please complete your quick Sleep & Stress assessments here: ${part2Link}`;

    const waRes = await fetch('/api/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: m.whatsappNumber,
        screeningId: m.screeningId,
        messageType: isResend ? 'assessment_resend' : 'assessment_link',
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
        showToast('Saved! WhatsApp link copied to clipboard.', 'info');
      } catch {
        window.open(data.link, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    showToast(`Questionnaire link sent to ${m.whatsappNumber}.`, 'success');
  };

  const handleResendLink = async (m: Member) => {
    setResending(m.screeningId);
    try {
      await sendPart2WhatsApp(m, true);
    } catch {
      showToast('Failed to send WhatsApp link. Try again.', 'error');
    }
    setResending(null);
  };

  const handleSave = async () => {
    if (!measure) return;
    const hasHeight = height.trim() !== '';
    const hasWeight = weight.trim() !== '';
    const hasWaist = waist.trim() !== '';
    const hasAnyBody = hasHeight || hasWeight || hasWaist;
    const hasAllBody = hasHeight && hasWeight && hasWaist;
    const bodyAlreadySaved = hasBodyMeasurements(measure);
    const hasSys = bpSys.trim() !== '';
    const hasDia = bpDia.trim() !== '';
    const hasBothBp = hasSys && hasDia;

    if (!bodyAlreadySaved && !hasAllBody) {
      showToast('Fill Height, Weight, and Waist Circumference.', 'error');
      return;
    }

    if (hasAnyBody && !hasAllBody) {
      showToast('Enter Height, Weight & Waist together, or leave all 3 blank.', 'error');
      return;
    }

    if (hasSys !== hasDia) {
      showToast('Enter both BP Systolic & Diastolic, or leave both blank.', 'error');
      return;
    }

    if (!hasAllBody && !hasBothBp) {
      showToast('Enter at least one measurement to update.', 'error');
      return;
    }

    const h = hasAllBody ? parseFloat(height) : null;
    const w = hasAllBody ? parseFloat(weight) : null;
    const wc = hasAllBody ? parseFloat(waist) : null;
    if (hasAllBody && (!h || h <= 0 || !w || w <= 0 || !wc || wc <= 0)) {
      showToast('Enter valid Height, Weight, and Waist values.', 'error');
      return;
    }

    const sys = hasBothBp ? parseInt(bpSys) : null;
    const dia = hasBothBp ? parseInt(bpDia) : null;
    if (hasBothBp && (!sys || sys <= 0 || !dia || dia <= 0)) {
      showToast('Enter valid Blood Pressure values.', 'error');
      return;
    }

    setSaving(true);
    const bmi = h && w ? classifyBMI(h, w) : null;
    const bri = wc && h ? calculateBRI(wc, h) : null;
    const bpCat = sys && dia ? classifyBP(sys, dia) : null;
    const shouldSendLink = !measure.status || measure.status === 'REGISTERED';

    const payload: Record<string, unknown> = {};

    if (h && w && wc && bmi && bri) {
      payload.heightCm = h;
      payload.weightKg = w;
      payload.bmiValue = bmi.value;
      payload.bmiCategory = bmi.category;
      payload.waistCm = wc;
      payload.briValue = bri.value;
      payload.briCategory = bri.category;
    }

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
          showToast('Saved! Could not send WhatsApp link — tap Resend.', 'info');
        }
      } else {
        showToast('Measurements updated.', 'success');
      }

      const saved: Member = {
        ...measure,
        status: updated?.status ?? (shouldSendLink ? 'LINK_SENT' : measure.status),
        bpSystolic: sys ?? measure.bpSystolic,
        bpDiastolic: dia ?? measure.bpDiastolic,
        bpCategory: bpCat ?? measure.bpCategory,
        heightCm: h ?? measure.heightCm,
        weightKg: w ?? measure.weightKg,
        bmiValue: bmi?.value ?? measure.bmiValue,
        bmiCategory: bmi?.category ?? measure.bmiCategory,
        waistCm: wc ?? measure.waistCm,
        briValue: bri?.value ?? measure.briValue,
        briCategory: bri?.category ?? measure.briCategory,
      };
      setMeasure(null);
      fetchMembers();
      if (hasMeasurements(saved) || hasLifestyleReview(saved)) {
        openPlan(saved);
      }
    } catch {
      showToast('Error saving measurements.', 'error');
    }
    setSaving(false);
  };

  if (status === 'loading' || status === 'unauthenticated' || (status === 'authenticated' && role !== 'gym')) {
    return (
      <div className="gym-dash-page">
        <div className="gym-dash-wrapper">
          <div className="gym-app-shell">
            <div className="gym-skeleton-stack">
              <div className="gym-skeleton-bar h-lg" />
              <div className="gym-skeleton-grid">
                <div className="gym-skeleton-bar h-md" />
                <div className="gym-skeleton-bar h-md" />
                <div className="gym-skeleton-bar h-md" />
              </div>
              <div className="gym-skeleton-bar h-card" />
              <div className="gym-skeleton-bar h-card" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!session) return null;

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  const formatShortDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

  return (
    <div className="gym-dash-page">
      {toast && (
        <div className={`gym-toast ${toast.tone}`} role="status" aria-live="polite">
          <span className="gym-toast-dot" aria-hidden="true" />
          <span>{toast.message}</span>
        </div>
      )}

      <div className="gym-dash-wrapper">
        <div className="gym-app-shell">
          {/* App Header */}
          <header className="gym-app-header">
            <div className="gym-brand-row">
              <div className="gym-header-icon">
                <img src="/dumbbell-icon.jpg" alt="" width={40} height={40} />
              </div>
              <div className="gym-header-copy">
                <div className="gym-header-kicker">Partner Portal</div>
                <h1 className="gym-header-title">
                  {session.user?.name === 'Demo Gym' || !session.user?.name ? 'Apex Gym' : session.user.name}
                </h1>
              </div>
            </div>

            <div className="gym-header-btns">
              <button
                type="button"
                className="gym-icon-btn desktop-only-btn"
                onClick={handleCopyRegLink}
                title="Copy enquiry registration form link to share with walk-ins"
                aria-label="Copy enquiry form link"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
                <span className="desktop-label">Copy Enquiry Link</span>
              </button>
              <button
                type="button"
                className={`gym-icon-btn ${refreshing ? 'spinning' : ''}`}
                onClick={() => fetchMembers(true)}
                title="Refresh enquiries"
                aria-label="Refresh enquiries"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="23 4 23 10 17 10" />
                  <polyline points="1 20 1 14 7 14" />
                  <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                </svg>
              </button>
              <button
                type="button"
                className="gym-icon-btn danger"
                onClick={async () => {
                  await signOut({ redirect: false });
                  router.replace('/gym/login');
                }}
                title="Logout"
                aria-label="Logout"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span className="desktop-label">Logout</span>
              </button>
            </div>
          </header>

          {/* Desktop / Tablet Top Segmented Switcher */}
          <div className="gym-tab-bar desktop-tabs" role="tablist" aria-label="Dashboard sections">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ENQUIRIES'}
              className={`gym-tab-btn ${activeTab === 'ENQUIRIES' ? 'active' : ''}`}
              onClick={() => setActiveTab('ENQUIRIES')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <span>Enquiries</span>
              <span className="gym-tab-count">{counts.ALL}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'CALCULATOR'}
              className={`gym-tab-btn ${activeTab === 'CALCULATOR' ? 'active' : ''}`}
              onClick={() => setActiveTab('CALCULATOR')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 3h12" />
                <path d="M6 8h12" />
                <path d="m6 13 8.5 8" />
                <path d="M6 13h3" />
                <path d="M9 13c6.667 0 6.667-10 0-10" />
              </svg>
              <span>Profit Calculator</span>
            </button>
          </div>

          {activeTab === 'CALCULATOR' ? (
            <ProfitCalculator monthlyEnquiries={monthlyEnquiries} />
          ) : (
            <>
              {/* KPI Filter Strip */}
              <div className="gym-kpi-grid">
                {([
                  { key: 'PENDING', label: 'Pending', tone: 'amber' },
                  { key: 'MEASURED', label: 'Measured', tone: 'green' },
                  { key: 'ALL', label: 'Total Leads', tone: 'sky' },
                ] as const).map(({ key, label, tone }) => {
                  const active = filter === key;
                  return (
                    <button
                      type="button"
                      key={key}
                      onClick={() => setFilter(key)}
                      className={`gym-kpi-card tone-${tone} ${active ? 'active' : ''}`}
                    >
                      <span className="gym-kpi-top">
                        <span className={`gym-kpi-dot tone-${tone}`} aria-hidden="true" />
                        <span className="gym-kpi-label">{label}</span>
                      </span>
                      <span className="gym-kpi-num">{counts[key]}</span>
                    </button>
                  );
                })}
              </div>

              {/* Search Bar */}
              <div className="gym-search-wrap">
                <svg className="gym-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="search"
                  className="gym-search-input"
                  placeholder="Search name or phone..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    className="gym-search-clear"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                  >
                    ×
                  </button>
                )}
              </div>

              <div className="gym-list-meta">
                <span>
                  Showing <strong>{filtered.length}</strong>{' '}
                  {filter === 'ALL' ? 'enquiries' : filter === 'PENDING' ? 'pending' : 'measured'}
                </span>
                {(search || filter !== 'ALL') && (
                  <button
                    type="button"
                    className="gym-reset-link"
                    onClick={() => { setSearch(''); setFilter('ALL'); }}
                  >
                    Show all
                  </button>
                )}
              </div>

              {/* Desktop Table */}
              <div className="desktop-only gym-table-wrap">
                <table className="gym-table">
                  <colgroup>
                    <col className="gym-col-member" />
                    <col className="gym-col-date" />
                    <col className="gym-col-metric" />
                    <col className="gym-col-metric" />
                    <col className="gym-col-metric" />
                    <col className="gym-col-metric" />
                    <col className="gym-col-metric" />
                    <col className="gym-col-actions" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Date / Body</th>
                      <th>BP</th>
                      <th>BMI</th>
                      <th>BRI</th>
                      <th>Sleep</th>
                      <th>Stress</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((m) => {
                      const measured = hasMeasurements(m);
                      const bodyDone = hasBodyMeasurements(m);
                      const lifestyleDone = hasLifestyleReview(m);
                      const canOpenPlan = measured || lifestyleDone;
                      const bpWaiting = needsBp(m);
                      const canResend = bodyDone && !(m.sleepCategory && m.stressCategory);
                      const avatar = getAvatarTone(m.name);
                      const vitalCells: { cat: Category | null; plan: ParameterPlan | null }[] = [
                        { cat: m.bpCategory, plan: getBpPlan(m) },
                        { cat: m.bmiCategory, plan: getBmiPlan(m) },
                        { cat: m.briCategory, plan: getBriPlan(m) },
                      ];
                      const lifestyleCells: { cat: Category | null; plan: ParameterPlan | null }[] = [
                        { cat: m.sleepCategory, plan: getSleepPlan(m) },
                        { cat: m.stressCategory, plan: getStressPlan(m) },
                      ];
                      return (
                        <tr key={m.id}>
                          <td>
                            <div className="gym-td-member">
                              <span className="gym-avatar sm" style={{ background: avatar.bg, color: avatar.color }}>
                                {getInitials(m.name)}
                              </span>
                              <div className="gym-td-info">
                                <div className="gym-td-name">{m.name}</div>
                                <div className="gym-td-sub">
                                  <span>{m.age} yrs · {m.gender}</span>
                                  <a
                                    href={getWhatsAppFollowUpUrl(m)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="gym-inline-wa"
                                    aria-label={`Follow up with ${m.name} on WhatsApp`}
                                  >
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                                    </svg>
                                    WhatsApp Follow-up
                                  </a>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="gym-td-body">
                            <div className="gym-date-body-stack">
                              <span className="gym-td-muted">{formatDate(m.createdAt)}</span>
                              {bodyDone ? (
                                <span className="gym-status-pill done">
                                  <span className="gym-status-dot" aria-hidden="true" />
                                  Recorded
                                </span>
                              ) : (
                                <span className="gym-dash-empty">—</span>
                              )}
                            </div>
                          </td>
                          {vitalCells.map((c, i) => (
                            <td key={`v-${i}`} className="gym-td-center">
                              {c.cat ? (
                                <div className="gym-vital-cell">
                                  <SignalBadge category={c.cat} />
                                  {c.plan && (
                                    <span className="gym-plan-pill">
                                      {c.plan.short}
                                    </span>
                                  )}
                                </div>
                              ) : i === 0 && bpWaiting ? (
                                <span className="gym-status-pill info">BP Pending</span>
                              ) : (
                                <span className="gym-dash-empty">—</span>
                              )}
                            </td>
                          ))}
                          {lifestyleCells.map((c, i) => (
                            <td key={`l-${i}`} className="gym-td-center">
                              {c.cat && c.plan ? (
                                <div className="gym-vital-cell">
                                  <SignalBadge category={c.cat} />
                                  <span className="gym-plan-pill">
                                    {c.plan.short}
                                  </span>
                                </div>
                              ) : bodyDone ? (
                                <span className="gym-status-pill waiting">Awaiting</span>
                              ) : (
                                <span className="gym-dash-empty">—</span>
                              )}
                            </td>
                          ))}
                          <td>
                            <div className="gym-table-actions">
                              <button
                                type="button"
                                className="gym-btn primary sm"
                                onClick={() => openMeasure(m, bpWaiting ? 'bp' : 'body')}
                              >
                                {measured ? 'Edit' : bpWaiting ? 'Add BP' : 'Measure'}
                              </button>
                              {canOpenPlan && (
                                <button
                                  type="button"
                                  className="gym-btn violet sm"
                                  onClick={() => openPlan(m)}
                                >
                                  {measured ? 'View Plan' : 'Review'}
                                </button>
                              )}
                              {canResend && (
                                <button
                                  type="button"
                                  className="gym-btn whatsapp sm"
                                  onClick={() => handleResendLink(m)}
                                  disabled={resending === m.screeningId}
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
                      <tr>
                        <td colSpan={8}>
                          <div className="gym-empty-state">
                            <div className="gym-empty-icon">
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                              </svg>
                            </div>
                            <div className="gym-empty-title">{loaded ? 'No enquiries match' : 'Loading enquiries...'}</div>
                            <div className="gym-empty-sub">
                              {loaded ? 'Try clearing your search or switching filters.' : 'Fetching the latest walk-ins.'}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile App-Style Member Cards */}
              <div className="dash-card-list mobile-only">
                {!loaded && (
                  <div className="gym-skeleton-stack">
                    <div className="gym-skeleton-bar h-card" />
                    <div className="gym-skeleton-bar h-card" />
                    <div className="gym-skeleton-bar h-card" />
                  </div>
                )}

                {loaded && filtered.map((m) => {
                  const measured = hasMeasurements(m);
                  const bodyDone = hasBodyMeasurements(m);
                  const lifestyleDone = hasLifestyleReview(m);
                  const allDone = hasAllAssessments(m);
                  const canOpenPlan = measured || lifestyleDone;
                  const bpWaiting = needsBp(m);
                  const canResend = bodyDone && !(m.sleepCategory && m.stressCategory);
                  const avatar = getAvatarTone(m.name);
                  const waDirect = getWhatsAppFollowUpUrl(m);
                  const metrics: { name: string; cat: Category | null; plan: ParameterPlan | null }[] = [
                    { name: 'BP', cat: m.bpCategory, plan: getBpPlan(m) },
                    { name: 'BMI', cat: m.bmiCategory, plan: getBmiPlan(m) },
                    { name: 'BRI', cat: m.briCategory, plan: getBriPlan(m) },
                  ];
                  const lifestyleMetrics: { name: string; cat: Category | null; plan: ParameterPlan | null }[] = [
                    { name: 'Sleep', cat: m.sleepCategory, plan: getSleepPlan(m) },
                    { name: 'Stress', cat: m.stressCategory, plan: getStressPlan(m) },
                  ];

                  return (
                    <article key={m.id} className="gym-member-card">
                      <div className="gym-mc-head">
                        <span className="gym-avatar" style={{ background: avatar.bg, color: avatar.color }}>
                          {getInitials(m.name)}
                        </span>
                        <div className="gym-mc-identity">
                          <h2 className="gym-mc-name" title={m.name}>{m.name}</h2>
                          <div className="gym-mc-meta">
                            <span>{formatShortDate(m.createdAt)}</span>
                            <span className={`gym-meta-status ${allDone || measured ? 'done' : bpWaiting ? 'info' : 'pending'}`}>
                              <span className="gym-status-dot" aria-hidden="true" />
                              {allDone ? 'Complete' : measured ? 'Measured' : bpWaiting ? 'BP Pending' : 'Pending'}
                            </span>
                          </div>
                        </div>
                        <a
                          href={waDirect}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="gym-wa-pill"
                          aria-label={`Follow up with ${m.name} on WhatsApp`}
                          title="WhatsApp Follow-up"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                          </svg>
                          <span>WhatsApp</span>
                        </a>
                      </div>

                      {(bodyDone || lifestyleDone) ? (
                        <div className="gym-stats-panel">
                          <div className="gym-vitals-strip">
                            {metrics.map((c) => (
                              <div key={c.name} className="gym-vital-box">
                                <span className="gym-mini-label">{c.name}</span>
                                {c.cat ? (
                                  <SignalBadge category={c.cat} />
                                ) : c.name === 'BP' && bpWaiting ? (
                                  <span className="gym-status-pill info">Pending</span>
                                ) : (
                                  <span className="gym-dash-empty">—</span>
                                )}
                                {c.plan && (
                                  <span className="gym-plan-chip">{c.plan.short}</span>
                                )}
                              </div>
                            ))}
                          </div>
                          <div className="gym-lifestyle-strip">
                            {lifestyleMetrics.map((c) => (
                              <div key={c.name} className="gym-lifestyle-box">
                                <span className="gym-mini-label">{c.name}</span>
                                {c.cat && c.plan ? (
                                  <>
                                    <SignalBadge category={c.cat} />
                                    <span className="gym-plan-chip">{c.plan.short}</span>
                                  </>
                                ) : (
                                  <span className="gym-status-pill waiting">Awaiting</span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="gym-pending-hint">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="12" cy="12" r="10" />
                            <polyline points="12 6 12 12 16 14" />
                          </svg>
                          Ready for quick height, weight &amp; waist check
                        </div>
                      )}

                      <div className="gym-mc-actions">
                        <button
                          type="button"
                          onClick={() => openMeasure(m, bpWaiting ? 'bp' : 'body')}
                          className="gym-btn primary"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                          </svg>
                          {measured ? 'Edit' : bpWaiting ? 'Add BP' : 'Measure'}
                        </button>
                        {canOpenPlan && (
                          <button
                            type="button"
                            onClick={() => openPlan(m)}
                            className="gym-btn violet"
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                            </svg>
                            {measured ? 'View Plan' : 'Review'}
                          </button>
                        )}
                        {canResend && (
                          <button
                            type="button"
                            onClick={() => handleResendLink(m)}
                            disabled={resending === m.screeningId}
                            className="gym-btn whatsapp icon-only"
                            aria-label={`Resend WhatsApp link to ${m.name}`}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <line x1="22" y1="2" x2="11" y2="13" />
                              <polygon points="22 2 15 22 11 13 2 9 22 2" />
                            </svg>
                            <span>{resending === m.screeningId ? '...' : 'Link'}</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}

                {loaded && filtered.length === 0 && (
                  <div className="gym-empty-state card">
                    <div className="gym-empty-icon">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      </svg>
                    </div>
                    <div className="gym-empty-title">No enquiries found</div>
                    <div className="gym-empty-sub">
                      {search || filter !== 'ALL'
                        ? 'Try a different filter or clear your search.'
                        : 'Share your enquiry link to start collecting walk-in leads.'}
                    </div>
                    {search || filter !== 'ALL' ? (
                      <button
                        type="button"
                        className="gym-btn secondary sm"
                        onClick={() => { setSearch(''); setFilter('ALL'); }}
                      >
                        Show all enquiries
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="gym-btn primary sm"
                        onClick={handleCopyRegLink}
                      >
                        Copy enquiry form link
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Measure Modal (Bottom Sheet on Mobile) */}
      {measure && (() => {
        const isFirstSend = !measure.status || measure.status === 'REGISTERED';
        const bodyAlreadySaved = hasBodyMeasurements(measure);
        const bpAlreadySaved = !!measure.bpCategory;
        const bodySection = (
          <div className="gym-sheet-section">
            <div className="gym-sheet-sec-head">
              <span className="gym-sheet-sec-title">1. Body Measurements</span>
              <span className="gym-sheet-tag req">{bodyAlreadySaved ? 'Saved' : 'Required'}</span>
            </div>
            <div className="gym-sheet-grid-2">
              <div>
                <label htmlFor="m-height" className="gym-field-label">Height</label>
                <div className="gym-unit-input">
                  <input id="m-height" type="number" inputMode="decimal" placeholder="175" value={height} onChange={(e) => setHeight(e.target.value)} />
                  <span>cm</span>
                </div>
              </div>
              <div>
                <label htmlFor="m-weight" className="gym-field-label">Weight</label>
                <div className="gym-unit-input">
                  <input id="m-weight" type="number" inputMode="decimal" placeholder="70" value={weight} onChange={(e) => setWeight(e.target.value)} />
                  <span>kg</span>
                </div>
              </div>
            </div>
            <div>
              <label htmlFor="m-waist" className="gym-field-label">Waist Circumference</label>
              <div className="gym-unit-input">
                <input id="m-waist" type="number" inputMode="decimal" placeholder="85" value={waist} onChange={(e) => setWaist(e.target.value)} />
                <span>cm</span>
              </div>
            </div>
            {bodyAlreadySaved && (
              <p className="gym-sheet-hint">
                Already recorded. Leave blank to keep, or enter all 3 to update.
              </p>
            )}
          </div>
        );

        const bpSection = (
          <div className={`gym-sheet-section ${measureMode === 'bp' ? 'highlight' : 'muted'}`}>
            <div className="gym-sheet-sec-head">
              <span className="gym-sheet-sec-title">
                {measureMode === 'bp' ? 'Blood Pressure' : '2. Blood Pressure'}
              </span>
              {bpAlreadySaved ? (
                <span className="gym-sheet-tag req">Saved</span>
              ) : measureMode !== 'bp' ? (
                <span className="gym-sheet-tag">Optional now</span>
              ) : null}
            </div>
            <div className="gym-sheet-grid-2">
              <div>
                <label htmlFor="m-sys" className="gym-field-label">Systolic</label>
                <div className="gym-unit-input">
                  <input id="m-sys" type="number" inputMode="numeric" autoFocus={measureMode === 'bp'} placeholder="120" value={bpSys} onChange={(e) => setBpSys(e.target.value)} />
                  <span>mmHg</span>
                </div>
              </div>
              <div>
                <label htmlFor="m-dia" className="gym-field-label">Diastolic</label>
                <div className="gym-unit-input">
                  <input id="m-dia" type="number" inputMode="numeric" placeholder="80" value={bpDia} onChange={(e) => setBpDia(e.target.value)} />
                  <span>mmHg</span>
                </div>
              </div>
            </div>
            {bpAlreadySaved ? (
              <p className="gym-sheet-hint">
                Already recorded. Leave blank to keep, or enter new values to update.
              </p>
            ) : measureMode !== 'bp' && isFirstSend ? (
              <p className="gym-sheet-hint">
                Leave blank to send the WhatsApp link immediately, then add BP later.
              </p>
            ) : null}
          </div>
        );

        const hVal = parseFloat(height);
        const wVal = parseFloat(weight);
        const wcVal = parseFloat(waist);
        const sysVal = parseInt(bpSys);
        const diaVal = parseInt(bpDia);
        const hasBodyPreview = hVal > 0 && wVal > 0 && wcVal > 0;
        const hasBpPreview = sysVal > 0 && diaVal > 0;
        const willHaveBody = hasBodyPreview || bodyAlreadySaved;
        const willHaveBp = hasBpPreview || bpAlreadySaved;

        return (
          <div
            className="dash-modal-overlay"
            onClick={(e) => { if (e.target === e.currentTarget) setMeasure(null); }}
          >
            <div className="dash-modal-card gym-sheet-card">
              <div className="gym-sheet-handle mobile-only" aria-hidden="true" />
              <div className="gym-sheet-header">
                <div className="gym-sheet-head-copy">
                  <h3>{measureMode === 'bp' ? 'Add Blood Pressure' : 'Enter Measurements'}</h3>
                  <p>{measure.name}</p>
                </div>
                <button type="button" className="gym-sheet-close" onClick={() => setMeasure(null)} aria-label="Close">
                  ×
                </button>
              </div>

              <div className="gym-sheet-body">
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
                  <div className="gym-preview-card">
                    <div className="gym-preview-title">Status Preview</div>
                    <div className="gym-preview-grid">
                      {hasBpPreview && (
                        <div className="gym-preview-chip">
                          <span>BP</span>
                          <SignalBadge category={classifyBP(sysVal, diaVal)} />
                        </div>
                      )}
                      {hasBodyPreview && (
                        <>
                          <div className="gym-preview-chip">
                            <span>BMI</span>
                            <SignalBadge category={classifyBMI(hVal, wVal).category} />
                          </div>
                          <div className="gym-preview-chip">
                            <span>BRI</span>
                            <SignalBadge category={calculateBRI(wcVal, hVal).category} />
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="gym-sheet-footer">
                <button type="button" className="gym-btn secondary" onClick={() => setMeasure(null)}>
                  Cancel
                </button>
                <button type="button" className="gym-btn primary grow" onClick={handleSave} disabled={saving}>
                  {saving
                    ? 'Saving...'
                    : isFirstSend
                      ? 'Save & Send Link'
                      : willHaveBp && willHaveBody
                        ? 'Save & View Services'
                        : 'Save Measurements'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Services Modal (Bottom Sheet on Mobile) */}
      {plan && (() => {
        const plans = getAllPlans(plan);
        const vitalPlans = plans.filter(
          (p) => p.parameter === 'BP' || p.parameter === 'BMI' || p.parameter === 'BRI'
        );
        const lifestylePlans = plans.filter(
          (p) => p.parameter === 'Sleep' || p.parameter === 'Stress'
        );
        const bundle = getRecommendedBundle(plan);
        const allServiceEntries = plans.flatMap((p) =>
          p.services.map((s) => ({
            key: getServiceKey(p.parameter, s.name),
            service: s,
          }))
        );
        const allKeys = allServiceEntries.map((e) => e.key);
        const pickedServices = allServiceEntries
          .filter((e) => selectedServices.includes(e.key))
          .map((e) => e.service);
        const precautions = plans.flatMap((p) =>
          p.precautions.map((text) => ({ key: `${p.parameter}-${text}`, text }))
        );
        const planWaUrl = `https://wa.me/${normalizePhone(plan.whatsappNumber)}?text=${encodeURIComponent(
          buildPlanWhatsAppText(plan.name, bundle, pickedServices)
        )}`;

        return (
          <div
            className="dash-modal-overlay"
            onClick={(e) => { if (e.target === e.currentTarget) setPlan(null); }}
          >
            <div className="dash-modal-card wide gym-sheet-card">
              <div className="gym-sheet-handle mobile-only" aria-hidden="true" />
              <div className="gym-sheet-header">
                <div className="gym-sheet-head-copy">
                  <h3>Custom Plan for {plan.name}</h3>
                  <p>{plan.age} yrs · {plan.gender}</p>
                </div>
                <button type="button" className="gym-sheet-close" onClick={() => setPlan(null)} aria-label="Close">
                  ×
                </button>
              </div>

              <div className="gym-sheet-body">
                {/* Personalized Plan Hero */}
                <div className={`gym-plan-hero tone-${bundle.tierTone}`}>
                  <div className="gym-plan-hero-top">
                    <span className={`gym-opportunity-pill tone-${bundle.tierTone}`}>
                      {bundle.tierLabel}
                    </span>
                  </div>
                  <div className="gym-plan-hero-title">{bundle.title}</div>
                  <p className="gym-plan-hero-sub">{bundle.subtitle}</p>

                  {vitalPlans.length > 0 && (
                    <div className={`gym-plan-snapshot cols-${vitalPlans.length}`}>
                      {vitalPlans.map((p) => (
                        <div key={p.parameter} className="gym-plan-snap-cell">
                          <div className="gym-plan-snap-head">
                            <span>{p.parameter}</span>
                            <SignalBadge category={p.category} />
                          </div>
                          <div className="gym-plan-snap-short">{p.short}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {lifestylePlans.length > 0 && (
                    <div className={`gym-plan-snapshot cols-${lifestylePlans.length}`}>
                      {lifestylePlans.map((p) => (
                        <div key={p.parameter} className="gym-plan-snap-cell">
                          <div className="gym-plan-snap-head">
                            <span>{p.parameter}</span>
                            <SignalBadge category={p.category} />
                          </div>
                          <div className="gym-plan-snap-short">{p.short}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="gym-pitch-box">
                    <span className="gym-pitch-label">Sales Tip</span>
                    <span className="gym-pitch-text">{bundle.pitchTip}</span>
                  </div>
                </div>

                {/* Package Builder Controls */}
                <div className="gym-builder-bar">
                  <div className="gym-builder-title">
                    <span>Build proposal</span>
                    <span className="gym-builder-count">{pickedServices.length} selected</span>
                  </div>
                  <div className="gym-builder-actions">
                    <button
                      type="button"
                      className="gym-text-btn"
                      onClick={() => setSelectedServices(allKeys)}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      className="gym-text-btn"
                      onClick={() => setSelectedServices(getDefaultSelectedKeys(plans))}
                    >
                      Reset
                    </button>
                  </div>
                </div>

                {/* Service Groups */}
                <div className="gym-service-groups">
                  {plans.map((p) => (
                      <div key={p.parameter} className="gym-service-group">
                        <div className="gym-service-group-head">
                          <div className="gym-service-group-row">
                            <span className="gym-service-emoji">{p.icon}</span>
                            <span className="gym-service-group-title">{p.title}</span>
                            <SignalBadge category={p.category} />
                          </div>
                          <div className="gym-service-group-sub">{p.summary}</div>
                          <div className="gym-service-pitch">
                            <strong>Say:</strong> &ldquo;{p.pitchLine}&rdquo;
                          </div>
                        </div>
                        <div className="gym-service-list">
                          {p.services.map((s) => {
                            const key = getServiceKey(p.parameter, s.name);
                            const selected = selectedServices.includes(key);
                            return (
                              <button
                                key={s.name}
                                type="button"
                                className={`gym-service-card ${selected ? 'selected' : ''}`}
                                onClick={() => toggleServiceKey(key)}
                                aria-pressed={selected}
                              >
                                <span className="gym-service-item-icon">{s.icon}</span>
                                <div className="gym-service-item-body">
                                  <div className="gym-service-name-row">
                                    <span className="gym-service-item-name">{s.name}</span>
                                    {s.tier && (
                                      <span className={`gym-tier-badge ${s.tier.toLowerCase()}`}>
                                        {s.tier}
                                      </span>
                                    )}
                                  </div>
                                  <div className="gym-service-item-desc">{s.description}</div>
                                  <div className="gym-service-tags">
                                    <span className="gym-stag blue">{s.frequency}</span>
                                    <span className="gym-stag green">{s.duration}</span>
                                  </div>
                                  <ul className="gym-service-includes">
                                    {s.includes.map((inc) => <li key={inc}>{inc}</li>)}
                                  </ul>
                                </div>
                                <span className={`gym-check-circle ${selected ? 'checked' : ''}`} aria-hidden="true">
                                  {selected && (
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                      <polyline points="20 6 9 17 4 12" />
                                    </svg>
                                  )}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                  ))}
                </div>

                {/* Precautions placed after value proposition, clearly highlighted when medical clearance advised */}
                {precautions.length > 0 && (
                  <div className={`gym-precaution-box ${bundle.requiresMedicalClearance ? 'urgent' : ''}`}>
                    <div className="gym-precaution-title">
                      {bundle.requiresMedicalClearance ? 'Important Safety Notes' : 'Coach Notes & Precautions'}
                    </div>
                    <ul>
                      {precautions.map((item) => (
                        <li key={item.key}>{item.text}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="gym-sheet-footer">
                <button type="button" className="gym-btn secondary" onClick={() => setPlan(null)}>
                  Close
                </button>
                {pickedServices.length > 0 ? (
                  <a
                    href={planWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="gym-btn whatsapp-solid grow"
                    onClick={() => {
                      fetch('/api/proposals', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        keepalive: true,
                        body: JSON.stringify({
                          screeningId: plan.screeningId,
                          bundleTitle: bundle.title,
                          tierLabel: bundle.tierLabel,
                          tierTone: bundle.tierTone,
                          selectedServices: pickedServices.map((s) => ({
                            name: s.name,
                            tier: s.tier ?? 'Core',
                            frequency: s.frequency,
                            duration: s.duration,
                          })),
                          sentVia: 'whatsapp_link',
                        }),
                      }).catch(() => {});
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                    </svg>
                    Send Plan ({pickedServices.length})
                  </a>
                ) : (
                  <button
                    type="button"
                    className="gym-btn whatsapp-solid grow"
                    onClick={() => showToast('Select at least 1 service to send.', 'info')}
                  >
                    Send Plan on WhatsApp
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Footer with Company Branding */}
      <footer className="gym-dash-footer">
        <div className="gym-footer-brand">
          <span className="gym-footer-powered">Powered by</span>
          <span className="gym-footer-logo">DrMudhiwalla</span>
          <span className="gym-footer-sub">HealthTech Pvt Ltd</span>
        </div>
      </footer>

      {/* Mobile Sticky Bottom Navigation */}
      <nav className="gym-bottom-nav" aria-label="Primary dashboard navigation">
        <button
          type="button"
          className={`gym-bnav-btn ${activeTab === 'ENQUIRIES' ? 'active' : ''}`}
          onClick={() => { setActiveTab('ENQUIRIES'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
        >
          <span className="gym-bnav-icon-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            {counts.PENDING > 0 && <span className="gym-bnav-badge">{counts.PENDING}</span>}
          </span>
          <span>Enquiries</span>
        </button>

        <button
          type="button"
          className={`gym-bnav-btn ${activeTab === 'CALCULATOR' ? 'active' : ''}`}
          onClick={() => { setActiveTab('CALCULATOR'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
        >
          <span className="gym-bnav-icon-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 3h12" />
              <path d="M6 8h12" />
              <path d="m6 13 8.5 8" />
              <path d="M6 13h3" />
              <path d="M9 13c6.667 0 6.667-10 0-10" />
            </svg>
          </span>
          <span>Profit Calc</span>
        </button>

        <button
          type="button"
          className="gym-bnav-btn"
          onClick={handleCopyRegLink}
          aria-label="Copy enquiry form link to share"
        >
          <span className="gym-bnav-icon-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
          </span>
          <span>Enquiry Link</span>
        </button>
      </nav>
    </div>
  );
}
