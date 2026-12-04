import raw from '../src/capabilities/manifest.json' with { type: 'json' };
const caps = raw.capabilities;
console.log('capabilities loaded:', caps.length);
const ids = caps.map(c => c.id);
console.log('R16 present:', ids.includes('R16'));
console.log('N01-N18:', [1,18].every(x=>ids.includes('N'+String(x).padStart(2,'0'))));
console.log('R01-R16:', Array.from({length:16},(_,i)=>ids.includes('R'+String(i+1).padStart(2,'0'))).every(Boolean));
console.log('unique:', new Set(ids).size);
