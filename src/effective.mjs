export function effectiveDomestic(records,ledger,importer){
 const period=v=>Number(v?.slice(2))*12+Number(v?.slice(0,2));
 const sourceKey=(p,path,invoice)=>JSON.stringify([p,path,invoice]);
 const index=new Map(),active=new Map(),history=[],held=[];
 for(const [i,r] of records.entries()){
  const path=r.source?.path,key=sourceKey(r.returnPeriod,path,r.invoice);
  const entry={id:"original:"+i,record:r};
  if(path){if(!index.has(key))index.set(key,[]);index.get(key).push(entry)}
  active.set(entry.id,entry);
 }
 const amended=ledger.filter(x=>x.classification==="amendment_review"&&["b2ba","cdnra"].includes(x.section)).slice().sort((a,b)=>period(a.period)-period(b.period));
 for(const [i,r] of amended.entries()){
  const prior=r.prior?.[0],key=prior&&sourceKey(prior.period,prior.path,prior.invoice),candidates=key?index.get(key)??[]:[];
  const eligible=r.deltaStatus==="calculated_review_required"&&candidates.length===1&&active.has(candidates[0].id);
  if(!eligible){held.push({...r,effectiveStatus:"not_applied_history_or_conflict"});continue}
  try{
   const section=r.section==="b2ba"?"b2b":"cdnr",list=section==="b2b"?"inv":"nt";
   const doc=r.raw;
   if(!doc||typeof doc!=="object")throw Error("Missing amendment source");
   const normalized=importer({data:{gstin:r.recipient,rtnprd:r.period,docdata:{[section]:[{ctin:r.supplier,[list]:[doc]}]}}}).records;
   if(normalized.length!==1)throw Error("Invalid amendment record");
   const next=normalized[0],previous=candidates[0];
   if(next.recipient!==previous.record.recipient||next.supplier!==previous.record.supplier||period(next.returnPeriod)<=period(previous.record.returnPeriod))throw Error("Inconsistent amendment identity");
   next.source={...next.source,section:r.section,path:r.path,amendment:true,prior:previous.record.source};
   next.amendmentReview=true;
   active.delete(previous.id);
   const entry={id:"amendment:"+i,record:next};active.set(entry.id,entry);
   const nextKey=sourceKey(r.period,r.path,r.invoice);if(!index.has(nextKey))index.set(nextKey,[]);index.get(nextKey).push(entry);
   history.push({prior:previous.record,revised:next,deltaPaise:r.deltaPaise,status:"effective_replacement_for_document_comparison_only"});
  }catch(e){held.push({...r,effectiveStatus:"not_applied_invalid_amendment",effectiveReason:e.message})}
 }
 return {records:[...active.values()].map(x=>x.record),history,held,originalRecords:records,warning:"Effective comparison is not return-period ITC movement. Unresolved amendments require review; never claim ITC from this view."};
}
