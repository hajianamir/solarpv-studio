import os, re
hits = []
for root, dirs, files in os.walk('.'):
    if any(x in root for x in ('node_modules','.research-venv','.git','dist')): continue
    for f in files:
        if not f.endswith('.md'): continue
        p = os.path.join(root, f)
        try: txt = open(p, encoding='utf-8', errors='replace').read()
        except: continue
        for i, line in enumerate(txt.splitlines(), 1):
            if re.search(r'\b(33|34)\b', line) and re.search(r'capabilit|manifest|audit', line, re.I):
                hits.append((p, i, line.strip()[:110]))
print('capability-count doc references:', len(hits))
for h in hits[:15]: print('  %s:%d: %s' % h)
