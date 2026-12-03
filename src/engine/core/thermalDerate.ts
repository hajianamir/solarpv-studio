// Single source of truth for PV thermal derating (PR-2a-7-P0 / Phase 3 Unified Annual Yield).
// NOCT base model with unvalidated mounting screening assumptions; offsets are not established by IEC/Faiman/King.
// Supports hot_design (Vmp_min_hot inverter sizing) and annual_energy (annual mean derate) modes.
// ALL consumers (App display, pvEngineAdvanced, waterfallLossEngine, annualYieldEngine) MUST
// call calculateThermalDerate() so every tab shows the same number.

import type { InstallationEnvironment } from '../types/climateTypes';

export type ThermalEvaluationMode = 'hot_design' | 'annual_energy';

/**
 * Cell-temperature model selection for calculateCellTemperature().
 *
 * - 'noct' (default): legacy NOCT linear rise with UNVALIDATED mounting
 *   offsets. Screening only; kept for backward compatibility.
 * - 'faiman': Faiman (1980s) steady-state model adopted in IEC 61853-2/-3
 *   (2018): T_cell = T_air + G_poa / (u0 + u1 * v_wind).
 *   Requires wind speed; absent wind must NOT silently fall back to NOCT.
 *   Published default coefficients u0 = 25.0 W/m2K, u1 = 6.84 W/m2K/(m/s).
 *
 * The Faiman path is OPT-IN and never auto-selected; its output must not be
 * promoted into financial/annual-energy inputs without a registered adoption
 * gate. No conformity assessment is established by this implementation.
 */
export type CellTemperatureModel = 'noct' | 'faiman';

/** Published IEC 61853-2/-3 Faiman default coefficients (do not invent others). */
export const FAIMAN_DEFAULT_U0 = 25.0; // W/m^2 per K
export const FAIMAN_DEFAULT_U1 = 6.84; // W/m^2 per K per (m/s)

export interface ThermalDerateInput {
  module: { noctC?: number; tempCoeffPmpPct: number };
  ambientTempMaxC: number;
  ambientTempMeanC?: number;
  irradianceWm2?: number; // default 1000
  installationEnvironment?: InstallationEnvironment;
  mode?: ThermalEvaluationMode; // backward compatibility
  evaluationMode?: ThermalEvaluationMode; // standard per contract
}

export interface ThermalDerateResult {
  cellTempHotC: number;
  cellTempAnnualMeanC?: number;
  annualMeanDeratePct?: number;
  derateFraction: number;      // signed annual loss fraction; negative denotes gain
  deratePct: number;           // signed annual loss percentage; hot-design convention unchanged
  mountingDeltaTC: number;     // screening assumption only; not validated by the NOCT reference fixture
  source: 'NOCT_BASE_WITH_UNVALIDATED_MOUNTING_ASSUMPTIONS';
  evaluationMode: ThermalEvaluationMode;
  effectiveAmbientTempC: number;
}

