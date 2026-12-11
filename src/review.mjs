export function decide(state,{action,booksId,portalId,reviewer,reason}){
 const audit=state.audit??[],key=JSON.stringify([booksId,portalId]);
 if(!["approve","reject","undo"].includes(action)||!reviewer?.trim()||!reason?.trim())throw Error("Action, reviewer and reason required");
 const last=[...audit].reverse().find(x=>x.key===key);let results=state.results;
 if(action==="undo"){
  if(!last||last.action==="undo")throw Error("Nothing to undo");
  if(last.action==="approve"){
   const group=results.find(r=>r.reviewKey===key);
   if(!group)throw Error("Approved group missing");
   results=results.flatMap(r=>r===group?group.previousGroups:[r]);
  }
 }else{
  if(last&&last.action!=="undo")throw Error("Undo prior decision first");
  const l=results.find(r=>r.books.length===1&&r.books[0].id===booksId),r=results.find(r=>r.portal.length===1&&r.portal[0].id===portalId);
  if(!l||!r)throw Error("Records unavailable");
  const x=l.books[0],y=r.portal[0];
  if(x.partition!==y.partition||!(l===r&&["tolerance_review","value_or_date_mismatch"].includes(l.status)||l.status==="books_only"&&r.status==="portal_only"&&state.proposals.some(p=>p.booksId===booksId&&p.candidates.some(c=>c.portalId===portalId))))throw Error("Not an available review pair");
  if(action==="approve"){
   const previousGroups=l===r?[l]:[l,r];
   results=results.filter(g=>!previousGroups.includes(g)).concat({status:"manual_match",books:[x],portal:[y],reviewKey:key,previousGroups,differences:Object.fromEntries(Object.keys(x.amounts).map(h=>[h,x.amounts[h]-y.amounts[h]])),dateDifferenceDays:x.date-y.date,rcmConflict:!!(x.rcm&&y.rcm&&x.rcm!==y.rcm)});
  }
 }
 return {...state,results,audit:[...audit,{key,action,booksId,portalId,reviewer:reviewer.trim(),reason:reason.trim(),at:new Date().toISOString()}]};
}
export function exposure(state){
 const heads=["igst","cgst","sgst","cess"],sums={},flags=[],suppliers=new Map();
 const tax=x=>heads.reduce((s,h)=>s+(x.amounts?.[h]??0),0);
 const flag=(x,bucket,reason,amount=tax(x))=>{
  const key=bucket+(amount<0?"Negative":"Positive");sums[key]=(sums[key]??0)+amount;if(!Number.isSafeInteger(sums[key]))throw Error("Unsafe sum");
  flags.push({id:x.id,recipient:x.recipient,supplier:x.supplier,invoice:x.invoice,bucket,reason,side:x.side,amountPaise:amount});
 };
 for(const r of state.results){
  for(const x of [...r.books,...r.portal]){
   if(x.error){flag(x,"invalid","Amount excluded: "+x.error,0);continue}
   const key=JSON.stringify([x.recipient,x.supplier]);if(!suppliers.has(key))suppliers.set(key,{recipient:x.recipient,gstin:x.supplier,booksOnly:0,portalOnly:0,reviewRows:0,booksOnlyPositiveTaxPaise:0,booksOnlyNegativeTaxPaise:0});
   const s=suppliers.get(key);
   if(r.status==="books_only"){s.booksOnly++;const v=tax(x);s[v<0?"booksOnlyNegativeTaxPaise":"booksOnlyPositiveTaxPaise"]+=v;flag(x,"booksOnly","Check timing and supplier filing")}
   else if(r.status==="portal_only"){s.portalOnly++;flag(x,"portalOnly","Check missing purchase posting")}
   else if(!["exact","manual_match"].includes(r.status)){s.reviewRows++;flag(x,"unresolved","Unresolved match or duplicate")}
   if(x.side==="portal"){
    const itc=String(x.portalITC??"").toUpperCase(),ims=String(x.raw?.imsStatus??"").toUpperCase();
    if(["N","NO","NOT AVAILABLE","INELIGIBLE"].includes(itc)||["R","REJECTED","P","PENDING"].includes(ims))flag(x,"portalRestriction","ITC unavailable or IMS action requires review");
    else if(!["Y","YES","AVAILABLE"].includes(itc))flag(x,"unknownITC","Portal availability not confirmed");
    if(["Y","YES"].includes(x.rcm))flag(x,"rcm","Verify RCM payment and other eligibility conditions");
   }
   if(x.type==="CN")flag(x,"creditNote","Review prior claim and reversal");
  }
  if(r.differences&&heads.some(h=>r.differences[h]!==0))flag(r.books[0],"taxDifference","Tax-head differences remain",heads.reduce((s,h)=>s+r.differences[h],0));
  if(r.rcmConflict)flag(r.books[0],"rcmConflict","RCM flags disagree",0);
 }
 return {sums,flags,supplierFollowUp:[...suppliers.values()].filter(s=>s.booksOnly||s.portalOnly||s.reviewRows),warning:"Overlapping review buckets; never sum into claimable ITC. Special sections excluded from domestic totals."};
}
