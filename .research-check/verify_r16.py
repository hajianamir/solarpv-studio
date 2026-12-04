import json, os
m = json.load(open('src/capabilities/manifest.json', encoding='utf-8'))
caps = m['capabilities']
ids = [c['id'] for c in caps]
print('capabilities:', len(caps), '| unique:', len(set(ids)))
# exact expected set N01-N18 + R01-R16
expected = ['N%02d' % i for i in range(1,19)] + ['R%02d' % i for i in range(1,17)]
print('id set matches N01-N18 + R01-R16:', set(ids) == set(expected))
missing = [ (c['id'],kind,p) for c in caps for kind in ('executors','ui','tests') for p in c.get(kind,[]) if not os.path.exists(p) ]
print('missing referenced paths:', len(missing))
for x in missing: print('  ', x)
# classification consistency (R=research, N=operational)
bad = [c['id'] for c in caps if c['classification'] != ('research' if c['id'].startswith('R') else 'operational')]
print('classification mismatches:', bad)
# planned rows must have zero executors; partial must have >=1
bad2 = [c['id'] for c in caps if (c['maturity']=='planned' and c['executors']) or (c['maturity']=='partial' and not c['executors'])]
print('maturity/executor inconsistencies:', bad2)
r16 = next(c for c in caps if c['id']=='R16')
print('R16:', json.dumps(r16, ensure_ascii=False)[:200])
