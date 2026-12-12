import {specialMatch,amendmentDeltas} from '../src/special.mjs';
function tests(specialMatch,amendmentDeltas){
 let n=0;const ok=x=>{if(!x)throw Error("assertion "+(n+1));n++};const recipient="32AAAAA0000A1Z1",supplier="32BBBBB0000B1Z2",tax={igst:"100",cgst:"0",sgst:"0",cess:"0"};
 const b={recipient,supplier,type:"ISD",invoice:"0001",date:"2026-11-01",...tax},p={recipient,supplier,section:"isd",classification:"isd_review",type:"INV",invoice:"0001",date:"01-11-2026",taxHeads:tax};
 ok(specialMatch([b],[p]).ledger[0].matchStatus==="exact_special");
 ok(specialMatch([b,b],[p]).ledger[0].matchStatus==="duplicate_review");
 ok(specialMatch([b],[{...p,taxHeads:{...tax,igst:"101"}}]).ledger[0].matchStatus==="tolerance_special_review");
 ok(specialMatch([b],[{...p,taxHeads:{...tax,igst:"102"}}]).ledger[0].matchStatus==="special_value_mismatch");
 ok(specialMatch([b],[]).ledger[0].matchStatus==="books_only");
 ok(specialMatch([],[p]).ledger[0].matchStatus==="portal_only");
 ok(specialMatch([b],[{...p,classification:"ims_rejected"}]).ledger.some(x=>x.matchStatus==="separate_review"));
 ok(specialMatch([{...b,type:"INV"}],[p]).domestic.length===1);
 const ib={...b,type:"IMPG",supplier:"",port:"INABC1"},ip={...p,section:"impg",classification:"import_review",supplier:"",port:"INABC1",taxHeads:{igst:"100",cess:"0"}};
 ok(specialMatch([ib],[ip]).ledger[0].matchStatus==="exact_special");
 ok(specialMatch([ib],[{...ip,port:"INXYZ1"}]).ledger.every(x=>x.matchStatus!=="exact_special"));
 ok(specialMatch([ib],[{...ip,raw:{isamd:"Y"}}]).ledger.some(x=>x.matchStatus==="separate_review"));
 ok(specialMatch([{...b,type:"ISDCN",igst:"-100"}],[{...p,type:"C"}]).ledger[0].matchStatus==="exact_special");
 const prior={period:"102026",invoice:"A",path:"x",taxHeads:tax};
 const a={recipient,supplier,section:"b2ba",classification:"amendment_review",historyStatus:"prior_found_review_delta",prior:[prior],taxHeads:{...tax,igst:"120"}};
 ok(amendmentDeltas([a])[0].deltaPaise.igst===2000);
 ok(amendmentDeltas([a,a])[0].deltaStatus==="branch_conflict");
 ok(amendmentDeltas([{...a,prior:[]}])[0].deltaStatus==="history_required");
 ok(amendmentDeltas([{...a,section:"cdnra",type:"C",originalType:"C"}])[0].deltaPaise.igst===-2000);
 ok(specialMatch([b],[{...p,type:"ISDI"}]).ledger[0].matchStatus==="exact_special");
 ok(specialMatch([{...b,type:"ISDCN",igst:"-100"}],[{...p,type:"ISDC"}]).ledger[0].matchStatus==="exact_special");
 return n;
}
console.log(`${tests(specialMatch,amendmentDeltas)} special document assertions passed`);
