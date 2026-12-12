export function reviewRestrictions(state,held,ims){
 const canon=v=>String(v??"").trim().toUpperCase();
 const iso=v=>{const s=String(v??"");return /^\d{2}-\d{2}-\d{4}$/.test(s)?s.slice(6)+"-"+s.slice(3,5)+"-"+s.slice(0,2):s};
 const identity=(x,invoice,date,type)=>JSON.stringify([canon(x.recipient),canon(x.supplier),String(invoice??"").trim(),iso(date),type]);
 const unresolved=new Set(),restricted=new Set();
 for(const h of held){
  const t=h.section==="b2ba"?"INV":h.originalType==="C"?"CN":h.originalType==="D"?"DN":"";
  if(t&&h.originalInvoice&&h.originalDate)unresolved.add(identity(h,h.originalInvoice,h.originalDate,t));
 }
 for(const x of ims)if(["PENDING","REJECTED"].includes(x.action)||["invalid_ims","ambiguous_ims"].includes(x.matchStatus))restricted.add(identity(x,x.invoice,x.date,x.type));
 return {...state,results:state.results.map(g=>{
  const flags=[];
  for(const x of [...g.books,...g.portal]){
   const raw=x.raw??{},k=identity(raw,raw.invoice,raw.date,canon(raw.type));
   if(unresolved.has(k))flags.push("Unresolved amendment affects this identity");
   if(restricted.has(k))flags.push("IMS snapshot requires action review");
  }
  if(!flags.length)return g;
  return {...g,status:g.status==="exact"?"restricted_match_review":g.status,reviewWarnings:[...new Set(flags)]};
 })};
}
