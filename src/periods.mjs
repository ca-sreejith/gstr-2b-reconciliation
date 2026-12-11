export function separatePortal(payload,importer){
 const d=payload?.data,docdata=d?.docdata;if(!docdata||typeof docdata!=="object"||Array.isArray(docdata))throw Error("Invalid portal document sections");
 const base=importer({...payload,data:{...d,docdata:{b2b:docdata.b2b,cdnr:docdata.cdnr}}});
 const schema={b2b:["inv","inum","dt"],cdnr:["nt","ntnum","dt"],b2ba:["inv","inum","dt","oinum","oidt"],cdnra:["nt","ntnum","dt","ontnum","ontdt"],isd:["doclist","docnum","docdt"],isda:["doclist","docnum","docdt","odocnum","odocdt"],impg:[null,"boenum","boedt"],impgsez:["boe","boenum","boedt"],impga:[null,"boenum","boedt"],impgasez:["boe","boenum","boedt"],impgseza:["boe","boenum","boedt"],ecom:["inv","inum","dt"],ecoma:["inv","inum","dt","oinum","oidt"]};
 const review=[];
 function walk(obj,prefix,forced){
  if(obj==null)return;if(typeof obj!=="object"||Array.isArray(obj))throw Error("Invalid section collection");
  for(const [section,groups] of Object.entries(obj)){
   if(prefix==="docdata"&&["b2b","cdnr"].includes(section))continue;
   if(groups==null)continue;if(!Array.isArray(groups))throw Error("Unexpected section shape: "+section);
   for(const [i,g] of groups.entries()){
    if(!g||typeof g!=="object")throw Error("Invalid group");
    const path=prefix+"."+section+"["+i+"]";
    if(section==="itcrev"){walk(g,path,forced??"reversal_review");continue}
    const [list,id,dt,oid,odt]=schema[section]??[];
    const docs=list?g[list]:[g];if(!Array.isArray(docs))throw Error("Missing document list: "+path);
    docs.forEach((v,j)=>{
     if(!v||typeof v!=="object")throw Error("Invalid document");
     const kind=forced??(["b2ba","cdnra","isda","impga","impgasez","impgseza","ecoma"].includes(section)?"amendment_review":section==="isd"?"isd_review":section.startsWith("impg")?"import_review":section==="ecom"?"ecommerce_review":"unknown_section_review");
     review.push({classification:kind,section,recipient:base.recipient,period:base.period,supplier:g.ctin??"",invoice:v[id]??"",date:v[dt]??"",originalInvoice:v[oid]??"",originalDate:v[odt]??"",type:v.typ??v.doctyp??"",originalType:v.onttyp??v.odoctyp??"",port:v.portcode??"",itc:v.itcavl??v.itcelg??"",taxHeads:Object.fromEntries(["igst","cgst","sgst","cess"].map(h=>[h,v[h]??null])),path:path+(list?"."+list+"["+j+"]":""),raw:v});
    });
   }
  }
 }
 walk(docdata,"docdata",null);walk(d.docRejdata,"docRejdata","ims_rejected");
 return {...base,review};
}
export function amendmentHistory(records,review){
 const iso=s=>typeof s==="string"&&/^\d{2}-\d{2}-\d{4}$/.test(s)?s.slice(6)+"-"+s.slice(3,5)+"-"+s.slice(0,2):s;
 const order=s=>Number(s?.slice(2))*12+Number(s?.slice(0,2));
 const type=r=>r.section==="b2ba"?"INV":r.section==="cdnra"?(r.type==="C"?"CN":r.type==="D"?"DN":""):"";
 const key=(r,num,date,t)=>JSON.stringify([r.recipient,r.supplier,num,iso(date),t]);
 const idx=new Map(),put=(k,r)=>{if(!idx.has(k))idx.set(k,[]);idx.get(k).push(r)};
 for(const r of records)put(key(r,r.invoice,r.date,r.type),r);
 for(const r of review)if(r.classification==="amendment_review"&&type(r))put(key(r,r.invoice,r.date,type(r)),r);
 return review.map(r=>{
  if(r.classification!=="amendment_review"||!type(r)||!r.originalInvoice||!r.originalDate)return r;
  const t=r.section==="cdnra"?(r.originalType==="C"?"CN":r.originalType==="D"?"DN":""):type(r);
  const candidates=(idx.get(key(r,r.originalInvoice,r.originalDate,t))??[]).filter(x=>order(x.returnPeriod??x.period)<order(r.period));
  const last=candidates.reduce((m,x)=>Math.max(m,order(x.returnPeriod??x.period)),0),prior=candidates.filter(x=>order(x.returnPeriod??x.period)===last);
  return {...r,historyStatus:prior.length===1?"prior_found_review_delta":prior.length?"ambiguous_prior":"original_not_found",prior:prior.map(x=>({invoice:x.invoice,period:x.returnPeriod??x.period,path:x.path??x.source?.path,taxHeads:x.taxHeads??Object.fromEntries(["igst","cgst","sgst","cess"].map(h=>[h,x[h]]))}))};
 });
}
