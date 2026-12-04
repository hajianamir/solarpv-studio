import re, glob
for f in sorted(glob.glob('scripts/*.py')):
    txt = open(f, encoding='utf-8', errors='replace').read()
    if 'reference-data' in txt or 'manifest.json' in txt or 'Frozen reference' in txt:
        print('==', f)
        for m in re.finditer(r'(evidence|manifest|Frozen reference|reference-data)[^\n]*', txt):
            print('   ', m.group(0)[:100])
