"""Python lazy wire compatibility with the actual production codec transform."""
import base64
import json
from pathlib import Path
import runpy
import subprocess
import unittest
HERE=Path(__file__).resolve().parent
M=runpy.run_path(str(HERE/'wire.py'))
PROGRAM=r'''
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const root=process.argv[1],path=root+'/qualification-segments.mjs';
let source=fs.readFileSync(path,'utf8');
const once=(a,b)=>{if(source.split(a).length!==2)throw Error('production codec source drift');source=source.replace(a,b);};
once('const stock = "work-amo-expanded-liquidity-replay-qualification-v3", held = "work-amo-held-rollback-evidence-v1";',
 'const stock = "work-amo-production-qualification-v1", held = "work-amo-disabled-rollback-profile";');
once('Buffer.from("POWAMOQS", "ascii")','Buffer.from("POWAMOPA", "ascii")');
once('from "./resource-policy.mjs"','from '+JSON.stringify(pathToFileURL(root+'/resource-policy.mjs').href));
const codec=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const q={format:'work-amo-production-qualification-v1',qualified:true,publicationAuthority:false,
 anchor:{height:977229,hash:'0'.repeat(64)},tip:{height:979277,hash:(2048).toString(16).padStart(64,'0')},
 physicalGeneration:{format:'test-preserved-physical-witnesses',rows:Array.from({length:2049},(_,i)=>({
  height:977229+i,hash:i.toString(16).padStart(64,'0'),mainSha256:'1'.repeat(64),nativeSha256:'2'.repeat(64),
  nativeBytes:134217728,manifestSha256:'3'.repeat(64),parts:2048,generationSha256:'4'.repeat(64),
  archiveGenerationSha256:'5'.repeat(64),mainGenerationSha256:'6'.repeat(64),canonicalGenerationSha256:'7'.repeat(64),chunksGenerationSha256:'8'.repeat(64)}))},
 blocks:Array.from({length:2048},(_,i)=>({height:977230+i,hash:(i+1).toString(16).padStart(64,'0'),previousBlockHash:i.toString(16).padStart(64,'0'),value:'actual-row-'+i}))};
const raw=codec.encodeSegmentedQualification(q),decoded=codec.decodeSegmentedQualification(raw);
const header=Object.fromEntries(Object.entries(decoded).filter(([key])=>key!=='blocks'));
process.stdout.write(JSON.stringify({packed:raw.toString('base64'),header}));
'''
class Wire(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        result=subprocess.run(['node','--input-type=module','-e',PROGRAM,str(HERE.parents[1])],
            check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=20)
        value=json.loads(result.stdout);cls.raw=base64.b64decode(value['packed']);cls.pin=M['sha'](cls.raw)
        cls.verified={'phase':'production-inspection-complete','format':'pow-amo-production-inspection-v1',
                      'filePin':cls.pin,'count':2048,'header':value['header'],'publicationAuthority':False}
    def test_actual_codec_wire_indexes_lazily_and_preserves_authenticated_header(self):
        q=M['indexed_rows'](self.raw,self.verified,self.pin)
        self.assertEqual(len(q['blocks']),2048);self.assertEqual(q['blocks'][2047]['height'],979277);self.assertEqual(q['blocks'][2047]['value'],'actual-row-2047')
        self.assertEqual(q['physicalGeneration'],self.verified['header']['physicalGeneration'])
        self.assertGreater(len(json.dumps(self.verified,separators=(',',':')).encode()),1024**2)
        self.assertLessEqual(int.from_bytes(self.raw[9:13],'big'),M['MAX_HEADER_BYTES'])
        self.assertEqual(M['MAX_HEADER_BYTES'],2 * 1024 ** 2)
        self.assertIsInstance(q['blocks'][12:16],M['Rows'])
        self.assertEqual([r['height'] for r in q['blocks'][12:16]],[977242,977243,977244,977245])
    def test_metadata_limit_plus_one_refuses(self):
        raw=self.raw[:9]+(M['MAX_HEADER_BYTES']+1).to_bytes(4,'big')+self.raw[13:]
        pin=M['sha'](raw)
        with self.assertRaisesRegex(ValueError,'unbounded production wire header'):
            M['indexed_rows'](raw,{**self.verified,'filePin':pin},pin)
    def test_other_wire_or_inspection_phase_cannot_enter_production(self):
        for raw,verified,pin in ((b'POWAMOQS'+self.raw[8:],self.verified,self.pin),
                                 (self.raw,{**self.verified,'phase':'held-complete'},self.pin),
                                 (self.raw,{**self.verified,'publicationAuthority':True},self.pin),
                                 (self.raw,self.verified,'0'*64)):
            with self.assertRaises(ValueError):M['indexed_rows'](raw,verified,pin)
    def test_legacy_flags_and_wrong_qualified_header_refuse(self):
        for change in ({'qualified':False},{'rollbackOnly':True},{'publicationAuthority':True},
                       {'format':'work-amo-held-rollback-evidence-v1'}):
            v={**self.verified,'header':{**self.verified['header'],**change}}
            with self.assertRaises(ValueError):M['indexed_rows'](self.raw,v,self.pin)
if __name__=='__main__':unittest.main()
