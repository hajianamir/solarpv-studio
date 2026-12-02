import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { performFinancialAnalysis, type FinancialSystemMode, type UserFinancialPricing } from '../src/engine/financialEngine';

const regenerated = spawnSync(process.env.PVLIB_PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3'),
  ['scripts/fixtures/generate-project-cashflow-ledger.py', '--check'], { encoding: 'utf8' });
assert.equal(regenerated.status, 0, regenerated.stdout + regenerated.stderr);
const fixture = JSON.parse(readFileSync('scripts/fixtures/project-cashflow-ledger.json', 'utf8')) as {
  publicationRoundingAbsoluteBudget: number;
  cases: Array<{ name: string; args: [number, number, number, number, Partial<UserFinancialPricing>, number, FinancialSystemMode];
    expected: { capexToman: number; capexPartsUsd: Record<string, number>; rows: Array<Record<string, number>>; npvToman: number; npvUsd: number } }>;
};
assert.equal(fixture.cases.length, 24);
const close = (actual: number, expected: number, field: string) => {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= fixture.publicationRoundingAbsoluteBudget,
    `${field}: published ${actual}, independent unrounded Decimal ${expected}`);
};
for (const c of fixture.cases) {
  const before = JSON.stringify(c.args);
  const result = performFinancialAnalysis(...c.args);
  assert.equal(JSON.stringify(c.args), before);
  close(result.capexBreakdown.totalCapexToman, c.expected.capexToman, `${c.name}/capex`);
  for (const [name, expected] of Object.entries(c.expected.capexPartsUsd)) {
    close((result.capexBreakdown as unknown as Record<string, number>)[`${name}Usd`], expected, `${c.name}/${name}`);
  }
  close(result.year0CashFlow.netCashFlowToman, -c.expected.capexToman, `${c.name}/year0`);
  assert.equal(result.cashFlow25Years.length, c.expected.rows.length);
  for (const [index, row] of c.expected.rows.entries()) {
    for (const [field, expected] of Object.entries(row)) {
      close((result.cashFlow25Years[index] as unknown as Record<string, number>)[field], expected, `${c.name}/${index+1}/${field}`);
    }
  }
  close(result.npvToman, c.expected.npvToman, `${c.name}/npvToman`);
  close(result.npvUsd, c.expected.npvUsd, `${c.name}/npvUsd`);
  assert.equal(result.assumptionsMetadata.modelScope, 'PRE_TAX_PRELIMINARY_SCREENING');
  assert.deepEqual(JSON.parse(JSON.stringify(result.cashFlowWithYear0)), result.cashFlowWithYear0);
}
console.log('PASS 24 independently regenerated Decimal project ledgers: mode-specific CAPEX, FX, generation/degradation, retail/export/load-capped revenue, import costs, OPEX/fuel/escalation, battery/inverter replacement, terminal salvage, cumulative cash flow and discounted NPV. Pre-tax synthetic policy verification only; no debt, tax, tariff or project approval.');
