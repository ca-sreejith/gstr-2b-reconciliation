// Independently authored, separate document reconciliation.
export function specialMatch(books,ledger,options={}){
 const tol=options.moneyTolerancePaise??100;
 if(!Number.isSafeInteger(tol)||tol<0)throw Error("Invalid tolerance");
 const heads=["igst","cgst","sgst","cess"];
 const text=v=>String(v??"").trim().toUpperCase();
 const date=v=>{const s=text(v);const iso=/^\d{2}-\d{2}-\d{4}$/.test(s)?s.slice(6)+"-"+s.slice(3,5)+"-"+s.slice(0,2):s;if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return "";const d=new Date(iso+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===iso?iso:""};
 const money=v=>{if(v===null||v===undefined||v==="")throw Error("Missing tax head");const s=String(v).trim();if(!/^-?\d+(?:\.\d{1,2})?$/.test(s))throw Error("Invalid tax head");const [w,f=""]=s.replace(/^-/,"").split(".");const n=Number(w)*100+Number(f.padEnd(2,"0"));if(!Number.isSafeInteger(n)||n>1e12)throw Error("Tax head outside range");return s.startsWith("-")?-n:n};
 const gstin=v=>/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(text(v));
 const types=new Set(["ISD","ISDCN","IMPG","IMPGSEZ","ECOM","AMENDMENT"]);
 const kind=r=>r.section==="isd"||r.section==="isda"?(["ISDCN","CN","C","CRN","ISDC"].includes(text(r.type))?"ISDCN":["ISD","INV","I","R","ISDI"].includes(text(r.type))?"ISD":""):r.section==="impg"?"IMPG":r.section==="impgsez"?"IMPGSEZ":r.section==="ecom"?"ECOM":"";
 const identity=(r,t)=>{const id=typeof r.invoice==="string"?r.invoice.trim():t.startsWith("IMPG")&&Number.isSafeInteger(r.invoice)?String(r.invoice):"",dt=date(r.date),rec=text(r.recipient),supplier=text(r.supplier),port=text(r.port);if(!gstin(rec)||!id||!dt||(!t.startsWith("IMPG")&&!gstin(supplier))||(t.startsWith("IMPG")&&!port)||(t==="IMPGSEZ"&&!gstin(supplier)))return null;return JSON.stringify([rec,t,t==="IMPG"?"":supplier,t.startsWith("IMPG")?port:"",id,dt])};
 const getAmounts=(r,t,isPortal)=>Object.fromEntries(heads.map(h=>{let v=isPortal?r.taxHeads?.[h]:r[h];if(isPortal&&t.startsWith("IMPG")&&["cgst","sgst"].includes(h)&&v==null)v=0;let n=money(v);if(t==="ISDCN"&&isPortal)n=-Math.abs(n);if(t==="ISDCN"?n>0:n<0)throw Error("Unexpected sign");return [h,n]}));
 const b=[],domestic=[],p=[],out=[];
 for(const [i,r] of books.entries()){const t=text(r?.type);if(!types.has(t)){domestic.push(r);continue}const x={side:"books",id:"special-books:"+i,record:r,type:t,key:identity(r,t)};try{x.amounts=getAmounts(r,t,false)}catch(e){x.error=e.message}if(!x.key)x.error="Incomplete special-document identity";if(t==="AMENDMENT")x.error="Amendment adjustment requires explicit historical delta review";b.push(x)}
 for(const [i,r] of ledger.entries()){const t=kind(r),x={side:"portal",id:"special-portal:"+i,record:r,type:t,key:t?identity(r,t):null};if(!["isd_review","import_review","ecommerce_review"].includes(r.classification)||!t||text(r.raw?.isamd)==="Y"){out.push({...r,matchStatus:"separate_review",portalId:x.id});continue}try{x.amounts=getAmounts(r,t,true)}catch(e){x.error=e.message}if(!x.key)x.error="Incomplete special-document identity";p.push(x)}
 const bucket=rows=>{const m=new Map();for(const x of rows){if(x.error)continue;if(!m.has(x.key))m.set(x.key,[]);m.get(x.key).push(x)}return m};
 const left=bucket(b),right=bucket(p);
 for(const k of new Set([...left.keys(),...right.keys()])){const l=left.get(k)??[],r=right.get(k)??[];const diff=l.length===1&&r.length===1?Object.fromEntries(heads.map(h=>[h,l[0].amounts[h]-r[0].amounts[h]])):null;const status=l.length>1||r.length>1?"duplicate_review":!l.length?"portal_only":!r.length?"books_only":heads.every(h=>diff[h]===0)?(r[0].record.amendmentReview?"amended_special_review":"exact_special"):heads.every(h=>Math.abs(diff[h])<=tol)?"tolerance_special_review":"special_value_mismatch";out.push({classification:"special_match",matchStatus:status,books:l,portal:r,deltaPaise:diff})}
 for(const x of [...b,...p])if(x.error)out.push({classification:"special_match",matchStatus:"invalid_special",books:x.side==="books"?[x]:[],portal:x.side==="portal"?[x]:[],reason:x.error});
 return {domestic,ledger:out,counts:{specialBooks:b.length,specialPortal:ledger.length},warning:"Special records are excluded from domestic ITC totals; a match does not establish eligibility."};
}
export function amendmentDeltas(ledger){
 const heads=["igst","cgst","sgst","cess"];
 const cents=v=>{if(v==null||! /^-?\d+(?:\.\d{1,2})?$/.test(String(v)))throw Error("Missing or invalid tax head");const s=String(v),[w,f=""]=s.replace(/^-/,"").split(".");const n=Number(w)*100+Number(f.padEnd(2,"0"));if(!Number.isSafeInteger(n)||n>1e12)throw Error("Tax head out of range");return s.startsWith("-")?-n:n};
 const sign=(r,original=false)=>r.section==="cdnra"&&(original?r.originalType:r.type)==="C"?-1:1;
 const priorKeys=new Map();
 for(const r of ledger)if(r.classification==="amendment_review"&&r.historyStatus==="prior_found_review_delta"&&r.prior?.length===1){const p=r.prior[0];const k=JSON.stringify([r.recipient,r.supplier,p.period,p.path,p.invoice]);priorKeys.set(k,(priorKeys.get(k)??0)+1)}
 return ledger.map(r=>{if(r.classification!=="amendment_review")return r;if(r.historyStatus!=="prior_found_review_delta"||r.prior?.length!==1)return {...r,deltaStatus:"history_required"};const p=r.prior[0],k=JSON.stringify([r.recipient,r.supplier,p.period,p.path,p.invoice]);if(priorKeys.get(k)>1)return {...r,deltaStatus:"branch_conflict"};try{const deltaPaise=Object.fromEntries(heads.map(h=>{const a=cents(r.taxHeads?.[h]),b=cents(p.taxHeads?.[h]);return [h,sign(r)*Math.abs(a)-sign(r,true)*Math.abs(b)]}));return {...r,deltaPaise,deltaStatus:"calculated_review_required"}}catch(e){return {...r,deltaStatus:"invalid_tax_heads",deltaReason:e.message}}});
}