export function calculateThermalDerate(input: ThermalDerateInput): ThermalDerateResult {
  const evalMode: ThermalEvaluationMode = input.evaluationMode ?? input.mode ?? 'hot_design';
  const G = input.irradianceWm2 ?? 1000;
  const env = input.installationEnvironment || 'ground_mount';

  // Screening assumptions, not sourced/validated against Faiman, King, or IEC 61853.
  // Keep these configured values unchanged pending independent evidence and owner/engineer approval.
  // Ground Mount = 0°C; Industrial Shed = +14°C; Rooftop Flat Concrete = +6.5°C.
  const mountingDeltaTC = env === 'industrial_shed' ? 14.0 : env === 'rooftop_flat_concrete' ? 6.5 : 0.0;
  const noct = typeof input.module?.noctC === 'number' && Number.isFinite(input.module.noctC) ? input.module.noctC : 45.0;

  // Crucial safety guarantee: cellTempHotC is ALWAYS computed at ambientTempMaxC
  // to ensure string voltage safety (Vmp_min_hot per IEC 62548) is never compromised.
  //
  // Hot-design screen semantics (Phase-1 note, no formula change): this hot-design
  // path defaults G to 1000 W/m2, so the NOCT rise term evaluates to
  // (NOCT - 20) * (1000/800) = 1.25x the reference 800 W/m2 rise. This is a
  // DELIBERATELY CONSERVATIVE hot-design screen (it raises cellTempHotC, hence
  // Vmp_min_hot, hence N_min), NOT the NOCT reference-condition energy evaluation
  // at G=800 that IEC 61853 / the cited NOCT linear model defines. The reference
  // G=800 case is covered independently by
  // scripts/fixtures/physics/noct-linear-module-temperature-2020.json (asserted in
  // test-phase2-thermal-owner.ts). Do not treat the G=1000 hot-design temperature
  // as the NOCT reference temperature, and do not lower G here without re-running
  // the MPPT hot-window fixtures. Mounting deltas above remain unvalidated.
  const cellTempHotC = input.ambientTempMaxC + mountingDeltaTC + (noct - 20) * (G / 800);
  const deltaTHot = Math.max(0, cellTempHotC - 25);
  const hotDesignDeratePct = Math.abs(input.module.tempCoeffPmpPct) * deltaTHot;

  let cellTempAnnualMeanC: number | undefined;
  let annualMeanDeratePct: number | undefined;

  if (typeof input.ambientTempMeanC === 'number' && Number.isFinite(input.ambientTempMeanC)) {
    cellTempAnnualMeanC = input.ambientTempMeanC + mountingDeltaTC + (noct - 20) * (G / 800);
    const deltaTAnnual = cellTempAnnualMeanC - 25;
    annualMeanDeratePct = -input.module.tempCoeffPmpPct * deltaTAnnual;
  }

  const isAnnualEnergy = evalMode === 'annual_energy' && annualMeanDeratePct !== undefined;
  const deratePct = isAnnualEnergy ? annualMeanDeratePct! : hotDesignDeratePct;
  const effectiveAmbientTempC = isAnnualEnergy ? input.ambientTempMeanC! : input.ambientTempMaxC;

  return {
    cellTempHotC,
    cellTempAnnualMeanC,
    annualMeanDeratePct,
    deratePct,
    derateFraction: deratePct / 100,
    mountingDeltaTC,
    source: 'NOCT_BASE_WITH_UNVALIDATED_MOUNTING_ASSUMPTIONS',
    evaluationMode: evalMode,
    effectiveAmbientTempC,
  };
}

export interface CellTemperatureInput {
  model: CellTemperatureModel;
  ambientTempC: number;
  /** Plane-of-array irradiance (W/m^2). */
  irradianceWm2?: number;
  /** Wind speed at module height (m/s). REQUIRED for 'faiman'; ignored by 'noct'. */
  windSpeedMs?: number;
  installationEnvironment?: InstallationEnvironment;
  /** Only consulted by the 'noct' model. */
  noctC?: number;
}

export interface CellTemperatureResult {
  cellTempC: number;
  model: CellTemperatureModel;
  /** Present and set false when the Faiman path is requested without wind. */
  evaluated: boolean;
  /** Set when the Faiman path cannot evaluate (no wind) — never a silent fallback. */
  unavailableReason?: string;
  /** Delta-T above ambient actually applied by the model (screening disclosure). */
  riseAboveAmbientC: number;
  mountingDeltaTC?: number;
  source: 'NOCT_BASE_WITH_UNVALIDATED_MOUNTING_ASSUMPTIONS' | 'FAIMAN_IEC_61853';
}

