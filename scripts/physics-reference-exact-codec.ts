import assert from 'node:assert/strict';

/** Exact fixture values, opt-in only. Expected DataView values are deliberately
 * unsupported: object-key comparison cannot establish byte-for-byte equality.
 * Input buffers are reconstructed afresh for every baseline/mutation call.
 */
export function decodeExactReferenceValue(value:unknown,direction:'inputs'|'expected'):unknown {
 if(Array.isArray(value))return value.map(v=>decodeExactReferenceValue(v,direction));
 if(value===null||typeof value!=='object')return value;
 const object=value as Record<string,unknown>;
 const reserved=Object.keys(object).filter(k=>k.startsWith('$'));
 if(reserved.length){
  assert.equal(Object.keys(object).length,1,'Exact value tag must be the only key');
  if(Object.hasOwn(object,'$bigint')){
   const text=object.$bigint;
   assert.ok(typeof text==='string'&&text.length<=4096&&/^(?:0|-?[1-9][0-9]*)$/.test(text),'BigInt tag requires a canonical bounded decimal integer string');
   return BigInt(text);
  }
  if(Object.hasOwn(object,'$dataView')){
   assert.equal(direction,'inputs','DataView expected values are unsupported');
   const raw=object.$dataView;
   assert.ok(raw!==null&&typeof raw==='object'&&!Array.isArray(raw),'DataView tag requires an object');
   const spec=raw as Record<string,unknown>;
   assert.deepEqual(Object.keys(spec).sort(),['byteLength','byteOffset','bytes'],'DataView tag has exact bytes/offset/length fields');
   const {bytes,byteOffset,byteLength}=spec;
   assert.ok(Array.isArray(bytes)&&bytes.length<=4096&&bytes.every(b=>Number.isInteger(b)&&b>=0&&b<=255),'DataView bytes must be bounded unsigned bytes');
   assert.ok(typeof byteOffset==='number'&&Number.isInteger(byteOffset)&&byteOffset>=0&&byteOffset<=bytes.length,'Invalid DataView offset');
   assert.ok(typeof byteLength==='number'&&Number.isInteger(byteLength)&&byteLength>=0&&byteOffset+byteLength<=bytes.length,'Invalid DataView length');
   return new DataView(Uint8Array.from(bytes as number[]).buffer,byteOffset,byteLength);
  }
  assert.fail('Unknown exact reference value tag');
 }
 return Object.fromEntries(Object.entries(object).map(([k,v])=>[k,decodeExactReferenceValue(v,direction)]));
}
