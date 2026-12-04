p = 'src/components/ResearchEditor.tsx'
src = open(p, encoding='utf-8').read()
# 1. remove the bearer token label/input (whole <label> line 141)
import re
lines = src.split('\n')
token_label = [i for i, l in enumerate(lines) if 'Bearer token (memory only' in l]
assert len(token_label) == 1, token_label
ti = token_label[0]
print('removing token label at line', ti+1)
del lines[ti]
open(p, 'w', encoding='utf-8').write('\n'.join(lines))
print('token label removed')