/**
 * Opt-in cell-temperature evaluation.
 *
 * 'faiman' implements T_cell = T_air + G_poa / (u0 + u1 * v_wind) with the
 * published IEC 61853-2/-3 defaults u0 = 25.0, u1 = 6.84. It REQUIRES a finite,
 * non-negative wind speed; supplying no wind returns evaluated=false with an
 * explicit unavailableReason and does NOT fall back to the NOCT screening path.
 *
 * 'noct' reproduces the legacy screening rise (noct - 20) * (G / 800) plus the
 * UNVALIDATED mounting offset. This is screening, not IEC/Faiman/King evidence.
 *
 * Output must not be promoted into financial or annual-energy inputs without a
 * registered adoption gate. No conformity assessment is established.
 */
export function calculateCellTemperature(input: CellTemperatureInput): CellTemperatureResult {
  const G = input.irradianceWm2 ?? 1000;
  if (input.model === 'faiman') {
    const v = input.windSpeedMs;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
      return {
        cellTempC: Number.NaN,
        model: 'faiman',
        evaluated: false,
        unavailableReason: 'Faiman model requires a finite, non-negative wind speed (m/s). No silent fallback to the NOCT screening path.',
        riseAboveAmbientC: Number.NaN,
        source: 'FAIMAN_IEC_61853',
      };
    }
    const denom = FAIMAN_DEFAULT_U0 + FAIMAN_DEFAULT_U1 * v;
    const rise = G / denom;
    return {
      cellTempC: input.ambientTempC + rise,
      model: 'faiman',
      evaluated: true,
      riseAboveAmbientC: rise,
      source: 'FAIMAN_IEC_61853',
    };
  }

  // 'noct' — legacy screening path with unvalidated mounting offsets.
  const env = input.installationEnvironment || 'ground_mount';
  const mountingDeltaTC = env === 'industrial_shed' ? 14.0 : env === 'rooftop_flat_concrete' ? 6.5 : 0.0;
  const noct = typeof input.noctC === 'number' && Number.isFinite(input.noctC) ? input.noctC : 45.0;
  const rise = mountingDeltaTC + (noct - 20) * (G / 800);
  return {
    cellTempC: input.ambientTempC + rise,
    model: 'noct',
    evaluated: true,
    riseAboveAmbientC: rise,
    mountingDeltaTC,
    source: 'NOCT_BASE_WITH_UNVALIDATED_MOUNTING_ASSUMPTIONS',
  };
}

/**
 * Explicit helper to compute and compare hot-design derate vs annual-mean derate.
 */
export function calculateAnnualThermalDerate(input: {
  module: { noctC?: number; tempCoeffPmpPct: number };
  ambientTempMeanC: number;
  ambientTempMaxC: number;
  irradianceWm2?: number;
  installationEnvironment?: InstallationEnvironment;
}): {
  hotDesignDeratePct: number;
  annualMeanDeratePct: number;
  cellTempHotC: number;
  cellTempAnnualMeanC: number;
  thermalOverestimationPts: number;
} {
  const hotRes = calculateThermalDerate({
    module: input.module,
    ambientTempMaxC: input.ambientTempMaxC,
    irradianceWm2: input.irradianceWm2,
    installationEnvironment: input.installationEnvironment,
    evaluationMode: 'hot_design',
  });

  const annualRes = calculateThermalDerate({
    module: input.module,
    ambientTempMaxC: input.ambientTempMaxC,
    ambientTempMeanC: input.ambientTempMeanC,
    irradianceWm2: input.irradianceWm2,
    installationEnvironment: input.installationEnvironment,
    evaluationMode: 'annual_energy',
  });

  const hotDesignDeratePct = Number(hotRes.deratePct.toFixed(4));
  const annualMeanDeratePct = Number((annualRes.annualMeanDeratePct ?? annualRes.deratePct).toFixed(4));
  const thermalOverestimationPts = Number((hotDesignDeratePct - annualMeanDeratePct).toFixed(4));

  return {
    hotDesignDeratePct,
    annualMeanDeratePct,
    cellTempHotC: hotRes.cellTempHotC,
    cellTempAnnualMeanC: annualRes.cellTempAnnualMeanC ?? annualRes.cellTempHotC,
    thermalOverestimationPts,
  };
}
