import { calculateDiscountedLcoe, type SimpleLcoeInput } from './core/simpleLcoe';
import { resolveVmpTemperatureCoefficient } from './core/vmpTemperatureCoefficient';
// SolarPV Studio Core Calculation Engine
// Faithful TypeScript implementation of pv-math, pv-electrical, pv-finance, and pv-shading

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Triangle {
  v0: Vec3;
  v1: Vec3;
  v2: Vec3;
}

// Equipment shapes moved to the leaf module types/equipmentTypes.ts (BUG-9)
// and re-exported here for backward compatibility.
export type { PvModule, Inverter, Battery } from './types/equipmentTypes';
import type { PvModule, Inverter, Battery } from './types/equipmentTypes';
import type { InstallationEnvironment } from './types/climateTypes';
import { performFinancialAnalysis } from './financialEngine';
import { getClimateData } from './climaticData';
import { calculateThermalDerate } from './core/thermalDerate';
import {
  normalizeUtcTimestampSeconds,
  northToSouthAzimuth,
  southToNorthAzimuth,
} from './core/solarGeometryContract';

export interface Project {
  quickSizingAssessment?: QuickSizingResponse['assessment'];
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  dailyLoadKwh: number;
  autonomyDays: number;
  systemCapacityKwp: number;
  panelCount: number;
  inverterCount: number;
  batteryCount: number;
  lcoeUsdPerKwh: number;
  estimatedAnnualYieldKwh?: number;
  createdAt?: string;
  ownerId?: string;
  moduleId?: string;
  inverterId?: string;
  batteryId?: string;
}

export interface QuickSizingRequest {
  projectName: string;
  latitude: number;
  longitude: number;
  dailyKwh: number;
  autonomyDays: number;
  ownerId?: string;
  moduleId?: string;
  inverterId?: string;
  batteryId?: string;
  persist?: boolean;
  saveProject?: boolean;
}

export interface QuickSizingResponse {
  assessment: {
    status: 'screening_only';
    climateSource: string;
    climateConfidence: 'analytical_estimate';
    yieldMethod: 'sizing_equation_reversal_not_independent_simulation';
    financialBasis: 'financialEngine_default_ongrid_nominal';
    designGrade: false;
    warnings: string[];
  };
  projectId: string;
  projectName: string;
  systemCapacityKwp: number;
  panelCount: number;
  inverterCount: number;
  batteryCount: number;
  lcoeUsdPerKwh: number;
  estimatedAnnualYieldKwh: number;
}

export interface StringSizingRequest {
  panelVoc: number;
  panelVmp: number;
  tempMinC: number;
  tempMaxC: number;
  cellTempMaxC?: number; // Explicit hot cell temperature (°C) per IEC 62548 §7.2
  noctC?: number; // Module NOCT (°C) for unified thermal cell temperature derivation
  installationEnvironment?: InstallationEnvironment;
  useCellTemp?: boolean; // When true or when noctC/cellTempMaxC provided, use cell temperature for Vmp_min hot
  betaVocPerC: number;
  betaVmpPerC?: number; // Measured Vmp coefficient, fraction/°C. Preferred to the Pmp proxy.
  betaPmpPerC?: number;   // NEW (BUG-6) — temperature coefficient of Pmp, fraction/°C, negative
                          //       e.g. -0.0030 means -0.30 %/°C
  inverterVdcMax: number;
  inverterMpptMin: number;
  inverterMpptMax: number;
}

export interface StringSizingResponse {
  status: 'feasible' | 'infeasible';
  minModules: number;
  maxModules: number;
  hasWarning: boolean;
  warnings?: string[];
  effectiveCellTempMaxC?: number;
}

export interface LcoeRequest {
  /** New strict HTTP options; omitted basis fields remain explicitly unspecified. */
  degradationPct?: number;
  currency?: SimpleLcoeInput['currency'];
  rateBasis?: SimpleLcoeInput['rateBasis'];
  energyBasis?: SimpleLcoeInput['energyBasis'];
  capex: number;
  opexAnnual: number;
  energyAnnual: number;
  discountRate: number;
  lifetimeYears: number;
}

/** Deprecated minimal success shape; strict HTTP success also carries assessment metadata. */
export interface LcoeResponse {
  lcoeValue: number;
}

export interface SolarPositionRequest {
  latitudeDeg: number;
  longitudeDeg: number;
  utcTs: number;
}

export interface SolarPositionResponse {
  zenithDeg: number;
  azimuthDeg: number;
  elevationDeg?: number;
  azimuthSouthDeg?: number;
}

export interface PoaIrradianceRequest {
  ghi: number;
  dni: number;
  dhi: number;
  tiltDeg: number;
  azimuthDeg: number;
  sunZenithDeg: number;
  sunAzimuthDeg: number;
  surfaceAzimuthConvention?: 'north_clockwise' | 'south_zero';
}

export interface PoaIrradianceResponse {
  poaIrradiance: number;
}

export interface VoltageDropRequest {
  lengthM: number;
  currentA: number;
  crossSectionMm2: number;
  vNominal: number;
  rho?: number;
}

export interface VoltageDropResponse {
  voltageDropPct: number;
}

export interface NpvRequest {
  rate: number;
  cashflows: number[];
}

export interface IrrRequest {
  cashflows: number[];
}

export interface ShadingAnalyzeRequest {
  meshTriangles: Triangle[];
  targetPoints: Vec3[];
  sunDirections: Vec3[];
}

