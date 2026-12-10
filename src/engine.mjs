// Original implementation. Development milestone; not for filing.
export function reconcile(books, portal, options = {}) {
  const heads=["taxable","igst","cgst","sgst","cess"];
  const moneyTolerance=options.moneyTolerancePaise??100;
  const daysTolerance=options.daysTolerance??3;
  if(!Number.isSafeInteger(moneyTolerance)||moneyTolerance<0||!Number.isSafeInteger(daysTolerance)||daysTolerance<0||daysTolerance>31) throw Error("Invalid tolerances");
  const clean=v=>typeof v==="string"?v.trim().toUpperCase():"";
  const gstin=v=>/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(v);
  const paise=v=>{
    if(typeof v!=="string"&&typeof v!=="number")throw Error("Missing amount");
    let s=String(v).trim();
    if(/^\(.*\)$/.test(s))s="-"+s.slice(1,-1);
    s=s.replace(/^(-?)₹\s*/,"$1");
    if(!/^-?(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(s))throw Error("Invalid amount: "+s);
    const [whole,frac=""]=s.replace(/,/g,"").replace(/^-/,"").split(".");
    const n=Number(whole)*100+Number(frac.padEnd(2,"0"));
    if(!Number.isSafeInteger(n)||n>1e12)throw Error("Amount outside supported range");
    return s.startsWith("-")?-n:n;
  };
  const day=v=>{
    if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))throw Error("Date must be ISO YYYY-MM-DD");
    const n=Date.parse(v+"T00:00:00Z");
    if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==v)throw Error("Invalid calendar date");
    return n/86400000;
  };
  const normalize=(raw,side,index)=>{
    const id=side+":"+index, x={id,side,index,raw};
    try{
      if(!raw||typeof raw!=="object")throw Error("Invalid record");
      const recipient=clean(raw.recipient),supplier=clean(raw.supplier),type=clean(raw.type);
      const invoice=typeof raw.invoice==="string"?raw.invoice.trim():"";
      if(!gstin(recipient)||!gstin(supplier))throw Error("GSTIN format invalid (registration not verified)");
      if(!["INV","CN","DN"].includes(type))throw Error("Unsupported document type");
      if(!invoice||invoice.length>16||!/^[A-Za-z0-9/-]+$/.test(invoice))throw Error("Invalid or non-text document number");
      const date=day(raw.date),year=Number(raw.date.slice(0,4))-(Number(raw.date.slice(5,7))<4?1:0);
      const amounts=Object.fromEntries(heads.map(h=>[h,paise(raw[h])]));
      if(Object.values(amounts).some(v=>type==="CN"?v>0:v<0))throw Error("Amounts must use signed document convention");
      const partition=JSON.stringify([recipient,supplier,year,type]);
      return {...x,recipient,supplier,type,invoice,date,year,amounts,partition,key:JSON.stringify([partition,invoice]),rcm:clean(raw.rcm),portalITC:clean(raw.portalITC)};
    }catch(e){return {...x,error:e.message}}
  };
  if(!Array.isArray(books)||!Array.isArray(portal))throw Error("Both inputs must be arrays");
  const a=books.map((v,i)=>normalize(v,"books",i)),b=portal.map((v,i)=>normalize(v,"portal",i));
  const results=[], used=new Set();
  const record=(status,left=[],right=[],extra={})=>{
    for(const x of [...left,...right]){if(used.has(x.id))throw Error("Internal duplicate allocation");used.add(x.id)}
    results.push({status,books:left,portal:right,...extra});
  };
  const group=(items,key)=>{const m=new Map();for(const x of items){if(x.error)continue;const k=key(x);if(!m.has(k))m.set(k,[]);m.get(k).push(x)}return m};
  for(const x of [...a,...b])if(x.error)record("invalid",x.side==="books"?[x]:[],x.side==="portal"?[x]:[],{reason:x.error});
  const ga=group(a,x=>x.key),gb=group(b,x=>x.key);
  const keys=new Set([...ga.keys(),...gb.keys()]);
  const differences=(x,y)=>Object.fromEntries(heads.map(h=>[h,x.amounts[h]-y.amounts[h]]));
  const near=(x,y)=>Math.abs(x.date-y.date)<=daysTolerance&&heads.every(h=>Math.abs(x.amounts[h]-y.amounts[h])<=moneyTolerance);
  for(const k of keys){
    const l=ga.get(k)||[],r=gb.get(k)||[];
    if(l.length>1||r.length>1)record("duplicate_review",l,r);
    else if(l.length&&r.length){
      const x=l[0],y=r[0],diff=differences(x,y);
      const rcmConflict=!!(x.rcm&&y.rcm&&x.rcm!==y.rcm);
      const exact=x.date===y.date&&heads.every(h=>diff[h]===0)&&!rcmConflict;
      record(exact?"exact":!rcmConflict&&near(x,y)?"tolerance_review":"value_or_date_mismatch",l,r,{differences:diff,dateDifferenceDays:x.date-y.date,rcmConflict});
    }
  }
  const remainingA=a.filter(x=>!used.has(x.id)),remainingB=b.filter(x=>!used.has(x.id));
  const byPartition=group(remainingB,x=>x.partition);
  const folded=s=>s.toUpperCase().replace(/[-/]/g,"");
  const editOne=(s,t)=>{
    if(s===t)return true;
    if(Math.abs(s.length-t.length)>1||Math.min(s.length,t.length)<4)return false;
    let i=0,j=0,d=0;
    while(i<s.length&&j<t.length){if(s[i]===t[j]){i++;j++;continue}if(++d>1)return false;if(s.length>=t.length)i++;if(t.length>=s.length)j++}
    return d+(s.length-i)+(t.length-j)<=1;
  };
  const proposals=[];
  let candidateBudget=200000;
  for(const x of remainingA){
    const pool=byPartition.get(x.partition)||[];
    let candidates=[],limited=false;
    if(pool.length>1000||pool.length>candidateBudget){limited=true}
    else{
      candidateBudget-=pool.length;
      candidates=pool.filter(y=>near(x,y)&&editOne(folded(x.invoice),folded(y.invoice))).map(y=>({portalId:y.id,invoice:y.invoice,differences:differences(x,y),dateDifferenceDays:x.date-y.date,rcmConflict:!!(x.rcm&&y.rcm&&x.rcm!==y.rcm)}));
    }
    if(candidates.length||limited)proposals.push({booksId:x.id,candidates,limited});
    record("books_only",[x],[],{fuzzyCandidateCount:candidates.length,candidateSearchLimited:limited});
  }
  for(const y of remainingB)record("portal_only",[],[y]);
  if(used.size!==a.length+b.length)throw Error("Input conservation failed");
  const totals=side=>{
    const rows=side==="books"?a:b;
    return {rows:rows.length,invalid:rows.filter(x=>x.error).length,amounts:Object.fromEntries(heads.map(h=>[h,rows.filter(x=>!x.error).reduce((s,x)=>{const v=s+x.amounts[h];if(!Number.isSafeInteger(v))throw Error("Total exceeds safe range");return v},0)]))};
  };
  const suppliers=new Map();
  for(const result of results){
    if(result.status==="exact"||result.status==="invalid")continue;
    for(const x of [...result.books,...result.portal]){
      if(!suppliers.has(x.supplier))suppliers.set(x.supplier,{gstin:x.supplier,booksOnly:0,portalOnly:0,reviewRows:0,booksOnlyPositiveTaxPaise:0,booksOnlyNegativeTaxPaise:0});
      const s=suppliers.get(x.supplier);
      if(result.status==="books_only"){
        s.booksOnly++;
        const v=heads.slice(1).reduce((sum,h)=>sum+x.amounts[h],0);
        if(v>=0)s.booksOnlyPositiveTaxPaise+=v;else s.booksOnlyNegativeTaxPaise+=v;
        if(!Number.isSafeInteger(s.booksOnlyPositiveTaxPaise)||!Number.isSafeInteger(s.booksOnlyNegativeTaxPaise))throw Error("Supplier total exceeds safe range");
      }else if(result.status==="portal_only")s.portalOnly++;else s.reviewRows++;
    }
  }
  return {results,proposals,totals:{books:totals("books"),portal:totals("portal")},supplierFollowUp:[...suppliers.values()],policy:{moneyTolerancePaise:moneyTolerance,daysTolerance,eligibilityDetermined:false}};
}
