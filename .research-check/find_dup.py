import json
m = json.load(open('src/capabilities/manifest.json'))
target = ['scripts/test-energy-uncertainty-review.ts','scripts/test-portfolio.ts','scripts/test_portfolio.py']
for c in m['capabilities']:
    if c.get('tests') == target: print('MATCH:', c['id'], c['title'], '| exec:', c['executors'])
