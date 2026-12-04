import json
raw = open('src/capabilities/manifest.json', encoding='utf-8').read()
m = json.loads(raw)
print('valid JSON, capabilities:', len(m['capabilities']))
print('top-level keys:', list(m.keys()))
# confirm R13 has the new test and N09 does not
for c in m['capabilities']:
    if c['id'] in ('N09','R13'):
        print(c['id'], 'tests:', c['tests'])
