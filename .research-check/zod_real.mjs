import raw from '../src/capabilities/manifest.json' with { type: 'json' };
// Port the EXACT manifest.ts Zod rules to JS so we exercise the real data.
const caps = raw.capabilities;
const idRe = /^[NR]\d{2}$/;
const pathRe = /^(src|services|scripts)\/[\w./-]+$/;
const problems = [];
if (caps.length !== 34) problems.push('length != 34: ' + caps.length);
for (const c of caps) {
  if (!idRe.test(c.id)) problems.push('id format ' + c.id);
  if (!['research','operational'].includes(c.classification)) problems.push('classification ' + c.id);
  if (!['partial','planned'].includes(c.maturity)) problems.push('maturity ' + c.id);
  for (const k of ['executors','ui','tests']) {
    if (!Array.isArray(c[k])) problems.push(k + ' not array ' + c.id);
    else for (const p of c[k]) { if (!pathRe.test(p) || p.includes('..')) problems.push('path ' + c.id + ' ' + p); }
  }
  if (c.evidenceLevel !== 'not_field_validated') problems.push('evidenceLevel ' + c.id);
  if (typeof c.evidenceScope !== 'string' || c.evidenceScope.length < 1) problems.push('scope ' + c.id);
  if (typeof c.limitations !== 'string' || c.limitations.length < 1) problems.push('limitations ' + c.id);
  const wantClass = c.id.startsWith('R') ? 'research' : 'operational';
  if (c.classification !== wantClass) problems.push('class/branch mismatch ' + c.id);
  if ((c.maturity === 'planned' && c.executors.length) || (c.maturity === 'partial' && !c.executors.length)) problems.push('maturity/exec ' + c.id);
}
const ids = caps.map(c => c.id);
if (new Set(ids).size !== 34) problems.push('unique != 34');
const expected = [...Array.from({length:18},(_,i)=>'N'+String(i+1).padStart(2,'0')),...Array.from({length:16},(_,i)=>'R'+String(i+1).padStart(2,'0'))];
for (const id of expected) if (!ids.includes(id)) problems.push('missing ' + id);
if (!Array.isArray(raw.externalBlockers) || raw.externalBlockers.length < 1) problems.push('externalBlockers');
console.log(problems.length === 0 ? 'MANIFEST PASSES all ported Zod rules (34 caps, R16 included)' : 'PROBLEMS:\n' + problems.join('\n'));
