import json
m = json.load(open('src/capabilities/manifest.json', encoding='utf-8'))
caps = m['capabilities']
issues = []
# port of manifest.ts superRefine
if len(set(c['id'] for c in caps)) != 34: issues.append('set size != 34')
expected = ['N%02d'%i for i in range(1,19)] + ['R%02d'%i for i in range(1,17)]
missing = [i for i in expected if i not in set(c['id'] for c in caps)]
if missing: issues.append('missing ids %s' % missing)
import re
idre = re.compile(r'^[NR]\d{2}$')
for c in caps:
    if not idre.match(c['id']): issues.append('bad id format %s' % c['id'])
    if c['classification'] != ('research' if c['id'].startswith('R') else 'operational'): issues.append('class mismatch %s' % c['id'])
    if (c['maturity']=='planned' and c['executors']) or (c['maturity']=='partial' and not c['executors']): issues.append('maturity/exec mismatch %s' % c['id'])
    if c['evidenceLevel'] != 'not_field_validated': issues.append('bad evidenceLevel %s' % c['id'])
    if len(c['limitations']) < 1 or len(c['evidenceScope']) < 1: issues.append('empty limitation/scope %s' % c['id'])
if not m.get('externalBlockers') or len(m['externalBlockers']) < 1: issues.append('externalBlockers empty')
print('schema issues:', len(issues))
for i in issues: print('  ', i)
print('VERDICT:', 'MANIFEST WOULD PASS CapabilityManifestSchema' if not issues else 'WOULD FAIL')
