import json
p = 'src/capabilities/manifest.json'
m = json.load(open(p, encoding='utf-8'))
for c in m['capabilities']:
    if c['id'] == 'R13':
        newtest = 'scripts/test_gsa_wiring.py'
        if newtest not in c['tests']: c['tests'].append(newtest)
        print('R13 tests now:', c['tests'])
        break
# write back preserving key order and UTF-8
json.dump(m, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('written')
