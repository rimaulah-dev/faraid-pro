import { useState, useEffect, useMemo } from 'react';
import {
  Calculator,
  Vault,
  FileCheck2,
  Printer,
  RotateCcw,
  Plus,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Ban,
} from 'lucide-react';
import { calculateFaraid, formatMoney, ZERO } from './utils/faraid';

const CHART_COLORS = [
  '#0f766e', // teal-700
  '#0284c7', // sky-600
  '#7c3aed', // violet-600
  '#d97706', // amber-600
  '#e11d48', // rose-600
  '#4f46e5', // indigo-600
];

const DEFAULT_HEIRS = {
  gender: 'male',
  currency: 'MYR',
  estateValue: 250000,
  husband: false,
  wives: 1,
  sons: 1,
  daughters: 1,
  grandsons: 0,
  granddaughters: 0,
  father: true,
  mother: true,
  grandfather: false,
  maternalGrandmother: false,
  paternalGrandmother: false,
  fullBrothers: 0,
  fullSisters: 0,
  paternalBrothers: 0,
  paternalSisters: 0,
  maternalBrothers: 0,
  maternalSisters: 0,
};

const ZERO_HEIRS = {
  husband: false,
  wives: 0,
  sons: 0,
  daughters: 0,
  grandsons: 0,
  granddaughters: 0,
  father: false,
  mother: false,
  grandfather: false,
  maternalGrandmother: false,
  paternalGrandmother: false,
  fullBrothers: 0,
  fullSisters: 0,
  paternalBrothers: 0,
  paternalSisters: 0,
  maternalBrothers: 0,
  maternalSisters: 0,
};

const HEIR_PRESETS = [
  {
    id: 'nuclear',
    label: 'Wife + Kids + Parents',
    values: { ...ZERO_HEIRS, gender: 'male', wives: 1, sons: 1, daughters: 1, father: true, mother: true },
  },
  {
    id: 'wife-kids',
    label: 'Wife + 2 Kids',
    values: { ...ZERO_HEIRS, gender: 'male', wives: 1, sons: 1, daughters: 1 },
  },
  {
    id: 'husband-kids',
    label: 'Husband + 2 Kids',
    values: { ...ZERO_HEIRS, gender: 'female', husband: true, sons: 1, daughters: 1 },
  },
  {
    id: 'single-parents',
    label: 'Single + Parents',
    values: { ...ZERO_HEIRS, gender: 'male', father: true, mother: true },
  },
];

const ASSET_CATEGORIES = [
  'Property / Real Estate',
  'KWSP / EPF',
  'ASB / Unit Trust',
  'Tabung Haji',
  'Bank / Savings',
  'Takaful / Insurance',
  'Vehicle / Other',
];

const DEBT_CATEGORIES = [
  'Housing Loan',
  'Car / Personal Loan',
  'Credit Card',
  'Funeral & Admin Costs',
  'Wasiyyah (up to 1/3)',
];

