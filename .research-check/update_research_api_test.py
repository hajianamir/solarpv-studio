p = 'scripts/test-research-api.ts'
src = open(p, encoding='utf-8').read()

# Lines 54-56 asserted the removed gating: PVLIB_RESEARCH_ENABLED->503,
# missing JWT_SECRET->503, and unauthenticated->401. Auth+flags are gone by owner
# decision, so a request now reaches validation (400) without any auth.
old = (
    " process.env.PVLIB_RESEARCH_ENABLED='false';assert.equal((await send('{')).status,503);process.env.PVLIB_RESEARCH_ENABLED='true';\n"
    " const savedSecret=process.env.JWT_SECRET;delete process.env.JWT_SECRET;assert.equal((await send('{')).status,503);process.env.JWT_SECRET=savedSecret;\n"
    " assert.equal((await send('{')).status,401);assert.equal((await send('{',true)).status,400);\n"
)
new = (
    " // Auth + master/per-op flags REMOVED per owner decision: no token or env flag is\n"
    " // required, so a malformed body now reaches schema validation (400) directly.\n"
    " assert.equal((await send('{')).status,400);assert.equal((await send('{',true)).status,400);\n"
)
assert old in src, 'old gating block not found'
src = src.replace(old, new)
open(p, 'w', encoding='utf-8').write(src)
print('test-research-api gating assertions updated')
