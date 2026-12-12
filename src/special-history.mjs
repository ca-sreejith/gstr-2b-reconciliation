export function specialHistory(ledger){
 const heads=["igst","cgst","sgst","cess"];
 const n=v=>{if(v==null||! /^-?\d+(?:\.\d{1,2})?$/.test(String(v)))throw Error("Invalid tax amount");const s=String(v),[w,f=""]=s.replace(/^-/,"").split(".");const q=Number(w)*100+Number(f.padEnd(2,"0"));if(!Number.isSafeInteger(q)||q>1e12)throw Error("Amount out of range");return s.startsWith("-")?-q:q};
 const norm=v=>String(v??"").trim().toUpperCase();
 const date=v=>{const s=norm(v);return /^\d{2}-\d{2}-\d{4}$/.test(s)?s.slice(6)+"-"+s.slice(3,5)+"-"+s.slice(0,2):s};
 const period=v=>/^(0[1-9]|1[0-2])\d{4}$/.test(v??"")?Number(v.slice(2))*12+Number(v.slice(0,2)):0;
 const isdType=v=>({ISDI:"I",INV:"I",I:"I",ISD:"I",ISDC:"C",C:"C",CN:"C",ISDCN:"C"})[norm(v)]??"";
 const category=r=>r.section==="isd"||r.section==="isda"?"ISD":r.section==="impg"||r.section==="impga"?"IMPG":r.section==="impgsez"||r.section==="impgaseza"||r.section==="impgseza"?"IMPGSEZ":"";
 const key=(r,original=false)=>{const c=category(r),id=norm(original&&c==="ISD"?r.originalInvoice:r.invoice),dt=date(original&&c==="ISD"?r.originalDate:r.date),t=c==="ISD"?isdType(original?r.originalType:r.type):"",port=c==="ISD"?"":norm(r.port),supplier=c==="IMPG"?"":norm(r.supplier);if(!c||!id||!dt||!norm(r.recipient)||(c==="ISD"&&(!t||!supplier))||(c!=="ISD"&&!port)||(c==="IMPGSEZ"&&!supplier))return null;return JSON.stringify([norm(r.recipient),c,supplier,port,id,dt,t])};
 const amount=(r,h)=>{let v=r.taxHeads?.[h];if(category(r)!=="ISD"&&["cgst","sgst"].includes(h)&&v==null)v=0;const q=n(v);if(category(r)==="ISD")return isdType(r.type)==="C"?-Math.abs(q):Math.abs(q);return q};
 const rows=ledger.map((r,i)=>({...r,_ledgerIndex:i}));const active=new Map(),out=new Map(),history=[];
 const candidates=k=>active.get(k)??[];
 const put=(k,r)=>{if(!k)return;active.set(k,[...candidates(k),r])};
 const ordered=rows.slice().sort((a,b)=>period(a.period)-period(b.period));
 for(const r of ordered){
  const c=category(r);if(!c||!["isd_review","import_review","amendment_review"].includes(r.classification)){out.set(r._ledgerIndex,r);continue}
  const amendment=r.classification==="amendment_review"||norm(r.raw?.isamd)==="Y";
  if(!amendment){put(key(r),r);out.set(r._ledgerIndex,r);continue}
  const k=key(r,true),prior=candidates(k).filter(p=>period(p.period)>0&&period(p.period)<period(r.period));
  const marker=norm(r.raw?.amdtyp??r.raw?.amendmentType??r.raw?.amdtype??r.raw?.amendment_type);
  const item={...r,classification:"amendment_review",historyStatus:prior.length===1?"prior_found":prior.length?"ambiguous_prior":"original_not_found",prior:prior.map(p=>({period:p.period,path:p.path,invoice:p.invoice,taxHeads:p.taxHeads,type:p.type}))};
  if(c!=="ISD"&&!["VALUE","V"].includes(marker)){out.set(r._ledgerIndex,{...item,deltaStatus:"import_value_or_gstin_review",reason:"Confirm whether this is a value amendment or recipient GSTIN reversal; no inferred replacement."});continue}
  if(prior.length!==1||!period(r.period)){out.set(r._ledgerIndex,{...item,deltaStatus:"history_required"});continue}
  try{
   const p=prior[0],deltaPaise=Object.fromEntries(heads.map(h=>[h,amount(r,h)-amount(p,h)])),newKey=key(r);
   if(!newKey||candidates(newKey).some(x=>x!==p))throw Error("Revised identity conflicts with another active document");
   const replacement={...r,classification:c==="ISD"?"isd_review":"import_review",section:c==="ISD"?"isd":c==="IMPG"?"impg":"impgsez",raw:{...r.raw,isamd:"N"},amendmentReview:true,priorSource:p.path};
   active.set(k,candidates(k).filter(x=>x!==p));put(newKey,replacement);
   out.set(p._ledgerIndex,{...p,classification:"superseded_special",matchStatus:"superseded",supersededBy:r.path});
   out.set(r._ledgerIndex,replacement);
   history.push({...item,deltaPaise,deltaStatus:"calculated_review_required",matchStatus:"effective_replacement_review",revisedSource:r.path});
  }catch(e){out.set(r._ledgerIndex,{...item,deltaStatus:"invalid_or_conflicting",reason:e.message})}
 }
 return [...rows.map(r=>out.get(r._ledgerIndex)??r),...history].map(({_ledgerIndex,...r})=>r);
}
