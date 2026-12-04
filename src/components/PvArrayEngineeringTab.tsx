import React, { useState, useMemo, useEffect } from 'react';
import { Sun, Cpu, AlertTriangle, CheckCircle2, Layers, Zap, Eye, Search } from 'lucide-react';
import { type PvArrayDesignResult, type ModuleSpecs, type InverterSpecs } from '../engine/pvEngineAdvanced';
import { type InverterClusteringResult } from '../engine/inverterClustering';
import { CatalogRepository, type EnhancedCatalogModule, type EnhancedCatalogInverter } from '../engine/catalogRepository';
import { type ClimateCity, getDefaultClimateCity } from '../engine/climaticData';
import { ShadingAnalysisSubTab } from './ShadingAnalysisSubTab';
import { assessSaltCorrosion, type SaltCorrosionOutput } from '../engine/corrosion/saltCorrosionEngine';
import { type TrackerConfig, computeTrackerState } from '../engine/tracker/backtrackingEngine';
import { calculateEnvironmentalAging, type EnvironmentalAgingResult } from '../engine/environmentalAgingEngine';
import type { InstallationEnvironment } from '../engine/types/climateTypes';
import { resolveArrayAcReferenceKw } from '../engine/systemModeCapacity';

// A selected project snapshot is authoritative; a reused catalog ID alone does
// not establish that its physical/electrical specifications still match.
function moduleFromCatalog(found: EnhancedCatalogModule): ModuleSpecs {
  return {
    id: found.id, origin: found.origin, manufacturer: found.manufacturer, modelName: found.modelName,
    pmpWatts: found.pmpWatts, vocVolts: found.vocVolts, vmpVolts: found.vmpVolts,
    iscAmps: found.iscAmps, impAmps: found.impAmps, tempCoeffVocPct: found.tempCoeffVocPct,
    tempCoeffPmpPct: found.tempCoeffPmpPct, tempCoeffVmpPct: found.tempCoeffVmpPct, noctC: found.noctC ?? 45,
    lengthM: found.lengthMm / 1000, widthM: found.widthMm / 1000,
    weightKg: found.weightKg, bifacialityFactor: found.bifacialityFactor,
  };
}

function inverterFromCatalog(found: EnhancedCatalogInverter): InverterSpecs {
  return {
    id: found.id, origin: found.origin, manufacturer: found.manufacturer, modelName: found.modelName,
    pnomAcKw: found.pnomKw, vdcMaxVolts: found.vdcMaxVolts, vmpptMinVolts: found.vmpptMinVolts,
    vmpptMaxVolts: found.vmpptMaxVolts, mpptRatingEvidence: found.mpptRatingEvidence,
    iscMaxAmpsPerMppt: found.iscMaxAmpsPerMppt ?? (found.technology === 'mv_turnkey' ? 120 : 26),
    imppMaxAmpsPerMppt: found.imppMaxAmpsPerMppt ?? (found.technology === 'mv_turnkey' ? 100 : 22), mpptChannelsCount: found.mpptCount,
    efficiencyMaxPct: found.efficiencyMaxPct, isThreePhase: found.isThreePhase,
  };
}

function matchesCatalogProjection(snapshot: object, projection: object): boolean {
  const actual = snapshot as Record<string, unknown>;
  return Object.entries(projection).every(([key, value]) => Object.is(actual[key], value));
}

interface PvArrayEngineeringTabProps {
  selectedModule: ModuleSpecs;
  onModuleChange: (mod: ModuleSpecs) => void;
  selectedInverter: InverterSpecs;
  onInverterChange: (inv: InverterSpecs) => void;
  arrayDesign: PvArrayDesignResult;
  inverterClustering: InverterClusteringResult;
  city?: ClimateCity;
  systemMode?: 'powerplant' | 'ongrid' | 'offgrid';
  targetPowerplantCapacityKw?: number;
  annualYieldMwh?: number;
  trackerConfig?: TrackerConfig | null;
  onTrackerConfigChange?: (cfg: TrackerConfig | null) => void;
  cityLatitude?: number;
  installationEnvironment?: InstallationEnvironment;
  lang?: 'fa' | 'en';
}