function Stepper({ label, value, min = 0, max = 20, onChange, blockedReason = '' }) {
  const isBlocked = Boolean(blockedReason);
  return (
    <div className={`flex items-center justify-between py-1.5 gap-2 ${isBlocked ? 'opacity-65' : ''}`}>
      <div className="min-w-0">
        <span className="text-sm text-slate-700 block leading-snug">{label}</span>
        {isBlocked && (
          <span className="inline-flex items-center gap-1 mt-0.5 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
            <Ban className="w-2.5 h-2.5 shrink-0" />
            {blockedReason}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
          className="w-7 h-7 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium"
        >
          -
        </button>
        <span className="w-6 text-center text-sm font-mono tabular-nums">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max || (isBlocked && value === 0)}
          title={isBlocked && value === 0 ? blockedReason : undefined}
          aria-label={`Increase ${label}`}
          className="w-7 h-7 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium"
        >
          +
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState('calculator');
  const [state, setState] = useState(DEFAULT_HEIRS);
  const [showExtendedHeirs, setShowExtendedHeirs] = useState(false);

  // Digital Estate Locker state (persisted in localStorage)
  const [lockerItems, setLockerItems] = useState(() => {
    try {
      const saved = localStorage.getItem('faraidpro_locker');
      return saved ? JSON.parse(saved) : [
        { id: 1, type: 'asset', category: 'Property / Real Estate', name: 'Family Home', amount: 350000 },
        { id: 2, type: 'asset', category: 'KWSP / EPF', name: 'EPF Account', amount: 120000 },
        { id: 3, type: 'debt', category: 'Housing Loan', name: 'Home Financing Balance', amount: 220000 },
      ];
    } catch {
      return [];
    }
  });

  const [newItem, setNewItem] = useState({
    type: 'asset',
    category: ASSET_CATEGORIES[0],
    name: '',
    amount: '',
  });

  // Lead Capture state
  const [leadForm, setLeadForm] = useState({
    name: '',
    phone: '',
    email: '',
    interest: 'Hibah & Wasiat Package',
    notes: '',
  });
  const [leadSubmitted, setLeadSubmitted] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('faraidpro_locker', JSON.stringify(lockerItems));
    } catch {
      // ignore storage errors
    }
  }, [lockerItems]);

  const lockerTotals = useMemo(() => {
    const assets = lockerItems.filter((i) => i.type === 'asset').reduce((s, i) => s + i.amount, 0);
    const debts = lockerItems.filter((i) => i.type === 'debt').reduce((s, i) => s + i.amount, 0);
    return { assets, debts, net: Math.max(0, assets - debts) };
  }, [lockerItems]);

  const { shares, blocked, caseType, caseNote } = useMemo(() => calculateFaraid(state), [state]);

  const extendedSelectedCount = useMemo(() => {
    return (
      state.grandsons +
      state.granddaughters +
      (state.grandfather ? 1 : 0) +
      (state.maternalGrandmother ? 1 : 0) +
      (state.paternalGrandmother ? 1 : 0) +
      state.fullBrothers +
      state.fullSisters +
      state.paternalBrothers +
      state.paternalSisters +
      state.maternalBrothers +
      state.maternalSisters
    );
  }, [state]);

  const hajbReasons = useMemo(() => {
    const hasSons = state.sons > 0;
    const hasMaleDesc = hasSons || state.grandsons > 0;
    const hasAnyDesc = hasMaleDesc || state.daughters > 0 || state.granddaughters > 0;

    const fullSibBlocker = state.father
      ? 'Blocked by Father'
      : hasMaleDesc
        ? 'Blocked by male descendant'
        : '';

    const fullSisAsabah = state.fullBrothers === 0 && state.fullSisters > 0 && hasAnyDesc;
    const patSibBlocker = fullSibBlocker
      ? fullSibBlocker
      : state.fullBrothers > 0
        ? 'Blocked by Full Brother(s)'
        : fullSisAsabah
          ? 'Blocked by Full Sister(s) as Asabah'
          : '';

    const patSisBlocker = patSibBlocker
      ? patSibBlocker
      : state.paternalBrothers === 0 && !hasAnyDesc && state.fullSisters >= 2
        ? 'Blocked by 2+ Full Sisters'
        : '';

    const matSibBlocker = hasAnyDesc
      ? 'Blocked by descendants'
      : state.father
        ? 'Blocked by Father'
        : state.grandfather
          ? 'Blocked by Grandfather'
          : '';

    return {
      grandsons: hasSons ? 'Blocked by Son(s)' : '',
      granddaughters: hasSons
        ? 'Blocked by Son(s)'
        : state.grandsons === 0 && state.daughters >= 2
          ? 'Blocked by 2+ Daughters'
          : '',
      grandfather: state.father ? 'Blocked by Father' : '',
      maternalGrandmother: state.mother ? 'Blocked by Mother' : '',
      paternalGrandmother: state.mother ? 'Blocked by Mother' : state.father ? 'Blocked by Father' : '',
      fullBrothers: fullSibBlocker,
      fullSisters: fullSibBlocker,
      paternalBrothers: patSibBlocker,
      paternalSisters: patSisBlocker,
      maternalBrothers: matSibBlocker,
      maternalSisters: matSibBlocker,
    };
  }, [state]);

  const applyPreset = (presetValues) => {
    setState((prev) => ({
      ...prev,
      ...presetValues,
    }));
  };

  const handleAddLockerItem = (e) => {
    e.preventDefault();
    const amt = parseFloat(newItem.amount);
    if (!amt || amt <= 0) return;
    setLockerItems((prev) => [
      ...prev,
      {
        id: Date.now(),
        type: newItem.type,
        category: newItem.category,
        name: newItem.name.trim() || newItem.category,
        amount: amt,
      },
    ]);
    setNewItem((prev) => ({ ...prev, name: '', amount: '' }));
  };

  const applyLockerToCalculator = () => {
    setState((prev) => ({ ...prev, estateValue: lockerTotals.net }));
    setActiveTab('calculator');
  };

  const handleReset = () => {
    setState((prev) => ({
      ...prev,
      ...ZERO_HEIRS,
    }));
  };

  const handleLeadSubmit = (e) => {
    e.preventDefault();
    if (!leadForm.name.trim() || !leadForm.phone.trim()) return;
    setLeadSubmitted(true);
  };

  const totalFrac = shares.reduce((acc, item) => acc.add(item.frac), ZERO);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20 print:hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-teal-700 text-white flex items-center justify-center font-bold text-lg">
              F
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">FaraidPro</h1>
              <p className="text-xs text-slate-500 hidden sm:block">Islamic Inheritance &amp; Estate Planning</p>
            </div>
          </div>

          <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto">
            <button
              onClick={() => setActiveTab('calculator')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition ${
                activeTab === 'calculator'
                  ? 'bg-teal-50 text-teal-800 border border-teal-200'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Calculator className="w-4 h-4" />
              Faraid Calculator
            </button>
            <button
              onClick={() => setActiveTab('locker')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition ${
                activeTab === 'locker'
                  ? 'bg-teal-50 text-teal-800 border border-teal-200'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Vault className="w-4 h-4" />
              Estate Locker
            </button>
            <button
              onClick={() => setActiveTab('advisory')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition ${
                activeTab === 'advisory'
                  ? 'bg-teal-50 text-teal-800 border border-teal-200'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FileCheck2 className="w-4 h-4" />
              Wasiat &amp; Hibah
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'calculator' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Inputs */}
            <div className="lg:col-span-5 space-y-4 print:hidden">
              <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">1. Estate &amp; Deceased Details</h2>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1.5">Deceased Gender</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setState((s) => ({ ...s, gender: 'male' }))}
                      className={`px-3 py-2 text-xs font-medium rounded-lg border transition ${
                        state.gender === 'male'
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      Male (Husband)
                    </button>
                    <button
                      type="button"
                      onClick={() => setState((s) => ({ ...s, gender: 'female' }))}
                      className={`px-3 py-2 text-xs font-medium rounded-lg border transition ${
                        state.gender === 'female'
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      Female (Wife)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Currency</label>
                    <select
                      value={state.currency}
                      onChange={(e) => setState((s) => ({ ...s, currency: e.target.value }))}
                      className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="MYR">MYR (RM)</option>
                      <option value="USD">USD ($)</option>
                      <option value="SGD">SGD (S$)</option>
                      <option value="SAR">SAR (﷼)</option>
                      <option value="GBP">GBP (£)</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-slate-500 mb-1">Net Estate Value</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={state.estateValue}
                      onChange={(e) => setState((s) => ({ ...s, estateValue: Math.max(0, parseFloat(e.target.value) || 0) }))}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </div>

                {lockerItems.length > 0 && (
                  <div className="flex items-center justify-between bg-teal-50 border border-teal-200 rounded-lg px-3 py-2 text-xs">
                    <span className="text-teal-900">
                      Locker Net: <strong>{formatMoney(lockerTotals.net, state.currency)}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setState((s) => ({ ...s, estateValue: lockerTotals.net }))}
                      className="text-teal-700 font-semibold hover:underline"
                    >
                      Sync
                    </button>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100">
                  <div className="text-xs font-medium text-slate-500 mb-2">Quick Scenarios</div>
                  <div className="flex flex-wrap gap-1.5">
                    {HEIR_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.values)}
                        className="px-2.5 py-1 text-xs font-medium rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-teal-50 hover:border-teal-300 hover:text-teal-800 transition"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 shadow-sm">
                <h2 className="text-sm font-semibold text-slate-900">2. Surviving Heirs</h2>

                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Spouse</div>
                  {state.gender === 'female' ? (
                    <label className="flex items-center justify-between py-1.5 cursor-pointer">
                      <span className="text-sm text-slate-700">Husband</span>
                      <input
                        type="checkbox"
                        checked={state.husband}
                        onChange={(e) => setState((s) => ({ ...s, husband: e.target.checked }))}
                        className="h-4 w-4 accent-teal-700 rounded"
                      />
                    </label>
                  ) : (
                    <Stepper
                      label="Wife / Wives (max 4)"
                      value={state.wives}
                      max={4}
                      onChange={(v) => setState((s) => ({ ...s, wives: v }))}
                    />
                  )}
                </div>

                <div className="space-y-1 pt-3 border-t border-slate-100">
                  <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Children</div>
                  <Stepper label="Sons" value={state.sons} onChange={(v) => setState((s) => ({ ...s, sons: v }))} />
                  <Stepper label="Daughters" value={state.daughters} onChange={(v) => setState((s) => ({ ...s, daughters: v }))} />
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-100">
                  <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Parents</div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      ['father', 'Father'],
                      ['mother', 'Mother'],
                    ].map(([key, label]) => (
                      <label key={key} className="flex items-center gap-2 text-xs text-slate-700 py-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={state[key]}
                          onChange={(e) => setState((s) => ({ ...s, [key]: e.target.checked }))}
                          className="h-4 w-4 accent-teal-700 rounded"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Collapsible Extended Family */}
                <div className="pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowExtendedHeirs((v) => !v)}
                    aria-expanded={showExtendedHeirs}
                    className="w-full flex items-center justify-between gap-2 py-2 px-3 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left transition"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-semibold text-slate-700 truncate">
                        Extended Family
                      </span>
                      <span className="text-[11px] text-slate-500 hidden sm:inline">
                        (Grandchildren, Grandparents &amp; Siblings)
                      </span>
                      {extendedSelectedCount > 0 && (
                        <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-teal-100 text-teal-800 shrink-0">
                          {extendedSelectedCount} selected
                        </span>
                      )}
                    </div>
                    {showExtendedHeirs ? (
                      <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                  </button>

                  {showExtendedHeirs && (
                    <div className="mt-3 space-y-4 pl-1">
                      <div className="space-y-1">
                        <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Grandchildren</div>
                        <Stepper
                          label="Grandsons (Son's Son)"
                          value={state.grandsons}
                          onChange={(v) => setState((s) => ({ ...s, grandsons: v }))}
                          blockedReason={hajbReasons.grandsons}
                        />
                        <Stepper
                          label="Granddaughters (Son's Daughter)"
                          value={state.granddaughters}
                          onChange={(v) => setState((s) => ({ ...s, granddaughters: v }))}
                          blockedReason={hajbReasons.granddaughters}
                        />
                      </div>

                      <div className="space-y-2 pt-3 border-t border-slate-100">
                        <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Grandparents</div>
                        <div className="space-y-1.5">
                          {[
                            ['grandfather', 'Paternal Grandfather'],
                            ['maternalGrandmother', 'Maternal Grandmother'],
                            ['paternalGrandmother', 'Paternal Grandmother'],
                          ].map(([key, label]) => {
                            const reason = hajbReasons[key];
                            const isBlocked = Boolean(reason);
                            return (
                              <label
                                key={key}
                                className={`flex items-center justify-between gap-2 text-xs py-1 ${
                                  isBlocked ? 'opacity-65 text-slate-500' : 'text-slate-700 cursor-pointer'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={state[key]}
                                    disabled={isBlocked && !state[key]}
                                    onChange={(e) => setState((s) => ({ ...s, [key]: e.target.checked }))}
                                    className="h-4 w-4 accent-teal-700 rounded disabled:cursor-not-allowed"
                                  />
                                  <span>{label}</span>
                                </div>
                                {isBlocked && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                                    <Ban className="w-2.5 h-2.5 shrink-0" />
                                    {reason}
                                  </span>
                                )}
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-1 pt-3 border-t border-slate-100">
                        <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Siblings</div>
                        <Stepper
                          label="Full Brothers"
                          value={state.fullBrothers}
                          onChange={(v) => setState((s) => ({ ...s, fullBrothers: v }))}
                          blockedReason={hajbReasons.fullBrothers}
                        />
                        <Stepper
                          label="Full Sisters"
                          value={state.fullSisters}
                          onChange={(v) => setState((s) => ({ ...s, fullSisters: v }))}
                          blockedReason={hajbReasons.fullSisters}
                        />
                        <Stepper
                          label="Paternal Brothers"
                          value={state.paternalBrothers}
                          onChange={(v) => setState((s) => ({ ...s, paternalBrothers: v }))}
                          blockedReason={hajbReasons.paternalBrothers}
                        />
                        <Stepper
                          label="Paternal Sisters"
                          value={state.paternalSisters}
                          onChange={(v) => setState((s) => ({ ...s, paternalSisters: v }))}
                          blockedReason={hajbReasons.paternalSisters}
                        />
                        <Stepper
                          label="Maternal Brothers"
                          value={state.maternalBrothers}
                          onChange={(v) => setState((s) => ({ ...s, maternalBrothers: v }))}
                          blockedReason={hajbReasons.maternalBrothers}
                        />
                        <Stepper
                          label="Maternal Sisters"
                          value={state.maternalSisters}
                          onChange={(v) => setState((s) => ({ ...s, maternalSisters: v }))}
                          blockedReason={hajbReasons.maternalSisters}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* Right Column: Results */}
            <div className="lg:col-span-7 space-y-4">
              <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Distribution Summary</h2>
                    <p className="text-xs text-slate-500">
                      Net Estate: <strong className="text-slate-800">{formatMoney(state.estateValue, state.currency)}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                      {caseType}
                    </span>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="print:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print / PDF
                    </button>
                  </div>
                </div>

                {/* Stacked Bar */}
                <div className="w-full h-4 rounded-full overflow-hidden flex bg-slate-100 border border-slate-200">
                  {shares.map((item, idx) => (
                    <div
                      key={item.id}
                      style={{
                        width: `${item.frac.toNumber() * 100}%`,
                        backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                      }}
                      title={`${item.name}: ${item.frac.toString()} (${(item.frac.toNumber() * 100).toFixed(2)}%)`}
                    />
                  ))}
                </div>
                <p className="text-xs text-slate-500">{caseNote}</p>
              </section>

              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                        <th className="py-3 px-4 font-medium">Heir</th>
                        <th className="py-3 px-3 font-medium">Basis</th>
                        <th className="py-3 px-3 font-medium text-right">Share</th>
                        <th className="py-3 px-3 font-medium text-right">%</th>
                        <th className="py-3 px-4 font-medium text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                      {shares.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-400">
                            Select at least one surviving heir to calculate distribution.
                          </td>
                        </tr>
                      ) : (
                        shares.map((item, idx) => {
                          const pct = item.frac.toNumber() * 100;
                          const amt = item.frac.toNumber() * state.estateValue;
                          return (
                            <tr key={item.id} className="hover:bg-slate-50/60">
                              <td className="py-3 px-4 font-medium text-slate-900 flex items-center gap-2">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                                />
                                <span>{item.name}</span>
                              </td>
                              <td className="py-3 px-3 text-slate-500 text-xs">{item.basis}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">{item.frac.toString()}</td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">{pct.toFixed(2)}%</td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">
                                <div className="font-medium text-slate-900">{formatMoney(amt, state.currency)}</div>
                                {item.count > 1 && (
                                  <div className="text-xs text-slate-500">
                                    {formatMoney(amt / item.count, state.currency)} each
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    {shares.length > 0 && (
                      <tfoot className="border-t border-slate-200 bg-slate-50 text-xs sm:text-sm font-semibold">
                        <tr>
                          <td className="py-3 px-4" colSpan={2}>Total Distributed</td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">{totalFrac.toString()}</td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">
                            {(totalFrac.toNumber() * 100).toFixed(2)}%
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {formatMoney(totalFrac.toNumber() * state.estateValue, state.currency)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </section>

              {blocked.length > 0 && (
                <section className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-1.5">
                  <h3 className="text-xs font-semibold text-amber-900">Blocked Heirs (Hajb)</h3>
                  <ul className="text-xs text-amber-800 space-y-1 list-disc list-inside">
                    {blocked.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Lead Gen CTA Banner */}
              <section className="print:hidden bg-gradient-to-r from-teal-800 to-teal-700 text-white rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold">Want to protect your spouse or children with Hibah / Wasiat?</h3>
                  <p className="text-xs text-teal-100">
                    Speak with a licensed Islamic estate planner to structure your assets before Faraid applies.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('advisory')}
                  className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-teal-900 text-xs font-semibold hover:bg-teal-50 transition"
                >
                  Free Consultation <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </section>
            </div>
          </div>
        )}

        {activeTab === 'locker' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
              <div className="flex items-center gap-2">
                <Vault className="w-5 h-5 text-teal-700" />
                <h2 className="text-base font-semibold text-slate-900">Digital Estate Locker</h2>
              </div>
              <p className="text-xs text-slate-500">
                Record your assets and liabilities in one place. Saved locally in your browser so your family knows what you own.
              </p>

              <form onSubmit={handleAddLockerItem} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setNewItem({ type: 'asset', category: ASSET_CATEGORIES[0], name: '', amount: '' })
                    }
                    className={`py-2 text-xs font-medium rounded-lg border ${
                      newItem.type === 'asset'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    + Add Asset
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setNewItem({ type: 'debt', category: DEBT_CATEGORIES[0], name: '', amount: '' })
                    }
                    className={`py-2 text-xs font-medium rounded-lg border ${
                      newItem.type === 'debt'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    - Add Debt / Cost
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
                  <select
                    value={newItem.category}
                    onChange={(e) => setNewItem((p) => ({ ...p, category: e.target.value }))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                  >
                    {(newItem.type === 'asset' ? ASSET_CATEGORIES : DEBT_CATEGORIES).map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
                  <input
                    type="text"
                    placeholder="e.g. Maybank Savings, Rumah Teres"
                    value={newItem.name}
                    onChange={(e) => setNewItem((p) => ({ ...p, name: e.target.value }))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Amount ({state.currency})</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    placeholder="0.00"
                    value={newItem.amount}
                    onChange={(e) => setNewItem((p) => ({ ...p, amount: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition"
                >
                  <Plus className="w-4 h-4" /> Add to Locker
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Total Assets</div>
                  <div className="text-lg font-bold text-emerald-700 font-mono mt-1">
                    {formatMoney(lockerTotals.assets, state.currency)}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Total Debts &amp; Costs</div>
                  <div className="text-lg font-bold text-rose-600 font-mono mt-1">
                    {formatMoney(lockerTotals.debts, state.currency)}
                  </div>
                </div>
                <div className="bg-teal-50 border border-teal-200 rounded-xl p-4">
                  <div className="text-xs text-teal-800">Net Distributable Estate</div>
                  <div className="text-lg font-bold text-teal-900 font-mono mt-1">
                    {formatMoney(lockerTotals.net, state.currency)}
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">Itemized Inventory ({lockerItems.length})</h3>
                  <button
                    type="button"
                    onClick={applyLockerToCalculator}
                    className="text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Apply to Faraid Calculator &rarr;
                  </button>
                </div>
                <ul className="divide-y divide-slate-100">
                  {lockerItems.length === 0 ? (
                    <li className="py-8 text-center text-xs text-slate-400">No items in your Estate Locker yet.</li>
                  ) : (
                    lockerItems.map((item) => (
                      <li key={item.id} className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50">
                        <div>
                          <div className="text-sm font-medium text-slate-900">{item.name}</div>
                          <div className="text-xs text-slate-500">{item.category}</div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`text-sm font-mono font-medium ${
                              item.type === 'asset' ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {item.type === 'asset' ? '+' : '-'}
                            {formatMoney(item.amount, state.currency)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setLockerItems((prev) => prev.filter((x) => x.id !== item.id))}
                            className="text-slate-400 hover:text-rose-600"
                            title="Remove"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'advisory' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-teal-700" />
                <h2 className="text-base font-semibold text-slate-900">Book a Free Wasiat &amp; Hibah Consultation</h2>
              </div>
              <p className="text-xs text-slate-500">
                Connect with a licensed Islamic estate planner (As-Salihin, Wasiyyah Shoppe, or Takaful Wealth Advisor) to review your Faraid results.
              </p>

              {leadSubmitted ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <h3 className="text-sm font-semibold text-emerald-900">Request Received!</h3>
                  <p className="text-xs text-emerald-800">
                    Thank you, <strong>{leadForm.name}</strong>. A certified estate planner will contact you via WhatsApp/Phone ({leadForm.phone}) within 24 hours.
                  </p>
                  <button
                    type="button"
                    onClick={() => setLeadSubmitted(false)}
                    className="mt-2 text-xs font-medium text-emerald-700 underline"
                  >
                    Submit another request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleLeadSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ahmad bin Abdullah"
                      value={leadForm.name}
                      onChange={(e) => setLeadForm((p) => ({ ...p, name: e.target.value }))}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">WhatsApp / Phone *</label>
                      <input
                        type="tel"
                        required
                        placeholder="+60 12-345 6789"
                        value={leadForm.phone}
                        onChange={(e) => setLeadForm((p) => ({ ...p, phone: e.target.value }))}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
                      <input
                        type="email"
                        placeholder="ahmad@example.com"
                        value={leadForm.email}
                        onChange={(e) => setLeadForm((p) => ({ ...p, email: e.target.value }))}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">I am interested in</label>
                    <select
                      value={leadForm.interest}
                      onChange={(e) => setLeadForm((p) => ({ ...p, interest: e.target.value }))}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                    >
                      <option>Hibah &amp; Wasiat Package</option>
                      <option>Property Hibah (Deklarasi Hibah)</option>
                      <option>Hibah Takaful (Income Replacement)</option>
                      <option>Estate Settlement / Pusaka Kecil</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Notes (Optional)</label>
                    <textarea
                      rows={3}
                      placeholder="Any specific questions about your heirs or property..."
                      value={leadForm.notes}
                      onChange={(e) => setLeadForm((p) => ({ ...p, notes: e.target.value }))}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition"
                  >
                    Request Free Consultation
                  </button>
                </form>
              )}
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-sm">
                <h3 className="text-sm font-semibold text-slate-900">Why Plan Beyond Faraid?</h3>
                <ul className="space-y-2.5 text-xs text-slate-600">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Protect Your Spouse:</strong> Under Faraid, a wife receives 1/8 if there are children. A <strong>Hibah</strong> ensures she keeps the family home.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Adopted &amp; Stepchildren:</strong> They do not inherit under Faraid, but can receive up to 1/3 via <strong>Wasiat</strong> or 100% via <strong>Hibah</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Avoid Frozen Assets:</strong> Appointing a <em>Wasi</em> (Executor) speeds up Amanah Raya / Pejabat Pusaka Kecil administration.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