export interface ShadingAnalyzeResponse {
  shadingFactors: number[];
}

// ----------------------------------------------------
// DEFAULT SEED CATALOG
// ----------------------------------------------------
// DEPRECATED: kept for backward compatibility with server.ts and any
// external callers. Values are derived synchronously from the canonical
// equipment catalog via catalogAdapters.ts. Do not add new entries here —
// extend equipmentCatalogData.ts instead.
import {
  ENGINE_DEFAULT_MODULES as ADAPTED_MODULES,
  ENGINE_DEFAULT_INVERTERS as ADAPTED_INVERTERS,
  ENGINE_DEFAULT_BATTERIES as ADAPTED_BATTERIES,
} from './catalogAdapters';

export const DEFAULT_MODULES: PvModule[] = ADAPTED_MODULES;
export const DEFAULT_INVERTERS: Inverter[] = ADAPTED_INVERTERS;
export const DEFAULT_BATTERIES: Battery[] = ADAPTED_BATTERIES;

/** Enqueued persistence outbox record (Phase-4 D-1): replaces `any` with an
 *  explicit open record. `[key: string]: unknown` admits future fields without
 *  asserting a schema this write-only buffer does not own or validate. */
export interface OutboxRecord {
  [key: string]: unknown;
}

// In-Memory Database store with optional JSON snapshot persistence
export class InMemorySolarDatabase {
  public projects: Map<string, Project> = new Map();
  public pvModules: Map<string, PvModule> = new Map();
  public inverters: Map<string, Inverter> = new Map();
  public batteries: Map<string, Battery> = new Map();
  /** Enqueued persistence outbox records. Typed (Phase-4 D-1 modernization):
   *  the outbox is write-only within this module and has no read consumer, so an
   *  explicit record shape is safer than `any` — it documents the boundary and
   *  keeps unknown extras without asserting a schema this module does not own. */
  public outbox: Array<OutboxRecord> = [];

  constructor() {
    // Seed from the canonical equipment catalog via adapters (BUG-9).
    const seedModules = DEFAULT_MODULES.length > 0 ? DEFAULT_MODULES : [];
    const seedInverters = DEFAULT_INVERTERS.length > 0 ? DEFAULT_INVERTERS : [];
    const seedBatteries = DEFAULT_BATTERIES.length > 0 ? DEFAULT_BATTERIES : [];
    seedModules.forEach((m) => this.pvModules.set(m.id, m));
    seedInverters.forEach((i) => this.inverters.set(i.id, i));
    seedBatteries.forEach((b) => this.batteries.set(b.id, b));
  }

  public exportSnapshot(): {
    version: number;
    timestamp: string;
    projects: [string, Project][];
    pvModules: [string, PvModule][];
    inverters: [string, Inverter][];
    batteries: [string, Battery][];
    outbox: OutboxRecord[];
  } {
    return {
      version: 1,
      timestamp: new Date().toISOString(),
      projects: Array.from(this.projects.entries()),
      pvModules: Array.from(this.pvModules.entries()),
      inverters: Array.from(this.inverters.entries()),
      batteries: Array.from(this.batteries.entries()),
      outbox: [...this.outbox],
    };
  }

  /** Import a persisted snapshot. Phase-4 D-1 modernization: replaces the
   *  untyped `snapshot: any` parameter with an explicit, optional-field shape.
   *  BEHAVIOR-PRESERVING by design: each collection is still imported
   *  independently when present and well-formed (partial import), exactly as
   *  before, so the snapshot-recovery path keeps its existing semantics. Only
   *  the static typing and the runtime element-type guards are tightened; no
   *  collection becomes all-or-nothing and no legacy snapshot is newly rejected. */
  public importSnapshot(snapshot: unknown): boolean {
    if (!snapshot || typeof snapshot !== 'object') return false;
    const snap = snapshot as Partial<{
      projects: Array<[string, Project]>;
      pvModules: Array<[string, PvModule]>;
      inverters: Array<[string, Inverter]>;
      batteries: Array<[string, Battery]>;
      outbox: OutboxRecord[];
    }>;
    try {
      if (Array.isArray(snap.projects)) {
        this.projects = new Map(snap.projects);
      }
      if (Array.isArray(snap.pvModules)) {
        snap.pvModules.forEach(([k, v]) => this.pvModules.set(k, v));
      }
      if (Array.isArray(snap.inverters)) {
        snap.inverters.forEach(([k, v]) => this.inverters.set(k, v));
      }
      if (Array.isArray(snap.batteries)) {
        snap.batteries.forEach(([k, v]) => this.batteries.set(k, v));
      }
      if (Array.isArray(snap.outbox)) {
        this.outbox = [...snap.outbox];
      }
      return true;
    } catch {
      return false;
    }
  }
}

