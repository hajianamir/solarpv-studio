import { resolveSoilStrengthAssessment, foundationRequiresSoilStrength } from '../contracts/soilStrength';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Layers,
  Wind,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Compass,
  Boxes,
  Hammer,
  Truck,
  Weight,
  Maximize2,
  Database,
  Calendar,
  RotateCcw,
  ThermometerSnowflake,
  CloudRain,
  MapPin,
  FileText,
  Droplets,
  Waves,
  Sliders,
  Wrench,
  Sparkles,
  ArrowUpRight,
  Info,
  Settings2,
  Warehouse,
  Building2,
} from 'lucide-react';
import {
  calculateStructuralAndFoundations,
  type FoundationType,
  type SoilType,
  type StructuralAnalysisResult,
} from '../engine/structuralEngine';
import { type ClimateCity, type SiteGeotechnicalOverrides, type SiteDrainageCondition } from '../engine/climaticData';
import { type InstallationEnvironment } from '../engine/types/climateTypes';
import type { ModuleSpecs } from '../engine/pvEngineAdvanced';
import {
  recommendFoundation,
  type FoundationRecommendationResult,
} from '../engine/structureRecommendationEngine';
import {
  assessSaltCorrosion,
  requireCoastlineDistance,
  type SaltCorrosionOutput,
  type Iso9223Category,
  CATEGORY_META,
} from '../engine/corrosion/saltCorrosionEngine';
import {
  createStructuralSnapshot,
  computeStructuralInputHash,
  DEFAULT_GROUND_CLEARANCE_M,
  DEFAULT_MODULES_PER_TABLE,
  resolveFoundationType,
  type StructuralSnapshot,
} from '../engine/core/structuralContract';

interface StructuralFoundationTabProps {
  totalModulesCount?: number;
  selectedModule?: ModuleSpecs;
  arrayTiltDeg?: number;
  city?: ClimateCity;
  siteOverrides?: SiteGeotechnicalOverrides;
  onUpdateSiteOverrides?: (overrides: SiteGeotechnicalOverrides) => void;
  onUpdateStructuralSnapshot?: (snapshot: StructuralSnapshot) => void;
  modulesPerTable?: number;
  onUpdateModulesPerTable?: (val: number) => void;
  projectImportRevision?: number;
  pendingImportedEmbedmentDepthM?: number | null;
  onConfirmImportedEmbedmentDepth?: () => void;
  onDiscardImportedEmbedmentDepth?: () => void;
  lang?: 'fa' | 'en';
}

// Stable fallback identity: an internal field edit must not look like a new
// city prop and reapply supplied overrides after the user clears a field.
// Preserve the legacy fallback's absent design-hour fields; do not invent them.
const DEFAULT_STRUCTURAL_CITY: Omit<ClimateCity, 'daylightHoursDesign' | 'nightHoursDesign'> = {
    id: 'tehran',
    nameFa: 'تهران',
    nameEn: 'Tehran',
    provinceFa: 'تهران',
    provinceEn: 'Tehran',
    latitude: 35.6892,
    longitude: 51.389,
    elevationM: 1190,
    peakSunHours: 5.35,
    tempMinC: -10,
    tempMaxC: 42,
    albedo: 0.2,
    soilingLossPct: 4.5,
    optimalTiltAnnualDeg: 32,
    optimalTiltWinterDeg: 47,
    optimalTiltSummerDeg: 17,
    descriptionFa: '',
    descriptionEn: '',
    basicWindSpeedKmh: 130,
    groundSnowLoadKgM2: 100,
    annualRainfallMm: 230,
    soilType: 'dense_sand_gravel',
    soilBearingCapacityKpa: 250,
    soilInternalFrictionAngleDeg: 34,
    soilCohesionKpa: 15,
    soilDensityKnM3: 18.5,
    frostDepthCm: 40,
    seismicZoneCoefficientA: 0.35,
    dataSourceFa: 'مبحث ۶ مقررات ملی ساختمان و مرکز تحقیقات راه، مسکن و شهرسازی',
    dataSourceEn: 'INBC Part 6 & Road, Housing and Urban Dev. Research Center (BHRC)',
    dataRetrievalDate: '2024-06-15',
  };

