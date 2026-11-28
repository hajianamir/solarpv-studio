"""Verify the retrieved, commit-pinned ECMAScript source; emit bounded findings.
Download via GitHub contents API (raw accept) at the recorded commit into ignored
.cache/ecma-research/spec-pinned.html. No full upstream standard is vendored.
"""
from pathlib import Path
import hashlib,json,re
p=Path('.cache/ecma-research/spec-pinned.html');data=p.read_bytes();text=data.decode()
sha=hashlib.sha256(data).hexdigest()
assert sha=='6a1f7273d2b349356bbeb4b47c500d8e9cb847bb14c7f012b0b86a42f8c6289b'
for kind in ['float64','biguint64']:
 assert re.search(r'~'+kind+r'~\s*</td>\s*<td>\s*8\s*</td>',text)
rule='If _getIndex_ + _elementSize_ > _viewSize_, throw a *RangeError* exception.'
for anchor in ['sec-setviewvalue','sec-getviewvalue']:
 start=text.index('id="'+anchor+'"');clause=text[start:text.index('</emu-clause>',start)];assert rule in clause
assert 'Return ? SetViewValue(_view_, _byteOffset_, _littleEndian_, ~float64~, _value_)' in text
assert 'Return ? GetViewValue(_view_, _byteOffset_, _littleEndian_, ~biguint64~)' in text
assert 'Let _viewByteLength_ be _bufferByteLength_ - _offset_.' in text
print(json.dumps(dict(source='https://github.com/tc39/ecma262/blob/84b38ad852ff426795fa29cebc06949027336c64/spec.html',releaseTag='es2025',commit='84b38ad852ff426795fa29cebc06949027336c64',sourceSha256=sha,sourceBytes=len(data),clauses=['sec-setviewvalue','sec-getviewvalue','sec-dataview.prototype.setfloat64','sec-dataview.prototype.getbiguint64','sec-dataview-buffer-byteoffset-bytelength','table-the-typedarray-constructors'],quotedBoundsRule=rule,findings={'float64Bytes':8,'biguint64Bytes':8,'offset':0,'minimumViewBytes':8,'shortenedCapacity':7,'baselineCapacity':8,'defaultOversizedProbe':12,'basis':'For a fixed non-detached buffer and full view, offset0 plus element size8 must not exceed view length.7fails;8and12permit the same8byte accesses. This is a resource contract, not a physical PV model.'}),indent=2))