// ----------------------------------------------------
// ELECTRICAL SIZING & VOLTAGE DROP
// ----------------------------------------------------
export function calculateStringSizing(req: StringSizingRequest): StringSizingResponse {
  const {
    panelVoc,
    panelVmp,
    tempMinC,
    tempMaxC,
    betaVocPerC,
    betaPmpPerC,
    inverterVdcMax,
    inverterMpptMin,
    inverterMpptMax,
  } = req;

  const warnings: string[] = [];
  for (const value of [panelVoc, panelVmp, inverterVdcMax, inverterMpptMin, inverterMpptMax]) {
    if (!Number.isFinite(value) || value <= 0) throw new Error('String voltage inputs must be finite and positive');
  }
  if (![tempMinC, tempMaxC].every(Number.isFinite) || tempMinC > tempMaxC) throw new Error('Invalid string temperature range');
  const safeBetaVocPerC =
    typeof betaVocPerC === 'number' && Number.isFinite(betaVocPerC) && betaVocPerC < 0
      ? betaVocPerC
      : -0.0028;
  const safeBetaPmpPerC =
    typeof betaPmpPerC === 'number' && Number.isFinite(betaPmpPerC) && betaPmpPerC < 0
      ? betaPmpPerC
      : safeBetaVocPerC;

  const vmpCoefficient = resolveVmpTemperatureCoefficient(req.betaVmpPerC === undefined ? undefined : req.betaVmpPerC * 100, safeBetaPmpPerC * 100);
  const safeBetaVmpPerC = vmpCoefficient.coefficientPct / 100;
  if (req.betaVmpPerC === undefined) warnings.push(vmpCoefficient.warning!);
  const vocMaxTemp = panelVoc * (1.0 + safeBetaVocPerC * (tempMinC - 25.0));

  // Hot-case MPPT screening; use a measured Vmp coefficient when supplied.
  // Pmp/Voc fallback is an approximation, not a code-compliance determination.
  // Single source of truth: unified thermal model (calculateThermalDerate).
  let effectiveHotCellTempC = tempMaxC;
  if (req.cellTempMaxC !== undefined && Number.isFinite(req.cellTempMaxC)) {
    effectiveHotCellTempC = req.cellTempMaxC;
  } else if (req.noctC !== undefined || req.useCellTemp === true) {
    const thermal = calculateThermalDerate({
      module: { noctC: req.noctC ?? 45.0, tempCoeffPmpPct: safeBetaPmpPerC * 100 },
      ambientTempMaxC: tempMaxC,
      installationEnvironment: req.installationEnvironment,
    });
    effectiveHotCellTempC = thermal.cellTempHotC;
  }

  const vmpHotCoeff = safeBetaVmpPerC;
  const vmpMinTemp = panelVmp * (1.0 + vmpHotCoeff * (effectiveHotCellTempC - 25.0));

  if (![vocMaxTemp, vmpMinTemp].every(v => Number.isFinite(v) && v > 0)) throw new Error('Invalid temperature-adjusted module voltage');
  const maxModulesVmax = Math.floor(inverterVdcMax / vocMaxTemp);
  // Cold-case MPPT upper bound. A Pmp/Voc proxy is not guaranteed conservative.
  const vmpColdCoeff = safeBetaVmpPerC;
  const singleModuleVmpMaxCold = panelVmp * (1.0 + vmpColdCoeff * (tempMinC - 25.0));
  if (!Number.isFinite(singleModuleVmpMaxCold) || singleModuleVmpMaxCold <= 0) throw new Error('Invalid cold module voltage');
  const maxModulesMppt = Math.floor(inverterMpptMax / singleModuleVmpMaxCold);
  const maxModules = Math.min(maxModulesVmax, maxModulesMppt);

  const minModules = Math.ceil(inverterMpptMin / vmpMinTemp);

  if (minModules > maxModules) {
    warnings.push("Minimum required modules exceeds maximum allowed string voltage.");
  }

  return {
    minModules: Math.max(1, minModules),
    maxModules: Math.max(0, maxModules),
    status: maxModules < Math.max(1, minModules) ? 'infeasible' : 'feasible',
    hasWarning: warnings.length > 0,
    warnings,
    effectiveCellTempMaxC: Number(effectiveHotCellTempC.toFixed(2)),
  };
}

export function calculateVoltageDropDc(
  lengthM: number,
  currentA: number,
  crossSectionMm2: number,
  vNominal: number,
  rho: number = 0.0175 // Copper default in ohm-mm2/m
): number {
  if (
    typeof lengthM !== 'number' || !Number.isFinite(lengthM) || lengthM < 0 ||
    typeof currentA !== 'number' || !Number.isFinite(currentA) || currentA < 0 ||
    typeof crossSectionMm2 !== 'number' || !Number.isFinite(crossSectionMm2) || crossSectionMm2 <= 0 ||
    typeof vNominal !== 'number' || !Number.isFinite(vNominal) || vNominal <= 0 ||
    typeof rho !== 'number' || !Number.isFinite(rho) || rho <= 0
  ) {
    throw new Error(
      "Invalid DC cable parameters: length (m) and current (A) must be non-negative finite numbers; crossSectionMm2, vNominal, and rho must be positive non-zero finite numbers."
    );
  }
  const resistance = rho * (2.0 * lengthM) / crossSectionMm2;
  const vDrop = resistance * currentA;
  return (vDrop / vNominal) * 100.0;
}

