import hashlib
p = 'docs/reference-data/pybamm/LICENSE.txt'
raw = open(p, 'rb').read()
print('bytes on disk:', len(raw))
print('CRLF count:', raw.count(b'\r\n'))
print('standalone LF:', raw.count(b'\n') - raw.count(b'\r\n'))
lf = raw.replace(b'\r\n', b'\n')
print('bytes if LF:', len(lf))
import json
m = json.load(open('docs/reference-data/manifest.json'))
rec = next(r for r in m['files'] if r['path'] == p)
print('manifest sha:', rec['sha256'][:16])
print('disk  sha:', hashlib.sha256(raw).hexdigest()[:16])
print('LF    sha:', hashlib.sha256(lf).hexdigest()[:16])
print('MATCHES after LF normalization:', hashlib.sha256(lf).hexdigest() == rec['sha256'])
