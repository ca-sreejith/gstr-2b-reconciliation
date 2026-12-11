import {decide,exposure} from '../src/review.mjs';
import {separatePortal,amendmentHistory} from '../src/periods.mjs';
function test(decide,exposure,separatePortal,amendmentHistory){
 let n=0;const ok=(v)=>{if(!v)throw Error("Workflow assertion "+(n+1));n++};const fail=f=>{let v=false;try{f()}catch{v=true}ok(v)};
 const row=(side,id,over={})=>({side,id,partition:"x",recipient:"A",supplier:"B",invoice:"I",type:"INV",date:1,amounts:{taxable:100,igst:0,cgst:9,sgst:9,cess:0},...over});
 const s={results:[{status:"books_only",books:[row("books","b")],portal:[]},{status:"portal_only",books:[],portal:[row("portal","p",{portalITC:"N",rcm:"Y"})]}],proposals:[{booksId:"b",candidates:[{portalId:"p"}]}]};
 const d={action:"approve",booksId:"b",portalId:"p",reviewer:"A",reason:"Invoice verified"};
 const a=decide(s,d);ok(a.results[0].status==="manual_match");ok(a.audit.length===1&&s.results.length===2);fail(()=>decide(a,d));ok(decide(a,{...d,action:"undo"}).results.length===2);ok(decide(s,{...d,action:"reject"}).results.length===2);fail(()=>decide(s,{...d,reason:""}));
 const e=exposure(s);ok(e.sums.booksOnlyPositive===18);ok(e.sums.portalOnlyPositive===18);ok(e.sums.rcmPositive===18);ok(e.sums.portalRestrictionPositive===18);ok(!exposure(a).sums.booksOnlyPositive);
 const p={data:{docdata:{b2ba:[{ctin:"B",inv:[{inum:"I2",dt:"02-11-2026",oinum:"I1",oidt:"01-10-2026"}]}],isd:[{ctin:"B",doclist:[{docnum:"S1"}]}],impg:[{boenum:"99",portcode:"INABC1"}],itcrev:[{b2b:[{ctin:"B",inv:[{inum:"R1"}]}]}]},docRejdata:{cdnr:[{ctin:"B",nt:[{ntnum:"N1"}]}]}}};
 const q=separatePortal(p,()=>({recipient:"A",period:"112026",records:[]}));ok(q.review.length===5);ok(q.review.some(x=>x.classification==="ims_rejected"));ok(q.review.some(x=>x.classification==="reversal_review"));ok(q.review.some(x=>x.port==="INABC1"));ok(q.review.some(x=>x.classification==="isd_review"));ok(amendmentHistory([],q.review)[0].historyStatus==="original_not_found");ok(amendmentHistory([{recipient:"A",supplier:"B",invoice:"I1",date:"2026-10-01",type:"INV",returnPeriod:"102026"}],q.review)[0].historyStatus==="prior_found_review_delta");return n;
}
console.log(`${test(decide,exposure,separatePortal,amendmentHistory)} workflow assertions passed`);
