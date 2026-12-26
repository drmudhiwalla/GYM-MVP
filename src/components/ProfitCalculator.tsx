'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

interface ProfitCalculatorProps {
  monthlyEnquiries: number;
}

interface GymServiceItem {
  id: string;
  name: string;
  price: number;
  enabled: boolean;
}

const STORAGE_KEY = 'gym_profit_calc_v5';

const DEFAULT_SERVICES: GymServiceItem[] = [
  { id: 'pt', name: 'Personal Training (PT)', price: 5000, enabled: true },
];

const QUICK_ADD_SUGGESTIONS = [
  { name: 'Weight Loss Program', price: 3000 },
  { name: 'Diet Counselling', price: 1500 },
  { name: 'CrossFit / Functional', price: 2500 },
  { name: 'Zumba / Aerobics / Dance', price: 1200 },
  { name: 'Power Yoga & Pilates', price: 1500 },
  { name: 'Kickboxing / MMA', price: 2000 },
  { name: 'Steam Bath & Chiller Shower', price: 1500 },
  { name: 'Spa & Recovery Room', price: 2500 },
  { name: 'Spin Bike / Tabata / Circuit', price: 1200 },
  { name: 'BCA (Body Composition)', price: 500 },
  { name: 'Special Population PT', price: 6000 },
];

const CONVERSION_OPTIONS = [
  { pct: 20, label: 'Low', sub: '20%' },
  { pct: 30, label: 'Realistic', sub: '30%' },
  { pct: 40, label: 'High', sub: '40%' },
];

const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));

interface SavedCalcState {
  membershipFee: number;
  joinPct: number;
  serviceBuyPct: number;
  services: GymServiceItem[];
}

function loadSavedCalc(): SavedCalcState {
  const fallback: SavedCalcState = {
    membershipFee: 2000,
    joinPct: 30,
    serviceBuyPct: 25,
    services: DEFAULT_SERVICES,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw) as Partial<SavedCalcState>;
    return {
      membershipFee: typeof saved.membershipFee === 'number' && saved.membershipFee >= 0 ? saved.membershipFee : fallback.membershipFee,
      joinPct: typeof saved.joinPct === 'number' ? saved.joinPct : fallback.joinPct,
      serviceBuyPct: typeof saved.serviceBuyPct === 'number' ? saved.serviceBuyPct : fallback.serviceBuyPct,
      services: Array.isArray(saved.services) && saved.services.length > 0 ? saved.services : fallback.services,
    };
  } catch {
    return fallback;
  }
}

