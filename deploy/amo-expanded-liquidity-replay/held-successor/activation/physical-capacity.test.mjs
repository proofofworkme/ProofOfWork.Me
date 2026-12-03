import test from 'node:test';
import assert from 'node:assert/strict';
import {dataReservation,verifyChunkRows} from './physical-capacity.mjs';
const h=n=>n.toString(16).padStart(64,'0');
test('fresh tuple census preserves missing chunk math and refuses formerly absent or rewritten tuples',()=>{
 const v={tableoid:'123',xmin:'456',ctid:'(0,1)',bytes:65536};
 const wanted=[[h(1),65536,v],[h(2),4,null]];
 const rows=[{hash:h(1),bytes:65536,tableoid:'123',xmin:'456',ctid:'(0,1)',actual_bytes:65536},
  {hash:h(2),bytes:4,tableoid:null,xmin:null,ctid:null,actual_bytes:null}];
 assert.deepEqual(verifyChunkRows(rows,wanted),{missingWireBytes:4,missingChunks:1});
 for(const patch of [{xmin:'457'},{ctid:'(0,2)'},{tableoid:'124'},{actual_bytes:65535}])assert.throws(()=>verifyChunkRows([{...rows[0],...patch},rows[1]],wanted));
 assert.throws(()=>verifyChunkRows([rows[0],{...rows[1],tableoid:'123',xmin:'500',ctid:'(0,3)',actual_bytes:4}],wanted));
 assert.throws(()=>verifyChunkRows(rows.toReversed(),wanted));
});
test('data and inode reservation uses original measured formula and finite positive data',()=>{
 const value={missingWireBytes:1001,missingChunks:2,uniqueChunks:4,last128WireBytes:2001,qualificationFileBytes:30};
 assert.deepEqual(dataReservation(value),{additionalDataBytes:Math.ceil(5*1001/4)+1024+Math.ceil(5*2001/4)+128*8192+64*1024**2+4*1024**3,requiredDataInodes:16384,requiredWalInodes:256});
 for(const patch of [{missingChunks:0},{missingChunks:5},{missingWireBytes:128*1024**3+1},{qualificationFileBytes:128*1024**2+1}])assert.throws(()=>dataReservation({...value,...patch}));
});
