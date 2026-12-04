import re
p = 'src/components/ResearchEditor.tsx'
src = open(p, encoding='utf-8').read()

# 1. enabled defaults to true (was false) so the tab is usable without the fetch.
src = src.replace('[enabled,setEnabled]=useState(false)', '[enabled,setEnabled]=useState(true)')

# 2. capabilities fetch: on failure keep enabled true instead of forcing false.
src = src.replace("setCapabilityStatus('failed');setEnabled(false);", "setCapabilityStatus('failed');")

# 3. blocked no longer depends on the capability fetch at all.
src = src.replace("const blocked=capabilityStatus!=='loaded'||!enabled||!!operationFlag||!valid;", "const blocked=!!operationFlag||!valid;")

open(p, 'w', encoding='utf-8').write(src)
print('enabled default:', 'useState(true)' in src)
print('blocked simplified:', "const blocked=!!operationFlag||!valid;" in src)
print('fetch-failure disables removed:', 'setCapabilityStatus(\'failed\');setEnabled(false);' not in src)
