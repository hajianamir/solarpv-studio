import json
m = json.load(open('src/capabilities/manifest.json'))
print('capabilities:', len(m['capabilities']))
ids = [c['id'] for c in m['capabilities']]
print('unique ids:', len(set(ids)))
import os
# verify all listed executors/ui/tests exist on disk (test-foundation asserts this)
missing = []
for c in m['capabilities']:
    for kind in ('executors','ui','tests'):
        for p in c.get(kind, []):
            if not os.path.exists(p): missing.append((c['id'], kind, p))
print('missing referenced paths:', len(missing))
for x in missing[:10]: print('  ', x)
