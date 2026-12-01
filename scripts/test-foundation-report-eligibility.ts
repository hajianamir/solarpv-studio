import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OfficialReportModal } from '../src/components/OfficialReportModal';
import { createDefaultProjectV3, migrateProjectToV3 } from '../src/engine/core/projectMigration';
import { getDefaultClimateCity } from '../src/engine/climaticData';
import { analyzeLoadProfile, LOAD_PRESETS } from '../src/engine/loadProfiles';
import { designPvArray } from '../src/engine/pvEngineAdvanced';
import { sizeBatteryBank } from '../src/engine/batteryEngine';
import { calculateEarthingSystem, calculateLightningProtection } from '../src/engine/protectionBomEngine';
import { simulate24hEnergyBalance, sizeDieselGenerator } from '../src/engine/simulation24hEngine';
import { performFinancialAnalysis } from '../src/engine/financialEngine';
import { calculateStructuralAndFoundations } from '../src/engine/structuralEngine';
import { createStructuralSnapshot, FIXTURE_S1, exportStructuralSheetRows } from '../src/engine/core/structuralContract';
import { generateDocxBlob, generateXlsxBlob } from '../src/engine/reportingEngine';
import { unzipSync } from 'fflate';
import ExcelJS from 'exceljs';
import { buildProjectProvenanceSnapshot } from '../src/engine/provenance/projectProvenance';

const project = createDefaultProjectV3();
const city = { ...getDefaultClimateCity(), soilType: 'rocky_limestone' as const, soilBearingCapacityKpa: 350 };
const module = project.selectedModule;
const inverter = project.selectedInverter;
const loadAnalysis = analyzeLoadProfile(LOAD_PRESETS[0].items);
const arrayDesign = designPvArray(loadAnalysis.totalDailyEnergyKwh, city.peakSunHours, module, inverter, {
  ambientTempMinC: city.tempMinC, ambientTempMaxC: city.tempMaxC, soilingLossPct: 3, dcCableLossPct: 1.5,
  mismatchAndLidLossPct: 2, inverterClippingLossPct: 1, systemAvailabilityPct: 99, groundAlbedo: .2, arrayTiltDeg: 28,
}, city.latitude, { inverterCount: 1, targetDcAcRatio: 1.25 });
const batterySizing = sizeBatteryBank(loadAnalysis.totalDailyEnergyKwh, 1, 'lifepo4', 48);
const props = {
  projectName: 'Synthetic strength eligibility report', systemMode: 'ongrid' as const, city, module, inverter,
  loadAnalysis, arrayDesign, batterySizing,
  protection: { cableRuns: [], earthing: calculateEarthingSystem(77, 100, 'solidly_grounded', false, false, 'floating'), lightning: calculateLightningProtection(77, false), protectionBom: [] },
  simulation: simulate24hEnergyBalance(arrayDesign.totalPvCapacityKwp, city.peakSunHours, loadAnalysis.daytimeEnergyWh / 1000, loadAnalysis.nighttimeEnergyWh / 1000, batterySizing.usableCapacityKwh, batterySizing.grossCapacityKwh),
  generator: sizeDieselGenerator(2000, 4000, 4),
  financial: performFinancialAnalysis(arrayDesign.totalPvCapacityKwp, batterySizing.grossCapacityKwh, 100, arrayDesign.totalPvCapacityKwp * 1600, {}, 25, 'ongrid'),
  projectInputSnapshot: {}, onClose: () => {},
};
const provenance = buildProjectProvenanceSnapshot(city);
for (const key of ['soilBearingCapacityKpa', 'soilInternalFrictionAngleDeg', 'soilCohesionKpa', 'soilDensityKnM3']) {
  const row = provenance.find((item) => item.key === key)!;
  assert.equal(row.designValue, null);
  assert.equal(row.designAssessment, 'unassessed');
  assert.match(row.qualityNote!, /diagnostic screening input/);
}
const calculated = calculateStructuralAndFoundations({ ...FIXTURE_S1, foundationType: 'concrete_pier', soilBearingCapacityKpa: 10000 });
const snapshot = createStructuralSnapshot(calculated, 'concrete_pier', 'synthetic');
// A historical affirmative flag with no evidence must not survive report read-time qualification.
const legacy = { ...snapshot, soilStrengthAssessment: undefined, foundationEvidence: undefined, isStructurallySafe: true, isBearingCapacitySafe: true, assessmentStatus: 'assessed' as const };
const raw = JSON.stringify(legacy);
for (const lang of ['en', 'fa'] as const) {
  const html = renderToStaticMarkup(React.createElement(OfficialReportModal, { ...props, structuralSnapshot: legacy, lang }));
  assert.ok(html.includes('foundation-evidence-status'));
  assert.equal(html.includes('SCREENING PASS (Preliminary'), false);
  assert.equal(html.includes('350'), true, 'legacy diagnostic numeric inputs remain visible');
  if (lang === 'en') {
    assert.ok(html.includes('Qualified soil strength: UNASSESSED (design values null)'));
    assert.ok(html.includes('Frost/heave design policy: unassessed'));
  }
  const docx = await generateDocxBlob(html, { title: props.projectName });
  const zip = unzipSync(new Uint8Array(await docx.arrayBuffer()));
  const xml = new TextDecoder().decode(zip['word/document.xml']);
  assert.equal(xml.includes('SCREENING PASS (Preliminary'), false);
  assert.ok(xml.includes(lang === 'en' ? 'Qualified soil strength' : 'ارزیابی'));
}
const rows = exportStructuralSheetRows(legacy, true);
const blob = await generateXlsxBlob([{ sheetName: 'Structural', rows }]);
const buffer = Buffer.from(await blob.arrayBuffer());
const workbook = new ExcelJS.Workbook();
await workbook.xlsx.load(buffer as never);
const values = JSON.stringify(workbook.getWorksheet('Structural')!.getSheetValues());
assert.ok(values.includes('UNASSESSED'));
assert.equal(values.includes('SCREENING PASS'), false);
assert.equal(JSON.stringify(legacy), raw);
for (const sourceKind of ['user_input', 'provider_derived', 'local_model', undefined]) {
  const input = { ...project, city: { ...city, soilStrengthAssessment: undefined, fieldProvenance: sourceKind ? { soilType: { sourceKind, providerName: 'SYNTHETIC', retrievedAt: '2025-01-01', value: 'rocky_limestone' } } : undefined } };
  const before = JSON.stringify(input);
  const restored = migrateProjectToV3(input);
  assert.equal(restored.success, true);
  assert.equal(restored.project.city.soilType, 'rocky_limestone');
  assert.equal(restored.project.city.soilBearingCapacityKpa, 350);
  assert.equal(restored.project.city.soilStrengthAssessment?.designValues, null);
  assert.ok(restored.warnings.some((warning) => warning.includes('Legacy rock classification')));
  assert.equal(JSON.stringify(input), before);
}
console.log('PASS actual bilingual report SSR, generated DOCX/XML and XLSX readback, legacy affirmative snapshot non-promotion and provenance-aware non-destructive project migration. Synthetic software checks, not site/physical validation.');
