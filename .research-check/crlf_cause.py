import hashlib, json, glob
from pathlib import Path
m = json.load(open('docs/reference-data/manifest.json'))
crlf = 0; lf = 0; mismatch = 0; total = 0
for rec in m['files']:
    p = rec['path']
    if not Path(p).exists():
        continue
    total += 1
    data = open(p, 'rb').read()
    actual = hashlib.sha256(data).hexdigest()
    if actual != rec['sha256']:
        mismatch += 1
        n_crlf = data.count(b'\r\n')
        n_lf = data.count(b'\n')
        # would LF-only hash match?
        lf_hash = hashlib.sha256(data.replace(b'\r\n', b'\n')).hexdigest()
        if lf_hash == rec['sha256']: crlf += 1
        else: lf += 1
print(f'total={total} mismatch={mismatch} -> CRLF-cause={crlf} OTHER-cause={lf}')
