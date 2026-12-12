import {effectiveDomestic} from '../src/effective.mjs';
function tests(effectiveDomestic){
 let n=0;const ok=x=>{if(!x)throw Error("effective assertion "+(n+1));n++};
 const base={recipient:"A",supplier:"B",invoice:"I1",returnPeriod:"102026",source:{path:"p1"},cgst:"90"};
 const r={recipient:"A",supplier:"B",classification:"amendment_review",section:"b2ba",period:"112026",invoice:"I2",path:"p2",raw:{inum:"I2",cgst:"100"},prior:[{period:"102026",path:"p1",invoice:"I1"}],deltaStatus:"calculated_review_required",deltaPaise:{cgst:1000}};
 const imp=payload=>({records:[{recipient:payload.data.gstin,supplier:payload.data.docdata.b2b[0].ctin,invoice:payload.data.docdata.b2b[0].inv[0].inum,cgst:payload.data.docdata.b2b[0].inv[0].cgst,returnPeriod:payload.data.rtnprd,source:{}}]});
 const result=effectiveDomestic([base],[r],imp);
 ok(result.records.length===1&&result.records[0].invoice==="I2");ok(result.history.length===1&&result.originalRecords[0]===base);ok(result.records[0].amendmentReview===true);
 const r2={...r,period:"122026",invoice:"I3",path:"p3",raw:{inum:"I3",cgst:"110"},prior:[{period:"112026",path:"p2",invoice:"I2"}]};
 ok(effectiveDomestic([base],[r2,r],imp).records[0].invoice==="I3");
 ok(effectiveDomestic([base],[{...r,deltaStatus:"branch_conflict"}],imp).held.length===1);
 ok(effectiveDomestic([base,base],[r],imp).records.length===2);
 ok(effectiveDomestic([base],[r],()=>{throw Error("bad")}).held[0].effectiveStatus==="not_applied_invalid_amendment");
 return n;
}
console.log(`${tests(effectiveDomestic)} effective amendment assertions passed`);
