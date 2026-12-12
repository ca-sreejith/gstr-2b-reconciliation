import {checkXlsx} from './xlsx-safety.mjs';
export function imsReview(rows,books,portal,recipient){
 const norm=v=>String(v??"").trim().toUpperCase();
 const gst=v=>/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(v);
 const date=v=>{let s=String(v??"").trim();if(/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(s))s=s.slice(6)+"-"+s.slice(3,5)+"-"+s.slice(0,2);if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return "";const d=new Date(s+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s?s:""};
 const type=v=>({INV:"INV",INVOICE:"INV",B2B:"INV",CN:"CN",C:"CN","CREDIT NOTE":"CN",DN:"DN",D:"DN","DEBIT NOTE":"DN"})[norm(v)]??"";
 const action=v=>({A:"ACCEPTED",ACCEPT:"ACCEPTED",ACCEPTED:"ACCEPTED",R:"REJECTED",REJECT:"REJECTED",REJECTED:"REJECTED",P:"PENDING",PENDING:"PENDING","NO ACTION":"NO_ACTION",NO_ACTION:"NO_ACTION",N:"NO_ACTION"})[norm(v)]??"";
 const key=(r)=>{const rec=norm(r.recipient??recipient),sup=norm(r.supplier),t=type(r.type),inv=typeof r.invoice==="string"?r.invoice.trim():"",d=date(r.date);return gst(rec)&&gst(sup)&&t&&inv&&d?JSON.stringify([rec,sup,t,inv,d]):null};
 const group=arr=>{const m=new Map();for(const [i,r] of arr.entries()){const k=key(r);if(k){if(!m.has(k))m.set(k,[]);m.get(k).push({index:i,record:r})}}return m};
 const bi=group(books),pi=group(portal),ri=group(rows);
 return rows.map((r,i)=>{const k=key(r),a=action(r.action??r.imsStatus),b=k?bi.get(k)??[]:[],p=k?pi.get(k)??[]:[];
 const duplicate=k&&(ri.get(k)?.length??0)>1;
 const status=!k||!a||norm(r.recipient??recipient)!==norm(recipient)?"invalid_ims":duplicate||b.length>1||p.length>1?"ambiguous_ims":a==="PENDING"||a==="REJECTED"?p.length?"action_conflicts_with_2b_review":"action_review":b.length&&p.length?"linked_books_and_2b":b.length?"books_only_review":p.length?"2b_only_review":"unlinked_ims";
 return {classification:"ims_action",section:"IMS",recipient:norm(r.recipient??recipient),supplier:norm(r.supplier),invoice:r.invoice,date:date(r.date),type:type(r.type),action:a,matchStatus:status,booksIndices:b.map(x=>x.index),portalIndices:p.map(x=>x.index),raw:r,source:r.source??{row:i+1},reason:"IMS snapshot only; does not override GSTR-2B or establish legal eligibility."};
 });
}
// Read a normalized or recognizable IMS document snapshot without changing GST portal actions.
const canon=v=>String(v??'').toLowerCase().replace(/[^a-z0-9]/g,'');
const fields={recipient:['recipient','recipient gstin'],supplier:['supplier','supplier gstin','gstin of supplier'],invoice:['invoice','invoice number','document number','note number'],date:['date','invoice date','document date','note date'],type:['type','document type','invoice type','note type'],action:['action','ims action','status','ims status','action taken']};
export async function readIMSWorkbook(buffer,recipient){
 if(!globalThis.ExcelJS)throw Error('Excel support unavailable.');
 checkXlsx(buffer);const wb=new globalThis.ExcelJS.Workbook();await wb.xlsx.load(buffer);const rows=[];
 for(const ws of wb.worksheets){
  if(ws.rowCount>50001||ws.columnCount>200)throw Error('IMS worksheet exceeds limits');
  if(!ws.actualRowCount)continue;
  if(['summary','instructions','help','readme'].includes(canon(ws.name)))continue;
  let map,header;
  for(let i=1;i<=Math.min(ws.rowCount,40);i++){
   const labels=Array.from({length:ws.columnCount},(_,j)=>canon(ws.getRow(i).getCell(j+1).text));
   const m={};let ambiguous=false;
   for(const [k,names] of Object.entries(fields)){const hits=labels.map((x,j)=>names.map(canon).includes(x)?j+1:0).filter(Boolean);if(hits.length>1)ambiguous=true;if(hits.length===1)m[k]=hits[0]}
   const defaultType=({b2b:'INV',cdnr:'',invoices:'INV'})[canon(ws.name)];
   if(!ambiguous&&['supplier','invoice','date','action'].every(k=>m[k])&&(m.type||defaultType)){map=m;header=i;break}
  }
  if(!map)throw Error('Unsupported IMS headers on '+ws.name);
  for(let i=header+1;i<=ws.rowCount;i++){
   const row=ws.getRow(i);if(!row.hasValues)continue;const x={recipient,type:canon(ws.name)==='b2b'||canon(ws.name)==='invoices'?'INV':''};
   for(const [k,j] of Object.entries(map)){const c=row.getCell(j),v=c.value;if(v==null)x[k]='';else if(v instanceof Date)x[k]=v.toISOString().slice(0,10);else if(typeof v==='string'||typeof v==='number')x[k]=v;else throw Error('Unsupported IMS cell '+c.address)}
   if(Object.values(map).every(j=>row.getCell(j).value==null||row.getCell(j).value===''))continue;
   rows.push({...x,source:{sheet:ws.name,row:i}});
  }
 }
 if(!rows.length)throw Error('No IMS document rows found');return rows;
}
