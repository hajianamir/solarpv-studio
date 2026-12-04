import json
p = 'src/capabilities/manifest.json'
m = json.load(open(p, encoding='utf-8'))
new_cap = {
  'id': 'R16',
  'title': 'Sobol GSA برای خروجی‌های اسکالر پژوهشی',
  'classification': 'research',
  'maturity': 'partial',
  'limitations': 'طراحی سالتلی با نمونه‌گیری مستقل (نه QMC)؛ دقت O(N^-1/2)؛ ورودی‌ها باید مستقل اعلان شوند؛ شاخص‌ها انتساب علّی فیزیکی یا کالیبراسیون سایت نیستند؛ CI بوت‌استرپ تقریبی است نه CI پروژه',
  'executors': ['services/pvlib_research/gsa.py', 'services/pvlib_research/portfolio.py'],
  'ui': ['src/components/ResearchEditor.tsx'],
  'tests': ['scripts/test_numerical_primitives.py', 'scripts/test_gsa_wiring.py'],
  'evidenceLevel': 'not_field_validated',
  'evidenceScope': 'Numerical diagnostic only: variance attribution on independent bounded inputs, verified against an additive model and Ishigami via a 2M-sample MC oracle; not causal/physical attribution, not site calibration, not bankability, no finance/energy adoption.'
}
ids = [c['id'] for c in m['capabilities']]
if 'R16' not in ids:
    idx = ids.index('R15') + 1
    m['capabilities'].insert(idx, new_cap)
    print('R16 inserted at index', idx)
else:
    print('R16 already present')
json.dump(m, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('capabilities now:', len(m['capabilities']))