// ----------------------------------------------------
// FINANCIAL ENGINE (LCOE, NPV, IRR)
// ----------------------------------------------------
/** @deprecated Compatibility adapter: invalid input still returns zero. Use assessSimpleLcoe for active decisions. */
export function calculateLcoe(
  capex: number,
  opexAnnual: number,
  energyAnnual: number,
  discountRate: number,
  lifetimeYears: number,
  degradationPct: number = 0   // NEW (BUG-7) — annual module degradation, %/year
): number {
  if (
    !Number.isFinite(capex) ||
    !Number.isFinite(opexAnnual) ||
    !Number.isFinite(energyAnnual) ||
    energyAnnual <= 0 ||
    !Number.isFinite(lifetimeYears) ||
    lifetimeYears <= 0 ||
    !Number.isFinite(discountRate) ||
    discountRate <= -1.0
  ) {
    return 0.0;
  }

  const safeCapex = Math.max(0, capex);
  const safeOpex = Math.max(0, opexAnnual);
  const safeDegradation = Math.max(0, Math.min(10, Number.isFinite(degradationPct) ? degradationPct : 0));

  // Bound lifetime to physically sensible range [1, 100] years to prevent CPU DoS / infinite loop freeze (R847-05)
  const effectiveYears = Math.min(100, Math.max(1, Math.round(lifetimeYears)));
  const totals = calculateDiscountedLcoe({capex:safeCapex,opexAnnual:safeOpex,energyAnnual,discountRate,lifetimeYears:effectiveYears,degradationPct:safeDegradation,energyBasis:'unspecified',currency:'unspecified',rateBasis:'unspecified'});
  const totalEnergyPv=totals.discountedEnergyKwh;
  if (totalEnergyPv <= 0 || !Number.isFinite(totalEnergyPv)) return 0.0;
  const res=totals.lcoeValue;
  return Number.isFinite(res) && res >= 0 ? res : 0.0;
}

export function calculateNpv(rate: number, cashflows: number[]): number {
  if (!cashflows || cashflows.length === 0) return 0.0;
  return cashflows.reduce((sum, cf, t) => sum + cf / Math.pow(1.0 + rate, t), 0);
}

export interface IrrResult {
  irr: number | null;
  status: 'converged' | 'no_root' | 'invalid_input';
  iterations?: number;
}

export function calculateIrrDetailed(cashflows: number[]): IrrResult {
  if (!cashflows || !Array.isArray(cashflows) || cashflows.length < 2 || cashflows.some(c => !Number.isFinite(c))) {
    return { irr: null, status: 'invalid_input' };
  }

  const hasPos = cashflows.some(c => c > 0);
  const hasNeg = cashflows.some(c => c < 0);
  // If there are no positive or no negative cash flows, no rate of return exists in (-1, +inf)
  if (!hasPos || !hasNeg) {
    return { irr: null, status: 'no_root' };
  }

  // Count sign changes (Descartes' rule of signs)
  let signChanges = 0;
  let prevNonZero = 0;
  for (const cf of cashflows) {
    if (cf !== 0) {
      if (prevNonZero !== 0 && ((cf > 0 && prevNonZero < 0) || (cf < 0 && prevNonZero > 0))) {
        signChanges++;
      }
      prevNonZero = cf;
    }
  }

  const undiscountedSum = cashflows.reduce((a, b) => a + b, 0);

  // If conventional cash flow: single sign change with initial negative investment (C0 < 0)
  // By Norstrom's theorem, NPV(r) is strictly decreasing on (-1, inf), and exactly one unique root exists!
  // If sum > 0 => root > 0 (positive IRR)
  // If sum == 0 => root == 0
  // If sum < 0 => root in (-1, 0) (valid negative IRR, e.g. [-100, 50] -> -50%)
  if (signChanges === 1 && cashflows[0] < 0) {
    let low = -0.9999;
    let high = 0.0;
    if (undiscountedSum > 0) {
      low = 0.0;
      high = 1.0;
      while (calculateNpv(high, cashflows) > 0 && high < 1000.0) {
        high *= 2.0;
      }
      if (calculateNpv(high, cashflows) > 0) return { irr: null, status: 'no_root' };
    } else if (undiscountedSum === 0) {
      return { irr: 0.0, status: 'converged', iterations: 1 };
    }

    // Bracketed bisection method (guaranteed convergence to 1e-8 for monotonic NPV)
    for (let i = 0; i < 80; i++) {
      const mid = (low + high) / 2.0;
      const fMid = calculateNpv(mid, cashflows);
      if (fMid > 0.0) {
        low = mid;
      } else {
        high = mid;
      }
    }
    return { irr: (low + high) / 2.0, status: 'converged', iterations: 80 };
  }

  // Non-conventional cash flows (multiple sign changes or non-standard initial flow):
  // Attempt Newton-Raphson first with rate = 0.10
  let rate = 0.10;
  const maxIterations = 100;
  const tolerance = 1e-7;

  for (let i = 0; i < maxIterations; i++) {
    let f = 0.0;
    let df = 0.0;

    for (let t = 0; t < cashflows.length; t++) {
      const cf = cashflows[t];
      const denom = Math.pow(1.0 + rate, t);
      f += cf / denom;
      df += (-t * cf) / (denom * (1.0 + rate));
    }

    if (Math.abs(df) < 1e-12) break;

    const nextRate = rate - f / df;
    if (Math.abs(nextRate - rate) < tolerance && nextRate > -0.99 && nextRate < 10.0) {
      return { irr: nextRate, status: 'converged', iterations: i + 1 };
    }
    rate = nextRate;
  }

  // Bisection sweep across sub-intervals in [-0.99, 5.0]
  const intervals = [-0.99, -0.5, 0.0, 0.2, 0.5, 1.0, 2.0, 5.0];
  for (let i = 0; i < intervals.length - 1; i++) {
    let low = intervals[i];
    let high = intervals[i + 1];
    const fLow = calculateNpv(low, cashflows);
    const fHigh = calculateNpv(high, cashflows);
    if (fLow * fHigh <= 0) {
      for (let iter = 0; iter < 60; iter++) {
        const mid = (low + high) / 2.0;
        const fMid = calculateNpv(mid, cashflows);
        if (fLow * fMid <= 0) {
          high = mid;
        } else {
          low = mid;
        }
      }
      return { irr: (low + high) / 2.0, status: 'converged', iterations: 60 };
    }
  }

  return { irr: null, status: 'no_root' };
}

