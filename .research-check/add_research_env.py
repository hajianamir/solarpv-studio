import os
base = os.getcwd()
venv = os.path.join(base, '.research-venv', 'Scripts', 'python.exe')
assert os.path.exists(venv), venv
addition = (
    '\n'
    '# --- Research tab (enabled by default; no token required) ---\n'
    '# Python interpreter that has the pinned pvlib 0.13.1 / numpy / scipy installed.\n'
    '# Point PVLIB_PYTHON at whichever interpreter has those packages.\n'
    '# AUTH AND ENV-FLAG GATING FOR RESEARCH HAVE BEEN REMOVED per owner decision:\n'
    '# PVLIB_RESEARCH_ENABLED and the per-operation flags are no longer consulted.\n'
    f'PVLIB_PYTHON={venv}\n'
)
src = open('.env', encoding='utf-8').read()
if 'PVLIB_PYTHON=' in src:
    print('PVLIB_PYTHON already set')
else:
    open('.env', 'a', encoding='utf-8').write(addition)
    print('appended research config with PVLIB_PYTHON')
print('venv used:', venv)
