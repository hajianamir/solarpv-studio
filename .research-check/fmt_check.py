raw = open('src/capabilities/manifest.json', encoding='utf-8').read()
lines = raw.split('\n')
print('total lines:', len(lines))
# check indent consistency: every key line should start with spaces
import re
bad = [ (i+1, l) for i,l in enumerate(lines) if re.match(r'^\t', l) ]
print('lines starting with TAB:', len(bad))
print('first 6 lines:')
for l in lines[:6]: print(repr(l[:60]))
print('last 4 lines:')
for l in lines[-4:]: print(repr(l[:60]))