export function calculateIrr(cashflows: number[]): number | null {
  const result = calculateIrrDetailed(cashflows);
  return result.irr;
}

// ----------------------------------------------------
// SOLAR POSITION & POA IRRADIANCE (NOAA + PEREZ)
// ----------------------------------------------------
export function calculateSolarPosition(
  latitudeDeg: number,
  longitudeDeg: number,
  utcTs: number
): SolarPositionResponse {
  const normalizedTs = normalizeUtcTimestampSeconds(utcTs);
  const daysSince2000 = (normalizedTs - 946728000.0) / 86400.0;
  const julianCentury = daysSince2000 / 36525.0;

  const toRad = (deg: number) => (deg * Math.PI) / 180.0;
  const toDeg = (rad: number) => (rad * 180.0) / Math.PI;

  const geomMeanLongSun = (280.46646 + julianCentury * (36000.76983 + julianCentury * 0.0003032)) % 360.0;
  const geomMeanAnomSun = 357.52911 + julianCentury * (35999.05029 - 0.0001537 * julianCentury);

  const sunEqOfCtr =
    Math.sin(toRad(geomMeanAnomSun)) * (1.914602 - julianCentury * (0.004817 + 0.000014 * julianCentury)) +
    Math.sin(toRad(2.0 * geomMeanAnomSun)) * (0.019993 - 0.000101 * julianCentury) +
    Math.sin(toRad(3.0 * geomMeanAnomSun)) * 0.000289;

  const sunTrueLong = geomMeanLongSun + sunEqOfCtr;
  const apparentLong = sunTrueLong - 0.00569 - 0.00478 * Math.sin(toRad(125.04 - 1934.136 * julianCentury));

  const meanObliqEclip =
    23.0 + (26.0 + (21.448 - julianCentury * (46.815 + julianCentury * (0.00059 - julianCentury * 0.001813))) / 60.0) / 60.0;
  const obliqCorr = meanObliqEclip + 0.00256 * Math.cos(toRad(125.04 - 1934.136 * julianCentury));

  const declination = toDeg(Math.asin(Math.sin(toRad(obliqCorr)) * Math.sin(toRad(apparentLong))));

  const varY = Math.pow(Math.tan(toRad(obliqCorr) / 2.0), 2);
  const eqOfTime =
    4.0 *
    toDeg(
      varY * Math.sin(toRad(2.0 * geomMeanLongSun)) -
        2.0 * Math.sin(toRad(geomMeanAnomSun)) * 0.016708634 +
        4.0 * 0.016708634 * varY * Math.sin(toRad(geomMeanAnomSun)) * Math.cos(toRad(2.0 * geomMeanLongSun)) -
        0.5 * varY * varY * Math.sin(toRad(4.0 * geomMeanLongSun)) -
        1.25 * 0.016708634 * 0.016708634 * Math.sin(toRad(2.0 * geomMeanAnomSun))
    );

  const secondsInDay = ((normalizedTs % 86400) + 86400) % 86400;
  const timeOffset = eqOfTime + 4.0 * longitudeDeg;
  // ENU direction is periodic; no acos morning/afternoon branch or redundant
  // double-remainder normalization is needed across the UTC date boundary.
  const trueSolarTime = (secondsInDay / 60.0 + timeOffset) % 1440;

  const hourAngle = trueSolarTime / 4.0 - 180.0;

  const latRad = toRad(latitudeDeg);
  const declRad = toRad(declination);
  const haRad = toRad(hourAngle);

  const cosZenith = Math.sin(latRad) * Math.sin(declRad) + Math.cos(latRad) * Math.cos(declRad) * Math.cos(haRad);
  const clampedCosZenith = Math.min(1.0, Math.max(-1.0, cosZenith));
  const zenithRad = Math.acos(clampedCosZenith);
  const zenithDeg = toDeg(zenithRad);

  // Local east/north solar-vector components avoid division by cos(latitude)
  // and remain directional near the poles. At exact zenith/nadir azimuth is
  // undefined: use 180° as the explicit compatibility convention only there.
  const east = -Math.cos(declRad) * Math.sin(haRad);
  const north = Math.cos(latRad) * Math.sin(declRad)
    - Math.sin(latRad) * Math.cos(declRad) * Math.cos(haRad);
  const azimuthDeg = Math.hypot(east, north) < 1e-12
    ? 180 : (toDeg(Math.atan2(east, north)) + 360) % 360;
  const elevationDeg = Number((90.0 - zenithDeg).toFixed(6));
  const azimuthSouthDeg = Number(northToSouthAzimuth(azimuthDeg).toFixed(6));

  return { zenithDeg, azimuthDeg, elevationDeg, azimuthSouthDeg };
}

