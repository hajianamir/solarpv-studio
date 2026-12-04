import os
p = 'server.ts'
print('server.ts exists:', os.path.exists(p))
txt = open(p, encoding='utf-8', errors='replace').read()
for i, line in enumerate(txt.splitlines(), 1):
    if 'PVLIB_PYTHON' in line or 'dotenv' in line or '.env' in line:
        print(i, line.strip()[:120])
