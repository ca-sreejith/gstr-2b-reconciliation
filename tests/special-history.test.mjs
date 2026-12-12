import {specialHistory} from '../src/special-history.mjs';
function tests(specialHistory){
 const a={classification:"isd_review",section:"isd",recipient:"R",supplier:"S",invoice:"I1",date:"01-10-2026",type:"ISDI",period:"102026",path:"a",taxHeads:{igst:100,cgst:0,sgst:0,cess:0}};
 const b={...a,classification:"amendment_review",section:"isda",invoice:"I2",date:"01-11-2026",originalInvoice:"I1",originalDate:a.date,originalType:a.type,period:"112026",path:"b",taxHeads:{...a.taxHeads,igst:120}};
 let n=0;const ok=x=>{if(!x)throw Error("special history test "+(n+1));n++};
 const x=specialHistory([a,b]);ok(x.find(z=>z.path==="a").classification==="superseded_special");ok(x.find(z=>z.path==="b").classification==="isd_review");ok(x.find(z=>z.deltaStatus==="calculated_review_required").deltaPaise.igst===2000);
 ok(specialHistory([b])[0].deltaStatus==="history_required");
 const imp={...a,classification:"import_review",section:"impg",supplier:"",invoice:"123",port:"INABC1",taxHeads:{igst:100,cess:0},raw:{isamd:"N"}};
 const amend={...imp,classification:"amendment_review",section:"impga",period:"112026",path:"c",taxHeads:{igst:120,cess:0},raw:{amdtyp:"Value"}};
 ok(specialHistory([imp,amend]).some(z=>z.deltaPaise?.igst===2000));
 ok(specialHistory([imp,{...amend,raw:{amdtyp:"GSTIN"}}]).some(z=>z.deltaStatus==="import_value_or_gstin_review"));
 ok(specialHistory([imp,{...amend,port:"INXYZ1"}]).some(z=>z.deltaStatus==="history_required"));
 return n;
}
console.log(`${tests(specialHistory)} special amendment assertions passed`);