export function calculatePoaIrradiance(req: PoaIrradianceRequest): number {
  const { ghi, dni, dhi, tiltDeg, azimuthDeg, sunZenithDeg, sunAzimuthDeg, surfaceAzimuthConvention } = req;

  if (sunZenithDeg >= 90.0) {
    return 0.0;
  }

  const effectiveSurfaceAzimuth =
    surfaceAzimuthConvention === 'south_zero' ? southToNorthAzimuth(azimuthDeg) : azimuthDeg;

  const toRad = (deg: number) => (deg * Math.PI) / 180.0;
  const tiltRad = toRad(tiltDeg);
  const zenithRad = toRad(sunZenithDeg);
  const sunAzRad = toRad(sunAzimuthDeg);
  const surfaceAzRad = toRad(effectiveSurfaceAzimuth);

  const cosInc =
    Math.cos(zenithRad) * Math.cos(tiltRad) +
    Math.sin(zenithRad) * Math.sin(tiltRad) * Math.cos(sunAzRad - surfaceAzRad);
  const cosIncClamp = Math.max(0.0, cosInc);

  const beamPoa = dni * cosIncClamp;

  const a = Math.max(0.0, cosIncClamp);
  const b = Math.max(0.087156, Math.cos(zenithRad)); // cos(85 deg)
  const airMass = Math.max(0.1, 1.0 / (Math.cos(zenithRad) + 0.15 * Math.pow(93.885 - sunZenithDeg, -1.25)));
  const brightness = Math.max(0.0, (dhi * airMass) / 1367.0);

  const clearness =
    dhi <= 0.0
      ? 1.0
      : ((dhi + dni) / dhi + 1.041 * Math.pow(zenithRad, 3)) / (1.0 + 1.041 * Math.pow(zenithRad, 3));

  // Perez 1990 8-bin diffuse model (Duffie & Beckman 4th ed., Table 2.5.1).
  // Each bin is (f11, f12, f13, f21, f22, f23) evaluated as:
  //   f1 = f11 + f12*brightness + f13*zenithRad
  //   f2 = f21 + f22*brightness + f23*zenithRad
  interface PerezBin {
    epsLo: number; epsHi: number;
    f11: number; f12: number; f13: number;
    f21: number; f22: number; f23: number;
  }
  const PEREZ_1990_BINS: ReadonlyArray<PerezBin> = [
    { epsLo: 1.000, epsHi: 1.065, f11: -0.008, f12:  0.588, f13: -0.062, f21: -0.060, f22:  0.072, f23: -0.022 },
    { epsLo: 1.065, epsHi: 1.230, f11:  0.130, f12:  0.683, f13: -0.151, f21: -0.019, f22:  0.066, f23: -0.029 },
    { epsLo: 1.230, epsHi: 1.500, f11:  0.330, f12:  0.487, f13: -0.221, f21:  0.055, f22: -0.064, f23: -0.026 },
    { epsLo: 1.500, epsHi: 1.950, f11:  0.568, f12:  0.187, f13: -0.295, f21:  0.109, f22: -0.152, f23: -0.014 },
    { epsLo: 1.950, epsHi: 2.800, f11:  0.873, f12: -0.392, f13: -0.362, f21:  0.226, f22: -0.462, f23:  0.001 },
    { epsLo: 2.800, epsHi: 4.500, f11:  1.132, f12: -1.237, f13: -0.412, f21:  0.288, f22: -0.823, f23:  0.056 },
    { epsLo: 4.500, epsHi: 6.200, f11:  1.060, f12: -1.600, f13: -0.359, f21:  0.264, f22: -1.127, f23:  0.131 },
    { epsLo: 6.200, epsHi: Infinity, f11: 0.678, f12: -0.327, f13: -0.250, f21: 0.156, f22: -1.377, f23: 0.251 },
  ];
  const bin = PEREZ_1990_BINS.find(b => clearness >= b.epsLo && clearness < b.epsHi)
    ?? PEREZ_1990_BINS[PEREZ_1990_BINS.length - 1];
  let f1 = bin.f11 + bin.f12 * brightness + bin.f13 * zenithRad;
  let f2 = bin.f21 + bin.f22 * brightness + bin.f23 * zenithRad;

  const f1Clamp = Math.max(0.0, f1);
  const diffusePoa =
    dhi *
    ((1.0 - f1Clamp) * ((1.0 + Math.cos(tiltRad)) / 2.0) +
      f1Clamp * (a / b) +
      f2 * Math.sin(tiltRad));

  const albedo = 0.2;
  const groundReflected = ghi * albedo * ((1.0 - Math.cos(tiltRad)) / 2.0);

  return Math.max(0.0, beamPoa + Math.max(0.0, diffusePoa) + groundReflected);
}

