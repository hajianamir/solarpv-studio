import sys, json
sys.path.insert(0, '.')
from services.pvlib_research.gsa import sobol_indices, sobol_indices_with_ci
from services.pvlib_research.portfolio import project_uq
fails = []

# 1. gsa primitives: linear oracle S1==ST==w^2/sum(w^2)
w = [1.0, 2.0, 3.0]
tot = sum(v*v for v in w)
want = [v*v/tot for v in w]
res = sobol_indices(lambda x: sum(wi*xi for wi, xi in zip(w, x)), [(0.0, 1.0)]*3, 16384, 7)
for got, want_i in zip(res['s1'], want):
    if abs(got - want_i) > 0.05: fails.append('linear S1 %.4f vs %.4f' % (got, want_i))
for got, want_i in zip(res['st'], want):
    if abs(got - want_i) > 0.05: fails.append('linear ST %.4f vs %.4f' % (got, want_i))

# 2. CI is a genuine bootstrap: replicates present, band brackets the point estimate
ci = sobol_indices_with_ci(lambda x: sum(wi*xi for wi, xi in zip(w, x)), [(0.0, 1.0)]*3, 4096, 7)
if 's1CI95' not in ci or 'stCI95' not in ci: fails.append('CI missing')
if ci.get('bootstrapReplicates') != 256: fails.append('replicates wrong')
for i in range(3):
    lo, hi = ci['s1CI95'][i]
    if not (lo <= ci['s1'][i] <= hi): fails.append('CI does not bracket S1[%d]' % i)

# 3. project_uq wires gsa through and preserves the result contract
p = json.load(open('docs/examples/portfolio/uq.synthetic.json'))['plan']
o = project_uq(p)
ish = o['output']['ishigami']
if 'bootstrapReplicates' not in ish: fails.append('project_uq missing bootstrapReplicates')
if o['projectApproval'] != 'blocked': fails.append('approval not blocked')
if o['status'] != 'insufficient_evidence': fails.append('status not insufficient_evidence')
n = o['output']['nested']
if abs(n['totalKwh2'] - n['withinKwh2'] - n['betweenKwh2']) > 1e-6*max(1, n['totalKwh2']):
    fails.append('variance reconciliation broken')
if 'sobol_qmc' not in p.get('sampler', 'iid') and o['output']['sampler'] != 'iid':
    fails.append('default sampler changed')

if fails:
    print('FAIL')
    for f in fails: print(' -', f)
    raise SystemExit(1)
print('PASS gsa wiring: primitives, bootstrap CI, project_uq contract preserved')
