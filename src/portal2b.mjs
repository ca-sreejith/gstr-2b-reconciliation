// Independently authored experimental GSTR-2B import adapter.
export function importPortal2B(payload){
  if(!payload||typeof payload!=="object"||Array.isArray(payload))throw Error("Expected GSTR-2B JSON object");
  const d=payload.data, docdata=d?.docdata;
  if(!docdata||typeof docdata!=="object"||Array.isArray(docdata))throw Error("Missing data.docdata; unsupported GSTR-2B format");
  const recipient=d.gstin??payload.gstin;
  if(typeof recipient!=="string"||!/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(recipient))throw Error("Missing or malformed recipient GSTIN");
  if(d.gstin&&payload.gstin&&d.gstin!==payload.gstin)throw Error("Conflicting recipient GSTIN");
  const period=d.rtnprd??payload.fp;
  if(typeof period!=="string"||!/^(0[1-9]|1[0-2])\d{4}$/.test(period))throw Error("Missing or malformed return period");
  if(d.rtnprd&&payload.fp&&d.rtnprd!==payload.fp)throw Error("Conflicting return period");
  const supported=new Set(["b2b","cdnr"]);
  const unsupported=Object.keys(docdata).filter(k=>!supported.has(k)&&!(docdata[k]==null||(Array.isArray(docdata[k])&&!docdata[k].length)));
  if(unsupported.length)throw Error("Cannot safely reconcile this entire statement yet. Unsupported non-empty sections: "+unsupported.join(", "));
  const names={taxable:"txval",igst:"igst",cgst:"cgst",sgst:"sgst",cess:"cess"};
  const alternate={taxable:"txval",igst:"iamt",cgst:"camt",sgst:"samt",cess:"csamt"};
  const cents=(n,label)=>{
    if(typeof n!=="number"&&typeof n!=="string")throw Error("Missing "+label);
    const s=String(n);
    if(!/^-?\d+(?:\.\d{1,2})?$/.test(s))throw Error("Invalid "+label+": "+s);
    const [whole,frac=""]=s.replace(/^-/,"").split(".");
    const out=Number(whole)*100+Number(frac.padEnd(2,"0"));
    if(!Number.isSafeInteger(out)||out>1e12)throw Error("Amount out of range: "+label);
    return s.startsWith("-")?-out:out;
  };
  const amounts=(obj,label,fields)=>{
    return Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,cents(obj[v],label+"."+v)]));
  };
  const iso=v=>{
    if(typeof v!=="string"||!/^\d{2}-\d{2}-\d{4}$/.test(v))throw Error("Expected DD-MM-YYYY portal document date");
    const [day,month,year]=v.split("-"),s=year+"-"+month+"-"+day,n=Date.parse(s+"T00:00:00Z");
    if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==s)throw Error("Invalid portal document date");
    return s;
  };
  const records=[];
  for(const section of supported){
    const groups=docdata[section]??[];
    if(!Array.isArray(groups))throw Error("Unsupported "+section+" structure");
    const listKey=section==="b2b"?"inv":"nt";
    for(let i=0;i<groups.length;i++){
      const supplier=groups[i], list=supplier?.[listKey];
      if(typeof supplier?.ctin!=="string"||!Array.isArray(list))throw Error("Invalid supplier group "+section+"["+i+"]");
      for(let j=0;j<list.length;j++){
        const doc=list[j],path=section+"["+i+"]."+listKey+"["+j+"]";
        if(!doc||typeof doc!=="object")throw Error("Invalid document "+path);
        const type=section==="b2b"?"INV":doc.typ==="C"?"CN":doc.typ==="D"?"DN":null;
        if(!type)throw Error("Unknown note type at "+path);
        const invoice=section==="b2b"?doc.inum:doc.ntnum;
        if(typeof invoice!=="string"||!invoice.trim())throw Error("Missing text invoice number at "+path);
        let top=null,detail=null;
        const flatPresent=Object.values(names).some(k=>Object.hasOwn(doc,k));
        if(flatPresent)top=amounts(doc,path,names);
        if(Object.hasOwn(doc,"items")){
          if(!Array.isArray(doc.items)||!doc.items.length)throw Error("Invalid item array at "+path);
          detail=Object.fromEntries(Object.keys(names).map(k=>[k,0]));
          for(const item of doc.items){
            if(!item||typeof item!=="object")throw Error("Invalid item at "+path);
            const shape=Object.hasOwn(item,"igst")?names:alternate;
            const v=amounts(item,path+".items",shape);
            for(const k of Object.keys(names)){detail[k]+=v[k];if(!Number.isSafeInteger(detail[k]))throw Error("Item sum outside safe range")}
          }
        }
        if(!top&&!detail)throw Error("Missing tax breakdown at "+path);
        if(top&&detail&&Object.keys(names).some(k=>top[k]!==detail[k]))throw Error("Header and item totals disagree at "+path);
        const a=top??detail;
        const values=Object.values(a);
        if(values.some(v=>v<0)&&values.some(v=>v>0))throw Error("Mixed signs at "+path);
        if(type!=="CN"&&values.some(v=>v<0))throw Error("Unexpected negative invoice/debit note at "+path);
        const sign=type==="CN"?-1:1;
        const format=n=>{const q=Math.abs(n);return (n<0?"-":"")+Math.floor(q/100)+"."+String(q%100).padStart(2,"0")};
        const result={recipient,supplier:supplier.ctin,type,invoice,date:iso(doc.dt),rcm:doc.rev??"",portalITC:doc.itcavl??"",portalReason:doc.rsn??"",imsStatus:doc.imsStatus??"",returnPeriod:period,source:{section,path,document:doc,supplierName:supplier.trdnm??"",supplierFilingPeriod:supplier.supprd??""}};
        for(const k of Object.keys(names))result[k]=format(sign*Math.abs(a[k]));
        records.push(result);
      }
    }
  }
  return {recipient,period,records};
}