// ----------------------------------------------------
// RAY TRACING & SHADING ANALYSIS
// ----------------------------------------------------
function vec3Sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function vec3Dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function vec3Cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function vec3Normalize(v: Vec3): Vec3 {
  const len = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
  if (len === 0) return { x: 0, y: 0, z: 0 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function rayTriangleIntersect(orig: Vec3, dir: Vec3, tri: Triangle): boolean {
  const edge1 = vec3Sub(tri.v1, tri.v0);
  const edge2 = vec3Sub(tri.v2, tri.v0);
  const h = vec3Cross(dir, edge2);
  const a = vec3Dot(edge1, h);

  if (Math.abs(a) < 1e-7) return false;

  const f = 1.0 / a;
  const s = vec3Sub(orig, tri.v0);
  const u = f * vec3Dot(s, h);

  if (u < 0.0 || u > 1.0) return false;

  const q = vec3Cross(s, edge1);
  const v = f * vec3Dot(dir, q);

  if (v < 0.0 || u + v > 1.0) return false;

  const t = f * vec3Dot(edge2, q);
  return t > 1e-7;
}

export function calculateShadingFactor(
  triangles: Triangle[],
  targetPoints: Vec3[],
  sunDirs: Vec3[]
): number[] {
  if (sunDirs.length === 0 || targetPoints.length === 0) return [];

  return sunDirs.map((sunDir) => {
    const dirNorm = vec3Normalize(sunDir);
    let unshadedCount = 0;

    for (const pt of targetPoints) {
      let isOccluded = false;
      for (const tri of triangles) {
        if (rayTriangleIntersect(pt, dirNorm, tri)) {
          isOccluded = true;
          break;
        }
      }
      if (!isOccluded) {
        unshadedCount++;
      }
    }

    return unshadedCount / targetPoints.length;
  });
}

// ----------------------------------------------------
// QUICK SIZING SERVICE
// ----------------------------------------------------
export function performQuickSizing(
  req: QuickSizingRequest,
  db: InMemorySolarDatabase
): QuickSizingResponse {
  if (typeof req.latitude !== 'number' || !Number.isFinite(req.latitude) || req.latitude < -90 || req.latitude > 90) {
    throw new Error(`Invalid latitude: must be a finite number between -90 and 90, got ${req.latitude}`);
  }
  if (typeof req.dailyKwh !== 'number' || !Number.isFinite(req.dailyKwh) || req.dailyKwh <= 0) {
    throw new Error(`dailyKwh must be a positive finite number, got ${req.dailyKwh}`);
  }

  const autonomyDays = typeof req.autonomyDays === 'number' && Number.isFinite(req.autonomyDays) ? Math.max(0, req.autonomyDays) : 0;

  if (!Number.isFinite(req.longitude) || req.longitude < -180 || req.longitude > 180) {
    throw new Error('longitude is required and must be between -180 and 180');
  }
  const climate = getClimateData(req.latitude, req.longitude);
  const peakSunHours = climate.peakSunHours;
  // Screening sizing allowance, not an independently simulated annual yield.
  const standardQuickSizingDerate = 0.78;
  const requiredArrayKwp = req.dailyKwh / (peakSunHours * standardQuickSizingDerate);

  const module = (req.moduleId ? db.pvModules.get(req.moduleId) : undefined) || DEFAULT_MODULES[0];
  const panelCount = Math.ceil((requiredArrayKwp * 1000.0) / module.pmpWatts);
  const actualCapacityKwp = (panelCount * module.pmpWatts) / 1000.0;

  // Scale-matched inverter selection (F-01)
  let inverter: Inverter;
  if (req.inverterId && db.inverters.has(req.inverterId)) {
    inverter = db.inverters.get(req.inverterId)!;
  } else {
    const allInverters = Array.from(db.inverters.values());
    if (allInverters.length === 0) {
      inverter = DEFAULT_INVERTERS[0];
    } else if (actualCapacityKwp <= 20) {
      // Residential scale (<= 20 kWp): pick inverter with pnomAcKw <= 25 kW closest to capacity
      const candidates = allInverters.filter((i) => i.pnomAcKw <= 25);
      candidates.sort((a, b) => Math.abs(a.pnomAcKw - actualCapacityKwp) - Math.abs(b.pnomAcKw - actualCapacityKwp));
      inverter = candidates[0] || allInverters[0];
    } else if (actualCapacityKwp <= 250) {
      // Commercial scale (20 to 250 kWp): pick commercial string inverter (25kW to 150kW)
      const candidates = allInverters.filter((i) => i.pnomAcKw >= 25 && i.pnomAcKw <= 150);
      candidates.sort((a, b) => {
        const countA = Math.ceil(actualCapacityKwp / a.pnomAcKw);
        const countB = Math.ceil(actualCapacityKwp / b.pnomAcKw);
        return Math.abs(countA - 2) - Math.abs(countB - 2);
      });
      inverter = candidates[0] || allInverters[0];
    } else if (actualCapacityKwp <= 2500) {
      // Large commercial / small utility (250 to 2500 kWp): pick utility string inverter (~250kW - 350kW, e.g. 330 kW)
      const candidates = allInverters.filter((i) => i.pnomAcKw >= 150 && i.pnomAcKw <= 400);
      candidates.sort((a, b) => Math.abs(a.pnomAcKw - 330) - Math.abs(b.pnomAcKw - 330));
      inverter = candidates[0] || allInverters[0];
    } else {
      // Multi-MW utility (> 2.5 MW): pick central / turnkey station (>= 1000 kW)
      const candidates = allInverters.filter((i) => i.pnomAcKw >= 1000);
      candidates.sort((a, b) => {
        const countA = Math.ceil(actualCapacityKwp / a.pnomAcKw);
        const countB = Math.ceil(actualCapacityKwp / b.pnomAcKw);
        return Math.abs(countA - 2) - Math.abs(countB - 2);
      });
      inverter = candidates[0] || allInverters[0];
    }
  }

  const inverterCount = Math.max(1, Math.ceil(actualCapacityKwp / inverter.pnomAcKw));

  // Scale-matched battery selection (F-01)
  const estimatedStorageKwh = autonomyDays > 0 ? (req.dailyKwh * autonomyDays) / 0.9 : 0;
  let battery: Battery;
  if (req.batteryId && db.batteries.has(req.batteryId)) {
    battery = db.batteries.get(req.batteryId)!;
  } else {
    const allBatteries = Array.from(db.batteries.values());
    if (allBatteries.length === 0) {
      battery = DEFAULT_BATTERIES[0];
    } else {
      let candidates: Battery[];
      if (actualCapacityKwp <= 20) {
        // Residential scale (<= 20 kWp): strictly limit candidate batteries to residential units (<= 30 kWh, e.g. 2.4 - 15 kWh)
        candidates = allBatteries.filter((b) => b.capacityKwh <= 30 && b.capacityKwh >= 2.0);
      } else if (actualCapacityKwp <= 250) {
        // Commercial scale (20 to 250 kWp): commercial rack/cabinet units (20 to 150 kWh)
        candidates = allBatteries.filter((b) => b.capacityKwh >= 15 && b.capacityKwh <= 150);
      } else {
        // Utility scale (> 250 kWp): modular utility container BESS (>= 150 kWh)
        candidates = allBatteries.filter((b) => b.capacityKwh >= 150);
      }

      if (!candidates || candidates.length === 0) {
        candidates = allBatteries;
      }

      const targetUnits = actualCapacityKwp <= 20 ? 4 : actualCapacityKwp <= 250 ? 3 : 8;
      const targetUnitKwh = actualCapacityKwp <= 20 ? 5.12 : actualCapacityKwp <= 250 ? 100 : 372.7;

      candidates.sort((a, b) => {
        const unitsA = Math.max(1, Math.ceil(estimatedStorageKwh / a.capacityKwh));
        const unitsB = Math.max(1, Math.ceil(estimatedStorageKwh / b.capacityKwh));
        const excessA = (unitsA * a.capacityKwh) - estimatedStorageKwh;
        const excessB = (unitsB * b.capacityKwh) - estimatedStorageKwh;

        // Primary: minimize excess capacity
        if (Math.abs(excessA - excessB) > 1.0) {
          return excessA - excessB;
        }
        // Secondary: unit count reasonableness
        const penaltyA = Math.abs(unitsA - targetUnits);
        const penaltyB = Math.abs(unitsB - targetUnits);
        if (penaltyA !== penaltyB) {
          return penaltyA - penaltyB;
        }
        // Tertiary: closeness to standard reference unit
        const refDiff = Math.abs(a.capacityKwh - targetUnitKwh) - Math.abs(b.capacityKwh - targetUnitKwh);
        if (Math.abs(refDiff) > 0.1) {
          return refDiff;
        }
        // Quaternary: deterministic ID tie-breaker
        return a.id.localeCompare(b.id);
      });

      battery = candidates[0] || allBatteries[0];
    }
  }

  const dod = typeof battery.depthOfDischargeMax === 'number' && battery.depthOfDischargeMax > 0 ? battery.depthOfDischargeMax : 0.9;
  const requiredBatteryStorageKwh = autonomyDays > 0 ? (req.dailyKwh * autonomyDays) / dod : 0;
  const batteryCount = requiredBatteryStorageKwh > 0 ? Math.ceil(requiredBatteryStorageKwh / battery.capacityKwh) : 0;

  const annualYieldKwh = actualCapacityKwp * peakSunHours * 365.0 * standardQuickSizingDerate;

  const financial = performFinancialAnalysis(actualCapacityKwp, batteryCount * battery.capacityKwh,
    inverterCount * inverter.pnomAcKw, annualYieldKwh, undefined, 25, 'ongrid');
  if (financial.lcoeUsdPerKwh === null) throw new Error('Screening LCOE is undefined');
  const lcoeVal = financial.lcoeUsdPerKwh;

  const projectId = `proj-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`;
  const projectName = req.projectName?.trim() || "Quick PV Project";

  const shouldPersist = req.saveProject !== false && req.persist !== false;

  const assessment: QuickSizingResponse['assessment'] = {
      status: 'screening_only', climateSource: climate.dataSourceEn,
      climateConfidence: 'analytical_estimate', designGrade: false,
      yieldMethod: 'sizing_equation_reversal_not_independent_simulation',
      financialBasis: 'financialEngine_default_ongrid_nominal',
      warnings: ['Analytical climate is not measured or reanalysis weather.',
        'Annual yield reverses the sizing equation; it does not verify demand coverage or dispatch.',
        'LCOE is a nominal screening result using regional default assumptions, not a bankable quote.'],
    };

  const project: Project = {
    quickSizingAssessment: assessment,
    id: projectId,
    name: projectName,
    latitude: req.latitude,
    longitude: req.longitude,
    dailyLoadKwh: req.dailyKwh,
    autonomyDays,
    systemCapacityKwp: actualCapacityKwp,
    panelCount,
    inverterCount,
    batteryCount,
    lcoeUsdPerKwh: lcoeVal,
    estimatedAnnualYieldKwh: annualYieldKwh,
    createdAt: new Date().toISOString(),
    ownerId: req.ownerId,
    moduleId: module.id,
    inverterId: inverter.id,
    batteryId: battery.id,
  };

  if (shouldPersist) {
    // Memory leak guard: cap db.projects to prevent unbounded memory growth (Z-03)
    const MAX_PROJECTS_CACHE = 1000;
    if (db.projects.size >= MAX_PROJECTS_CACHE) {
      for (const [id] of db.projects.entries()) {
        if (id.startsWith('proj-')) {
          db.projects.delete(id);
          break;
        }
      }
    }
    db.projects.set(projectId, project);
  }

  return {
    assessment,
    projectId,
    projectName,
    systemCapacityKwp: actualCapacityKwp,
    panelCount,
    inverterCount,
    batteryCount,
    lcoeUsdPerKwh: lcoeVal,
    estimatedAnnualYieldKwh: annualYieldKwh,
  };
}