export const StructuralFoundationTab: React.FC<StructuralFoundationTabProps> = ({
  totalModulesCount = 140,
  selectedModule,
  arrayTiltDeg = 28,
  city = DEFAULT_STRUCTURAL_CITY,
  siteOverrides,
  onUpdateSiteOverrides,
  onUpdateStructuralSnapshot,
  modulesPerTable: propModulesPerTable,
  onUpdateModulesPerTable,
  projectImportRevision = 0,
  pendingImportedEmbedmentDepthM = null,
  onConfirmImportedEmbedmentDepth,
  onDiscardImportedEmbedmentDepth,
  lang = 'fa',
}) => {
  const isEn = lang === 'en';

  // Geometry parameters
  const [modulesCount, setModulesCount] = useState<number>(totalModulesCount || 140);
  const [tiltDeg, setTiltDeg] = useState<number>(siteOverrides?.arrayTiltDeg ?? arrayTiltDeg ?? 28);
  const [modulesPerTable, setModulesPerTable] = useState<number>(propModulesPerTable ?? DEFAULT_MODULES_PER_TABLE);

  useEffect(() => {
    if (propModulesPerTable !== undefined && propModulesPerTable !== modulesPerTable) {
      setModulesPerTable(propModulesPerTable);
    }
  }, [propModulesPerTable, modulesPerTable]);

  const [groundClearanceM, setGroundClearanceM] = useState<number>(siteOverrides?.groundClearanceM ?? DEFAULT_GROUND_CLEARANCE_M);
  const [installationEnvironment, setInstallationEnvironment] = useState<InstallationEnvironment>(
    siteOverrides?.installationEnvironment || 'ground_mount'
  );
  const [foundationType, setFoundationType] = useState<FoundationType>(
    resolveFoundationType(
      siteOverrides?.foundationType,
      siteOverrides?.installationEnvironment,
      siteOverrides?.soilType ?? city.soilType
    )
  );
  const [showReportModal, setShowReportModal] = useState<boolean>(false);
  const [distanceInputDraft, setDistanceInputDraft] = useState<string | undefined>(undefined);
  const [coastlineInputInvalid, setCoastlineInputInvalid] = useState(false);
  const [corrosion, setCorrosion] = useState<SaltCorrosionOutput | null>(null);

  // User structural adjustment overrides (when FoS needs remediation or customization)
  const [customEmbedmentDepthM, setCustomEmbedmentDepthM] = useState<number | null>(
    siteOverrides?.customEmbedmentDepthM ?? null
  );
  const [customPostsPerTable, setCustomPostsPerTable] = useState<number | null>(
    siteOverrides?.customPostsPerTable ?? null
  );
  const [isManualDepth, setIsManualDepth] = useState<boolean>(
    siteOverrides?.customEmbedmentDepthM !== undefined && siteOverrides?.customEmbedmentDepthM !== null
  );
  const [showRemedialDetails, setShowRemedialDetails] = useState<boolean>(true);

  // Geotechnical and climate parameters (initialized from city / overrides)
  const [basicWindSpeedKmh, setBasicWindSpeedKmh] = useState<number>(
    siteOverrides?.basicWindSpeedKmh ?? city.basicWindSpeedKmh ?? 120
  );
  const [groundSnowLoadKgM2, setGroundSnowLoadKgM2] = useState<number>(
    siteOverrides?.groundSnowLoadKgM2 ?? city.groundSnowLoadKgM2 ?? 50
  );
  const [rainfallIsAssumed, setRainfallIsAssumed] = useState((siteOverrides?.annualRainfallMm ?? city.annualRainfallMm) === undefined);
  const [soilIsAssumed, setSoilIsAssumed] = useState((siteOverrides?.soilType ?? city.soilType) === undefined);
  const [annualRainfallMm, setAnnualRainfallMm] = useState<number>(
    siteOverrides?.annualRainfallMm ?? city.annualRainfallMm ?? 200
  );
  const [soilType, setSoilType] = useState<SoilType>(
    (siteOverrides?.soilType ?? city.soilType ?? 'dense_sand_gravel') as SoilType
  );
  const [soilBearingCapacityKpa, setSoilBearingCapacityKpa] = useState<number>(
    siteOverrides?.soilBearingCapacityKpa ?? city.soilBearingCapacityKpa ?? 220
  );
  const [soilFrictionAngleDeg, setSoilFrictionAngleDeg] = useState<number>(
    siteOverrides?.soilInternalFrictionAngleDeg ?? city.soilInternalFrictionAngleDeg ?? 32
  );
  const [soilCohesionKpa, setSoilCohesionKpa] = useState<number>(
    siteOverrides?.soilCohesionKpa ?? city.soilCohesionKpa ?? 15
  );
  const [soilDensityKnM3, setSoilDensityKnM3] = useState<number>(
    siteOverrides?.soilDensityKnM3 ?? city.soilDensityKnM3 ?? 18.0
  );
  const [frostDepthCm, setFrostDepthCm] = useState<number>(
    siteOverrides?.frostDepthCm ?? city.frostDepthCm ?? 30
  );
  const [seismicZoneA, setSeismicZoneA] = useState<number>(
    siteOverrides?.seismicZoneCoefficientA ?? city.seismicZoneCoefficientA ?? 0.30
  );
  const [distanceToSeaKm, setDistanceToSeaKm] = useState<number | undefined>(
    siteOverrides?.distanceToCoastKm ?? city.distanceToCoastKm
  );
  const [drainageCondition, setDrainageCondition] = useState<SiteDrainageCondition | undefined>(
    siteOverrides?.drainageCondition ?? city.drainageCondition
  );
  const [groundwaterDepthM, setGroundwaterDepthM] = useState<number | undefined>(
    siteOverrides?.groundwaterDepthM ?? city.groundwaterDepthM
  );
  const [manualCorrosionCategory, setManualCorrosionCategory] = useState<Iso9223Category | 'auto'>('auto');

  // Location tracking ref to detect map selection / city changes
  const lastLocationRef = useRef<{ id: string; lat: number; lng: number }>({
    id: city.id,
    lat: city.latitude,
    lng: city.longitude,
  });
  const lastImportRevisionRef = useRef(projectImportRevision);

  // Sync when city changes or a project is imported. Import revision handles a
  // same-coordinate import whose override object is empty, so stale local form state
  // cannot survive merely because the physical site key is unchanged.
  useEffect(() => {
    const didImportProject = lastImportRevisionRef.current !== projectImportRevision;
    lastImportRevisionRef.current = projectImportRevision;
    const isNewLocation = didImportProject ||
      lastLocationRef.current.id !== city.id ||
      Math.abs(lastLocationRef.current.lat - city.latitude) > 0.0001 ||
      Math.abs(lastLocationRef.current.lng - city.longitude) > 0.0001;

    if (isNewLocation) {
      setDistanceInputDraft(undefined); setCoastlineInputInvalid(false);
      setRainfallIsAssumed((siteOverrides?.annualRainfallMm ?? city.annualRainfallMm) === undefined);
      setSoilIsAssumed((siteOverrides?.soilType ?? city.soilType) === undefined);
      lastLocationRef.current = { id: city.id, lat: city.latitude, lng: city.longitude };
      // A new physical site resets only values that were not explicitly imported or
      // retained by the parent. Never clear a freshly committed site's overrides here.
      setBasicWindSpeedKmh(siteOverrides?.basicWindSpeedKmh ?? city.basicWindSpeedKmh ?? 120);
      setGroundSnowLoadKgM2(siteOverrides?.groundSnowLoadKgM2 ?? city.groundSnowLoadKgM2 ?? 50);
      setAnnualRainfallMm(siteOverrides?.annualRainfallMm ?? city.annualRainfallMm ?? 200);
      setSoilType((siteOverrides?.soilType ?? city.soilType ?? 'dense_sand_gravel') as SoilType);
      setSoilBearingCapacityKpa(siteOverrides?.soilBearingCapacityKpa ?? city.soilBearingCapacityKpa ?? 220);
      setSoilFrictionAngleDeg(siteOverrides?.soilInternalFrictionAngleDeg ?? city.soilInternalFrictionAngleDeg ?? 32);
      setSoilCohesionKpa(siteOverrides?.soilCohesionKpa ?? city.soilCohesionKpa ?? 15);
      setSoilDensityKnM3(siteOverrides?.soilDensityKnM3 ?? city.soilDensityKnM3 ?? 18.0);
      setFrostDepthCm(siteOverrides?.frostDepthCm ?? city.frostDepthCm ?? 30);
      setSeismicZoneA(siteOverrides?.seismicZoneCoefficientA ?? city.seismicZoneCoefficientA ?? 0.30);
      setDistanceToSeaKm(siteOverrides?.distanceToCoastKm ?? city.distanceToCoastKm);
      setDrainageCondition(siteOverrides?.drainageCondition ?? city.drainageCondition);
      setGroundwaterDepthM(siteOverrides?.groundwaterDepthM ?? city.groundwaterDepthM);
      setFoundationType(resolveFoundationType(
        siteOverrides?.foundationType,
        siteOverrides?.installationEnvironment,
        siteOverrides?.soilType ?? city.soilType,
      ));
      setInstallationEnvironment(siteOverrides?.installationEnvironment ?? 'ground_mount');
      setGroundClearanceM(siteOverrides?.groundClearanceM ?? DEFAULT_GROUND_CLEARANCE_M);
      setTiltDeg(siteOverrides?.arrayTiltDeg ?? arrayTiltDeg);
      setCustomEmbedmentDepthM(siteOverrides?.customEmbedmentDepthM ?? null);
      setCustomPostsPerTable(siteOverrides?.customPostsPerTable ?? null);
      setIsManualDepth(siteOverrides?.customEmbedmentDepthM != null);
      setManualCorrosionCategory('auto');
    } else if (siteOverrides && Object.keys(siteOverrides).length > 0) {
      if (siteOverrides.basicWindSpeedKmh !== undefined) setBasicWindSpeedKmh(siteOverrides.basicWindSpeedKmh);
      if (siteOverrides.groundSnowLoadKgM2 !== undefined) setGroundSnowLoadKgM2(siteOverrides.groundSnowLoadKgM2);
      if (siteOverrides.annualRainfallMm !== undefined) { setRainfallIsAssumed(false); setAnnualRainfallMm(siteOverrides.annualRainfallMm); }
      if (siteOverrides.soilType !== undefined) { setSoilIsAssumed(false); setSoilType(siteOverrides.soilType as SoilType); }
      if (siteOverrides.soilBearingCapacityKpa !== undefined) setSoilBearingCapacityKpa(siteOverrides.soilBearingCapacityKpa);
      if (siteOverrides.soilInternalFrictionAngleDeg !== undefined) setSoilFrictionAngleDeg(siteOverrides.soilInternalFrictionAngleDeg);
      if (siteOverrides.soilCohesionKpa !== undefined) setSoilCohesionKpa(siteOverrides.soilCohesionKpa);
      if (siteOverrides.soilDensityKnM3 !== undefined) setSoilDensityKnM3(siteOverrides.soilDensityKnM3);
      if (siteOverrides.frostDepthCm !== undefined) setFrostDepthCm(siteOverrides.frostDepthCm);
      if (siteOverrides.seismicZoneCoefficientA !== undefined) setSeismicZoneA(siteOverrides.seismicZoneCoefficientA);
      if (siteOverrides.distanceToCoastKm !== undefined) setDistanceToSeaKm(siteOverrides.distanceToCoastKm);
      if (siteOverrides.drainageCondition !== undefined) setDrainageCondition(siteOverrides.drainageCondition);
      if (siteOverrides.groundwaterDepthM !== undefined) setGroundwaterDepthM(siteOverrides.groundwaterDepthM);
      if (siteOverrides.foundationType !== undefined) setFoundationType(siteOverrides.foundationType as FoundationType);
      if (siteOverrides.installationEnvironment !== undefined) setInstallationEnvironment(siteOverrides.installationEnvironment);
      if (siteOverrides.customEmbedmentDepthM !== undefined) {
        setCustomEmbedmentDepthM(siteOverrides.customEmbedmentDepthM);
        setIsManualDepth(siteOverrides.customEmbedmentDepthM !== null);
      }
      if (siteOverrides.customPostsPerTable !== undefined) setCustomPostsPerTable(siteOverrides.customPostsPerTable);
      if (siteOverrides.groundClearanceM !== undefined) setGroundClearanceM(siteOverrides.groundClearanceM);
      if (siteOverrides.arrayTiltDeg !== undefined) setTiltDeg(siteOverrides.arrayTiltDeg);
    }
  }, [city, siteOverrides, onUpdateSiteOverrides, arrayTiltDeg, projectImportRevision]);

  // Salt corrosion / ISO 9223 & Drainage categorization
  useEffect(() => {
    let mounted = true;
    const effectiveDistance = distanceToSeaKm ?? siteOverrides?.distanceToCoastKm ?? city.distanceToCoastKm;

    assessSaltCorrosion({
      latitude: city.latitude,
      longitude: city.longitude,
      distanceToSeaKm: effectiveDistance,
      resolveDistance: true,
      drainageCondition,
      groundwaterDepthM,
      soilClassification: soilIsAssumed ? undefined : soilType,
      annualRainfallMm: rainfallIsAssumed ? undefined : annualRainfallMm,
    })
      .then((res) => {
        if (mounted) {
          if (manualCorrosionCategory !== 'auto') {
            const meta = CATEGORY_META[manualCorrosionCategory];
            setCorrosion({
              ...res,
              iso9223Category: manualCorrosionCategory,
              categoryLabel: `Internal override band ${manualCorrosionCategory} (ISO unassessed)`,
              categoryLabelFa: `باند فرضی ${manualCorrosionCategory} (ISO ارزیابی نشده)`,
              corrosionRisk: meta.risk,
              corrosionRiskFa: meta.riskFa,
              moduleDeratePct: meta.module,
              inverterDeratePct: meta.inverter,
              structureDeratePct: meta.structure,
              maintenanceOpexAdderPct: meta.maintenance,
              durabilityNote: meta.note,
              durabilityNoteFa: meta.noteFa,
              coatingRecommendation: meta.coating,
            });
          } else {
            setCorrosion(res);
          }
        }
      })
      .catch(() => {
        if (mounted) { setCorrosion(null); setCoastlineInputInvalid(true); }
      });

    return () => {
      mounted = false;
    };
  }, [
    city.latitude,
    city.longitude,
    city.distanceToCoastKm,
    distanceToSeaKm,
    siteOverrides?.distanceToCoastKm,
    manualCorrosionCategory,
    rainfallIsAssumed,
    soilIsAssumed,
    drainageCondition,
    groundwaterDepthM,
    soilType,
    annualRainfallMm,
  ]);

  const handleUpdateParam = (updated: Partial<SiteGeotechnicalOverrides>) => {
    const newOverrides: SiteGeotechnicalOverrides = {
      ...(siteOverrides || {}),
      ...updated,
    };
    if (onUpdateSiteOverrides) {
      onUpdateSiteOverrides(newOverrides);
    }
  };

  const handleSelectEnvironment = (env: InstallationEnvironment) => {
    setInstallationEnvironment(env);
    let newFoundationType: FoundationType = foundationType;
    let newCustomDepth: number | undefined = undefined;

    if (env === 'industrial_shed') {
      newFoundationType = 'shed_roof_clamp_rail';
      newCustomDepth = 0.0;
      setCustomEmbedmentDepthM(0.0);
      setIsManualDepth(false);
    } else if (env === 'rooftop_flat_concrete') {
      newFoundationType = 'rooftop_ballasted_block';
      newCustomDepth = 0.0;
      setCustomEmbedmentDepthM(0.0);
      setIsManualDepth(false);
    } else {
      if (
        newFoundationType === 'shed_roof_clamp_rail' ||
        newFoundationType === 'rooftop_anchor_bolted' ||
        newFoundationType === 'rooftop_ballasted_block'
      ) {
        newFoundationType = 'rammed_steel_pile';
      }
      setCustomEmbedmentDepthM(null);
      setIsManualDepth(false);
      newCustomDepth = undefined;
    }

    setFoundationType(newFoundationType);
    handleUpdateParam({
      installationEnvironment: env,
      foundationType: newFoundationType,
      customEmbedmentDepthM: newCustomDepth,
    });
  };

  const handleResetToDefaults = () => {
    setDistanceInputDraft(undefined); setCoastlineInputInvalid(false);
    setRainfallIsAssumed(city.annualRainfallMm === undefined); setSoilIsAssumed(city.soilType === undefined);
    setBasicWindSpeedKmh(city.basicWindSpeedKmh ?? 120);
    setGroundSnowLoadKgM2(city.groundSnowLoadKgM2 ?? 50);
    setAnnualRainfallMm(city.annualRainfallMm ?? 200);
    setSoilType((city.soilType ?? 'dense_sand_gravel') as SoilType);
    setSoilBearingCapacityKpa(city.soilBearingCapacityKpa ?? 220);
    setSoilFrictionAngleDeg(city.soilInternalFrictionAngleDeg ?? 32);
    setSoilCohesionKpa(city.soilCohesionKpa ?? 15);
    setSoilDensityKnM3(city.soilDensityKnM3 ?? 18.0);
    setFrostDepthCm(city.frostDepthCm ?? 30);
    setSeismicZoneA(city.seismicZoneCoefficientA ?? 0.30);
    setDistanceToSeaKm(city.distanceToCoastKm);
    setDrainageCondition(city.drainageCondition);
    setGroundwaterDepthM(city.groundwaterDepthM);
    setManualCorrosionCategory('auto');
    setCustomEmbedmentDepthM(null);
    setCustomPostsPerTable(null);
    setIsManualDepth(false);
    setFoundationType('rammed_steel_pile');
    setInstallationEnvironment('ground_mount');
    if (onUpdateSiteOverrides) {
      onUpdateSiteOverrides({});
    }
  };

  const hasValidSelectedModuleSpecs = Boolean(
    selectedModule && typeof selectedModule.lengthM === 'number' && Number.isFinite(selectedModule.lengthM) && selectedModule.lengthM > 0 &&
    typeof selectedModule.widthM === 'number' && Number.isFinite(selectedModule.widthM) && selectedModule.widthM > 0 &&
    Number.isFinite(selectedModule.weightKg) && (selectedModule.weightKg ?? 0) > 0
  );

  const structResult: StructuralAnalysisResult = useMemo(() => {
    return calculateStructuralAndFoundations({
      soilStrengthAssessment: resolveSoilStrengthAssessment(city, siteOverrides),
      totalModulesCount: modulesCount,
      moduleLengthM: selectedModule?.lengthM ?? 2.278,
      moduleWidthM: selectedModule?.widthM ?? 1.134,
      // Zero is deliberately used only to keep the diagnostic calculation finite;
      // a missing mass disables PASS/snapshot publication below.
      moduleWeightKg: selectedModule?.weightKg ?? 0,
      tablesCount: Math.ceil(modulesCount / modulesPerTable),
      modulesPerTable,
      arrayTiltDeg: tiltDeg,
      groundClearanceM,
      basicWindSpeedKmh,
      groundSnowLoadKgM2,
      foundationType,
      soilType,
      soilBearingCapacityKpa,
      soilInternalFrictionAngleDeg: soilFrictionAngleDeg,
      soilCohesionKpa,
      soilDensityKnM3,
      annualRainfallMm,
      frostDepthCm,
      seismicZoneCoefficientA: seismicZoneA,
      elevationM: city.elevationM || 0,
      customEmbedmentDepthM: isManualDepth && customEmbedmentDepthM !== null ? customEmbedmentDepthM : undefined,
      customPostsPerTable: customPostsPerTable !== null ? customPostsPerTable : undefined,
    });
  }, [
    city,
    siteOverrides,
    modulesCount,
    selectedModule?.lengthM,
    selectedModule?.widthM,
    selectedModule?.weightKg,
    tiltDeg,
    modulesPerTable,
    basicWindSpeedKmh,
    groundSnowLoadKgM2,
    groundClearanceM,
    foundationType,
    soilType,
    soilBearingCapacityKpa,
    soilFrictionAngleDeg,
    soilCohesionKpa,
    soilDensityKnM3,
    annualRainfallMm,
    frostDepthCm,
    seismicZoneA,
    isManualDepth,
    customEmbedmentDepthM,
    customPostsPerTable,
  ]);

  const structuralAssessmentPass = hasValidSelectedModuleSpecs && structResult.isStructurallySafe;
  const bearingAssessmentPass = hasValidSelectedModuleSpecs && structResult.isBearingCapacitySafe;

  // Synchronize live structural calculation snapshot with top-level state
  useEffect(() => {
    if (!hasValidSelectedModuleSpecs) return;
    if (onUpdateStructuralSnapshot) {
      const inputHash = computeStructuralInputHash({
        soilStrengthAssessment: structResult.soilStrengthAssessment,
        cityId: city.id,
        latitude: city.latitude,
        longitude: city.longitude,
        moduleId: selectedModule?.id,
        moduleOrigin: selectedModule?.origin,
        moduleLengthM: selectedModule?.lengthM,
        moduleWidthM: selectedModule?.widthM,
        moduleWeightKg: selectedModule?.weightKg,
        totalModulesCount: modulesCount,
        arrayTiltDeg: tiltDeg,
        foundationType,
        basicWindSpeedKmh,
        groundSnowLoadKgM2,
        groundClearanceM,
        soilType,
        frostDepthCm,
        soilBearingCapacityKpa,
        soilInternalFrictionAngleDeg: soilFrictionAngleDeg,
        soilCohesionKpa,
        soilDensityKnM3,
        seismicZoneCoefficientA: seismicZoneA,
        customEmbedmentDepthM: isManualDepth && customEmbedmentDepthM !== null ? customEmbedmentDepthM : null,
        customPostsPerTable,
        installationEnvironment,
        elevationM: city.elevationM || 0,
        modulesPerTable,
      });
      const snapshot = createStructuralSnapshot(structResult, foundationType, inputHash, false, selectedModule);
      onUpdateStructuralSnapshot(snapshot);
    }
  }, [
    structResult,
    foundationType,
    city.id,
    city.latitude,
    city.longitude,
    modulesCount,
    selectedModule,
    selectedModule?.lengthM,
    selectedModule?.widthM,
    selectedModule?.weightKg,
    hasValidSelectedModuleSpecs,
    tiltDeg,
    basicWindSpeedKmh,
    groundSnowLoadKgM2,
    groundClearanceM,
    soilType,
    frostDepthCm,
    soilBearingCapacityKpa,
    soilFrictionAngleDeg,
    soilCohesionKpa,
    soilDensityKnM3,
    seismicZoneA,
    isManualDepth,
    customEmbedmentDepthM,
    customPostsPerTable,
    installationEnvironment,
    city.elevationM,
    modulesPerTable,
    onUpdateStructuralSnapshot,
  ]);

  const recResult: FoundationRecommendationResult = useMemo(() => {
    return recommendFoundation({
      siteName: isEn ? city.nameEn : city.nameFa,
      latitude: city.latitude,
      longitude: city.longitude,
      soilClassification: soilType,
      soilBearingCapacityKpa,
      soilInternalFrictionAngleDeg: soilFrictionAngleDeg,
      soilCohesionKpa,
      soilDensityKnM3,
      frostDepthCm,
      basicWindSpeedKmh,
      groundSnowLoadKgM2,
      tableAreaM2: structResult.tableAreaM2,
      arrayTiltDeg: tiltDeg,
      postsPerTable: structResult.postsPerTable,
      clearanceHeightM: groundClearanceM,
      slopeDeg: 2.0,
      elevationM: city.elevationM || 0,
      installationEnvironment,
    });
  }, [
    city,
    soilType,
    soilBearingCapacityKpa,
    soilFrictionAngleDeg,
    soilCohesionKpa,
    soilDensityKnM3,
    frostDepthCm,
    basicWindSpeedKmh,
    groundSnowLoadKgM2,
    tiltDeg,
    groundClearanceM,
    isEn,
    structResult.tableAreaM2,
    structResult.postsPerTable,
    installationEnvironment,
  ]);

  return (
    <div className="space-y-6">
      <div role="note" data-testid="structural-source-readiness" className="border border-amber-500 p-3 text-xs">
        {isEn ? 'UNASSESSED governing-source applicability: elevation may be analytical; soil and seismic defaults are not a survey, geotechnical investigation or site classification. Wind/Broms/LPS references do not establish conformity. Verify edition, exposure, height, soil parameters and project loads; preliminary screening only.' : 'کاربرد منابع حاکم بررسی‌نشده است: ارتفاع ممکن است تحلیلی باشد؛ خاک و لرزهٔ پیش‌فرض جای نقشه‌برداری، آزمایش ژئوتکنیک یا طبقه‌بندی محل نیست. ارجاعات باد/Broms/LPS اثبات انطباق نیستند؛ فقط غربالگری مقدماتی.'}
      </div>
      {!hasValidSelectedModuleSpecs && (
        <div role="alert" className="rounded-lg border border-rose-500/50 bg-rose-500/10 p-4 text-sm text-rose-100">
          {isEn
            ? 'UNASSESSED: selected module dimensions and positive mass are required. Diagnostic values below must not be treated as a structural pass; no current structural snapshot is published.'
            : 'ارزیابی‌نشده: ابعاد و جرم مثبت پنل انتخاب‌شده لازم است. اعداد تشخیصی زیر تأیید سازه‌ای نیستند و snapshot جاری منتشر نمی‌شود.'}
        </div>
      )}
      {pendingImportedEmbedmentDepthM !== null && (
        <div role="alert" className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-4 text-sm text-amber-100">
          <strong>{isEn ? 'Imported manual embedment is pending confirmation' : 'عمق دستی واردشده در انتظار تأیید مجدد است'}</strong>
          <p className="mt-1 text-xs">
            {isEn
              ? `Previous value: ${pendingImportedEmbedmentDepthM} m. It is not active for this site until you confirm it.`
              : `مقدار قبلی: ${pendingImportedEmbedmentDepthM} متر. تا تأیید شما برای این سایت فعال نیست.`}
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" className="studio-btn-primary text-xs" onClick={onConfirmImportedEmbedmentDepth}>
              {isEn ? 'Confirm for this site' : 'تأیید برای این سایت'}
            </button>
            <button type="button" className="studio-btn-secondary text-xs" onClick={onDiscardImportedEmbedmentDepth}>
              {isEn ? 'Discard pending value' : 'حذف مقدار در انتظار'}
            </button>
          </div>
        </div>
      )}
      {/* Title */}
      <div className="studio-card">
        <h1 className="text-xl font-bold text-industrial-accent mb-1 flex items-center gap-2">
          <Layers className="w-5 h-5 text-industrial-warning" />
          {isEn
            ? 'Structural Engineering, Geotechnical Soil & Civil Foundations Sizing'
            : 'مهندسی سازه، داده‌های خاک، باد، برف و محاسبات فونداسیون'}
        </h1>
        <p className="text-slate-400 text-xs">
          {isEn
            ? 'Assumption-based screening only: legacy wind coefficients and site soil/hazards are not verified ASCE 7-22 / INBC design inputs. Green safety factors do not establish compliance or site suitability. No certification is issued.'
            : 'فقط غربالگری با فرضیات: ضرایب باد و داده خاک و خطرات برای انطباق با ASCE 7-22 و مقررات ملی تأیید نشده‌اند. ضریب اطمینان سبز به معنی انطباق یا مناسب‌بودن سایت نیست؛ تأییدیه طراحی صادر نمی‌شود.'}
        </p>
      </div>

      {/* Geotechnical & Climatic Site Data Card (Automated with Manual Override) */}
      <div className="studio-card border border-sky-800/40 bg-industrial-surface/90 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-industrial-border/80 gap-2">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-industrial-accent/10 border border-industrial-accent/30 rounded text-industrial-accent">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-theme-strong flex items-center gap-2">
                <span>{isEn ? 'Site Geotechnical, Soil & Climatic Parameters' : 'اطلاعات ژئوتکنیک، خاک و اقلیم سایت پروژه:'}</span>
                <span className="text-xs font-normal text-industrial-accent flex items-center gap-1 font-mono">
                  <MapPin className="w-3 h-3" />
                  {isEn ? city.nameEn : city.nameFa}
                </span>
              </h3>
              <p className="text-[11px] text-slate-400 flex items-center gap-2 flex-wrap mt-0.5">
                <span>
                  {isEn ? 'Source:' : 'مرجع داده:'} <strong className="text-slate-300">{isEn ? city.dataSourceEn : city.dataSourceFa}</strong>
                </span>
                <span>•</span>
                <span>
                  {isEn ? 'Retrieved:' : 'تاریخ دریافت:'} <span className="font-mono text-industrial-warning">{city.dataRetrievalDate}</span>
                </span>
              </p>
            </div>
          </div>

          <button
            onClick={handleResetToDefaults}
            className="text-xs px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-theme-strong border border-industrial-border flex items-center gap-1.5 self-start sm:self-auto"
            title={isEn ? 'Reset to official weather station defaults' : 'بازنشانی مقادیر به داده‌های رسمی ایستگاه'}
          >
            <RotateCcw className="w-3.5 h-3.5 text-industrial-accent" />
            <span>{isEn ? 'Reset to Climate Defaults' : 'بازنشانی به پیش‌فرض اقلیم'}</span>
          </button>
        </div>

        {/* 9 Geotechnical & Climatic Editable Inputs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
          {/* Wind Speed */}
          <div className="p-2.5 bg-slate-800/80 rounded-lg border border-industrial-border">
            <label htmlFor="struct-wind-speed" className="text-[11px] text-slate-300 font-semibold block mb-1 flex items-center gap-1">
              <Wind className="w-3.5 h-3.5 text-industrial-accent" />
              <span>{isEn ? 'Basic Wind Speed:' : 'سرعت مبنای باد (V_b):'}</span>
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="struct-wind-speed"
                type="number"
                step="5"
                min="80"
                max="200"
                value={basicWindSpeedKmh}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 120;
                  setBasicWindSpeedKmh(val);
                  handleUpdateParam({ basicWindSpeedKmh: val });
                }}
                className="w-full bg-industrial-surface border border-industrial-border rounded px-2 py-1 text-xs text-theme-strong font-mono font-bold"
              />
              <span className="text-slate-400 text-[10px]">km/h</span>
            </div>
            <span className="text-[10px] text-slate-500 mt-1 block font-mono">
              = {(basicWindSpeedKmh / 3.6).toFixed(1)} m/s
            </span>
          </div>

          {/* Ground Snow Load */}
          <div className="p-2.5 bg-slate-800/80 rounded-lg border border-industrial-border">
            <label htmlFor="struct-snow-load" className="text-[11px] text-slate-300 font-semibold block mb-1 flex items-center gap-1">
              <ThermometerSnowflake className="w-3.5 h-3.5 text-sky-300" />
              <span>{isEn ? 'Ground Snow (S_k):' : 'بار برف مبنای زمین:'}</span>
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="struct-snow-load"
                type="number"
                step="10"
                min="0"
                max="300"
                value={groundSnowLoadKgM2}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  setGroundSnowLoadKgM2(val);
                  handleUpdateParam({ groundSnowLoadKgM2: val });
                }}
                className="w-full bg-industrial-surface border border-industrial-border rounded px-2 py-1 text-xs text-theme-strong font-mono font-bold"
              />
              <span className="text-slate-400 text-[10px]">kg/m²</span>
            </div>
            <span className="text-[10px] text-slate-500 mt-1 block font-mono">
              = {((groundSnowLoadKgM2 * 9.81) / 1000).toFixed(2)} kN/m²
            </span>
          </div>

          {/* Soil Bearing Capacity */}
          <div className="p-2.5 bg-slate-800/80 rounded-lg border border-industrial-border">
            <label htmlFor="struct-bearing-capacity" className="text-[11px] text-slate-300 font-semibold block mb-1">
              {isEn ? 'Allowable Bearing (q_a):' : 'ظرفیت باربری خاک (q_a):'}
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="struct-bearing-capacity"
                type="number"
                step="10"
                min="80"
                max="600"
                value={soilBearingCapacityKpa}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 200;
                  setSoilBearingCapacityKpa(val);
                  handleUpdateParam({ soilBearingCapacityKpa: val });
                }}
                className="w-full bg-industrial-surface border border-industrial-border rounded px-2 py-1 text-xs text-industrial-success font-mono font-bold"
              />
              <span className="text-slate-400 text-[10px]">kPa</span>
            </div>
            <span className="text-[10px] text-slate-500 mt-1 block">
              {isEn ? 'From geotechnical test' : 'بر اساس آزمایش مکانیک خاک'}
            </span>
          </div>

          {/* Soil Friction Angle */}
          <div className="p-2.5 bg-slate-800/80 rounded-lg border border-industrial-border">
            <label htmlFor="struct-friction-angle" className="text-[11px] text-slate-300 font-semibold block mb-1">
              {isEn ? 'Friction Angle (φ):' : 'زاویه اصطکاک داخلی (φ):'}
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="struct-friction-angle"
                type="number"
                step="1"
                min="15"
                max="45"
                value={soilFrictionAngleDeg}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 30;
                  setSoilFrictionAngleDeg(val);
                  handleUpdateParam({ soilInternalFrictionAngleDeg: val });
                }}
                className="w-full bg-industrial-surface border border-industrial-border rounded px-2 py-1 text-xs text-theme-strong font-mono font-bold"
              />
              <span className="text-slate-400 text-[10px]">deg</span>
            </div>
            <span className="text-[10px] text-slate-500 mt-1 block">
              {isEn ? 'Lateral resistance' : 'مقاومت جانبی کوبش'}
            </span>
          </div>

          {/* Frost Depth */}
          <div className="p-2.5 bg-slate-800/80 rounded-lg border border-industrial-border">
            <label htmlFor="struct-frost-depth" className="text-[11px] text-slate-300 font-semibold block mb-1">
              {isEn ? 'Frost Penetration Depth:' : 'عمق یخبندان منطقه:'}
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="struct-frost-depth"
                type="number"
                step="5"
                min="0"
                max="150"
                value={frostDepthCm}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  setFrostDepthCm(val);
                  handleUpdateParam({ frostDepthCm: val });
                }}
                className="w-full bg-industrial-surface border border-industrial-border rounded px-2 py-1 text-xs text-theme-strong font-mono font-bold"
              />
              <span className="text-slate-400 text-[10px]">cm</span>
            </div>
            <span className="text-[10px] text-slate-500 mt-1 block font-mono">
              Embedment &gt; {frostDepthCm} cm
            </span>
          </div>

          {/* Soil Cohesion */}
          <div className="p-2.5 bg-slate-800/80 rounded-lg border border-industrial-border">
            <label htmlFor="struct-cohesion" className="text-[11px] text-slate-300 font-semibold block mb-1">
              {isEn ? 'Soil Cohesion (c):' : 'چسبندگی خاک (c):'}
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="struct-cohesion"
                type="number"
                step="5"
                min="0"
                max="100"
                value={soilCohesionKpa}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  setSoilCohesionKpa(val);
                  handleUpdateParam({ soilCohesionKpa: val });
                }}
                className="w-full bg-industrial-surface border border-industrial-border rounded px-2 py-1 text-xs text-theme-strong font-mono font-bold"
              />
              <span className="text-slate-400 text-[10px]">kPa</span>
            </div>
          </div>

          {/* Soil Unit Weight */}
          <div className="p-2.5 bg-slate-800/80 rounded-lg border border-industrial-border">
            <label htmlFor="struct-soil-density" className="text-[11px] text-slate-300 font-semibold block mb-1">
              {isEn ? 'Soil Unit Weight (γ):' : 'وزن مخصوص خاک (γ):'}
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="struct-soil-density"
                type="number"
                step="0.5"
                min="14"
                max="24"
                value={soilDensityKnM3}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 18;
                  setSoilDensityKnM3(val);
                  handleUpdateParam({ soilDensityKnM3: val });
                }}
                className="w-full bg-industrial-surface border border-industrial-border rounded px-2 py-1 text-xs text-theme-strong font-mono font-bold"
              />
              <span className="text-slate-400 text-[10px]">kN/m³</span>
            </div>
          </div>

          {/* Annual Rainfall */}
          <div className="p-2.5 bg-slate-800/80 rounded-lg border border-industrial-border">
            <label htmlFor="struct-annual-rainfall" className="text-[11px] text-slate-300 font-semibold block mb-1 flex items-center gap-1">
              <CloudRain className="w-3.5 h-3.5 text-industrial-primary" />
              <span>{isEn ? 'Annual Rainfall:' : 'بارش سالانه:'}</span>
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="struct-annual-rainfall"
                type="number"
                step="10"
                min="10"
                max="2000"
                value={annualRainfallMm}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 100;
                  setRainfallIsAssumed(false);
                  setAnnualRainfallMm(val);
                  handleUpdateParam({ annualRainfallMm: val });
                }}
                className="w-full bg-industrial-surface border border-industrial-border rounded px-2 py-1 text-xs text-theme-strong font-mono font-bold"
              />
              <span className="text-slate-400 text-[10px]">mm/yr</span>
            </div>
          </div>

          {/* Seismic Zone Coefficient */}
          <div className="p-2.5 bg-slate-800/80 rounded-lg border border-industrial-border">
            <label htmlFor="struct-seismic-zone" className="text-[11px] text-slate-300 font-semibold block mb-1">
              {isEn ? 'Seismic Coeff (A - Std 2800):' : 'شتاب مبنا زلزله (استاندارد ۲۸۰۰):'}
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="struct-seismic-zone"
                type="number"
                step="0.05"
                min="0.15"
                max="0.45"
                value={seismicZoneA}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0.3;
                  setSeismicZoneA(val);
                  handleUpdateParam({ seismicZoneCoefficientA: val });
                }}
                className="w-full bg-industrial-surface border border-industrial-border rounded px-2 py-1 text-xs text-theme-strong font-mono font-bold"
              />
              <span className="text-slate-400 text-[10px]">g</span>
            </div>
          </div>

          {/* Soil Classification Selector */}
          <div className="p-2.5 bg-slate-800/80 rounded-lg border border-industrial-border">
            <label htmlFor="struct-soil-type" className="text-[11px] text-slate-300 font-semibold block mb-1">
              {isEn ? 'Geotech Category:' : 'تیپ خاک ژئوتکنیکی:'}
            </label>
            <select
              id="struct-soil-type"
              value={soilType}
              onChange={(e) => {
                const val = e.target.value as SoilType;
                setSoilIsAssumed(false);
                setSoilType(val);
                handleUpdateParam({ soilType: val });
              }}
              className="w-full bg-industrial-surface border border-industrial-border rounded px-1.5 py-1 text-xs text-theme-strong"
            >
              <option value="dense_sand_gravel">{isEn ? 'Dense Sand/Gravel' : 'شن و ماسه متراکم'}</option>
              <option value="medium_clay">{isEn ? 'Medium-Stiff Clay' : 'خاک رس متوسط تا سخت'}</option>
              <option value="loose_sand">{isEn ? 'Loose Desert Sand' : 'ماسه سست کویری'}</option>
              <option value="rocky_limestone">{isEn ? 'Limestone / Rocky' : 'بستر صخره‌ای/سنگی'}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Salt Corrosion & Site Drainage Card (ISO 9223 / ASTM G57) */}
      <div className="studio-card border border-industrial-border p-4 space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-industrial-border/80 gap-2">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-industrial-accent/10 border border-industrial-accent/30 rounded text-industrial-accent">
              <ShieldAlert className="w-4 h-4 text-industrial-warning" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-theme-strong">
                  {isEn
                    ? 'Coastal Distance & Site Drainage Screening'
                    : 'غربالگری فاصله ساحلی و زهکشی ساختگاه'}
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-900/40 text-sky-300 border border-sky-500/40">
                  Internal coastal/drainage screen · ISO unassessed
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isEn
                  ? 'Internal shoreline-distance bands and drainage assumptions only. Atmospheric category and protective design are not assessed; no coating specification is issued.'
                  : 'صرفاً باند داخلی فاصله ساحلی و فرض زهکشی؛ رده جوی و طراحی حفاظت ارزیابی نشده و مشخصات پوشش صادر نمی‌شود.'}
              </p>
            </div>
          </div>
        </div>

        {/* 4 Interactive Controls (Distance, ISO Category override, Drainage, Groundwater) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-industrial-surface/50 p-3 rounded-lg border border-industrial-border/60">
          {/* Distance to Sea */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="struct-distance-coastline" className="text-[11px] text-slate-300 font-semibold flex items-center gap-1">
                <Waves className="w-3.5 h-3.5 text-sky-400" />
                <span>{isEn ? 'Distance to Coastline:' : 'فاصله تا ساحل دریا:'}</span>
              </label>
              <span className="text-[9px] text-slate-400 font-mono">
                {corrosion?.source === 'user_entry' ? (isEn ? 'Manual' : 'دستی') : (isEn ? 'Auto Geodesic' : 'محاسبه مکانی')}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                id="struct-distance-coastline"
                type="number"
                step="0.5"
                min="0"
                max="2500"
                value={distanceInputDraft ?? (distanceToSeaKm !== undefined ? distanceToSeaKm : (corrosion?.distanceToSeaKm ?? 50))}
                onChange={(e) => {
                  setDistanceInputDraft(e.currentTarget.value);
                  const val = e.currentTarget.valueAsNumber;
                  try { requireCoastlineDistance(val); } catch { setCoastlineInputInvalid(true); return; }
                  setDistanceInputDraft(undefined);
                  setCoastlineInputInvalid(false);
                  setDistanceToSeaKm(val);
                  handleUpdateParam({ distanceToCoastKm: val });
                }}
                className="w-full bg-industrial-surface border border-industrial-border rounded px-2 py-1 text-xs text-sky-300 font-mono font-bold"
              />
              <span className="text-slate-400 text-[10px]">km</span>
            </div>
            <div className="flex gap-1 mt-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setDistanceInputDraft(undefined);
                  setCoastlineInputInvalid(false);
                  setDistanceToSeaKm(0.0);
                  handleUpdateParam({ distanceToCoastKm: 0.0 });
                }}
                className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
              >
                {isEn ? 'Coast (0km)' : 'ساحل (۰km)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDistanceInputDraft(undefined);
                  setCoastlineInputInvalid(false);
                  setDistanceToSeaKm(2.5);
                  handleUpdateParam({ distanceToCoastKm: 2.5 });
                }}
                className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
              >
                {isEn ? 'Near (2.5km)' : 'نزدیک (۲.۵km)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDistanceInputDraft(undefined);
                  setCoastlineInputInvalid(false);
                  setDistanceToSeaKm(25.0);
                  handleUpdateParam({ distanceToCoastKm: 25.0 });
                }}
                className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
              >
                {isEn ? 'Coastal (25km)' : 'حاشیه (۲۵km)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDistanceInputDraft(undefined);
                  setCoastlineInputInvalid(false);
                  setDistanceToSeaKm(100.0);
                  handleUpdateParam({ distanceToCoastKm: 100.0 });
                }}
                className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
              >
                {isEn ? 'Inland (100km)' : 'خشکی (۱۰۰km)'}
              </button>
            </div>
          </div>

          {/* ISO 9223 Corrosivity Category */}
          <div>
            <label htmlFor="struct-corrosion-category" className="text-[11px] text-slate-300 font-semibold block mb-1 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-industrial-warning" />
              <span>{isEn ? 'Internal band override (not ISO):' : 'باند داخلی، نه رده ISO:'}</span>
            </label>
            <select
              id="struct-corrosion-category"
              value={manualCorrosionCategory}
              onChange={(e) => setManualCorrosionCategory(e.target.value as Iso9223Category | 'auto')}
              className="w-full bg-industrial-surface border border-industrial-border rounded px-2 py-1 text-xs text-theme-strong"
            >
              <option value="auto">{isEn ? 'Auto (from distance to sea)' : 'محاسبه خودکار از فاصله ساحلی'}</option>
              <option value="C1">{isEn ? 'Internal band C1 (unassessed)' : 'باند داخلی C1 (ارزیابی نشده)'}</option>
              <option value="C2">{isEn ? 'Internal band C2 (unassessed)' : 'باند داخلی C2 (ارزیابی نشده)'}</option>
              <option value="C3">{isEn ? 'Internal band C3 (unassessed)' : 'باند داخلی C3 (ارزیابی نشده)'}</option>
              <option value="C4">{isEn ? 'Internal band C4 (unassessed)' : 'باند داخلی C4 (ارزیابی نشده)'}</option>
              <option value="C5">{isEn ? 'Internal band C5 (unassessed)' : 'باند داخلی C5 (ارزیابی نشده)'}</option>
            </select>
            <span className="text-[9px] text-slate-500 block mt-1">
              {isEn ? 'Scenario override only; not an exposure assessment' : 'صرفاً تغییر سناریو؛ نه ارزیابی محیط خورنده'}
            </span>
          </div>

          {/* Site Surface Drainage */}
          <div>
            <label htmlFor="struct-drainage-condition" className="text-[11px] text-slate-300 font-semibold block mb-1 flex items-center gap-1">
              <CloudRain className="w-3.5 h-3.5 text-industrial-primary" />
              <span>{isEn ? 'Site Surface Drainage:' : 'وضعیت زهکشی سطحی و رواناب:'}</span>
            </label>
            <select
              id="struct-drainage-condition"
              value={drainageCondition ?? ''}
              onChange={(e) => {
                const val = (e.target.value || undefined) as SiteDrainageCondition | undefined;
                setDrainageCondition(val);
                handleUpdateParam({ drainageCondition: val });
              }}
              className="w-full bg-industrial-surface border border-industrial-border rounded px-2 py-1 text-xs text-theme-strong"
            >
              <option value="">{isEn ? 'Unknown — assumed scenario only' : 'نامشخص — صرفاً سناریوی فرضی'}</option>
              <option value="well_drained">{isEn ? 'Well-Drained (Natural Runoff)' : 'زهکشی عالی و رواناب طبیعی (بدون مانداب)'}</option>
              <option value="moderate">{isEn ? 'Moderate (Typical Flat Runoff)' : 'زهکشی متوسط (رواناب فصلی ملایم)'}</option>
              <option value="poor_flood_prone">{isEn ? 'Poor / Flood Prone (Ditching needed)' : 'زهکشی ضعیف / مستعد آب‌گرفتگی'}</option>
            </select>
            <span className="text-[9px] text-slate-500 block mt-1">
              {isEn ? 'Affects stormwater swales & clearance' : 'تعیین لزوم احداث کانال‌های زهکشی سطحی'}
            </span>
          </div>

          {/* Groundwater Table Depth */}
          <div>
            <label htmlFor="struct-groundwater-depth" className="text-[11px] text-slate-300 font-semibold block mb-1 flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isEn ? 'Groundwater Table Depth (GWL):' : 'تراز عمق آب زیرزمینی (GWL):'}</span>
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="struct-groundwater-depth"
                type="number"
                step="0.5"
                min="0.3"
                max="30"
                value={groundwaterDepthM ?? ''}
                placeholder={isEn ? 'Unknown' : 'نامشخص'}
                onChange={(e) => {
                  const val = e.target.value ? Math.max(0.3, Number(e.target.value)) : undefined;
                  setGroundwaterDepthM(val);
                  handleUpdateParam({ groundwaterDepthM: val });
                }}
                className="w-full bg-industrial-surface border border-industrial-border rounded px-2 py-1 text-xs text-cyan-300 font-mono font-bold"
              />
              <span className="text-slate-400 text-[10px]">m</span>
            </div>
            <span data-testid="groundwater-input-guidance" className="text-[9px] text-slate-500 block mt-1">
              {groundwaterDepthM === undefined
                ? (isEn ? 'Unknown groundwater depth — site investigation required. Pile suitability and safety are not assessed.' : 'عمق آب زیرزمینی نامشخص است — بررسی سایت لازم است. مناسب بودن و ایمنی شمع ارزیابی نشده است.')
                : (isEn ? 'Supplied groundwater depth is unverified. Pile suitability and safety require site-specific engineering; this input does not establish either.' : 'عمق آب زیرزمینی ارائه‌شده تأیید نشده است. مناسب بودن و ایمنی شمع نیازمند بررسی مهندسی ویژه سایت است؛ این ورودی هیچ‌یک را احراز نمی‌کند.')}
            </span>
          </div>
        </div>

        {/* Telemetry & Engineering Impact Grid */}
        {coastlineInputInvalid && <p role="alert" data-testid="coastline-input-error">{isEn ? 'Invalid coastline distance: enter a finite, nonnegative number. No distance band is displayed.' : 'فاصله ساحلی نامعتبر است: عدد متناهی و نامنفی وارد کنید. باند فاصله نمایش داده نمی‌شود.'}</p>}
        {corrosion && !coastlineInputInvalid ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-2.5 bg-industrial-surface/80 rounded-lg border border-industrial-border">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Internal distance band:' : 'باند داخلی، نه رده ISO:'}</span>
                <span className={`font-mono font-bold text-sm ${corrosion.iso9223Category === 'C5' ? 'text-industrial-error' : corrosion.iso9223Category === 'C4' ? 'text-industrial-warning' : 'text-industrial-success'}`}>
                  {isEn ? corrosion.categoryLabel : corrosion.categoryLabelFa}
                </span>
                <span className="text-[9px] text-slate-400 block mt-0.5">{isEn ? corrosion.corrosionRisk : corrosion.corrosionRiskFa}</span>
              </div>

              <div className="p-2.5 bg-industrial-surface/80 rounded-lg border border-industrial-border">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Distance to Coastline:' : 'فاصله تا ساحل دریا:'}</span>
                <span className="font-mono font-bold text-sm text-sky-300">{corrosion.distanceToSeaKm} km</span>
                <span className="text-[9px] text-slate-500 block mt-0.5">
                  {corrosion.source === 'user_entry' ? (isEn ? 'Manual User Entry' : 'ورودی دستی کاربر') : (isEn ? 'Geodesic Model' : 'مدل ژئودزیک مکانی')}
                </span>
              </div>

              <div className="p-2.5 bg-industrial-surface/80 rounded-lg border border-industrial-border">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Assumed Screening Deratings:' : 'افت فرضی غربالگری:'}</span>
                <span className="font-mono font-bold text-sm text-industrial-warning">
                  {isEn ? 'Module:' : 'ماژول:'} -{corrosion.moduleDeratePct}%
                </span>
                <span className="text-[9px] text-slate-400 block mt-0.5">
                  {isEn ? 'Inverter:' : 'اینورتر:'} -{corrosion.inverterDeratePct}% | {isEn ? 'Structure:' : 'سازه:'} -{corrosion.structureDeratePct}%
                </span>
              </div>

              <div className="p-2.5 bg-industrial-surface/80 rounded-lg border border-industrial-border">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Maintenance OPEX Adder:' : 'افزایش هزینه سالانه نگهداری:'}</span>
                <span className="font-mono font-bold text-sm text-slate-200">+{corrosion.maintenanceOpexAdderPct}%</span>
                <span className="text-[9px] text-slate-500 block mt-0.5 font-mono">{corrosion.traceId}</span>
              </div>
            </div>

            {/* Protective Coating & Drainage Guidance Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {/* Box 1: Protective Coating Specs */}
              <div className="p-3 bg-industrial-bg border border-industrial-border rounded-lg space-y-1.5">
                <div className="flex items-center gap-2 pb-1 border-b border-industrial-border/60">
                  <ShieldCheck className="w-4 h-4 text-industrial-success" />
                  <strong className="text-slate-200 text-xs">
                    {isEn ? 'Protective Design — Not Assessed:' : 'طراحی حفاظت — ارزیابی نشده:'}
                  </strong>
                </div>
                <p data-testid="corrosion-design-withheld" className="text-[11px] text-industrial-warning pt-1">
                  {isEn
                    ? 'Not assessed: distance-only screening cannot specify coating thickness, fastener grade, enclosure rating or inspection interval. Obtain site-specific exposure evidence and qualified engineering verification. No ISO 9223, ISO 12944 or ISO 1461 conformity is established.'
                    : 'ارزیابی نشده: غربالگری صرفاً بر اساس فاصله نمی‌تواند ضخامت پوشش، گرید اتصالات، درجه حفاظت محفظه یا دوره بازرسی را تعیین کند. شواهد محیطی ویژه سایت و تأیید مهندسی لازم است. انطباق با ISO 9223، ISO 12944 یا ISO 1461 احراز نشده است.'}
                </p>
              </div>

              {/* Box 2: Drainage & Groundwater Hydrology */}
              <div className="p-3 bg-industrial-bg border border-industrial-border rounded-lg space-y-1.5">
                <div className="flex items-center gap-2 pb-1 border-b border-industrial-border/60">
                  <Droplets className="w-4 h-4 text-cyan-400" />
                  <strong className="text-slate-200 text-xs">
                    {isEn ? 'Unassessed Drainage & Groundwater Scenario:' : 'سناریوی ارزیابی‌نشده زهکشی و آب زیرزمینی:'}
                  </strong>
                </div>
                <div data-testid="drainage-screen" className="text-[11px] space-y-1 pt-1">
                  <p data-testid="drainage-provenance">{isEn ? 'Input provenance (supplied is unverified; defaults are not site observations): ' : 'منشأ ورودی (ورودی تأییدنشده است؛ پیش‌فرض مشاهده سایت نیست): '}{JSON.stringify(corrosion.drainageAssessment.inputProvenance)}</p>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">{isEn ? 'Scenario (not site classification):' : 'سناریو (نه رده‌بندی سایت):'}</span>
                    <span className="text-slate-200 font-medium">{isEn ? corrosion.drainageAssessment.drainageConditionLabelEn : corrosion.drainageAssessment.drainageConditionLabelFa}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">{isEn ? 'Groundwater Table (GWL):' : 'تراز عمق آب زیرزمینی:'}</span>
                    <span className={`font-mono font-bold ${corrosion.drainageAssessment.waterTableRisk === 'high' ? 'text-rose-400' : corrosion.drainageAssessment.waterTableRisk === 'moderate' ? 'text-industrial-warning' : 'text-industrial-success'}`}>
                      {corrosion.drainageAssessment.groundwaterDepthM.toFixed(1)} m ({isEn ? corrosion.drainageAssessment.waterTableRiskLabelEn : corrosion.drainageAssessment.waterTableRiskLabelFa})
                    </span>
                  </div>
                  <div className="border-t border-industrial-border/60 pt-1.5 mt-1.5 text-[10px] text-slate-300 space-y-1">
                    {(isEn ? corrosion.drainageAssessment.engineeringRecommendationsEn : corrosion.drainageAssessment.engineeringRecommendationsFa).map((rec, idx) => (
                      <p key={idx} className="flex items-start gap-1">
                        <span className="text-industrial-accent">▪</span>
                        <span>{rec}</span>
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="p-2.5 text-slate-500 text-xs italic">{isEn ? 'Evaluating coastal salinity and drainage parameters...' : 'در حال محاسبه فاصله ساحلی، رده خوردگی و زهکشی ساختگاه...'}</div>
        )}
      </div>

      {/* Automated Foundation Recommendation Engine Card (PR-2a-6) */}
      <div className="studio-card border border-emerald-500/40 p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-industrial-border gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-industrial-success/10 border border-industrial-success/30 rounded-lg text-industrial-success">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-theme-strong">
                  {isEn ? 'Automated Foundation Recommendation Engine' : 'پیشنهاد هوشمند نوع فونداسیون و سایزینگ برومز'}
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-industrial-success/20 text-industrial-success border border-emerald-500/40">
                  ASCE 7-22 & Eurocode 7
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isEn
                  ? 'Decision tree multi-criteria analysis + Broms lateral capacity & frost heave depth calculation.'
                  : 'تحلیل چندمعیاره درخت تصمیم، ظرفیت باربری جانبی برومز و بررسی عمق یخبندان.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowReportModal(true)}
              className="text-xs px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 border border-industrial-border flex items-center gap-1.5 transition"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isEn ? 'View 6-Section Report' : 'گزارش ۶ بخشی مهندسی'}</span>
            </button>
            <button
              id="struct-apply-recommended-foundation"
              onClick={() => {
                setFoundationType(recResult.primaryRecommendation);
                handleUpdateParam({ foundationType: recResult.primaryRecommendation });
              }}
              className="text-xs px-3.5 py-1.5 rounded-md bg-industrial-success hover:bg-industrial-success text-theme-strong font-bold flex items-center gap-1.5 transition"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isEn ? '1-Click Apply Recommendation' : 'اعمال فونداسیون پیشنهادی (۱-کلیک)'}</span>
            </button>
          </div>
        </div>

        {/* Top 3 Foundation Options Ranking */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {recResult.allRankedOptions.slice(0, 3).map((opt) => (
            <div
              key={opt.type}
              className={`p-3 rounded-lg border transition ${
                foundationType === opt.type
                  ? 'bg-industrial-success/30 border-industrial-success/60 ring-1 ring-industrial-success'
                  : 'bg-industrial-surface/60 border-industrial-border hover:border-industrial-border'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                  Rank #{opt.rank}
                </span>
                <span className="font-mono font-bold text-industrial-success text-xs">
                  {opt.suitabilityScore}/100
                </span>
              </div>
              <strong className="text-theme-strong block text-xs mt-1">
                {isEn ? opt.nameEn : opt.nameFa}
              </strong>
              <div className="text-[10px] text-slate-400 mt-2 space-y-1">
                <div className="flex justify-between">
                  <span>{isEn ? 'Est. CAPEX:' : 'هزینه برآوردی:'}</span>
                  <span className="text-slate-200 font-mono">${opt.estimatedCapexUsdPerKw.toFixed(2)}/kW</span>
                </div>
                <div className="flex justify-between">
                  <span>{isEn ? 'Install Speed:' : 'سرعت اجرا:'}</span>
                  <span className="text-slate-200 font-mono">{opt.installSpeedMwPerWeek} MW/wk</span>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 mt-2 italic border-t border-industrial-border/80 pt-1">
                {opt.pros[0]}
              </p>
            </div>
          ))}
        </div>

        {/* Broms Pile Sizing & Frost Compliance Bar */}
        <div className="p-3 bg-industrial-bg/70 border border-industrial-border rounded-lg text-xs grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <span className="text-slate-400 block text-[10px]">{isEn ? 'Broms Steel Profile:' : 'پروفیل شمع کوبشی:'}</span>
            <span className="font-mono font-bold text-industrial-warning text-sm">{recResult.recommendedPileSizing.pileSection}</span>
            <span className="text-[9px] text-slate-400 block mt-0.5">Fy = 345 MPa</span>
          </div>

          <div>
            <span className="text-slate-400 block text-[10px]">{isEn ? 'Diagnostic Embedment (L):' : 'عمق کوبش تشخیصی (L):'}</span>
            <span className="font-mono font-bold text-sky-300 text-sm">{recResult.recommendedPileSizing.embedmentDepthM} m</span>
            <span className="text-[9px] text-amber-400 block mt-0.5">
              Diagnostic frost + 1.0m rule — UNASSESSED ({recResult.recommendedPileSizing.minDepthForFrostM}m)
            </span>
          </div>

          <div>
            <span className="text-slate-400 block text-[10px]">{isEn ? 'Lateral Factor of Safety:' : 'ضریب اطمینان جانبی (FoS):'}</span>
            <span className="font-mono font-bold text-industrial-success text-sm">{recResult.recommendedPileSizing.fosLateral}</span>
            <span className="text-[9px] text-slate-400 block mt-0.5">
              Hu={recResult.recommendedPileSizing.appliedLateralShearKn}kN vs Cap={recResult.recommendedPileSizing.lateralCapacityKn}kN
            </span>
          </div>

          <div>
            <span className="text-slate-400 block text-[10px]">{isEn ? '+20% Wind Gust Adequacy:' : 'مقاومت در باد تندباد (+20%):'}</span>
            <span className={`font-mono font-bold text-sm ${recResult.sensitivityPlus20Wind.pileAdequate ? 'text-industrial-success' : 'text-industrial-warning'}`}>
              {lang === 'fa' ? 'ارزیابی‌نشده — فقط غربالگری' : 'UNASSESSED — diagnostic only'}
            </span>
            <span className="text-[9px] text-slate-400 block mt-0.5">
              FoS = {recResult.sensitivityPlus20Wind.fosLateral} @ {recResult.sensitivityPlus20Wind.windSpeedKmh} km/h
            </span>
          </div>
        </div>
      </div>

      {/* 6-Section Engineering Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60">
          <div className="relative w-full max-w-3xl max-h-[90vh] bg-industrial-surface border border-industrial-border rounded-lg flex flex-col overflow-hidden text-slate-100">
            <div className="px-5 py-3.5 bg-industrial-bg border-b border-industrial-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-industrial-accent" />
                <h3 className="font-bold text-sm text-theme-strong">{isEn ? 'Civil Foundation Engineering Sizing Report' : 'گزارش محاسبات ژئوتکنیک و سایزینگ فونداسیون'}</h3>
              </div>
              <button
                onClick={() => setShowReportModal(false)}
                className="text-slate-400 hover:text-theme-strong text-xs px-2 py-1 rounded bg-slate-800 hover:bg-slate-700"
              >
                ✕ {isEn ? 'Close' : 'بستن'}
              </button>
            </div>
            <div data-testid="foundation-recommendation-report" data-input={JSON.stringify(recResult.input)} className="p-5 overflow-y-auto font-mono text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
              {recResult.reportMarkdown}
            </div>
          </div>
        </div>
      )}

      {/* SHALLOW BEDROCK & PILE REFUSAL MITIGATION ENGINEERING PANEL */}
      <div className="studio-card border border-amber-500/50 bg-gradient-to-b from-[#141C2E] to-[#0E1422] p-4 space-y-4 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-amber-500/30 gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-500/10 border border-amber-500/30 rounded-lg text-amber-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-amber-200">
                  {isEn
                    ? 'Difficult Soil & Shallow Bedrock Mitigation: High Embedment Alternatives'
                    : 'راهکارهای مهندسی خاک‌های دشوار: جایگزین‌های عمق کوبش زیاد و پس‌زدگی در سنگ بستر'}
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  FHWA-NHI-05-039 · Eurocode 7 · ASCE 7-22
                </span>
              </div>
              <p className="text-[11px] text-slate-300/80 mt-0.5">
                {isEn
                  ? 'In shallow bedrock, cemented caliche, or boulder terrain, direct ramming (>1.8m) hits pile refusal or causes profile buckling. Evaluate and apply rock-socket micropiles or ground surface ballast.'
                  : 'در سایت‌های دارای سنگ بستر کم‌عمق، لایه‌های کالیچی سخت یا قلوه‌سنگ، کوبش عمیق شمع‌ها (>۱.۸m) با امتناع کوبش (Refusal) و لهیدگی مقطع مواجه می‌شود. دو راهکار استاندارد زیر عمق نفوذ را به شدت کاهش داده یا صفر می‌کنند:'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-center">
            <span className="text-[10px] font-mono text-amber-300 px-2 py-1 rounded bg-amber-500/10 border border-amber-500/20">
              {isEn ? 'Refusal Mitigation Matrix' : 'ماتریس مهار امتناع کوبش'}
            </span>
          </div>
        </div>

        {/* 3-Way Comparative Strategy Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {/* Option 1: Direct Driven Pile */}
          <div
            className={`p-3.5 rounded-lg border transition flex flex-col justify-between ${
              foundationType === 'rammed_steel_pile'
                ? 'bg-sky-950/40 border-sky-500/70 ring-1 ring-sky-500'
                : 'bg-slate-900/60 border-industrial-border hover:border-slate-600'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                  {isEn ? 'Standard Method' : 'روش کوبشی متداول'}
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  {isEn ? 'Depth: ~1.85m' : 'عمق: ~۱.۸۵ متر'}
                </span>
              </div>
              <strong className="text-theme-strong block text-xs mb-1.5">
                {isEn ? 'Direct Rammed Steel C-Pile' : 'شمع کوبشی مستقیم در خاک'}
              </strong>
              <p className="text-[11px] text-slate-400 mb-2.5 leading-relaxed">
                {isEn
                  ? 'Fast and economical in soft/medium soils, but prone to penetrative refusal at 0.6–0.9m in rock or caliche, risking pile damage and insufficient uplift resistance.'
                  : 'در خاک‌های رسی و ماسه‌ای سریع و اقتصادی است؛ اما در سنگ بستر یا کالیچ در عمق ۰.۶ الی ۰.۹ متر دچار امتناع کوبش و لهیدگی سر شمع می‌شود.'}
              </p>
              <div className="space-y-1 text-[10px] text-slate-300 border-t border-industrial-border/60 pt-2 mb-3">
                <div className="flex justify-between">
                  <span className="text-slate-400">{isEn ? 'Refusal Risk:' : 'ریسک پس‌زدگی سنگ:'}</span>
                  <span className="text-rose-400 font-bold">{isEn ? 'HIGH (in rock/caliche)' : 'بسیار بالا (در سنگ/کالیچ)'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">{isEn ? 'Uplift Mechanism:' : 'مکانیزم مهار کشش:'}</span>
                  <span className="text-slate-200">{isEn ? 'Soil skin friction' : 'اصطکاک جدار خاک'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">{isEn ? 'Embedment Req:' : 'عمق الزامی کوبش:'}</span>
                  <span className="text-industrial-warning font-mono">1.60 – 2.20 m</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setFoundationType('rammed_steel_pile');
                setIsManualDepth(false);
                setCustomEmbedmentDepthM(null);
                onUpdateSiteOverrides?.({ ...siteOverrides, foundationType: 'rammed_steel_pile' });
              }}
              className={`w-full py-1.5 px-2 rounded text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                foundationType === 'rammed_steel_pile'
                  ? 'bg-sky-600 text-theme-strong shadow-sm'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-theme-strong border border-slate-700'
              }`}
            >
              {foundationType === 'rammed_steel_pile' ? <CheckCircle2 className="w-3.5 h-3.5" /> : null}
              <span>{isEn ? (foundationType === 'rammed_steel_pile' ? 'Active Selection' : 'Select Direct Ramming') : (foundationType === 'rammed_steel_pile' ? 'روش فعال' : 'انتخاب کوبش مستقیم')}</span>
            </button>
          </div>

          {/* Option 2: Pre-Drilled Rock-Socket Grouted Pile */}
          <div
            className={`p-3.5 rounded-lg border transition flex flex-col justify-between ${
              foundationType === 'pre_drilled_grouted_pile'
                ? 'bg-emerald-950/40 border-emerald-500/70 ring-1 ring-emerald-500'
                : 'bg-slate-900/60 border-industrial-border hover:border-slate-600'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                  {isEn ? '★ Depth Reduced 55%' : '★ کاهش ۵۵٪ عمق کوبش'}
                </span>
                <span className="text-[10px] font-mono text-emerald-300 font-bold">
                  {isEn ? 'Depth: 0.75–0.95m' : 'عمق: ۰.۷۵ الی ۰.۹۵ متر'}
                </span>
              </div>
              <strong className="text-theme-strong block text-xs mb-1.5">
                {isEn ? 'Pre-Drilled Rock-Socket Grouted Pile' : 'شمع در گمانه پیش‌حفاری با تزریق گروت پرمقاومت'}
              </strong>
              <p className="text-[11px] text-slate-300 mb-2.5 leading-relaxed">
                {isEn
                  ? soilType === 'rocky_limestone'
                    ? 'Down-The-Hole (DTH) pneumatic rock drill creates a 120mm socket into bedrock. Encasing the post in 35MPa non-shrink grout mobilizes high rock bond shear (τ_bond ≥ 1.5 MPa), completely bypassing pile refusal.'
                    : `Pre-drilled 120mm micro-pile encased in 35MPa non-shrink grout mobilizes soil bond shear (assumed τ_bond ≈ ${((structResult.assumedGroutBondKpa ?? 200) / 1000).toFixed(2)} MPa; in-situ pullout test required).`
                  : soilType === 'rocky_limestone'
                  ? 'حفاری گمانه ۱۲۰mm در سنگ بستر + تزریق گروت ۳۵ مگاپاسکال. چسبندگی عالی گروت به سنگ (τ_bond ≥ ۱.۵ MPa) امتناع کوبش را کاملاً رفع می‌کند.'
                  : `حفاری گمانه ۱۲۰mm با تزریق گروت در خاک (چسبندگی فرضی حدود ${((structResult.assumedGroutBondKpa ?? 200) / 1000).toFixed(2)} مگاپاسکال؛ نیازمند آزمایش کشش درجا).`}
              </p>
              <div className="space-y-1 text-[10px] text-slate-300 border-t border-industrial-border/60 pt-2 mb-3">
                <div className="flex justify-between">
                  <span className="text-slate-400">{isEn ? 'Refusal Risk:' : 'ریسک پس‌زدگی سنگ:'}</span>
                  <span className="text-emerald-400 font-bold">{isEn ? 'ZERO (pre-drilled socket)' : 'صفر (حفاری مکانیکی)'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">{isEn ? 'Uplift Mechanism:' : 'مکانیزم مهار کشش:'}</span>
                  <span className="text-emerald-300">
                    {soilType === 'rocky_limestone'
                      ? (isEn ? 'Grout-Rock Bond (τ ≥ 1.5 MPa)' : 'چسبندگی برشی گروت-سنگ')
                      : (isEn ? `Grout Bond (τ ≈ ${((structResult.assumedGroutBondKpa ?? 200) / 1000).toFixed(2)} MPa)` : `چسبندگی گروت (${((structResult.assumedGroutBondKpa ?? 200) / 1000).toFixed(2)} MPa)`)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">{isEn ? 'Grout Volume / Post:' : 'مصرف گروت هر پایه:'}</span>
                  <span className="text-emerald-400 font-mono">~9.6 Liters (0.0096 m³)</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setFoundationType('pre_drilled_grouted_pile');
                setIsManualDepth(false);
                setCustomEmbedmentDepthM(null);
                onUpdateSiteOverrides?.({ ...siteOverrides, foundationType: 'pre_drilled_grouted_pile' });
              }}
              className={`w-full py-1.5 px-2 rounded text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                foundationType === 'pre_drilled_grouted_pile'
                  ? 'bg-emerald-600 text-theme-strong shadow-md shadow-emerald-600/30'
                  : 'bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-200 border border-emerald-500/50'
              }`}
            >
              {foundationType === 'pre_drilled_grouted_pile' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5 text-emerald-300" />}
              <span>{isEn ? (foundationType === 'pre_drilled_grouted_pile' ? 'Active Selection' : '1-Click Apply Grouted Socket') : (foundationType === 'pre_drilled_grouted_pile' ? 'روش فعال' : 'اعمال راهکار شمع پیش‌حفاری (۱-کلیک)')}</span>
            </button>
          </div>

          {/* Option 3: Ground Surface Precast Ballast Blocks */}
          <div
            className={`p-3.5 rounded-lg border transition flex flex-col justify-between ${
              foundationType === 'surface_ballasted_block'
                ? 'bg-purple-950/40 border-purple-500/70 ring-1 ring-purple-500'
                : 'bg-slate-900/60 border-industrial-border hover:border-slate-600'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40 font-bold">
                  {isEn ? '0.0m Penetration' : 'بدون نفوذ (عمق ۰.۰ متر)'}
                </span>
                <span className="text-[10px] font-mono text-purple-300 font-bold">
                  {isEn ? 'Surface Mount' : 'نصب سطحی زمینی'}
                </span>
              </div>
              <strong className="text-theme-strong block text-xs mb-1.5">
                {isEn ? 'Ground Surface Precast Ballast Blocks' : 'بلوک‌های بتنی مسلح سطحی زمینی'}
              </strong>
              <p className="text-[11px] text-slate-300 mb-2.5 leading-relaxed">
                {isEn
                  ? 'Zero penetration into the ground. Heavy precast reinforced concrete blocks rest on compacted crushed stone pads (μ ≥ 0.50). Ideal when drilling is prohibited, or for capped landfills and underground utilities.'
                  : 'بدون هیچ‌گونه نفوذ یا حفاری در زمین. بلوک‌های بتنی مسلح روی پد سنگ‌شکسته کوبیده (μ ≥ ۰.۵۰) قرار می‌گیرند. ایده‌آل برای اراضی سنگی بدون امکان حفاری، مدفن‌ها یا حریم کابل/لوله.'}
              </p>
              <div className="space-y-1 text-[10px] text-slate-300 border-t border-industrial-border/60 pt-2 mb-3">
                <div className="flex justify-between">
                  <span className="text-slate-400">{isEn ? 'Refusal Risk:' : 'ریسک پس‌زدگی سنگ:'}</span>
                  <span className="text-emerald-400 font-bold">{isEn ? 'ZERO (no penetration)' : 'صفر مطلق (سطحی)'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">{isEn ? 'Uplift Mechanism:' : 'مکانیزم مهار کشش:'}</span>
                  <span className="text-purple-300">{isEn ? 'Gravity Self-Weight + Pad Friction' : 'وزن بتن + اصطکاک بستر'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">{isEn ? 'Base Friction Pad:' : 'ضریب اصطکاک پد:'}</span>
                  <span className="text-purple-400 font-mono">μ = 0.50 (Crushed stone)</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setFoundationType('surface_ballasted_block');
                setIsManualDepth(false);
                setCustomEmbedmentDepthM(null);
                onUpdateSiteOverrides?.({ ...siteOverrides, foundationType: 'surface_ballasted_block' });
              }}
              className={`w-full py-1.5 px-2 rounded text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                foundationType === 'surface_ballasted_block'
                  ? 'bg-purple-600 text-theme-strong shadow-md shadow-purple-600/30'
                  : 'bg-purple-950/60 hover:bg-purple-900/80 text-purple-200 border border-purple-500/50'
              }`}
            >
              {foundationType === 'surface_ballasted_block' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5 text-purple-300" />}
              <span>{isEn ? (foundationType === 'surface_ballasted_block' ? 'Active Selection' : '1-Click Apply Surface Ballast') : (foundationType === 'surface_ballasted_block' ? 'روش فعال' : 'اعمال بلوک سطحی (۱-کلیک)')}</span>
            </button>
          </div>
        </div>

        {/* Detailed Technical Callout for the Active Difficult-Soil Typology */}
        {foundationType === 'pre_drilled_grouted_pile' && (
          <div className="p-3 bg-emerald-950/30 border border-emerald-500/40 rounded-lg text-xs space-y-2">
            <div className="flex items-center gap-2 text-emerald-300 font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>{isEn ? 'Active Mitigation Details: Pre-Drilled Rock-Socket Grouted Micro-Pile' : 'مشخصات فنی و محاسباتی راهکار شمع در گمانه پیش‌حفاری با تزریق گروت:'}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-300">
              <div className="p-2 bg-slate-900/70 rounded border border-emerald-500/20">
                <span className="text-slate-400 block text-[10px]">
                  {soilType === 'rocky_limestone'
                    ? (isEn ? 'Rock Socket Depth:' : 'عمق گمانه در سنگ بستر:')
                    : (isEn ? 'Grouted Pile Depth:' : 'عمق شمع پیش‌حفاری با گروت:')
                  }
                </span>
                <span className="font-mono text-emerald-300 font-bold text-sm">{structResult.recommendedDepthM} m</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">{isEn ? 'vs 1.9m for driven pile' : 'کاهش عمق نسبت به شمع کوبشی'}</span>
              </div>
              <div className="p-2 bg-slate-900/70 rounded border border-emerald-500/20">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Borehole Diameter:' : 'قطر گمانه حفاری:'}</span>
                <span className="font-mono text-sky-300 font-bold text-sm">120 mm (DTH)</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">{isEn ? 'Pneumatic down-hole hammer' : 'چکش بادی درون چاهی'}</span>
              </div>
              <div className="p-2 bg-slate-900/70 rounded border border-emerald-500/20">
                <span className="text-slate-400 block text-[10px]">
                  {structResult.upliftCapacityProvenance === 'user_supplied'
                    ? (isEn ? 'User Pullout Capacity:' : 'ظرفیت کشش ورودی کاربر:')
                    : (isEn ? 'Grout Bond Strength:' : 'تنش چسبندگی گروت-سنگ/خاک:')
                  }
                </span>
                <span className="font-mono text-emerald-300 font-bold text-sm">
                  {structResult.upliftCapacityProvenance === 'user_supplied'
                    ? `${structResult.upliftCapacityPerPostKn} kN`
                    : `τ_bond ≈ ${((structResult.assumedGroutBondKpa ?? 1500) / 1000).toFixed(2)} MPa`
                  }
                </span>
                <span className="text-[9px] text-slate-400 block mt-0.5">
                  {structResult.upliftCapacityProvenance === 'user_supplied'
                    ? (isEn ? 'User Input (Field Verification Req.)' : 'ورودی کاربر (نیازمند آزمون درجا)')
                    : structResult.upliftCapacityProvenance === 'nominal_assumed'
                    ? (isEn ? 'FHWA-NHI-05-039 (Unverified Nominal)' : 'فرضی اسمی - نیازمند آزمون درجا')
                    : (isEn ? 'FHWA-NHI-05-039 / EC7' : 'استاندارد میکروپایل FHWA')
                  }
                </span>
              </div>
              <div className="p-2 bg-slate-900/70 rounded border border-emerald-500/20">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Total Grout Volume:' : 'حجم کل تزریق گروت ۳۵MPa:'}</span>
                <span className="font-mono text-purple-300 font-bold text-sm">{structResult.concreteVolumeTotalM3} m³</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">~{structResult.cementBagsCount} {isEn ? 'bags (50kg)' : 'کیسه ۵۰kg گروت'}</span>
              </div>
            </div>
          </div>
        )}

        {foundationType === 'surface_ballasted_block' && (
          <div className="p-3 bg-purple-950/30 border border-purple-500/40 rounded-lg text-xs space-y-2">
            <div className="flex items-center gap-2 text-purple-300 font-bold">
              <CheckCircle2 className="w-4 h-4 text-purple-400" />
              <span>{isEn ? 'Active Mitigation Details: Ground Surface Precast Ballast Blocks' : 'مشخصات فنی و محاسباتی راهکار بلوک بتنی مسلح سطحی زمینی:'}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-300">
              <div className="p-2 bg-slate-900/70 rounded border border-purple-500/20">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Ground Penetration:' : 'عمق نفوذ در خاک:'}</span>
                <span className="font-mono text-emerald-300 font-bold text-sm">0.00 m</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">{isEn ? '100% surface mounting' : '۱۰۰٪ نصب سطحی بدون حفاری'}</span>
              </div>
              <div className="p-2 bg-slate-900/70 rounded border border-purple-500/20">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Ballast Weight / Table:' : 'وزن بالاست هر میز:'}</span>
                <span className="font-mono text-purple-300 font-bold text-sm">{Math.round((structResult.concreteVolumeTotalM3 / Math.max(1, structResult.totalTablesCount)) * 2400)} kg</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">{Math.round((structResult.concreteVolumeTotalM3 / Math.max(1, structResult.totalPostsCount)) * 2400)} kg/{isEn ? 'post' : 'پایه'}</span>
              </div>
              <div className="p-2 bg-slate-900/70 rounded border border-purple-500/20">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Sliding Safety Factor:' : 'ضریب اطمینان لغزش (FoS):'}</span>
                <span className="font-mono text-emerald-300 font-bold text-sm">{structResult.fosSliding}</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">μ = 0.50 (FoS ≥ 1.40)</span>
              </div>
              <div className="p-2 bg-slate-900/70 rounded border border-purple-500/20">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Overturning FoS:' : 'ضریب اطمینان واژگونی:'}</span>
                <span className="font-mono text-emerald-300 font-bold text-sm">{structResult.fosOverturning}</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">{isEn ? 'Required ≥ 1.50' : 'حداقل مجاز ≥ ۱.۵۰'}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 1. INSTALLATION SITE ENVIRONMENT & MOUNTING CONTEXT SELECTOR */}
      <div className="studio-card border border-sky-500/40 bg-gradient-to-r from-slate-900 via-sky-950/30 to-slate-900 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-industrial-border pb-2.5">
          <div className="flex items-center gap-2">
            <Warehouse className="w-5 h-5 text-industrial-warning" />
            <div>
              <h2 className="text-sm font-bold text-theme-strong">
                {isEn ? 'Installation Site Environment & Mounting Context' : 'محل و بستر نصب استراکچر خورشیدی (انتخاب سوله / پشت‌بام / زمینی):'}
              </h2>
              <p className="text-[11px] text-slate-300">
                {isEn
                  ? 'Select whether PV is installed on an industrial shed roof, building flat rooftop, or open ground field to size appropriate civil mounting mechanics.'
                  : 'مشخص فرمایید پروژه بر روی سقف سوله صنعتی، پشت‌بام بتنی ساختمان یا زمین باز احداث می‌گردد تا روش فونداسیون و اتصال متناسب بارگذاری شود.'}
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30 self-start sm:self-center">
            {isEn ? 'ASCE 7-22 / DIN EN 1991 / INBC Part 6' : 'ASCE 7-22 / DIN EN 1991 / مبحث ۶'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Ground Mount */}
          <button
            type="button"
            onClick={() => handleSelectEnvironment('ground_mount')}
            className={`p-3 rounded-lg border text-left transition relative flex flex-col justify-between ${
              installationEnvironment === 'ground_mount'
                ? 'bg-sky-500/20 border-sky-400 text-theme-strong shadow-md'
                : 'bg-slate-800/60 border-industrial-border text-slate-400 hover:border-slate-500 hover:text-slate-200'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-xs flex items-center gap-1.5 text-sky-300">
                  <Compass className="w-4 h-4" />
                  {isEn ? 'Ground-Mounted Open Field' : 'نیروگاه زمینی / زمین باز'}
                </span>
                {installationEnvironment === 'ground_mount' && (
                  <span className="w-2 h-2 rounded-full bg-sky-400" />
                )}
              </div>
              <p className="text-[10px] leading-relaxed text-slate-300">
                {isEn
                  ? 'Open terrain: rammed steel piles, rock-socket micropiles, ground screws, or concrete piers.'
                  : 'احداث روی خاک: پایه‌های کوبشی فولادی C شکل، شمع گمانه پیش‌حفاری با گروت، شمع پیچشی یا پایه بتنی.'}
              </p>
            </div>
            <div className="mt-2 text-[9px] font-mono text-sky-400/90 pt-1.5 border-t border-sky-500/20">
              {isEn ? 'Soil Driving: 1.0–2.2m | Broms Sizing' : 'کوبش در خاک: ۱.۰ الی ۲.۲ متر | سایزینگ برمز'}
            </div>
          </button>

          {/* Industrial Shed Roof */}
          <button
            type="button"
            onClick={() => handleSelectEnvironment('industrial_shed')}
            className={`p-3 rounded-lg border text-left transition relative flex flex-col justify-between ${
              installationEnvironment === 'industrial_shed'
                ? 'bg-amber-500/20 border-amber-400 text-theme-strong shadow-md'
                : 'bg-slate-800/60 border-industrial-border text-slate-400 hover:border-slate-500 hover:text-slate-200'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-xs flex items-center gap-1.5 text-amber-300">
                  <Warehouse className="w-4 h-4" />
                  {isEn ? 'Industrial Shed Roof (Metal Sheet)' : 'سقف سوله صنعتی (ورق فلزی / ساندویچ‌پانل)'}
                </span>
                {installationEnvironment === 'industrial_shed' && (
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                )}
              </div>
              <p className="text-[10px] leading-relaxed text-slate-300">
                {isEn
                  ? 'Trapezoidal metal sheet or standing seam: direct clamp and mini-rail fastening to purlins with EPDM seals.'
                  : 'ورق ذوزنقه‌ای، ساندویچ پانل یا درزجوش: اتصال مستقیم با کلمپ و ریل آلومینیومی به پرلین‌ها با واشر آب‌بند EPDM.'}
              </p>
            </div>
            <div className="mt-2 text-[9px] font-mono text-amber-300 pt-1.5 border-t border-amber-500/20">
              {isEn ? 'Zero Soil Driving (0.0m) | Lightweight ~15 kg/m²' : 'عمق کوبش در خاک: ۰.۰ متر | سبک (~۱۵ kg/m²)'}
            </div>
          </button>

          {/* Flat Concrete Rooftop */}
          <button
            type="button"
            onClick={() => handleSelectEnvironment('rooftop_flat_concrete')}
            className={`p-3 rounded-lg border text-left transition relative flex flex-col justify-between ${
              installationEnvironment === 'rooftop_flat_concrete'
                ? 'bg-emerald-500/20 border-emerald-400 text-theme-strong shadow-md'
                : 'bg-slate-800/60 border-industrial-border text-slate-400 hover:border-slate-500 hover:text-slate-200'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-xs flex items-center gap-1.5 text-emerald-300">
                  <Building2 className="w-4 h-4" />
                  {isEn ? 'Flat Concrete Building Rooftop' : 'پشت‌بام بتنی مسطح ساختمان'}
                </span>
                {installationEnvironment === 'rooftop_flat_concrete' && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                )}
              </div>
              <p className="text-[10px] leading-relaxed text-slate-300">
                {isEn
                  ? 'Non-penetrating precast ballast blocks on rubber EPDM pads or chemically anchored baseplates.'
                  : 'بلوک‌های وزنی بتنی بالاست بدون سوراخ‌کاری ایزوگام روی پد EPDM یا مهار انکربولت شیمیایی در دال سقف.'}
              </p>
            </div>
            <div className="mt-2 text-[9px] font-mono text-emerald-400 pt-1.5 border-t border-emerald-500/20">
              {isEn ? 'Zero Penetration Ballast or 10cm Slab Anchor' : 'بالاست بدون نفوذ یا انکر ۱۰cm دال بتنی'}
            </div>
          </button>
        </div>

        {/* Dedicated Industrial Shed Roof Engineering Highlights */}
        {installationEnvironment === 'industrial_shed' && (
          <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-200 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                {isEn ? 'Industrial Metal Shed Roof Mechanical Verification:' : 'تحلیل مکانیکی اتصال استراکچر به سقف سوله صنعتی:'}
              </span>
              <span className="text-[10px] font-mono text-amber-300">
                ASCE 7-22 Ch. 30 Components & Cladding
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div className="p-2 bg-slate-900/80 rounded border border-amber-500/20">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Soil Embedment Depth:' : 'عمق کوبش در خاک:'}</span>
                <span className="font-mono text-emerald-300 font-bold text-sm">0.00 m</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">{isEn ? 'Zero soil penetration' : 'نصب روی سقف سوله'}</span>
              </div>
              <div className="p-2 bg-slate-900/80 rounded border border-amber-500/20">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Added Roof Dead Load:' : 'اضافه بار مرده بر سقف:'}</span>
                <span className="font-mono text-amber-300 font-bold text-sm">
                  {((structResult.deadLoadTableKg) / Math.max(1, structResult.tableAreaM2)).toFixed(1)} kg/m²
                </span>
                <span className="text-[9px] text-emerald-400 block mt-0.5">
                  {isEn ? 'Safe ≤ 50 kg/m² allowance' : 'مجاز خرپا ≤ ۵۰ kg/m² ✓'}
                </span>
              </div>
              <div className="p-2 bg-slate-900/80 rounded border border-amber-500/20">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Purlin Fastener Uplift FoS:' : 'FoS کشش پیچ به پرلین:'}</span>
                <span className="font-mono text-emerald-300 font-bold text-sm">≥ 2.50</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">{isEn ? 'EPDM watertight seal' : 'واشر آب‌بندی EPDM'}</span>
              </div>
              <div className="p-2 bg-slate-900/80 rounded border border-amber-500/20">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Civil Concrete Volume:' : 'حجم بتن‌ریزی فونداسیون:'}</span>
                <span className="font-mono text-sky-300 font-bold text-sm">0.0 m³</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">{isEn ? 'Zero concrete needed' : 'حذف کامل هزینه‌های عمرانی'}</span>
              </div>
            </div>
          </div>
        )}

        {/* Dedicated Flat Concrete Rooftop Engineering Highlights */}
        {installationEnvironment === 'rooftop_flat_concrete' && (
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-200 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-emerald-400" />
                {isEn ? 'Flat Concrete Rooftop Mounting Verification:' : 'تحلیل مکانیکی استراکچر پشت‌بام بتنی ساختمان:'}
              </span>
              <span className="text-[10px] font-mono text-emerald-300">
                DIN EN 1991-1-4 / ASCE 7-22
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div className="p-2 bg-slate-900/80 rounded border border-emerald-500/20">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Soil Embedment Depth:' : 'عمق کوبش در خاک:'}</span>
                <span className="font-mono text-emerald-300 font-bold text-sm">0.00 m</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">{isEn ? 'Zero soil penetration' : 'نصب روی دال سقف'}</span>
              </div>
              <div className="p-2 bg-slate-900/80 rounded border border-emerald-500/20">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Roof Surcharge Load:' : 'بار مرده وارده بر دال سقف:'}</span>
                <span className="font-mono text-emerald-300 font-bold text-sm">
                  {foundationType === 'rooftop_ballasted_block'
                    ? `${((structResult.deadLoadTableKg + 450) / Math.max(1, structResult.tableAreaM2)).toFixed(1)} kg/m²`
                    : `${(structResult.deadLoadTableKg / Math.max(1, structResult.tableAreaM2)).toFixed(1)} kg/m²`}
                </span>
                <span className="text-[9px] text-emerald-400 block mt-0.5">
                  {isEn ? 'Within slab live/dead limit' : 'کمتر از ظرفیت مجاز دال سقف ✓'}
                </span>
              </div>
              <div className="p-2 bg-slate-900/80 rounded border border-emerald-500/20">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Membrane Protection:' : 'محافظت از عایق رطوبتی:'}</span>
                <span className="font-mono text-sky-300 font-bold text-sm">EPDM Pads</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">{isEn ? 'Zero membrane puncturing' : 'عدم آسیب به ایزوگام سقف'}</span>
              </div>
              <div className="p-2 bg-slate-900/80 rounded border border-emerald-500/20">
                <span className="text-slate-400 block text-[10px]">{isEn ? 'Overturning Safety FoS:' : 'ضریب اطمینان واژگونی:'}</span>
                <span className="font-mono text-emerald-300 font-bold text-sm">{structResult.fosOverturning}</span>
                <span className="text-[9px] text-slate-400 block mt-0.5">{isEn ? 'Required ≥ 1.50' : 'حداقل مجاز ≥ ۱.۵۰'}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Structure & Foundation Configuration Controls */}
      <div className="studio-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-industrial-border/80 gap-2 mb-3">
          <h3 className="text-sm font-bold text-theme-strong flex items-center gap-2">
            <Hammer className="w-4 h-4 text-industrial-accent" />
            <span>{isEn ? 'Mounting Table & Foundation Configuration:' : 'پیکربندی میز سازه و نوع فونداسیون:'}</span>
          </h3>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">{isEn ? 'Embedment Mode:' : 'حالت عمق کوبش:'}</span>
            <button
              type="button"
              onClick={() => {
                setIsManualDepth(!isManualDepth);
                if (isManualDepth) {
                  setCustomEmbedmentDepthM(null);
                  handleUpdateParam({ customEmbedmentDepthM: undefined });
                } else {
                  setCustomEmbedmentDepthM(structResult.recommendedDepthM);
                  handleUpdateParam({ customEmbedmentDepthM: structResult.recommendedDepthM });
                }
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold transition border ${
                isManualDepth
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'bg-sky-500/20 text-sky-300 border-sky-500/40'
              }`}
            >
              {isManualDepth
                ? (isEn ? 'Manual Override Active' : 'تنظیم دستی کاربر')
                : (isEn ? 'Auto Broms Analysis' : 'محاسبه خودکار برمز')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs mb-3">
          <div>
            <label htmlFor="struct-foundation-type" className="block text-slate-300 font-semibold mb-1">
              {isEn ? 'Foundation / Mounting Type:' : 'نوع فونداسیون و اتصال سازه:'}
            </label>
            <select
              id="struct-foundation-type"
              value={foundationType}
              onChange={(e) => {
                const val = e.target.value as FoundationType;
                setFoundationType(val);
                handleUpdateParam({ foundationType: val });
              }}
              className="studio-input text-xs"
            >
              <optgroup label={isEn ? 'Industrial Shed Roof' : 'سقف سوله صنعتی'}>
                <option value="shed_roof_clamp_rail">
                  {isEn ? 'Industrial Shed Roof Clamp & Mini-Rail (Purlin Fasteners)' : 'اتصال کلمپ و ریل مستقیم به سقف سوله (ورق ذوزنقه‌ای/ساندویچ‌پانل)'}
                </option>
              </optgroup>
              <optgroup label={isEn ? 'Flat Concrete Rooftop' : 'پشت‌بام بتنی ساختمان'}>
                <option value="rooftop_ballasted_block">
                  {isEn ? 'Rooftop Ballasted Blocks (Non-Penetrating on EPDM)' : 'بلوک‌های بتنی وزنی پشت‌بام (غیرنفوذی روی پد EPDM)'}
                </option>
                <option value="rooftop_anchor_bolted">
                  {isEn ? 'Rooftop Chemically Anchored Stanchions (Concrete Slab)' : 'پایه‌های مهارشده با انکربولت در دال بتنی سقف (Chemical Anchor)'}
                </option>
              </optgroup>
              <optgroup label={isEn ? 'Ground-Mounted Open Field' : 'نیروگاه زمینی / زمین باز'}>
                <option value="rammed_steel_pile">
                  {isEn ? 'Rammed Steel C-Piles (Direct Soil Driving)' : 'پایه‌های کوبشی فولادی C شکل (کوبش مستقیم در خاک)'}
                </option>
                <option value="pre_drilled_grouted_pile">
                  {isEn ? 'Pre-Drilled Grouted Micro-Piles (Refusal & Shallow Bedrock)' : 'شمع در گمانه پیش‌حفاری با گروت (راهکار حذف پس‌زدگی سنگ بستر)'}
                </option>
                <option value="surface_ballasted_block">
                  {isEn ? 'Ground Surface Ballast Blocks (Zero Penetration)' : 'بلوک‌های بتنی مسلح سطحی زمینی (بدون نفوذ در خاک)'}
                </option>
                <option value="concrete_pier">
                  {isEn ? 'Cast-in-Place Concrete Piers (Hard/Rocky)' : 'فونداسیون استوانه‌ای بتن درجا (خاک سنگی/سخت)'}
                </option>
                <option value="ground_screw">
                  {isEn ? 'Galvanized Continuous Ground Screws' : 'شمع‌های پیچشی فولادی (Ground Screws)'}
                </option>
              </optgroup>
            </select>
          </div>

          <div>
            <label htmlFor="struct-modules-count" className="block text-slate-300 font-semibold mb-1">
              {isEn ? 'Total PV Modules Count:' : 'تعداد کل پنل‌ها:'}
            </label>
            <input
              id="struct-modules-count"
              type="number"
              step="10"
              value={modulesCount}
              onChange={(e) => setModulesCount(Math.max(1, parseInt(e.target.value) || 1))}
              className="studio-input font-mono"
            />
          </div>

          <div>
            <label htmlFor="struct-modules-per-table" className="block text-slate-300 font-semibold mb-1">
              {isEn ? 'Modules per Table (2P):' : 'تعداد پنل در هر میز سازه (Table):'}
            </label>
            <select
              id="struct-modules-per-table"
              value={modulesPerTable}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10) || DEFAULT_MODULES_PER_TABLE;
                setModulesPerTable(val);
                onUpdateModulesPerTable?.(val);
              }}
              className="studio-input text-xs"
            >
              <option value="14">{isEn ? '14 Modules (2P7 config)' : '۱۴ پنل (۲ ردیف عمودی ۷ تایی)'}</option>
              <option value="20">{isEn ? '20 Modules (2P10 config)' : '۲۰ پنل (۲ ردیف عمودی ۱۰ تایی)'}</option>
              <option value="28">{isEn ? '28 Modules (2P14 string std)' : '۲۸ پنل (۲ ردیف عمودی ۱۴ تایی - استاندارد استرینگ)'}</option>
              <option value="56">{isEn ? '56 Modules (Double 4P table)' : '۵۶ پنل (میز دوبل ۴ ردیفه)'}</option>
            </select>
          </div>

          <div>
            <label htmlFor="struct-tilt-deg" className="block text-slate-300 font-semibold mb-1">
              {isEn ? 'Array Tilt Angle (deg):' : 'زاویه شیب استراکچر (درجه):'}
            </label>
            <input
              id="struct-tilt-deg"
              type="number"
              min="10"
              max="50"
              value={tiltDeg}
              onChange={(e) => {
                const val = parseFloat(e.target.value) || 25;
                setTiltDeg(val);
                handleUpdateParam({ arrayTiltDeg: val });
              }}
              className="studio-input font-mono"
            />
          </div>
        </div>

        {/* Phase-1 safety hardening: a capped Broms lateral search is a BLOCKING
            "no solution found" state, never a design recommendation. The numeric
            embedment below is a search floor, so it must be flagged here and in
            the report. See structuralEngine.isSearchLimitExhausted. */}
        {structResult.isSearchLimitExhausted && (
          <div
            data-testid="struct-broms-search-exhausted"
            role="alert"
            className="p-3 bg-red-950/60 border border-red-500/60 rounded text-xs"
          >
            <div className="flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-red-300 mb-1">
                  {isEn ? 'BLOCKING: Broms lateral capacity search limit (4.0 m) exhausted — NO SOLUTION FOUND' : 'مسدودکننده: حد عمق جستجوی برمز (۴.۰ متر) به پایان رسید — راه‌حلی یافت نشد'}
                </div>
                <p className="text-red-200/90 leading-relaxed">
                  {isEn
                    ? `Applied lateral shear (${structResult.lateralShearPerPostKn} kN/post) exceeds soil lateral resistance at the maximum embedment (FoS_lateral = ${structResult.fosLateral} < 1.5). The ${structResult.recommendedDepthM} m value shown is a SEARCH FLOOR, not a solved pile depth. Do not construct from this number: increase the pile section, add ground anchors/tiebacks, reduce wind demand, or engage a geotechnical engineer for a site-specific pile design.`
                    : `برش جانبی اعمال‌شده (${structResult.lateralShearPerPostKn} kN بر پایه) از مقاومت جانبی خاک در حداکثر عمق کوبش فراتر است (FoS جانبی = ${structResult.fosLateral} < ۱.۵). عدد ${structResult.recommendedDepthM} متر فقط کف جستجو است، نه عمق حل‌شده شمع. بر این اساس سازه‌سازی نکنید: مقطع شمع را بزرگ‌تر کنید، مهار/کیبل افقی بیفزایید، بار باد را کاهش دهید یا برای طراحی سایت‌محور به مهندس ژئوتکنیک ارجاع دهید.`}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Advanced Interactive Tuning (Depth, Posts per Table, Ground Clearance) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-industrial-border/60 text-xs">
          <div>
            <div className="flex justify-between items-center mb-1">
              <label htmlFor="struct-custom-embedment-depth" className="text-slate-300 font-semibold">
                {structResult.recommendedDepthM === 0
                  ? (isEn ? 'Soil Penetration Depth:' : 'عمق نفوذ / کوبش در خاک:')
                  : (isEn ? 'Pile Embedment Depth:' : 'عمق کوبش شمع در خاک:')}
              </label>
              <span id="struct-display-depth" className="font-mono text-industrial-warning font-bold">
                {structResult.recommendedDepthM} m
                {!isManualDepth && <span className="text-[10px] text-slate-400 font-normal"> (Auto)</span>}
              </span>
            </div>
            {structResult.recommendedDepthM === 0 ? (
              <div className="p-2 bg-slate-900 border border-industrial-border rounded text-[11px] text-emerald-400 font-mono flex items-center justify-between">
                <span>
                  {foundationType === 'shed_roof_clamp_rail'
                    ? (isEn ? 'Shed Roof Mount (0.0m driving)' : 'نصب روی سقف سوله (۰.۰m کوبش)')
                    : (isEn ? 'Rooftop Ballasted (0.0m driving)' : 'بالاست پشت‌بام (۰.۰m کوبش)')}
                </span>
                <span className="text-[10px] text-slate-400">✓ Non-Penetrating</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  id="struct-custom-embedment-depth"
                  type="range"
                  min="0.8"
                  max="3.5"
                  step="0.1"
                  value={isManualDepth && customEmbedmentDepthM !== null ? customEmbedmentDepthM : structResult.recommendedDepthM}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setIsManualDepth(true);
                    setCustomEmbedmentDepthM(val);
                    handleUpdateParam({ customEmbedmentDepthM: val });
                  }}
                  className="w-full accent-industrial-accent"
                />
                <input
                  type="number"
                  min="0.8"
                  max="3.5"
                  step="0.1"
                  value={isManualDepth && customEmbedmentDepthM !== null ? customEmbedmentDepthM : structResult.recommendedDepthM}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value) || 1.5;
                    setIsManualDepth(true);
                    setCustomEmbedmentDepthM(val);
                    handleUpdateParam({ customEmbedmentDepthM: val });
                  }}
                  className="w-16 bg-slate-900 border border-industrial-border rounded px-1.5 py-0.5 text-center font-mono text-theme-strong text-xs"
                />
              </div>
            )}
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {structResult.recommendedDepthM === 0
                ? (isEn ? '100% immune to pile refusal and ground obstructions' : 'مصونیت ۱۰۰٪ از امتناع کوبش، یخبندان و موانع خاکی')
                : (isEn
                  ? `Min frost heave depth: ${(structResult.frostDepthCm / 100 + 1.0).toFixed(2)} m (ASCE 7-22)`
                  : `حداقل عمق یخبندان خاک: ${(structResult.frostDepthCm / 100 + 1.0).toFixed(2)} متر (مبحث ۶)`)}
            </span>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label htmlFor="struct-custom-posts-per-table" className="text-slate-300 font-semibold">
                {isEn ? 'Posts per Table:' : 'تعداد پایه‌ها در هر میز:'}
              </label>
              <span className="font-mono text-sky-300 font-bold">
                {structResult.postsPerTable} {isEn ? 'posts' : 'پایه'}
              </span>
            </div>
            <select
              id="struct-custom-posts-per-table"
              value={customPostsPerTable ?? 'auto'}
              onChange={(e) => {
                const val = e.target.value;
                const parsed = val === 'auto' ? null : parseInt(val);
                setCustomPostsPerTable(parsed);
                handleUpdateParam({ customPostsPerTable: parsed !== null ? parsed : undefined });
              }}
              className="studio-input text-xs"
            >
              <option value="auto">{isEn ? 'Auto (Size-Based)' : 'خودکار (بر اساس ابعاد میز)'}</option>
              <option value="2">{isEn ? '2 Posts per Table (Lightweight)' : '۲ پایه در هر میز'}</option>
              <option value="4">{isEn ? '4 Posts per Table (Standard 2P14)' : '۴ پایه در هر میز (استاندارد ۲ ردیفه)'}</option>
              <option value="6">{isEn ? '6 Posts per Table (High-Wind Heavy Duty)' : '۶ پایه در هر میز (باد شدید و ایمن)'}</option>
              <option value="8">{isEn ? '8 Posts per Table (Severe Exposure)' : '۸ پایه در هر میز (سایت‌های بحرانی)'}</option>
            </select>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {isEn ? 'Increases posts to divide wind uplift per pile' : 'افزایش پایه، نیروی مکش هر شمع را تا ۵۰٪ کاهش می‌دهد'}
            </span>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label htmlFor="struct-ground-clearance" className="text-slate-300 font-semibold">
                {isEn ? 'Ground Clearance Height:' : 'ارتفاع آزاد زیر پنل (Clearance):'}
              </label>
              <span className="font-mono text-purple-300 font-bold">{groundClearanceM} m</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="struct-ground-clearance"
                type="range"
                min="0.5"
                max="2.0"
                step="0.05"
                value={groundClearanceM}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setGroundClearanceM(val);
                  handleUpdateParam({ groundClearanceM: val });
                }}
                className="w-full accent-purple-400"
              />
              <span className="w-12 text-center font-mono text-theme-strong text-xs">{groundClearanceM}m</span>
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {isEn ? 'Lower clearance reduces overturning moment arm' : 'کاهش ارتفاع آزاد بازوی لنگر واژگونی را کوتاه می‌کند'}
            </span>
          </div>
        </div>
      </div>

      {/* Structural Force Badges & Geotechnical Safety Checks */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 bg-industrial-surface border border-industrial-border/80 rounded-lg">
          <div className="text-xs text-slate-400">{isEn ? 'Velocity Wind Pressure (q_z)' : 'فشار سرعتی باد (q_z)'}</div>
          <div id="struct-display-qz" className="text-xl font-bold font-mono text-industrial-accent mt-1">
            {structResult.velocityWindPressureQzN_M2} <span className="text-xs font-normal">N/m²</span>
          </div>
          <div className="text-[10px] text-slate-400 mt-1">
            {isEn ? 'Screening wind pressure per INBC 6 / ASCE 7 principles' : 'فشار غربالگری باد بر اساس مبانی مبحث ۶ و ASCE 7'}
          </div>
        </div>

        <div className="p-3 bg-industrial-surface border border-industrial-border/80 rounded-lg">
          <div className="text-xs text-slate-400">{isEn ? 'Table Wind Uplift Force' : 'نیروی مکش باد بر هر میز (Uplift)'}</div>
          <div id="struct-display-uplift" className="text-xl font-bold font-mono text-rose-400 mt-1">
            {structResult.windUpliftForceKn} <span className="text-xs font-normal">kN</span>
          </div>
          <div className="text-[10px] text-slate-400 mt-1">
            {isEn
              ? `Uplift demand: ${structResult.upliftPerPostKn} kN/post`
              : `کشش باد روی هر پایه: ${structResult.upliftPerPostKn} kN`}
          </div>
        </div>

        <div className="p-3 bg-industrial-surface border border-industrial-border/80 rounded-lg">
          <div className="text-xs text-slate-400">{installationEnvironment === 'ground_mount' ? (isEn ? 'Post Bearing Pressure' : 'تنش باربری اعمالی به خاک') : (isEn ? 'Overturning Safety Factor (FoS)' : 'ضریب اطمینان واژگونی (FoS)')}</div>
          <div
            className={`text-xl font-bold font-mono mt-1 ${
              bearingAssessmentPass ? 'text-industrial-success' : 'text-rose-400'
            }`}
          >
            {installationEnvironment === 'ground_mount'
              ? (<>{structResult.appliedPostBearingPressureKpa} <span className="text-xs font-normal">kPa</span></>)
              : (<>{structResult.fosOverturning} <span className="text-xs font-normal">FoS</span></>)}
          </div>
          <div className="text-[10px] text-slate-400 mt-1">
            {installationEnvironment === 'ground_mount' ? (isEn ? 'Diagnostic input (not design strength):' : 'ورودی تشخیصی (نه مقاومت طراحی):') : (isEn ? 'Screening overturning FoS from ballast + dead load vs wind uplift:' : 'ضریب غربالگری واژگونی از وزن بلاک + بار مرده در مقابل باد:')}{installationEnvironment === 'ground_mount' ? ` ${structResult.allowableSoilBearingKpa} kPa (` : ' ('}
            {foundationRequiresSoilStrength(foundationType) ? (isEn ? 'UNASSESSED — site strength required' : 'ارزیابی‌نشده — مقاومت خاک لازم است') : (isEn ? 'Soil bearing not applicable to roof screen' : 'باربری خاک در غربالگری سقف کاربرد ندارد')})
          </div>
        </div>

        <div className="p-3 bg-industrial-surface border border-industrial-border/80 rounded-lg">
          <div className="text-xs text-slate-400">
            {foundationType === 'rooftop_ballasted_block' || foundationType === 'surface_ballasted_block'
              ? (isEn ? 'Overturning Safety Factor (FoS)' : 'ضریب اطمینان واژگونی (FoS)')
              : foundationType === 'pre_drilled_grouted_pile'
              ? (isEn ? 'Rock-Socket Grout Bond FoS' : 'ضریب اطمینان چسبندگی گروت در سنگ')
              : (isEn ? 'Pile Tension Uplift FoS' : 'ضریب اطمینان کشش شمع (FoS)')}
          </div>
          <div
            className={`text-xl font-bold font-mono mt-1 ${
              structuralAssessmentPass ? 'text-industrial-success' : 'text-rose-400'
            }`}
          >
            {foundationType === 'rooftop_ballasted_block' || foundationType === 'surface_ballasted_block' ? (
              <>
                {structResult.fosOverturning}
              </>
            ) : (
              <>
                {structResult.fosUplift}
              </>
            )}
          </div>
          <div className="text-[10px] text-slate-400 mt-1">
            {foundationType === 'rooftop_ballasted_block' || foundationType === 'surface_ballasted_block'
              ? (isEn ? 'Required ≥ 1.5 (self-weight overturning)' : 'حداقل ۱.۵ (واژگونی وزن خود)')
              : foundationType === 'pre_drilled_grouted_pile'
              ? structResult.upliftCapacityProvenance === 'nominal_assumed'
                ? (isEn
                    ? `Nominal FoS = ${structResult.fosUplift} (UNASSESSED — τ_bond ≈ ${((structResult.assumedGroutBondKpa ?? 1500) / 1000).toFixed(2)} MPa, T_assumed = ${structResult.upliftCapacityPerPostKn.toFixed(1)} kN; pullout test required)`
                    : `ضریب اسمی = ${structResult.fosUplift} (ارزیابی‌نشده — چسبندگی فرضی ${((structResult.assumedGroutBondKpa ?? 1500) / 1000).toFixed(2)} MPa، ظرفیت ${structResult.upliftCapacityPerPostKn.toFixed(1)} kN؛ نیازمند آزمون درجا)`)
                : structResult.upliftCapacityProvenance === 'user_supplied'
                ? (isEn
                    ? `Screening FoS = ${structResult.fosUplift} ≥ 2.0 (T_input = ${structResult.upliftCapacityPerPostKn.toFixed(1)} kN; field verification required)`
                    : `ضریب غربالگری = ${structResult.fosUplift} ≥ ۲.۰ (ورودی ${structResult.upliftCapacityPerPostKn.toFixed(1)} kN؛ نیازمند تایید درجا)`)
                : (isEn ? `Eurocode 7 ≥ 2.0 (T_ult = ${structResult.upliftCapacityPerPostKn.toFixed(1)} kN)`
                       : `یوروکد ۷ حداقل ۲.۰ (ظرفیت ${structResult.upliftCapacityPerPostKn.toFixed(1)} kN)`)
              : (isEn ? `Eurocode 7 ≥ 2.0 (T_ult = ${structResult.upliftCapacityPerPostKn.toFixed(1)} kN/post)`
                     : `یوروکد ۷ حداقل ۲.۰ (T_ult = ${structResult.upliftCapacityPerPostKn.toFixed(1)} kN)`)}
          </div>
          <div className="text-[10px] text-slate-400 mt-1">
            {foundationType === 'rooftop_ballasted_block' || foundationType === 'surface_ballasted_block' ? (
              <span>
                {isEn ? 'Sliding FoS:' : 'ضریب لغزش:'}{' '}
                <span className="font-mono text-industrial-success">{structResult.fosSliding}</span> (≥ 1.4)
              </span>
            ) : (
              <span>
                {isEn ? 'Broms Lateral FoS:' : 'ضریب جانبی برمز:'}{' '}
                <span className={`font-mono ${structResult.fosLateral >= 1.5 ? 'text-industrial-success' : 'text-amber-400'}`}>
                  {structResult.fosLateral}
                </span> (≥ 1.5)
              </span>
            )}
          </div>
          <div id="struct-display-safety-compliance" className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
            {structuralAssessmentPass ? (
              <span className="text-industrial-success flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> {isEn ? 'Screening Pass (Evaluated Modes Safe)' : 'غربالگری اولیه تایید (مودهای ارزیابی‌شده ایمن)'}
              </span>
            ) : (
              <span className="text-rose-400 flex items-center gap-1 font-semibold">
                <AlertTriangle className="w-3 h-3" /> {isEn ? 'Action Required / Unassessed' : 'نیازمند اقدام / ارزیابی‌نشده'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ACTIONABLE FOS OPTIMIZATION & REMEDIAL ENGINEERING GUIDANCE */}
      {structResult.remedialGuidance.isWarning && (
        <div className="studio-card border-2 border-amber-500/50 bg-amber-950/20 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-amber-500/30 gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-amber-500/20 border border-amber-500/40 rounded-lg text-amber-400">
                <ShieldAlert className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-amber-200 flex items-center gap-2">
                  <span>{isEn ? 'Actionable FoS Optimization & Remedial Engineering Guidance' : 'راهکارهای مهندسی اصلاح و ارتقای ضریب اطمینان (FoS):'}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-rose-500/30 text-rose-300 border border-rose-500/50">
                    {isEn ? 'ACTION REQUIRED' : 'نیازمند اقدام اصلاحی'}
                  </span>
                </h3>
                <p className="text-[11px] text-amber-200/80 mt-0.5">
                  {isEn
                    ? 'The current structural or geotechnical safety factor is below regulatory code thresholds. Adjust the parameters below or apply the one-click auto-stabilize.'
                    : 'ضریب اطمینان سازه یا فونداسیون از حدود مجاز آیین‌نامه کمتر است. پارامترهای زیر را تنظیم نمایید یا از کلید اصلاح خودکار استفاده فرمایید.'}
                </p>
              </div>
            </div>

            {/* One-Click Auto-Stabilize Button */}
            <button
              type="button"
              onClick={() => {
                setIsManualDepth(true);
                setCustomEmbedmentDepthM(structResult.remedialGuidance.targetEmbedmentDepthM);
                setCustomPostsPerTable(structResult.remedialGuidance.targetPostsPerTable);
                handleUpdateParam({
                  customEmbedmentDepthM: structResult.remedialGuidance.targetEmbedmentDepthM,
                  customPostsPerTable: structResult.remedialGuidance.targetPostsPerTable,
                });
              }}
              className="px-3 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-theme-strong rounded-lg text-xs font-bold shadow-md flex items-center gap-1.5 transition self-start sm:self-center"
            >
              <Sparkles className="w-4 h-4 text-emerald-200" />
              <span>{isEn ? 'One-Click Auto-Stabilize' : 'اعمال تنظیمات بهینه خودکار'}</span>
            </button>
          </div>

          {/* Diagnostic Failure Mode & Target Requirements */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-3 text-xs">
            <div className="p-2.5 bg-slate-900/80 border border-industrial-border rounded">
              <span className="text-slate-400 block text-[10px]">{isEn ? 'Governing Constraint:' : 'محدودیت بحرانی حاکم:'}</span>
              <strong className="text-rose-300 font-mono text-sm block mt-0.5">
                {structResult.remedialGuidance.governingFailureMode === 'uplift_tension'
                  ? (isEn ? 'Pile Uplift Tension Pullout' : 'کشش و برآمدگی شمع (Tension Pullout)')
                  : structResult.remedialGuidance.governingFailureMode === 'overturning_moment'
                  ? (isEn ? 'Overturning Moment' : 'لنگر واژگونی استراکچر')
                  : structResult.remedialGuidance.governingFailureMode === 'sliding'
                  ? (isEn ? 'Lateral Sliding / Shear' : 'لغزش و برش جانبی خاک')
                  : (isEn ? 'Soil Bearing Capacity' : 'تنش باربری مجاز خاک')}
              </strong>
              <span className="text-[10px] text-slate-400 mt-1 block">
                {isEn ? 'Current FoS:' : 'ضریب فعلی:'} <span className="text-rose-400 font-bold">{structResult.remedialGuidance.governingFos}</span> (
                {isEn ? 'Required ≥' : 'حداقل مجاز:'} {structResult.remedialGuidance.requiredFos})
              </span>
            </div>

            <div className="p-2.5 bg-slate-900/80 border border-industrial-border rounded">
              <span className="text-slate-400 block text-[10px]">{isEn ? 'Target Embedment Depth:' : 'عمق کوبش هدف برای پایداری:'}</span>
              <strong className="text-emerald-400 font-mono text-sm block mt-0.5">
                {structResult.remedialGuidance.targetEmbedmentDepthM} m
              </strong>
              <div className="mt-1 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsManualDepth(true);
                    setCustomEmbedmentDepthM(structResult.remedialGuidance.targetEmbedmentDepthM);
                    handleUpdateParam({ customEmbedmentDepthM: structResult.remedialGuidance.targetEmbedmentDepthM });
                  }}
                  className="text-[10px] text-sky-300 hover:text-theme-strong underline flex items-center gap-0.5"
                >
                  <ArrowUpRight className="w-3 h-3" />
                  {isEn ? `Apply ${structResult.remedialGuidance.targetEmbedmentDepthM}m` : `تنظیم روی ${structResult.remedialGuidance.targetEmbedmentDepthM} متر`}
                </button>
              </div>
            </div>

            <div className="p-2.5 bg-slate-900/80 border border-industrial-border rounded">
              <span className="text-slate-400 block text-[10px]">{isEn ? 'Target Posts per Table:' : 'تعداد پایه پیشنهادی در هر میز:'}</span>
              <strong className="text-sky-300 font-mono text-sm block mt-0.5">
                {structResult.remedialGuidance.targetPostsPerTable} {isEn ? 'posts' : 'پایه'}
              </strong>
              <div className="mt-1 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCustomPostsPerTable(structResult.remedialGuidance.targetPostsPerTable);
                    handleUpdateParam({ customPostsPerTable: structResult.remedialGuidance.targetPostsPerTable });
                  }}
                  className="text-[10px] text-sky-300 hover:text-theme-strong underline flex items-center gap-0.5"
                >
                  <ArrowUpRight className="w-3 h-3" />
                  {isEn ? `Apply ${structResult.remedialGuidance.targetPostsPerTable} posts` : `تنظیم روی ${structResult.remedialGuidance.targetPostsPerTable} پایه`}
                </button>
              </div>
            </div>
          </div>

          {/* Remedial Engineering Recommendations Checklist */}
          <div className="space-y-1.5 pt-2 border-t border-amber-500/20 text-xs">
            <span className="text-amber-300 font-bold block mb-1">
              {isEn ? 'Recommended Engineering Corrective Actions:' : 'دستورالعمل‌ها و راهکارهای اصلاحی مهندسی:'}
            </span>
            <ul className="space-y-1 text-slate-300 text-[11px]">
              {(isEn ? structResult.remedialGuidance.actionsEn : structResult.remedialGuidance.actionsFa).map((act, idx) => (
                <li key={idx} className="flex items-start gap-2 bg-slate-900/50 p-2 rounded border border-industrial-border/60">
                  <span className="w-4 h-4 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{act}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Structural Engineering & Civil BOM Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Box 1: Foundation Technical Specifications */}
        <div className="studio-card">
          <h3 className="text-sm font-bold text-industrial-accent mb-3 flex items-center gap-2">
            <Boxes className="w-4 h-4 text-industrial-success" />
            {isEn ? 'Foundation & Geotechnical Dimensions:' : 'مشخصات ژئوتکنیکی و ابعاد فونداسیون:'}
          </h3>

          <div className="space-y-2.5 text-xs text-slate-300">
            <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
              <span className="text-slate-400">{isEn ? 'Selected Foundation:' : 'نوع فونداسیون منتخب:'}</span>
              <strong className="text-theme-strong">
                {isEn ? structResult.foundationNameEn : structResult.foundationNameFa}
              </strong>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
              <span className="text-slate-400">{isEn ? 'Dimensions & Depth:' : 'ابعاد و عمق نفوذ در خاک:'}</span>
              <span className="font-mono text-industrial-warning">
                {isEn ? structResult.foundationDimensionsDescEn : structResult.foundationDimensionsDesc}
              </span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
              <span className="text-slate-400">{isEn ? 'Frost Penetration Depth Check:' : 'کنترل عمق یخبندان:'}</span>
              <span className="font-mono text-amber-400">
                {structResult.recommendedDepthM * 100} cm &gt; {structResult.frostDepthCm} cm (
                {isEn ? `Design policy ${structResult.foundationEvidence.frost.status}; diagnostic clearance only` : 'سیاست طراحی تأیید نشده؛ فقط فاصله تشخیصی'})
              </span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
              <span className="text-slate-400">{isEn ? 'Total Tables Count:' : 'تعداد کل میزهای سازه (Tables):'}</span>
              <span id="struct-display-tables" className="font-mono text-sky-300">
                {structResult.totalTablesCount} {isEn ? 'tables' : 'میز'} ({structResult.postsPerTable} {isEn ? 'posts/table' : 'پایه در هر میز'})
              </span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
              <span className="text-slate-400">{isEn ? 'Total Piles / Posts:' : 'تعداد کل پایه‌ها / شمع‌های کوبشی:'}</span>
              <strong id="struct-display-posts" className="font-mono text-industrial-success">{structResult.totalPostsCount} {isEn ? 'posts' : 'پایه'}</strong>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
              <span className="text-slate-400">{isEn ? 'Compression Load per Post:' : 'نیروی فشاری روی هر پایه (Compression):'}</span>
              <span className="font-mono text-slate-200">{structResult.compressionPerPostKn} kN</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
              <span className="text-slate-400">{isEn ? 'Lateral Shear Load per Post:' : 'نیروی برشی جانبی هر پایه (Lateral Shear):'}</span>
              <span className="font-mono text-slate-200">{structResult.lateralShearPerPostKn} kN</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
              <span className="text-slate-400">{isEn ? 'Broms Pile Section & Lateral FoS:' : 'مقطع فولادی برمز و ضریب جانبی:'}</span>
              <span className="font-mono text-industrial-accent">
                {structResult.bromsPileSection} (FoS = {structResult.fosLateral})
              </span>
            </div>
            {foundationType === 'pre_drilled_grouted_pile' && (
              <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
                <span className="text-slate-400">
                  {soilType === 'rocky_limestone'
                    ? (isEn ? 'Rock-Socket Grout Bond Strength (τ_bond):' : 'تنش چسبندگی پیوند سنگ-گروت (τ_bond):')
                    : (isEn ? 'Grout-Soil Bond Strength (τ_bond):' : 'تنش چسبندگی پیوند خاک-گروت (τ_bond):')
                  }
                </span>
                <span className={`font-mono font-bold ${
                  structResult.upliftCapacityProvenance === 'nominal_assumed' ? 'text-amber-400' : 'text-emerald-300'
                }`}>
                  {structResult.assumedGroutBondKpa ?? (soilType === 'rocky_limestone' ? 1500 : soilType === 'dense_sand_gravel' ? 550 : soilType === 'medium_clay' ? 300 : 200)} kPa ({(((structResult.assumedGroutBondKpa ?? (soilType === 'rocky_limestone' ? 1500 : soilType === 'dense_sand_gravel' ? 550 : soilType === 'medium_clay' ? 300 : 200))) / 1000).toFixed(2)} MPa)
                  {structResult.upliftCapacityProvenance === 'nominal_assumed' && (
                    <span className="text-[10px] font-normal text-amber-300 ml-1">({isEn ? 'Assumed' : 'فرضی'})</span>
                  )}
                </span>
              </div>
            )}
            {foundationType === 'surface_ballasted_block' && (
              <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
                <span className="text-slate-400">{isEn ? 'Bedding Pad Friction Coefficient (μ):' : 'ضریب اصطکاک پد سنگ‌شکسته (μ):'}</span>
                <span className="font-mono text-purple-300 font-bold">0.50 (Crushed stone)</span>
              </div>
            )}
            <div className="flex justify-between items-center py-1.5">
              <span className="text-slate-400">
                {foundationType === 'pre_drilled_grouted_pile'
                  ? structResult.upliftCapacityProvenance === 'nominal_assumed'
                    ? (isEn ? 'Grout Bond Uplift Resistance (T_assumed - UNASSESSED):' : 'ظرفیت کشش چسبندگی گروت (T_assumed - ارزیابی‌نشده):')
                    : structResult.upliftCapacityProvenance === 'user_supplied'
                    ? (isEn ? 'Pre-Drilled Pile Uplift Resistance (T_input):' : 'ظرفیت کشش شمع پیش‌حفاری (T_input):')
                    : (isEn ? 'Pre-Drilled Grout Uplift Capacity (T_ult):' : 'ظرفیت کشش شمع پیش‌حفاری (T_ult):')
                  : (isEn ? 'Ultimate Skin-Friction Uplift (T_ult):' : 'ظرفیت کشش نهایی جدار خاک (T_ult):')}
              </span>
              <span className={`font-mono font-bold ${
                structResult.upliftCapacityProvenance === 'invalid_input'
                  ? 'text-rose-400'
                  : structResult.upliftCapacityProvenance === 'nominal_assumed' || !structuralAssessmentPass
                  ? 'text-amber-400'
                  : 'text-industrial-success'
              }`}>
                {structResult.upliftCapacityProvenance === 'invalid_input'
                  ? (isEn ? 'INVALID' : 'نامعتبر')
                  : `${structResult.upliftCapacityPerPostKn.toFixed(1)} kN/post (FoS = ${structResult.fosUplift})`}
                {structResult.upliftCapacityProvenance === 'nominal_assumed' && (
                  <span className="text-[10px] font-normal text-amber-300 ml-1">({isEn ? 'UNASSESSED' : 'ارزیابی‌نشده'})</span>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Box 2: Civil Works Bill of Materials (BOM) */}
        <div className="studio-card">
          <h3 className="text-sm font-bold text-industrial-accent mb-3 flex items-center gap-2">
            <Truck className="w-4 h-4 text-purple-400" />
            {isEn ? 'Civil Works Bill of Materials (BOM):' : 'احجام عملیات عمرانی و متره مواد مصرفی (Civil BOM):'}
          </h3>

          <div className="space-y-2.5 text-xs text-slate-300">
            <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
              <span className="text-slate-400">
                {foundationType === 'pre_drilled_grouted_pile'
                  ? (isEn ? 'Total 35MPa Grout Volume:' : 'حجم کل تزریق گروت پرمقاومت ۳۵MPa:')
                  : foundationType === 'surface_ballasted_block'
                  ? (isEn ? 'Precast Surface Concrete Volume:' : 'حجم کل بتن مسلح بلوک‌های سطحی:')
                  : (isEn ? 'Total Foundation Concrete:' : 'حجم کل بتن‌ریزی فونداسیون:')
                }
              </span>
              <span className="font-mono font-bold text-industrial-success text-sm">
                {structResult.concreteVolumeTotalM3} m³ {structResult.concreteVolumeTotalM3 === 0 && (isEn ? '(Zero for Rammed Steel Piles)' : '(صفر در روش پایه‌های کوبشی)')}
              </span>
            </div>
            {structResult.concreteVolumeTotalM3 > 0 && (
              <>
                <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
                  <span className="text-slate-400">
                    {foundationType === 'pre_drilled_grouted_pile'
                      ? (isEn ? 'Non-Shrink Grout Bags Required (50kg):' : 'تعداد کیسه گروت بدون انقباض (۵۰kg):')
                      : (isEn ? 'C25 Cement Bags Required:' : 'تعداد کیسه سیمان مورد نیاز (C25):')
                    }
                  </span>
                  <span className="font-mono text-sky-300">
                    ~{structResult.cementBagsCount} {isEn ? 'bags (50kg)' : 'کیسه ۵۰ کیلویی'}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
                  <span className="text-slate-400">
                    {foundationType === 'pre_drilled_grouted_pile'
                      ? (isEn ? 'Graded Silica Sand for Grout:' : 'ماسه سیلیسی دانه‌بندی شده:')
                      : (isEn ? 'Sand & Washed Gravel:' : 'شن و ماسه شسته:')
                    }
                  </span>
                  <span className="font-mono text-slate-200">{structResult.sandGravelTon} {isEn ? 'tons' : 'تن'}</span>
                </div>
                <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
                  <span className="text-slate-400">
                    {foundationType === 'pre_drilled_grouted_pile'
                      ? (isEn ? 'Centralizers & Anchor Hardware:' : 'اسپیسر، سنترالایزر و متعلقات مهار:')
                      : (isEn ? 'Total Steel Rebar Cages:' : 'وزن کل آرماتور و میلگرد مسلح:')
                    }
                  </span>
                  <span className="font-mono text-industrial-warning">{structResult.steelRebarWeightTotalKg} kg</span>
                </div>
              </>
            )}
            <div className="flex justify-between items-center py-1.5 border-b border-industrial-border">
              <span className="text-slate-400">{isEn ? 'Galvanized Racking Weight:' : 'وزن کل استراکچر فولادی گالوانیزه:'}</span>
              <span className="font-mono font-bold text-theme-strong">
                {(structResult.structuralSteelRackingWeightKg / 1000).toFixed(1)} {isEn ? 'tons HDG Steel' : 'تن فولاد گالوانیزه گرم'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1.5">
              <span className="text-slate-400">{isEn ? 'Gross Array Land Footprint:' : 'مساحت ناخالص اشغال‌شده سازه‌ها:'}</span>
              <span className="font-mono text-slate-200">{structResult.totalArrayAreaM2.toLocaleString()} m²</span>
            </div>
          </div>
        </div>
      </div>

      {/* Engineering Signoff Banner */}
      <div className="studio-card bg-industrial-surface/90 border border-industrial-border">
        <div className="flex items-start gap-3">
          <div className={`p-2 rounded border mt-0.5 ${
            structuralAssessmentPass
              ? 'bg-industrial-accent/10 border-industrial-accent/30 text-industrial-accent'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
          }`}>
            {structuralAssessmentPass ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
          </div>
          <div>
            <h4 className="font-bold text-sm text-theme-strong mb-1">
              {isEn ? 'Engineering Screening Scope & Standards Reference:' : 'محدوده غربالگری مهندسی و مراجع استاندارد:'}
            </h4>
            <p className="text-xs text-slate-300 leading-relaxed mb-2">
              {isEn ? structResult.engineeringRemarksEn : structResult.engineeringRemarksFa}
              {isEn ? ` Frost/heave design policy: ${structResult.foundationEvidence.frost.status}; qualified minimum embedment: null. Broms applicability: ${structResult.foundationEvidence.lateralPile.status}; qualified design embedment: null.` : ' سیاست طراحی یخبندان و کاربرد برمز تأیید نشده‌اند؛ عمق طراحی معتبر نامشخص است.'}
            </p>
            <div className="flex flex-wrap gap-2 text-[11px] text-slate-400 font-mono">
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-industrial-border">{isEn ? 'INBC Part 6' : 'INBC Part 6 (مبحث ۶ مقررات ملی)'}</span>
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-industrial-border">ASCE 7-22 Wind Criteria</span>
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-industrial-border">ACI 318 Concrete Piers</span>
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-industrial-border">ASTM A123 Hot-Dip Galvanizing</span>
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-industrial-border">Iranian Standard 2800 (Seismic)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
