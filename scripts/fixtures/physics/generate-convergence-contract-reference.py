"""Generate SOFTWARE-CONTRACT witnesses, not physical reference values.
No production imports, source evaluation, subprocesses, or copied production output.
ECMA-262 finite Number, strict equality and relational comparison semantics plus
ADR-047's declared five-path acceptance contract. Fraction arithmetic supplies
an independently derived equal-energy report. The gate still requires exact-node
visitation and output sensitivity for every registered predicate.
"""
import json
from pathlib import Path
from fractions import Fraction

root = Path(__file__).resolve().parents[3]
folder = root / 'scripts/fixtures/physics'
source = 'src/engine/core/annualYieldEngine.ts#reconcile5PathConvergence#'
ids = ['45a755d72c8e', '547061fdf01e', '618c9f432b6f', '646f3646f0fe', 'bc0d85159a60']
names = ['mainWaterfallKwh', 'pvEngineAdvancedKwh', 'simulation24hKwh', 'quickSizingKwh', 'serverIndependentKwh']
values = [Fraction(100)] * 5
paths = dict(zip(names, map(int, values)))
mean = sum(values) / len(values)
spread = max(values) - min(values)
ratio = max(values) / min(values)
expected = dict(paths=paths, evaluationStatus='evaluated', invalidPathNames=[], meanKwh=float(mean), minKwh=100, maxKwh=100, spreadKwh=float(spread), dispersionRatio=float(ratio), relativeSpreadPct=float(100 * spread / mean), isConverged=True)
reference = dict(title='ECMA-262 language semantics and ADR-047 software acceptance contract (NOT physical validation)', url='https://tc39.es/ecma262/2025/multipage/abstract-operations.html#sec-isstrictlyequal', version='ECMA-262 2025 edition; contract ADR-047', locator='IsStrictlyEqual; IsLessThan; Number.isFinite; ADR-047 decisions 3-4')
manifest_path = root / 'scripts/physics-reference-evidence.json'
manifest = json.loads(manifest_path.read_text())
manifest['fixtures'] = [r for r in manifest['fixtures'] if r['formulaId'] not in {source + i for i in ids}]
for ident in ids:
    name = f'convergence-contract-{ident}.json'
    row_paths = dict(paths)
    row_expected = dict(expected)
    if ident == '547061fdf01e':
        row_paths['mainWaterfallKwh'] = -1
        row_expected = dict(paths=row_paths, evaluationStatus='invalid_paths', invalidPathNames=['mainWaterfallKwh'], meanKwh=None, minKwh=None, maxKwh=None, spreadKwh=None, dispersionRatio=None, relativeSpreadPct=None, isConverged=False)
    fixture = dict(schemaVersion=1, formulaId=source+ident, productionExport='reconcile5PathConvergence', independentOfImplementation=True,
        evidenceClass='language-semantics-and-software-contract', physicalValidation=False,
        inputs=[row_paths], expected=row_expected, tolerances=dict(absolute=0, relative=0), referenceSource=reference,
        independentCalculation='Python fractions.Fraction; five independently declared 100 kWh inputs: finite=true, negative=false, strictly zero=false; invalid list empty; mean=500/5=100, min=max=100, spread=0, ratio=1, relative spread=0, ratio<=1.05. No production import/output used. For the invalid-length witness, substitute mainWaterfallKwh=-1: exactly that path fails nonnegativity; all diagnostics are null, status invalid_paths and convergence false by ADR-047 input-validity contract. Full invalid/signed-zero truth table is exercised by test-remediation-state-contracts.ts. This fixture is a reachable positive-row exact-node mutation witness, NOT physics/model/field evidence.')
    (folder/name).write_text(json.dumps(fixture, indent=2)+'\n')
    record = dict(formulaId=source+ident,fixtureFile='scripts/fixtures/physics/'+name,productionExport='reconcile5PathConvergence',referenceTitle=reference['title'],referenceUrl=reference['url'],referenceVersion=reference['version'],referenceLocator=reference['locator'])
    # The existing Decimal ledger generator owns a trailing group of records
    # and byte-checks the shared UTF-8 manifest. Preserve that established order.
    position = next((i for i, item in enumerate(manifest['fixtures']) if '/grid-import-' in item['fixtureFile']), len(manifest['fixtures']))
    manifest['fixtures'].insert(position, record)
ledger = [r for r in manifest['fixtures'] if '/grid-import-' in r['fixtureFile']]
manifest['fixtures'] = [r for r in manifest['fixtures'] if '/grid-import-' not in r['fixtureFile']] + ledger
manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n')