export const PvArrayEngineeringTab: React.FC<PvArrayEngineeringTabProps> = ({
  selectedModule,
  onModuleChange,
  selectedInverter,
  onInverterChange,
  arrayDesign,
  inverterClustering,
  city = getDefaultClimateCity(),
  systemMode = 'powerplant',
  targetPowerplantCapacityKw = 1000,
  annualYieldMwh,
  trackerConfig = null,
  onTrackerConfigChange,
  cityLatitude = 35.69,
  installationEnvironment = 'ground_mount',
  lang = 'fa',
}) => {
  const [gcrInput, setGcrInput] = useState(0.33);
  const [axisTiltInput, setAxisTiltInput] = useState(0);
  const [maxRotInput, setMaxRotInput] = useState(60);
  const isEn = lang === 'en';
  const arrayAcReferenceKw = resolveArrayAcReferenceKw(
    systemMode,
    targetPowerplantCapacityKw,
    arrayDesign.totalInverterAcCapacityKw ?? 0
  );
  const isUtilityPowerplant = systemMode === 'powerplant';
  const [activeSubTab, setActiveSubTab] = useState<'sizing' | 'shading'>('sizing');

  // Search & Filter state
  const [moduleSearch, setModuleSearch] = useState('');
  const [inverterSearch, setInverterSearch] = useState('');
  const [inverterCategory, setInverterCategory] = useState<'all' | 'string' | 'turnkey' | 'hybrid' | 'microinverter'>('all');
  // Area 2 (IEC 62109-1 / IEC 61853): user selects WHERE the inverter is installed.
  // 'auto' = derive from mounting environment (legacy); 'outdoor' = open air (outdoor
  // ambient); 'enclosed' = user-entered ambient (conditioned switchroom).
  const [inverterInstallLocation, setInverterInstallLocation] = useState<'auto' | 'outdoor' | 'enclosed'>('auto');
  const [enclosedAmbientTempInput, setEnclosedAmbientTempInput] = useState('');
  const [corrosion, setCorrosion] = useState<SaltCorrosionOutput | null>(null);

  // Salt corrosion / ISO 9223 inverter derating (resolved via OSM Nominatim shoreline distance)
  useEffect(() => {
    let mounted = true;
    if (!city) { setCorrosion(null); return; }
    assessSaltCorrosion({ latitude: city.latitude, longitude: city.longitude, resolveDistance: true })
      .then((res) => { if (mounted) setCorrosion(res); })
      .catch(() => { if (mounted) setCorrosion(null); });
    return () => { mounted = false; };
  }, [city]);

  // Catalog Repository Reactive Store
  const [catalogVersion, setCatalogVersion] = useState(0);
  useEffect(() => {
    return CatalogRepository.getInstance().subscribe(() => {
      setCatalogVersion((v) => v + 1);
    });
  }, []);

  const allModules = useMemo(() => {
    void catalogVersion;
    return CatalogRepository.getInstance().getModules();
  }, [catalogVersion]);
  const allInverters = useMemo(() => {
    void catalogVersion;
    return CatalogRepository.getInstance().getInverters();
  }, [catalogVersion]);
  const matchingModule = allModules.find((item) => item.id === selectedModule.id &&
    matchesCatalogProjection(selectedModule, moduleFromCatalog(item)) &&
    selectedModule.tempCoeffIscPct === undefined);
  const matchingInverter = allInverters.find((item) => item.id === selectedInverter.id &&
    matchesCatalogProjection(selectedInverter, inverterFromCatalog(item)));
  const selectedModulePickerValue = matchingModule?.id ?? '__selected_module_snapshot__';
  const selectedInverterPickerValue = matchingInverter?.id ?? '__selected_inverter_snapshot__';

  // Filtered Modules
  const filteredModules = useMemo(() => {
    return allModules.filter((m) => {
      const q = moduleSearch.toLowerCase();
      return (
        m.manufacturer.toLowerCase().includes(q) ||
        m.modelName.toLowerCase().includes(q) ||
        m.pmpWatts.toString().includes(q) ||
        m.cellType.toLowerCase().includes(q)
      );
    });
  }, [allModules, moduleSearch]);

  // Filtered Inverters:
  // RULE (Item 5): MV Turnkey stations (MW capacity) MUST ONLY be active/selectable in Powerplant mode!
  const filteredInverters = useMemo(() => {
    return allInverters.filter((inv) => {
      // If not powerplant, exclude mv_turnkey
      if (systemMode !== 'powerplant' && inv.technology === 'mv_turnkey') {
        return false;
      }

      // Filter by category pill if chosen
      if (inverterCategory === 'string' && (inv.technology !== 'string_inverter' || inv.type === 'microinverter')) return false;
      if (inverterCategory === 'microinverter' && inv.type !== 'microinverter') return false;
      if (inverterCategory === 'turnkey' && inv.technology !== 'mv_turnkey') return false;
      if (inverterCategory === 'hybrid' && inv.technology !== 'hybrid_offgrid') return false;

      const q = inverterSearch.toLowerCase();
      return (
        inv.manufacturer.toLowerCase().includes(q) ||
        inv.modelName.toLowerCase().includes(q) ||
        inv.pnomKw.toString().includes(q)
      );
    });
  }, [allInverters, systemMode, inverterCategory, inverterSearch]);

  return (
    <div className="space-y-6">
      <div role="note" data-testid="electrical-readiness" className="p-3 border border-amber-500 text-sm">
        {isEn ? 'Electrical readiness: ' : 'آمادگی دادهٔ الکتریکی: '}{arrayDesign.electricalReadiness.status} —
        {isEn ? 'Legacy voltage/current feasibility flags are internal screens, not conformity or verified rating-basis approval. ' : 'پرچم‌های سازگاری قدیمی فقط غربالگری داخلی‌اند، نه انطباق یا تأیید مبنای جریان. '}
        {arrayDesign.electricalReadiness.reasons.join(' ')}
      </div>
      {/* PR-2a-7-P0-FOLLOWUP (ISSUE-2b): Target vs Designed vs Expected — two-step sizing visibility */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3 bg-industrial-surface border border-industrial-border rounded-lg" data-testid="array-ac-reference-card">
          <div className="text-xs text-slate-400">
            {isUtilityPowerplant
              ? (lang === 'fa' ? 'ظرفیت هدف نیروگاه (AC اسمی)' : 'Powerplant Target (AC nameplate)')
              : (lang === 'fa' ? 'ظرفیت طراحی‌شده اینورتر (AC)' : 'Designed Inverter Capacity (AC)')}
          </div>
          <div className="text-xl font-bold font-mono text-white mt-1" data-testid="array-ac-reference">
            {arrayAcReferenceKw !== null
              ? <>{arrayAcReferenceKw.toFixed(1)} <span className="text-xs">kW AC</span></>
              : (lang === 'fa' ? 'ناموجود' : 'N/A')}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {isUtilityPowerplant
              ? (lang === 'fa' ? 'ورودی صریح کاربر' : 'Explicit user target')
              : arrayAcReferenceKw !== null
                ? (lang === 'fa' ? 'جمع ظرفیت AC اینورترهای سایزشده از بار' : 'Aggregate inverter AC capacity sized from loads')
                : (lang === 'fa' ? 'ظرفیت اینورتر طراحی نشده است' : 'No inverter capacity is currently sized')}
          </div>
        </div>

        <div className="p-3 bg-industrial-surface border border-industrial-border rounded-lg">
          <div className="text-xs text-slate-400">
            {lang === 'fa' ? 'ظرفیت طراحی‌شده (DC)' : 'Designed Array (DC)'}
          </div>
          <div className="text-xl font-bold font-mono text-industrial-accent mt-1" data-testid="array-dc-capacity">
            {arrayDesign.totalPvCapacityKwp.toFixed(1)} <span className="text-xs">kWp DC</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5" data-testid="array-dc-ac-ratio">
            {arrayAcReferenceKw !== null
              ? `DC/AC = ${(arrayDesign.totalPvCapacityKwp / arrayAcReferenceKw).toFixed(2)}`
              : (lang === 'fa' ? 'نسبت DC/AC نامرتبط: ظرفیت اینورتر ناموجود' : 'DC/AC N/A: inverter capacity unavailable')}
          </div>
        </div>

        <div className="p-3 bg-industrial-surface border border-industrial-border rounded-lg">
          <div className="text-xs text-slate-400">
            {lang === 'fa' ? 'تولید سالانه پیش‌بینی‌شده' : 'Expected Annual Yield'}
          </div>
          <div className="text-xl font-bold font-mono text-industrial-success mt-1">
            {(annualYieldMwh ?? 0).toLocaleString()} <span className="text-xs">MWh/yr</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {lang === 'fa' ? 'بر اساس ۱۴ مرحله waterfall' : 'From 14-stage waterfall'}
          </div>
        </div>
      </div>

      {/* PR-2a-7: Single-axis tracker with slope-aware backtracking */}
      <div className="studio-card">
        <div className="flex flex-wrap items-center gap-3 text-xs mb-3">
          <span className="font-semibold text-slate-300">
            {lang === 'fa' ? 'معماری tracker:' : 'Tracker Architecture:'}
          </span>
          <label htmlFor="tracker-fixed-tilt" className="flex items-center gap-1.5 cursor-pointer">
            <input
              id="tracker-fixed-tilt"
              type="radio"
              name="trackerMode"
              checked={trackerConfig === null}
              onChange={() => onTrackerConfigChange?.(null)}
              className="accent-sky-400"
            />
            <span>{lang === 'fa' ? 'شیب ثابت (Fixed Tilt)' : 'Fixed Tilt'}</span>
          </label>
          <label htmlFor="tracker-1axis" className="flex items-center gap-1.5 cursor-pointer">
            <input
              id="tracker-1axis"
              type="radio"
              name="trackerMode"
              checked={trackerConfig !== null}
              onChange={() => onTrackerConfigChange?.({ gcr: gcrInput, axisTiltDeg: axisTiltInput, maxRotationDeg: maxRotInput, enableBacktracking: true, albedo: 0.2, latitudeDeg: cityLatitude })}
              className="accent-amber-400"
            />
            <span className="text-industrial-warning font-bold">
              {lang === 'fa' ? 'ترکر تک‌محوره با Backtracking' : '1-Axis Tracker (with Backtracking)'}
            </span>
          </label>
        </div>
        {trackerConfig !== null && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label htmlFor="tracker-gcr-input" className="text-slate-400 block mb-1">GCR (0.30-0.45):</label>
              <input id="tracker-gcr-input" type="number" step="0.01" min="0.1" max="0.9" value={gcrInput}
                onChange={(e) => { const v = Math.min(0.9, Math.max(0.1, parseFloat(e.target.value) || 0.33)); setGcrInput(v); onTrackerConfigChange?.({ ...trackerConfig, gcr: v }); }}
                className="studio-input w-full font-mono" />
            </div>
            <div>
              <label htmlFor="tracker-axis-tilt-input" className="text-slate-400 block mb-1">{lang === 'fa' ? 'شیب محور (درجه)' : 'Axis tilt (deg)'}:</label>
              <input id="tracker-axis-tilt-input" type="number" step="1" min="-30" max="30" value={axisTiltInput}
                onChange={(e) => { const v = Math.min(30, Math.max(-30, parseFloat(e.target.value) || 0)); setAxisTiltInput(v); onTrackerConfigChange?.({ ...trackerConfig, axisTiltDeg: v }); }}
                className="studio-input w-full font-mono" />
            </div>
            <div>
              <label htmlFor="tracker-max-rotation-input" className="text-slate-400 block mb-1">{lang === 'fa' ? 'حداکثر چرخش (درجه)' : 'Max rotation (deg)'}:</label>
              <input id="tracker-max-rotation-input" type="number" step="5" min="15" max="90" value={maxRotInput}
                onChange={(e) => { const v = Math.min(90, Math.max(15, parseFloat(e.target.value) || 60)); setMaxRotInput(v); onTrackerConfigChange?.({ ...trackerConfig, maxRotationDeg: v }); }}
                className="studio-input w-full font-mono" />
            </div>
          </div>
        )}
        {trackerConfig !== null && (() => {
          // Live sample: winter solstice noon at site latitude
          let st: ReturnType<typeof computeTrackerState> | null = null;
          let trackerWarning = false;
          try {
            const lat = cityLatitude * (Math.PI / 180);
            const decl = -23.45 * (Math.PI / 180);
            const sinElev = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl);
            const zenithRad = Math.PI / 2 - Math.asin(sinElev);
            // BUG-10: clamp inputs to physical ranges (GCR, max rotation, axis tilt)
            const safeConfig: TrackerConfig = {
              ...trackerConfig,
              gcr: Math.min(0.9, Math.max(0.1, trackerConfig.gcr)) || 0.33,
              maxRotationDeg: Math.min(90, Math.max(15, trackerConfig.maxRotationDeg)) || 60,
              axisTiltDeg: Math.min(30, Math.max(-30, trackerConfig.axisTiltDeg)) || 0,
            };
            st = computeTrackerState({ zenithRad, azimuthRad: Math.PI }, safeConfig);
          } catch {
            trackerWarning = true;
          }
          if (trackerWarning || st === null) {
            return (
              <div className="mt-3 text-[11px] font-mono text-amber-400">
                {lang === 'fa'
                  ? 'هشدار: محاسبه وضعیت ردیاب با این تنظیمات ممکن نیست — مقادیر GCR، بیشینه چرخش و شیب محور را بررسی کنید.'
                  : 'Warning: tracker state could not be computed with these inputs — check GCR, max rotation, and axis tilt ranges.'}
              </div>
            );
          }
          return (
            <div className="mt-3 text-[11px] font-mono text-industrial-accent">
              {lang === 'fa'
                ? `زاویه چرخش نمونه (noon انقلاب زمستانی): ${st.rotationDeg.toFixed(2)}° | true-tracking: ${st.trueTrackingDeg.toFixed(2)}° | AOI: ${st.aoiDeg.toFixed(2)}°`
                : `Sample rotation (winter-solstice noon): ${st.rotationDeg.toFixed(2)} deg | true-tracking: ${st.trueTrackingDeg.toFixed(2)} deg | AOI: ${st.aoiDeg.toFixed(2)} deg`}
            </div>
          );
        })()}
      </div>

      {/* Sub-Tab Navigation Header */}
      <div className="flex border-b border-industrial-border pb-2 gap-2">
        <button
          onClick={() => setActiveSubTab('sizing')}
          className={`flex items-center gap-2 px-4 py-2 text-xs md:text-sm font-semibold rounded-lg transition-colors ${
            activeSubTab === 'sizing'
              ? 'bg-sky-600 text-theme-strong'
              : 'text-slate-400 hover:text-theme-strong hover:bg-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>{isEn ? 'Array & Inverter Sizing' : 'پیکربندی استرینگ‌ها و اینورتر'}</span>
        </button>
        <button
          onClick={() => setActiveSubTab('shading')}
          className={`flex items-center gap-2 px-4 py-2 text-xs md:text-sm font-semibold rounded-lg transition-colors ${
            activeSubTab === 'shading'
              ? 'bg-sky-600 text-theme-strong'
              : 'text-slate-400 hover:text-theme-strong hover:bg-slate-800'
          }`}
        >
          <Eye className="w-4 h-4 text-industrial-warning" />
          <span>{isEn ? '3D Shading & Sun Path Analysis' : 'تحلیل سه‌بعدی سایه‌اندازی و مسیر خورشید'}</span>
        </button>
      </div>

      {activeSubTab === 'shading' ? (
        <ShadingAnalysisSubTab
          city={city}
          tiltAngleDeg={city.optimalTiltAnnualDeg || 28}
          lang={lang}
        />
      ) : (
        <div className="space-y-6">
          {/* Title Card */}
          <div className="studio-card">
            <h1 className="text-xl font-bold text-industrial-accent mb-1 flex items-center gap-2">
              <Sun className="w-5 h-5 text-industrial-warning" />
              {isEn
                ? 'PV Array Sizing & Inverter Clustering (IEC 62548)'
                : 'مهندسی آرایه فتوولتائیک و کلاسترینگ اینورتر (PV Array & Inverter Engineering)'}
            </h1>
            <p className="text-slate-400 text-xs">
              {isEn
                ? 'String voltage optimization based on winter extreme Voc (NEC 690.7), NOCT thermal loss factor, and intelligent inverter matching.'
                : 'پیکربندی استرینگ‌ها بر اساس ولتاژ MPPT و سرمای زمستان (NEC 690.7)، ضریب افت حرارتی NOCT، و کلاسترینگ هوشمند اینورترها'}
            </p>
          </div>

          {/* Hardware Selectors with Search & Filtering */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. Module Picker */}
            <div className="studio-card">
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="pv-module-picker-select" className="text-xs font-semibold text-slate-300">
                  {isEn ? 'Select PV Module Model:' : 'انتخاب مدل پنل فتوولتائیک:'}
                </label>
                <span className="text-industrial-warning font-mono font-bold text-xs">{selectedModule.pmpWatts}W TOPCon</span>
              </div>

              {/* Module Search Bar */}
              <div className="relative mb-2">
                <Search className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder={isEn ? 'Search modules (e.g., Jinko, 585W, TOPCon)...' : 'جستجوی پنل (جینکو، ۵۸۵، تاپ‌کان)...'}
                  value={moduleSearch}
                  onChange={(e) => setModuleSearch(e.target.value)}
                  className="studio-input text-xs pr-8 py-1.5 w-full"
                />
              </div>

              <select
                id="pv-module-picker-select"
                value={selectedModulePickerValue}
                onChange={(e) => {
                  const found = allModules.find((m) => m.id === e.target.value);
                  if (found) onModuleChange(moduleFromCatalog(found));
                }}
                className="studio-input text-xs w-full"
              >
                {(!matchingModule || !filteredModules.some((item) => item.id === matchingModule.id)) && (
                  <option value={selectedModulePickerValue}>
                    {matchingModule
                      ? (isEn ? 'Selected catalog record (filtered)' : 'رکورد انتخاب‌شده کاتالوگ (فیلترشده)')
                      : (isEn ? 'Selected snapshot (not an exact catalog match)' : 'مشخصات انتخاب‌شده (مطابق کامل کاتالوگ نیست)')}
                    {' — '}{selectedModule.id ?? (isEn ? 'legacy ID missing' : 'شناسه قدیمی/نامشخص')}: {selectedModule.manufacturer} {selectedModule.modelName}
                    {'; '}{selectedModule.lengthM ?? '?'}×{selectedModule.widthM ?? '?'}m; {selectedModule.weightKg ?? '?'}kg
                  </option>
                )}
                {filteredModules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.manufacturer} {m.modelName} ({m.pmpWatts}W - {m.cellType}; {m.lengthMm}×{m.widthMm}mm; {m.weightKg}kg; {m.origin}; ID {m.id})
                  </option>
                ))}
              </select>

              <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-slate-300 bg-industrial-surface/60 p-2.5 rounded border border-industrial-border/60">
                <div>Voc: <strong className="font-mono text-industrial-accent">{selectedModule.vocVolts}V</strong></div>
                <div>Vmp: <strong className="font-mono text-industrial-accent">{selectedModule.vmpVolts}V</strong></div>
                <div>Isc: <strong className="font-mono text-industrial-success">{selectedModule.iscAmps}A</strong></div>
                <div>{isEn ? 'Voc Temp Coeff:' : 'ضریب دما Voc:'} <span className="font-mono">{selectedModule.tempCoeffVocPct}%/°C</span></div>
                <div>{isEn ? 'Pmp Temp Coeff:' : 'ضریب دما Pmp:'} <span className="font-mono">{selectedModule.tempCoeffPmpPct}%/°C</span></div>
                <div>{isEn ? 'Dimensions:' : 'ابعاد:'} <span className="font-mono">{typeof selectedModule.lengthM === 'number' && typeof selectedModule.widthM === 'number' && Number.isFinite(selectedModule.lengthM) && Number.isFinite(selectedModule.widthM) && selectedModule.lengthM > 0 && selectedModule.widthM > 0 ? `${selectedModule.lengthM.toFixed(2)}×${selectedModule.widthM.toFixed(2)}m` : (isEn ? 'UNASSESSED — dimensions unavailable' : 'ارزیابی‌نشده — ابعاد موجود نیست')}</span></div>
              </div>
            </div>

            {/* 2. Inverter Picker with Powerplant/Turnkey Enforcement */}
            <div className="studio-card">
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="pv-inverter-picker-select" className="text-xs font-semibold text-slate-300">
                  {isEn ? 'Select Solar Inverter Model:' : 'انتخاب مدل اینورتر خورشیدی:'}
                </label>
                <span className="text-industrial-accent font-mono font-bold text-xs">{selectedInverter.pnomAcKw} kW AC</span>
              </div>

              {/* Inverter Quick Category Tabs */}
              <div className="flex flex-wrap items-center gap-1 mb-2">
                <button
                  type="button"
                  onClick={() => setInverterCategory('all')}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                    inverterCategory === 'all' ? 'bg-sky-500 text-theme-strong' : 'bg-slate-800 text-slate-400 hover:text-theme-strong'
                  }`}
                >
                  {isEn ? 'All' : 'همه'}
                </button>
                <button
                  type="button"
                  onClick={() => setInverterCategory('string')}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                    inverterCategory === 'string' ? 'bg-sky-500 text-theme-strong' : 'bg-slate-800 text-slate-400 hover:text-theme-strong'
                  }`}
                >
                  {isEn ? 'String Inverters' : 'اینورترهای رشته‌ای (String)'}
                </button>
                <button
                  type="button"
                  onClick={() => setInverterCategory('microinverter')}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                    inverterCategory === 'microinverter' ? 'bg-amber-600 text-theme-strong' : 'bg-slate-800 text-amber-300 hover:text-amber-200'
                  }`}
                >
                  {isEn ? 'Microinverters' : 'میکرواینورترها'}
                </button>
                {systemMode === 'powerplant' && (
                  <button
                    type="button"
                    onClick={() => setInverterCategory('turnkey')}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                      inverterCategory === 'turnkey' ? 'bg-purple-600 text-theme-strong' : 'bg-slate-800 text-purple-300 hover:text-theme-strong'
                    }`}
                  >
                    {isEn ? 'MV Turnkey Stations' : 'پست‌های Turnkey کانتینری'}
                  </button>
                )}
                {systemMode !== 'powerplant' && (
                  <button
                    type="button"
                    onClick={() => setInverterCategory('hybrid')}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                      inverterCategory === 'hybrid' ? 'bg-industrial-success text-theme-strong' : 'bg-slate-800 text-industrial-success hover:text-theme-strong'
                    }`}
                  >
                    {isEn ? 'Hybrid / Off-Grid' : 'هیبرید و آفگرید'}
                  </button>
                )}
              </div>

              {/* Inverter Search Bar */}
              <div className="relative mb-2">
                <Search className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder={
                    isEn
                      ? systemMode === 'powerplant'
                        ? 'Search inverters (Huawei 330kW, Sungrow 3.125MW, Solis)...'
                        : 'Search string & hybrid inverters (Deye, Growatt, SMA)...'
                      : 'جستجوی مدل اینورتر...'
                  }
                  value={inverterSearch}
                  onChange={(e) => setInverterSearch(e.target.value)}
                  className="studio-input text-xs pr-8 py-1.5 w-full"
                />
              </div>

              <select
                id="pv-inverter-picker-select"
                value={selectedInverterPickerValue}
                onChange={(e) => {
                  const found = allInverters.find((i) => i.id === e.target.value);
                  if (found) onInverterChange(inverterFromCatalog(found));
                }}
                className="studio-input text-xs w-full"
              >
                {(!matchingInverter || !filteredInverters.some((item) => item.id === matchingInverter.id)) && (
                  <option value={selectedInverterPickerValue}>
                    {matchingInverter
                      ? (isEn ? 'Selected catalog record (filtered)' : 'رکورد انتخاب‌شده کاتالوگ (فیلترشده)')
                      : (isEn ? 'Selected snapshot (not an exact catalog match)' : 'مشخصات انتخاب‌شده (مطابق کامل کاتالوگ نیست)')}
                    {' — '}{selectedInverter.id ?? (isEn ? 'legacy ID missing' : 'شناسه قدیمی/نامشخص')}: {selectedInverter.manufacturer} {selectedInverter.modelName}; {selectedInverter.pnomAcKw}kW
                  </option>
                )}
                {filteredInverters.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.technology === 'mv_turnkey' ? '⚡ [MV Turnkey] ' : ''}
                    {i.manufacturer} {i.modelName} ({i.pnomKw >= 1000 ? `${(i.pnomKw / 1000).toFixed(2)}MW` : `${i.pnomKw}kW`} - {i.isThreePhase ? '3P' : '1P'})
                  </option>
                ))}
              </select>

              <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-slate-300 bg-industrial-surface/60 p-2.5 rounded border border-industrial-border/60">
                <div>Vdc Max: <strong className="font-mono text-industrial-error">{selectedInverter.vdcMaxVolts}V</strong></div>
                <div>MPPT Min: <strong className="font-mono text-industrial-accent">{selectedInverter.vmpptMinVolts}V</strong></div>
                <div>MPPT Max: <strong className="font-mono text-industrial-accent">{selectedInverter.vmpptMaxVolts}V</strong></div>
                <div>{isEn ? 'MPPT Channels:' : 'تعداد MPPT:'} <span className="font-mono font-bold">{selectedInverter.mpptChannelsCount} {isEn ? 'Ch' : 'کانال'}</span></div>
                <div>{isEn ? 'Inverter AC output:' : 'خروجی AC اینورتر:'} <span>{selectedInverter.isThreePhase ? (isEn ? 'Three-phase' : 'سه‌فاز') : (isEn ? 'Single-phase' : 'تک‌فاز')} / {selectedInverter.acVoltageVac === undefined ? (isEn ? 'voltage unknown' : 'ولتاژ نامعلوم') : `${selectedInverter.acVoltageVac} V`}</span></div>
                <div>{isEn ? 'Efficiency:' : 'راندمان:'} <span className="font-mono text-industrial-success">{selectedInverter.efficiencyMaxPct}%</span></div>
                {corrosion && (
                  <div>{isEn ? 'Salt Corrosion Derate:' : 'تأثیر شوری:'} <span className={`font-mono font-bold text-xs ${corrosion.inverterDeratePct > 0 ? 'text-industrial-error' : 'text-industrial-success'}`}>-{corrosion.inverterDeratePct}% → MTBF ×${(1 - corrosion.inverterDeratePct / 100).toFixed(2)}</span></div>
                )}
              </div>
            </div>
          </div>

          {/* Sizing & String Configuration Results */}
          <div className="studio-card">
            <h3 className="font-bold text-industrial-accent text-sm mb-3 flex items-center gap-2">
              <Layers className="w-4 h-4 text-industrial-accent" />
              {isEn ? 'Array String Configuration & MPPT Verification' : 'پیکربندی استرینگ‌ها و آرایه خورشیدی (String Configuration)'}
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs mb-4">
              <div className="p-3 bg-industrial-surface/80 border border-industrial-border rounded-lg">
                <span className="text-slate-400 block mb-0.5">{isEn ? 'Total Array DC Peak' : 'توان کل آرایه DC'}</span>
                <span className="text-lg font-bold font-mono text-industrial-warning">
                  {arrayDesign.totalPvCapacityKwp.toFixed(2)} kWp
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">{arrayDesign.totalModulesCount} {isEn ? 'Modules' : 'عدد پنل'}</span>
              </div>

              <div className="p-3 bg-industrial-surface/80 border border-industrial-border rounded-lg">
                <span className="text-slate-400 block mb-0.5">{isEn ? 'String Architecture' : 'پیکربندی رشته‌ها'}</span>
                <span className="text-lg font-bold font-mono text-industrial-accent">
                  {arrayDesign.parallelStringsCount}P × {arrayDesign.modulesPerString}S
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  {isEn
                    ? `Allowed: ${arrayDesign.minModulesPerStringAllowed} to ${arrayDesign.maxModulesPerStringAllowed} mod/str`
                    : `مجاز: ${arrayDesign.minModulesPerStringAllowed} تا ${arrayDesign.maxModulesPerStringAllowed} در استرینگ`}
                </span>
              </div>

              <div className="p-3 bg-industrial-surface/80 border border-industrial-border rounded-lg">
                <span className="text-slate-400 block mb-0.5">{isEn ? 'Coldest Day Voc,max' : 'ولتاژ سردترین روز (Voc,max)'}</span>
                <span className="text-lg font-bold font-mono text-industrial-accent">
                  {arrayDesign.stringVocMaxColdVolts.toFixed(1)} V
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  {isEn ? 'Inverter Max:' : 'سقف اینورتر:'} {selectedInverter.vdcMaxVolts}V (
                  {arrayDesign.stringVocMaxColdVolts <= selectedInverter.vdcMaxVolts ? (isEn ? '✓ Safe' : '✓ ایمن') : (isEn ? '✗ High' : '✗ خطر')})
                </span>
              </div>

              <div className="p-3 bg-industrial-surface/80 border border-industrial-border rounded-lg">
                <span className="text-slate-400 block mb-0.5">{isEn ? 'DC-to-AC Ratio (ILR)' : 'نسبت DC به AC'}</span>
                <span data-testid="array-designed-dc-ac-ratio" className="text-lg font-bold font-mono text-industrial-success">
                  {arrayDesign.dcAcRatio.toFixed(2)}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  {arrayDesign.dcAcRatio <= 1.35 ? (isEn ? 'Optimal (No Clipping)' : 'بهینه بدون Clipping') : (isEn ? 'Potential Inverter Clipping' : 'ممکن است افت برش داشته باشد')}
                </span>
              </div>
            </div>

            {/* Area and Inter-row shading */}
            <div className="p-3 bg-industrial-surface/60 rounded-lg border border-industrial-border/60 text-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <span className="text-slate-400 block">{isEn ? 'Net Module Active Area:' : 'مساحت خالص پنل‌ها:'}</span>
                <span className="text-theme-strong font-mono font-bold text-sm">
                  {Math.round(arrayDesign.netArrayAreaM2)} {isEn ? 'm²' : 'متر مربع'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">{isEn ? 'Required Row Pitch Spacing:' : 'فاصله ردیف‌ها جهت عدم سایه‌اندازی (Pitch):'}</span>
                <span className="text-sky-300 font-mono font-bold text-sm">
                  {arrayDesign.interRowSpacingM.toFixed(2)} {isEn ? 'm' : 'متر'}
                </span>
                <span className="text-[10px] text-slate-400 block">{isEn ? 'Winter Solstice Noon Criterion' : 'بر مبنای ظهر انقلاب زمستانی'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{isEn ? 'Gross Land Footprint Area:' : 'مساحت ناخالص عرصه مورد نیاز:'}</span>
                <span className="text-industrial-success font-mono font-bold text-sm">
                  {Math.round(arrayDesign.grossRequiredLandAreaM2)} {isEn ? 'm²' : 'متر مربع'}
                </span>
                <span className="text-[10px] text-slate-400 block">{isEn ? 'Includes access aisles & buffer' : 'شامل راهروهای دسترسی و نگهداری'}</span>
              </div>
            </div>

            {/* Warnings */}
            {arrayDesign.warnings.length > 0 && (
              <div className="mt-3 p-2.5 bg-industrial-warning/20 border border-industrial-warning/50 rounded-lg text-xs text-industrial-warning space-y-1">
                {arrayDesign.warnings.map((w, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-industrial-warning shrink-0" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Inverter Clustering & Auto Voltage Stepping */}
          <div className="studio-card">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-industrial-accent text-sm flex items-center gap-2">
                <Zap className="w-4 h-4 text-industrial-success" />
                {isEn ? 'Auto-Stepping & Inverter Paralleling Architecture' : 'سیستم تطبیق خودکار و کلاسترینگ اینورترها (Auto-Stepping & Paralleling)'}
              </h3>
              <span className="text-xs px-2.5 py-0.5 rounded-md bg-slate-800 text-sky-300 border border-industrial-border">
                {isEn ? 'Class:' : 'کلاس:'} {isEn ? inverterClustering.engineeringClass.titleEn : inverterClustering.engineeringClass.titleFa}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs mb-4">
              <div className="p-3 bg-industrial-surface/80 border border-industrial-border rounded-lg">
                <span className="text-slate-400 block mb-0.5">{isEn ? 'Inverter DC Bus Nominal Voltage' : 'ولتاژ نامی باس اینورتر (DC)'}</span>
                <span className="text-xl font-bold font-mono text-purple-400">
                  {inverterClustering.inverterDcBusNominalV} V DC
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  {isEn ? 'Budgeting heuristic: 80% of MPPT upper limit, not window midpoint' : 'فرض بودجه‌بندی: ۸۰٪ حد بالای MPPT، نه نقطه میانی پنجره'}
                </span>
              </div>

              <div className="p-3 bg-industrial-surface/80 border border-industrial-border rounded-lg">
                <span className="text-slate-400 block mb-0.5">{isEn ? 'Battery DC Bus Voltage (BESS)' : 'ولتاژ باس باتری (BESS)'}</span>
                <span className="text-xl font-bold font-mono text-purple-400">
                  {inverterClustering.batteryDcBusNominalV} V DC
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  {isEn ? 'Optimized for string voltage and safety' : inverterClustering.autoSteppingReasonFa}
                </span>
              </div>

              <div className="p-3 bg-industrial-surface/80 border border-industrial-border rounded-lg">
                <span className="text-slate-400 block mb-0.5">{isEn ? 'Required Inverter Units' : 'تعداد اینورترهای پارالل مورد نیاز'}</span>
                <span className="text-xl font-bold font-mono text-industrial-accent">
                  {inverterClustering.parallelUnitsCount} {isEn ? 'Units' : 'دستگاه'}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  {isEn ? 'Total AC Rating:' : 'مجموع ظرفیت:'} {inverterClustering.totalInverterCapacityKw} kW AC
                </span>
              </div>

              <div className="p-3 bg-industrial-surface/80 border border-industrial-border rounded-lg">
                <span className="text-slate-400 block mb-0.5">{isEn ? 'Continuous / Surge DC Bus Current' : 'جریان پیوسته / هجومی باسبار DC'}</span>
                <div className="font-mono text-slate-200 mt-1">
                  {isEn ? 'Continuous:' : 'پیوسته:'} <strong className="text-industrial-success">{inverterClustering.inverterDcContinuousCurrentAmps.toFixed(1)}A</strong>
                </div>
                <div className="font-mono text-slate-200">
                  {isEn ? 'Surge Peak:' : 'هجومی:'} <strong className="text-industrial-error">{inverterClustering.inverterDcSurgeCurrentAmps.toFixed(1)}A</strong>
                </div>
              </div>
            </div>

            {/* Health status badge */}
            <div className="p-3 bg-industrial-surface/60 rounded-lg border border-industrial-border/60 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs">
                {inverterClustering.healthStatus === 'compatible' ? (
                  <CheckCircle2 className="w-4 h-4 text-industrial-success shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-industrial-warning shrink-0" />
                )}
                <span className="font-semibold text-theme-strong">
                  {isEn
                    ? inverterClustering.healthStatus === 'compatible'
                      ? 'Compatible Clustering'
                      : inverterClustering.healthStatus === 'phase_incompatible'
                        ? 'Phase Incompatible'
                        : 'Upgrade Advised'
                    : inverterClustering.healthStatusTextFa}:
                </span>
                <span className="text-slate-300">
                  {isEn
                    ? inverterClustering.healthStatus === 'compatible'
                      ? 'Inverter capacity matches array Peak DC rating efficiently.'
                      : inverterClustering.healthStatus === 'phase_incompatible'
                        ? 'At least one AC load is three-phase; select a three-phase catalog inverter. Do not treat this unit as compatible.'
                        : 'Consider adding an additional parallel inverter.'
                    : inverterClustering.recommendationFa}
                </span>
              </div>
            </div>
            <div className="mt-2 px-3 py-2 rounded border border-amber-600/30 bg-amber-950/20 text-[10px] text-amber-200">
              {isEn
                ? `Apparent-power screen: ${inverterClustering.requiredApparentPowerKva === undefined ? 'not calculated (load PF unconfirmed)' : `${inverterClustering.requiredApparentPowerKva.toFixed(2)} kVA required`}. Selected catalog record has no verified kVA output field; compare against exact model nameplate before selection. Max modeled single-phase leg: ${Math.round(inverterClustering.maxSinglePhaseLegWatts ?? 0)} W.`
                : `غربالگری توان ظاهری: ${inverterClustering.requiredApparentPowerKva === undefined ? 'محاسبه نشد (PF بار تأیید نشده)' : `نیاز ${inverterClustering.requiredApparentPowerKva.toFixed(2)} kVA`}. رکورد کاتالوگ توان kVA تأییدشده ندارد؛ پیش از انتخاب با پلاک دقیق مدل تطبیق دهید. بیشینه بار مدل‌شده تک‌فاز: ${Math.round(inverterClustering.maxSinglePhaseLegWatts ?? 0)} W.`}
            </div>

            {/* Environmental Temperature, Dust & Equipment Aging Panel */}
            {(() => {
              const envAging: EnvironmentalAgingResult = calculateEnvironmentalAging({
                installationEnvironment,
                ambientTempMaxC: city.tempMaxC,
                ambientTempMinC: city.tempMinC,
                elevationM: city.elevationM,
                inverterInstallLocation: inverterInstallLocation === 'auto' ? undefined : inverterInstallLocation,
                enclosedAmbientTempC: inverterInstallLocation === 'enclosed' && enclosedAmbientTempInput.trim() !== ''
                  ? Number(enclosedAmbientTempInput)
                  : undefined,
                moduleNoctC: selectedModule.noctC,
                moduleTempCoeffPmpPct: selectedModule.tempCoeffPmpPct,
                inverterPnomAcKw: selectedInverter.pnomAcKw,
                siteTiltDeg: city.optimalTiltAnnualDeg || 30,
              });

              const isIndoors = envAging.inverterImpact.isInstalledIndoors;
              const totalDeratePct = envAging.inverterImpact.totalInverterDeratePct;
              const combinedFactor = (100.0 - totalDeratePct) / 100.0;
              const deratedUnitKw = Number((selectedInverter.pnomAcKw * combinedFactor).toFixed(1));
              const totalEffectiveKw = Number((inverterClustering.totalInverterCapacityKw * combinedFactor).toFixed(1));

              return (
                <div className="mt-4 space-y-4">
                  {/* Environmental Header & Inverter Protection Status */}
                  <div className="p-3 bg-industrial-bg/90 border border-industrial-border rounded-lg">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                        <Sun className="w-4 h-4 text-industrial-warning" />
                        {isEn
                          ? 'Environmental Conditions, Dust & Equipment Aging (IEC 62109-1 / IEC 61853)'
                          : 'بررسی اثرات دمای محیط، گرد و غبار، راندمان و طول عمر تجهیزات'}
                      </span>
                      <span className={`text-[10px] font-mono px-2.5 py-0.5 rounded font-bold border ${
                        isIndoors
                          ? 'bg-emerald-950/70 text-emerald-300 border-emerald-600/50'
                          : totalDeratePct > 0
                          ? 'bg-industrial-warning/20 text-industrial-warning border-industrial-warning/40'
                          : 'bg-industrial-success/20 text-industrial-success border-emerald-500/40'
                      }`}>
                        {isIndoors
                          ? (isEn ? '✓ Inverter Indoors / Sheltered (0% Derate)' : '✓ اینورتر در فضای سرپوشیده سوله/پشت‌بام (بدون افت، حفظ طول عمر)')
                          : totalDeratePct > 0
                          ? `-${totalDeratePct}% Outdoor Inverter Derating`
                          : '0% Nominal Outdoor Operation'}
                      </span>
                    </div>

                    {/* Operational Environment Summary Notice */}
                    <div className="text-xs p-2.5 rounded bg-industrial-surface/70 border border-industrial-border/60 mb-3 text-slate-300 leading-relaxed">
                      {isIndoors ? (
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>
                            {isEn
                              ? 'Rule applied: For rooftop and industrial shed installations, inverters are placed in sheltered indoor electrical rooms; environmental temperature and dust degradation are calculated strictly for the rooftop PV modules.'
                              : 'بر مبنای ضابطه مهندسی: در پروژه‌های سقف سوله و پشت‌بام، اینورترها در اتاق تأسیسات/برق سرپوشیده مستقر هستند و اثرات دمای هوای آزاد و گردوغبار محیطی صرفاً بر روی پنل‌های PV سقف محاسبه می‌گردد.'}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-industrial-warning shrink-0 mt-0.5" />
                          <span>
                            {isEn
                              ? 'Rule applied: In open-field ground mount, both PV modules and outdoor inverters are exposed to ambient summer heat, solar enclosure radiation (+5°C), and sand/dust fouling.'
                              : 'در نیروگاه زمینی باز: کلیه تجهیزات شامل ماژول‌های PV و اینورترهای محوطه باز مستقر در مزرعه، مستقیماً تحت تأثیر دمای محیط، تابش خورشید بر بدنه و غبار قرار دارند.'}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Area 2 (IEC 62109-1/61853): Inverter Install Location Override */}
                    <div className="p-2.5 rounded bg-industrial-surface/70 border border-industrial-border/60 space-y-2">
                      <div className="text-[10px] font-semibold text-slate-300">
                        {isEn ? 'Inverter Installation Location (IEC 62109-1 thermal derate basis)' : 'محل نصب اینورتر (مبنای افت حرارتی IEC 62109-1)'}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {([
                          { v: 'auto', en: 'Auto (from mounting)', fa: 'خودکار (بر اساس نوع نصب)' },
                          { v: 'outdoor', en: 'Open air / outdoor', fa: 'فضای باز' },
                          { v: 'enclosed', en: 'Enclosed room (enter temp)', fa: 'فضای بسته (ورود دما)' },
                        ] as const).map((opt) => (
                          <button
                            key={opt.v}
                            onClick={() => setInverterInstallLocation(opt.v)}
                            className={`px-2 py-1 rounded text-[10px] font-mono border ${
                              inverterInstallLocation === opt.v
                                ? 'bg-sky-950/70 text-sky-300 border-sky-600/60'
                                : 'bg-industrial-bg/60 text-slate-400 border-industrial-border/50 hover:border-sky-600/40'
                            }`}
                          >
                            {isEn ? opt.en : opt.fa}
                          </button>
                        ))}
                      </div>
                      {inverterInstallLocation === 'enclosed' && (
                        <div className="flex items-center gap-2">
                          <label className="text-[10px] text-slate-400 whitespace-nowrap">
                            {isEn ? 'Enclosed room ambient (°C):' : 'دمای محیط فضای بسته (°C):'}
                          </label>
                          <input
                            type="number"
                            value={enclosedAmbientTempInput}
                            onChange={(e) => setEnclosedAmbientTempInput(e.target.value)}
                            placeholder={String(city.tempMaxC)}
                            className="w-24 px-2 py-0.5 rounded bg-industrial-bg border border-industrial-border text-[11px] text-slate-200 font-mono"
                          />
                          <span className="text-[10px] text-slate-500">
                            {isEn ? 'IEC 62109-1 derate applies above 45 °C.' : 'افت IEC 62109-1 بالای ۴۵°C اعمال می‌شود.'}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Comparative KPI Cards: PV Modules vs Inverters */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs mb-3">
                      {/* PV Module Column */}
                      <div className="p-3 bg-industrial-surface/80 rounded-lg border border-industrial-border space-y-2">
                        <div className="flex items-center justify-between border-b border-industrial-border/60 pb-1.5">
                          <strong className="text-sky-300 flex items-center gap-1.5">
                            <Layers className="w-3.5 h-3.5 text-sky-400" />
                            {isEn ? 'PV Modules (On Roof / Field)' : 'ماژول‌های خورشیدی PV (روی سقف / زمین)'}
                          </strong>
                          <span className="text-[10px] text-slate-400 font-mono">
                            ΔT_mount = +{envAging.pvImpact.mountingThermalOffsetDeltaTC}°C
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <span className="text-slate-400 block">{isEn ? 'Max Cell Temp:' : 'دمای داغ سلول:'}</span>
                            <span className="font-mono font-bold text-industrial-warning text-sm">
                              {envAging.pvImpact.effectiveOperatingCellTempHotC}°C
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">{isEn ? 'Thermal Power Loss:' : 'افت راندمان حرارتی:'}</span>
                            <span className="font-mono font-bold text-industrial-error text-sm">
                              -{envAging.pvImpact.thermalPowerLossPct}%
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">{isEn ? 'Annual Degradation:' : 'نرخ استهلاک سالانه:'}</span>
                            <span className="font-mono font-bold text-purple-300">
                              {envAging.pvImpact.annualDegradationPct}% / year
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">{isEn ? '25-Year Retention:' : 'راندمان سال ۲۵:'}</span>
                            <span className="font-mono font-bold text-industrial-success">
                              {envAging.pvImpact.twentyFiveYearCapacityRetentionPct}%
                            </span>
                          </div>
                        </div>
                        <p className="text-[10px] text-slate-400 leading-tight pt-1 border-t border-industrial-border/40">
                          {isEn ? envAging.pvImpact.environmentalRiskSummaryEn : envAging.pvImpact.environmentalRiskSummaryFa}
                        </p>
                      </div>

                      {/* Inverter Column */}
                      <div className="p-3 bg-industrial-surface/80 rounded-lg border border-industrial-border space-y-2">
                        <div className="flex items-center justify-between border-b border-industrial-border/60 pb-1.5">
                          <strong className="text-industrial-warning flex items-center gap-1.5">
                            <Cpu className="w-3.5 h-3.5 text-industrial-warning" />
                            {isEn ? 'Inverters (Indoors vs Outdoors)' : 'اینورترها (محیط داخلی یا فضای باز)'}
                          </strong>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-industrial-bg text-slate-300">
                            {isIndoors ? (isEn ? 'Indoors' : 'سرپوشیده') : (isEn ? 'Outdoors' : 'فضای باز')}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <span className="text-slate-400 block">{isEn ? 'Effective Inverter Amb:' : 'دمای مؤثر محیط اینورتر:'}</span>
                            <span className="font-mono font-bold text-theme-strong text-sm">
                              {envAging.inverterImpact.effectiveAmbientTempC}°C
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">{isEn ? 'Thermal Derating:' : 'افت حرارتی توان:'}</span>
                            <span className={`font-mono font-bold text-sm ${totalDeratePct > 0 ? 'text-industrial-error' : 'text-industrial-success'}`}>
                              {totalDeratePct > 0 ? `-${totalDeratePct}%` : '0% (None)'}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">{isEn ? 'Expected Lifespan:' : 'طول عمر مفید موردانتظار:'}</span>
                            <span className="font-mono font-bold text-teal-300">
                              {envAging.inverterImpact.expectedInverterLifespanYears} {isEn ? 'years' : 'سال'}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">{isEn ? 'Overhaul / Replacement:' : 'زمان تعویض خازن/اورهال:'}</span>
                            <span className="font-mono font-bold text-sky-300">
                              {envAging.inverterImpact.recommendedReplacementYear
                                ? (isEn ? `Year ${envAging.inverterImpact.recommendedReplacementYear}` : `سال ${envAging.inverterImpact.recommendedReplacementYear}`)
                                : (isEn ? 'Not needed' : 'نیازی نیست')}
                            </span>
                          </div>
                        </div>
                        <p className="text-[10px] text-slate-400 leading-tight pt-1 border-t border-industrial-border/40">
                          {isEn ? envAging.inverterImpact.inverterStatusSummaryEn : envAging.inverterImpact.inverterStatusSummaryFa}
                        </p>
                      </div>
                    </div>

                    {/* Capacity Summary Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1">
                      <div className="p-2 bg-industrial-surface/60 rounded border border-industrial-border">
                        <span className="text-slate-400 block text-[10px]">{isEn ? 'Max Ambient Temp:' : 'دمای حداکثر محیط:'}</span>
                        <span className="font-mono font-bold text-slate-200">{city.tempMaxC}°C</span>
                        <span className="text-[9px] text-slate-400 block mt-0.5">
                          {city.elevationM}m elevation
                        </span>
                      </div>

                      <div className="p-2 bg-industrial-surface/60 rounded border border-industrial-border">
                        <span className="text-slate-400 block text-[10px]">{isEn ? 'Annual Dust/Soiling:' : 'تلفات سالانه گرد و غبار:'}</span>
                        <span className="font-mono font-bold text-industrial-warning">-{envAging.pvImpact.soilingLossAnnualPct}%</span>
                        <span className="text-[9px] text-slate-400 block mt-0.5">
                          {isEn ? `Wash-off: ${envAging.pvImpact.soilingWashOffEfficiencyPct}%` : `شست‌وشوی طبیعی: ${envAging.pvImpact.soilingWashOffEfficiencyPct}٪`}
                        </span>
                      </div>

                      <div className="p-2 bg-industrial-surface/60 rounded border border-industrial-border">
                        <span className="text-slate-400 block text-[10px]">{isEn ? 'Derated Unit AC Rating:' : 'توان موثر هر دستگاه:'}</span>
                        <span className="font-mono font-bold text-industrial-warning">{deratedUnitKw} kW</span>
                        <span className="text-[9px] text-slate-400 block mt-0.5">
                          Nominal: {selectedInverter.pnomAcKw} kW
                        </span>
                      </div>

                      <div className="p-2 bg-industrial-surface/60 rounded border border-industrial-border">
                        <span className="text-slate-400 block text-[10px]">{isEn ? 'Effective Plant AC Output:' : 'خروجی خالص موثر کل:'}</span>
                        <span className="font-mono font-bold text-industrial-success">{totalEffectiveKw} kW</span>
                        <span className="text-[9px] text-slate-400 block mt-0.5">
                          {inverterClustering.parallelUnitsCount} units in parallel
                        </span>
                      </div>
                    </div>

                    {/* Mitigation Recommendations */}
                    <div className="mt-3 p-2.5 rounded bg-slate-900/60 border border-industrial-border/60 text-xs">
                      <span className="font-bold text-industrial-accent block mb-1">
                        {isEn ? 'Engineering Mitigation Recommendations:' : 'توصیه‌های مهندسی جهت کاهش اثرات حرارت و گرد و غبار:'}
                      </span>
                      <ul className="space-y-1 text-[11px] text-slate-300">
                        {(isEn ? envAging.mitigationRecommendationsEn : envAging.mitigationRecommendationsFa).map((rec, rIdx) => (
                          <li key={rIdx} className="flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-industrial-success shrink-0 mt-0.5" />
                            <span>{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

export default PvArrayEngineeringTab;
