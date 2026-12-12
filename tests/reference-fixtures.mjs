import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {importPortal2B} from '../src/portal2b.mjs';
import {separatePortal} from '../src/periods.mjs';
import {specialHistory} from '../src/special-history.mjs';
// Public upstream test fixtures, not authentic taxpayer export certification.
// Fetch pinned bytes for compatibility testing only; do not store or print taxpayer identifiers.
const ref='dad5d2734ae8281be6d12d1be110e49fa40c5130';
const versions=[['v3_0','d84202a6eb5ac85b7edacf1a856d04d57bfa75fa'],['v4_0','ff6adde75f5a569bb785fdd9aa2b36d90b66a8a8']];
for(const [v,hash] of versions){
 const url='https://raw.githubusercontent.com/resilient-tech/india-compliance/'+ref+'/india_compliance/gst_india/data/test_gstr_2b_'+v+'.json';
 const response=await fetch(url,{signal:AbortSignal.timeout(20000)});assert.ok(response.ok,'Reference fixture unavailable');
 const bytes=Buffer.from(await response.arrayBuffer());
 const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');assert.equal(blob,hash,'Fixture hash mismatch');
 const payload=JSON.parse(bytes.toString('utf8')),out=separatePortal(payload,importPortal2B);
 const groups=payload.data.docdata;
 const expected=(groups.b2b??[]).reduce((n,g)=>n+g.inv.length,0)+(groups.cdnr??[]).reduce((n,g)=>n+g.nt.length,0);
 assert.equal(out.records.length,expected);
 assert.ok(out.review.length>0);
 assert.ok(specialHistory(out.review).length>=out.review.length);
 console.log(v+' reference fixture compatibility passed: '+out.records.length+' domestic records, '+out.review.length+' other records');
}