export default function ProfitCalculator({ monthlyEnquiries }: ProfitCalculatorProps) {
  const [initial] = useState<SavedCalcState>(() => loadSavedCalc());

  const [membershipFee, setMembershipFee] = useState<number>(initial.membershipFee);
  const [joinPct, setJoinPct] = useState<number>(initial.joinPct);
  const [serviceBuyPct, setServiceBuyPct] = useState<number>(initial.serviceBuyPct);
  const [services, setServices] = useState<GymServiceItem[]>(initial.services);

  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const hydratedFromDb = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleCalculate = () => {
    setShowResults(true);
    requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  // Load persisted gym pricing & service catalog from MySQL once on mount
  useEffect(() => {
    let alive = true;
    fetch('/api/gym/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((res) => {
        if (!alive || !res?.success || !res.data) return;
        const { gym, services: dbServices } = res.data;
        if (gym) {
          if (typeof gym.defaultMembershipFee === 'number') setMembershipFee(gym.defaultMembershipFee);
          if (typeof gym.expectedJoinPct === 'number') setJoinPct(gym.expectedJoinPct);
          if (typeof gym.expectedServicePct === 'number') setServiceBuyPct(gym.expectedServicePct);
        }
        if (Array.isArray(dbServices) && dbServices.length > 0) {
          setServices(
            dbServices.map((s: { id: string; name: string; price: number; enabled: boolean }) => ({
              id: String(s.id),
              name: String(s.name),
              price: Number(s.price) || 0,
              enabled: Boolean(s.enabled),
            }))
          );
        }
        hydratedFromDb.current = true;
      })
      .catch(() => {
        hydratedFromDb.current = true;
      });
    return () => {
      alive = false;
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  // Persist changes to localStorage immediately & debounce sync to MySQL
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ membershipFee, joinPct, serviceBuyPct, services })
      );
    } catch {
      // Ignore storage errors
    }

    if (!hydratedFromDb.current) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      fetch('/api/gym/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ membershipFee, joinPct, serviceBuyPct, services }),
      }).catch(() => {});
    }, 800);
  }, [membershipFee, joinPct, serviceBuyPct, services]);

  const activeServices = useMemo(
    () => services.filter((s) => s.enabled && s.price > 0),
    [services]
  );

  const calc = useMemo(() => {
    const safeEnq = Math.max(0, monthlyEnquiries);
    const safeFee = Math.max(0, membershipFee);

    const newMembers = Math.round((safeEnq * joinPct) / 100);
    const membershipRev = newMembers * safeFee;

    const avgServicePrice =
      activeServices.length > 0
        ? Math.round(activeServices.reduce((sum, s) => sum + s.price, 0) / activeServices.length)
        : 0;

    const serviceBuyers = activeServices.length > 0 ? Math.round((newMembers * serviceBuyPct) / 100) : 0;
    const serviceRev = serviceBuyers * avgServicePrice;

    const totalMonthly = membershipRev + serviceRev;
    const totalYearly = totalMonthly * 12;

    return {
      newMembers,
      membershipRev,
      avgServicePrice,
      serviceBuyers,
      serviceRev,
      totalMonthly,
      totalYearly,
    };
  }, [monthlyEnquiries, membershipFee, joinPct, serviceBuyPct, activeServices]);

  const addService = (nameInput?: string, priceInput?: number) => {
    const name = (nameInput ?? newName).trim();
    const price = priceInput ?? parseInt(newPrice, 10);
    if (!name || !price || price <= 0) return;

    setServices((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name, price, enabled: true },
    ]);
    if (!nameInput) {
      setNewName('');
      setNewPrice('');
    }
  };

  const toggleService = (id: string) => {
    setServices((prev) => prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)));
  };

  const updateServicePrice = (id: string, raw: string) => {
    const num = Math.max(0, parseInt(raw || '0', 10) || 0);
    setServices((prev) => prev.map((s) => (s.id === id ? { ...s, price: num } : s)));
  };

  const removeService = (id: string) => {
    setServices((prev) => prev.filter((s) => s.id !== id));
  };

  const maxBar = Math.max(1, calc.totalMonthly);
  const membershipBarPct = calc.membershipRev > 0 ? Math.max(6, Math.round((calc.membershipRev / maxBar) * 100)) : 0;

  const unusedSuggestions = QUICK_ADD_SUGGESTIONS.filter(
    (sug) => !services.some((s) => s.name.toLowerCase() === sug.name.toLowerCase())
  );

  return (
    <div className="calc-wrap">
      {/* Step 1: Enquiries & Membership */}
      <div className="calc-card">
        <div className="calc-step-head split">
          <div className="calc-step-left">
            <span className="calc-step-num">1</span>
            <div>
              <div className="calc-step-title">Your Enquiries &amp; Membership</div>
              <div className="calc-step-sub">Last 30 days counted automatically</div>
            </div>
          </div>
          <span className="calc-live-badge desktop-badge" title="Auto-counted from last 30 days">
            <span className="calc-live-dot" aria-hidden="true" />
            <strong>{monthlyEnquiries}</strong> enquiries
          </span>
        </div>

        <div className="calc-fee-row" style={{ marginBottom: 0 }}>
          <div className="calc-num-field calc-fee-field">
            <label htmlFor="pc-fee">Monthly Fee (₹)</label>
            <div className="calc-rupee-input">
              <span>₹</span>
              <input
                id="pc-fee"
                type="number"
                inputMode="numeric"
                min={0}
                step={100}
                value={membershipFee}
                onChange={(e) => setMembershipFee(Math.max(0, parseInt(e.target.value || '0', 10) || 0))}
              />
            </div>
          </div>
          <span className="calc-live-badge mobile-badge" title="Auto-counted from last 30 days">
            <span className="calc-live-dot" aria-hidden="true" />
            <strong>{monthlyEnquiries}</strong> enquiries
          </span>
        </div>
      </div>

      {/* Step 2: Add Your Services (PT, CrossFit, Steam, Spa...) */}
      <div className="calc-card">
        <div className="calc-step-head">
          <span className="calc-step-num">2</span>
          <div>
            <div className="calc-step-title">Your Extra Services</div>
            <div className="calc-step-sub">Add PT, Weight Loss, CrossFit, Steam/Spa, Diet &amp; prices you offer</div>
          </div>
        </div>

        <div className="calc-svc-list">
          {services.map((s) => (
            <div key={s.id} className={`calc-svc-row ${s.enabled ? 'on' : ''}`}>
              <label className="calc-svc-check">
                <input
                  type="checkbox"
                  checked={s.enabled}
                  onChange={() => toggleService(s.id)}
                />
                <span className="calc-svc-name">{s.name}</span>
              </label>
              <div className="calc-svc-right">
                <div className="calc-svc-price">
                  <span>₹</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={s.price}
                    onChange={(e) => updateServicePrice(s.id, e.target.value)}
                    aria-label={`${s.name} price`}
                  />
                </div>
                <button
                  type="button"
                  className="calc-svc-del"
                  onClick={() => removeService(s.id)}
                  aria-label={`Remove ${s.name}`}
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Add New Service Row */}
        <div className="calc-add-row">
          <input
            type="text"
            className="calc-add-name"
            placeholder="Service name (e.g. CrossFit, BCA, Kickboxing)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <div className="calc-add-price">
            <span>₹</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="Price"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="calc-add-btn"
            onClick={() => addService()}
            disabled={!newName.trim() || !parseInt(newPrice, 10)}
          >
            + Add
          </button>
        </div>

        {unusedSuggestions.length > 0 && (
          <div className="calc-quick-adds">
            <span className="calc-quick-label">Quick add:</span>
            {unusedSuggestions.map((sug) => (
              <button
                key={sug.name}
                type="button"
                className="calc-quick-chip"
                onClick={() => addService(sug.name, sug.price)}
              >
                + {sug.name} ({formatINR(sug.price)})
              </button>
            ))}
          </div>
        )}

        {activeServices.length > 0 && (
          <div className="calc-svc-avg">
            {activeServices.length} service{activeServices.length > 1 ? 's' : ''} active · Avg. price <strong>{formatINR(calc.avgServicePrice)}</strong>
          </div>
        )}
      </div>

      {/* Step 3: Expected Growth */}
      <div className="calc-card calc-step3-compact">
        <div className="calc-step-head" style={{ marginBottom: 10 }}>
          <span className="calc-step-num">3</span>
          <div className="calc-step-title">Expected Conversion</div>
          <span className="calc-val-pill brand" style={{ marginLeft: 'auto' }}>
            {calc.newMembers} members
          </span>
        </div>

        <div className="calc-boost-grid" style={{ marginBottom: 10 }}>
          {CONVERSION_OPTIONS.map((opt) => (
            <button
              key={opt.pct}
              type="button"
              className={`calc-boost-card ${joinPct === opt.pct ? 'active' : ''}`}
              onClick={() => setJoinPct(opt.pct)}
              style={{ flexDirection: 'row', gap: 5, padding: '8px 6px' }}
            >
              <strong>{opt.sub}</strong>
              <span>{opt.label}</span>
            </button>
          ))}
        </div>

        <div className="calc-join-row" style={{ marginBottom: activeServices.length > 0 ? 12 : 0 }}>
          <div className="calc-control-head" style={{ marginBottom: 4 }}>
            <label htmlFor="pc-join">Expected conversion rate</label>
            <span className="calc-val-pill brand">
              {joinPct}% · {calc.newMembers} {calc.newMembers === 1 ? 'member' : 'members'}
            </span>
          </div>
          <input
            id="pc-join"
            type="range"
            className="calc-slider"
            min={0}
            max={100}
            step={5}
            value={joinPct}
            onChange={(e) => setJoinPct(Number(e.target.value))}
          />
          <div className="calc-range-ends"><span>0%</span><span>100%</span></div>
        </div>

        {activeServices.length > 0 && (
          <div className="calc-join-row">
            <div className="calc-control-head" style={{ marginBottom: 4 }}>
              <label htmlFor="pc-buy">Buy extra services</label>
              <span className="calc-val-pill">
                {serviceBuyPct}% · {calc.serviceBuyers} {calc.serviceBuyers === 1 ? 'sale' : 'sales'}
              </span>
            </div>
            <input
              id="pc-buy"
              type="range"
              className="calc-slider"
              min={0}
              max={100}
              step={5}
              value={serviceBuyPct}
              onChange={(e) => setServiceBuyPct(Number(e.target.value))}
            />
            <div className="calc-range-ends"><span>0%</span><span>100%</span></div>
          </div>
        )}
      </div>

      {/* Calculate Profit CTA */}
      <button
        type="button"
        className="btn btn-next calc-submit-btn"
        onClick={handleCalculate}
      >
        {showResults ? 'Recalculate Profit →' : 'Calculate Profit →'}
      </button>

      {/* Revealed Unified Result Card */}
      {showResults && (() => {
        const mult = period === 'yearly' ? 12 : 1;
        const displayWithout = calc.membershipRev * mult;
        const displayWith = calc.totalMonthly * mult;
        const displayExtra = calc.serviceRev * mult;

        return (
          <div ref={resultsRef} className="calc-results">
            <div className="calc-hero">
              <div className="calc-hero-top">
                <span className="calc-hero-kicker">Potential With Our Platform</span>
                {displayExtra > 0 && (
                  <span className="calc-lift-pill">
                    +{formatINR(displayExtra)} extra
                  </span>
                )}
              </div>

              <div className="calc-hero-mid">
                <div className="calc-hero-amount">
                  {formatINR(displayWith)}
                </div>
                <div className="calc-period-toggle" role="tablist" aria-label="View period">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={period === 'monthly'}
                    className={period === 'monthly' ? 'active' : ''}
                    onClick={() => setPeriod('monthly')}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={period === 'yearly'}
                    className={period === 'yearly' ? 'active' : ''}
                    onClick={() => setPeriod('yearly')}
                  >
                    Yearly
                  </button>
                </div>
              </div>

              <div className="calc-receipt">
                <div className="calc-receipt-row bar-mode">
                  <div className="calc-bar-meta light">
                    <span>Without Platform</span>
                    <strong>{formatINR(displayWithout)}</strong>
                  </div>
                  <div className="calc-bar-track light">
                    <div className="calc-bar-fill light-muted" style={{ width: `${membershipBarPct}%` }} />
                  </div>
                </div>

                <div className="calc-receipt-row total bar-mode">
                  <div className="calc-bar-meta light">
                    <span>With Our Platform</span>
                    <strong>{formatINR(displayWith)}</strong>
                  </div>
                  <div className="calc-bar-track light">
                    <div className="calc-bar-fill light-full" style={{ width: `${displayWith > 0 ? 100 : 0}%` }} />
                  </div>
                </div>
              </div>

              <p className="calc-hero-disclaimer">
                Estimate based on your live enquiries, fee &amp; added services. Actual results vary by follow-up.
              </p>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
