import {reviewRestrictions} from '../src/restrictions.mjs';
function test(restrict){
 const raw={recipient:"R",supplier:"S",invoice:"X",date:"2026-10-01",type:"INV"};
 const s={results:[{status:"exact",books:[{raw}],portal:[{raw}]}]};
 const h={...raw,section:"b2ba",originalInvoice:"X",originalDate:"01-10-2026"};
 const i={...raw,action:"PENDING"};
 let n=0;const ok=x=>{if(!x)throw Error("Restriction assertion "+(n+1));n++};
 ok(restrict(s,[h],[]).results[0].status==="restricted_match_review");
 ok(restrict(s,[],[i]).results[0].reviewWarnings.length===1);
 ok(restrict(s,[],[{...i,action:"ACCEPTED"}]).results[0].status==="exact");
 ok(restrict(s,[{...h,originalInvoice:"Y"}],[]).results[0].status==="exact");
 ok(s.results[0].status==="exact");
 return n;
}
console.log(`${test(reviewRestrictions)} restriction assertions passed`);
