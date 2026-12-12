import {checkXlsx} from './xlsx-safety.mjs';
// ExcelJS loaded locally by the build; no remote runtime dependency.
const required=['recipient','supplier','type','invoice','date','taxable','igst','cgst','sgst','cess'];
const canon=v=>String(v??'').toLowerCase().trim().replace(/[^a-z0-9]/g,'');
const aliases={recipient:['recipient','recipient gstin','company gstin'],supplier:['supplier','supplier gstin','gstin of supplier','gstin'],type:['type','document type'],invoice:['invoice','invoice number','invoice no','document number'],date:['date','invoice date','document date'],taxable:['taxable','taxable value','taxable amount'],igst:['igst','integrated tax','integrated tax amount'],cgst:['cgst','central tax','central tax amount'],sgst:['sgst','state tax','state/ut tax','state/ut tax amount'],cess:['cess','cess amount'],rcm:['rcm','reverse charge','supply attracts reverse charge'],portalITC:['portalITC','itc availability'],bookPeriod:['bookPeriod','book period'],returnPeriod:['returnPeriod','return period'],port:['port','port code'],imsStatus:['imsStatus','ims status']};
export function locateHeader(rows){
 for(let i=0;i<Math.min(30,rows.length);i++){
  const m={};let conflict=false;
  for(const [k,names] of Object.entries(aliases)){const hits=rows[i].map((v,j)=>names.map(canon).includes(canon(v))?j:-1).filter(j=>j>=0);if(hits.length>1)conflict=true;if(hits.length===1)m[k]=hits[0]}
  if(!conflict&&required.every(k=>Object.hasOwn(m,k)))return {index:i,mapping:m};
 }
 return null;
}
const library=()=>{if(!globalThis.ExcelJS)throw Error('Excel library unavailable. Run npm install and npm run build.');return globalThis.ExcelJS};
function val(cell){
 const v=cell.value;
 if(v==null)return '';
 if(v instanceof Date)return v.toISOString().slice(0,10);
 if(typeof v==='string'||typeof v==='number')return v;
 if(Array.isArray(v?.richText))return v.richText.map(t=>t.text).join('');
 throw Error('Unsupported formula or cell at '+cell.address+'; paste values first.');
}
export async function readWorkbook(buffer,filename){
 checkXlsx(buffer);const wb=new (library().Workbook)();await wb.xlsx.load(buffer);
 const records=[],unsupported=[];let recognized=0;
 for(const ws of wb.worksheets){
  if(ws.rowCount>50001||ws.columnCount>200)throw Error('Worksheet too large: '+ws.name);
  const sample=Array.from({length:Math.min(30,ws.rowCount)},(_,i)=>Array.from({length:ws.columnCount},(_,j)=>ws.getRow(i+1).getCell(j+1).text));
  const match=locateHeader(sample);
  if(!match){if(ws.actualRowCount)unsupported.push(ws.name);continue}
  recognized++;
  for(let i=match.index+2;i<=ws.rowCount;i++){
   const row=ws.getRow(i);if(!row.hasValues)continue;
   const x=Object.fromEntries(Object.entries(match.mapping).map(([k,j])=>[k,val(row.getCell(j+1))]));
   if(Object.values(x).every(v=>v===''))continue;
   if(typeof x.date==='string'&&/^\d{2}-\d{2}-\d{4}$/.test(x.date)){const [d,m,y]=x.date.split('-');x.date=y+'-'+m+'-'+d}
   records.push({...x,source:{filename,sheet:ws.name,row:i}});
  }
 }
 if(!recognized||unsupported.length)throw Error('Unsupported workbook headers or non-empty sheets: '+unsupported.join(', ')+'. Use the template or isolate and map supported data; nothing silently omitted.');
 return records;
}
function addSheet(wb,name,cols,rows){
 const ws=wb.addWorksheet(name,{views:[{state:'frozen',ySplit:1}]});
 ws.columns=cols.map(k=>({header:k,key:k,width:Math.min(55,Math.max(18,k.length+4))}));
 for(const r of rows){const row={};for(const k of cols){let v=r[k];if(v!=null&&typeof v==='object')v=JSON.stringify(v);if(typeof v==='string'&&v.length>32767)throw Error('Excel cell exceeds limit; use audit JSON instead');row[k]=v??''}ws.addRow(row)}
 ws.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};ws.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF125C57'}};ws.autoFilter={from:{row:1,column:1},to:{row:1,column:cols.length}};return ws;
}
export async function workbook(state,assessment,special,template=false){
 const wb=new (library().Workbook)();wb.creator='Sreejith S';
 if(template){addSheet(wb,'Register',[...required,'rcm','portalITC','bookPeriod','returnPeriod','port','imsStatus'],[]);return wb.xlsx.writeBuffer()}
 const summary=[{metric:'Scope',value:'Development review only; not a determination of claimable ITC'},{metric:'Books rows',value:state.totals.books.rows},{metric:'Effective domestic 2B rows',value:state.totals.portal.rows},{metric:'Original portal rows',value:state.originalPortalRecords?.length??state.totals.portal.rows},{metric:'Applied amendments',value:state.effectiveHistory?.length??0},{metric:'Unresolved amendments',value:state.unresolvedAmendments?.length??0},{metric:'Effective view warning',value:state.effectiveWarning??''},{metric:'Special review rows',value:special.length},{metric:'Warning',value:assessment.warning},...Object.entries(assessment.sums).map(([metric,n])=>({metric,value:n/100}))];
 addSheet(wb,'Summary',['metric','value'],summary);
 const detail=state.results.flatMap(r=>[...r.books,...r.portal].map(x=>({status:r.status,id:x.id,side:x.side,recipient:x.recipient,supplier:x.supplier,invoice:x.invoice??x.raw?.invoice,date:x.raw?.date,type:x.type,...Object.fromEntries(required.slice(5).map(h=>[h,x.amounts?x.amounts[h]/100:null])),portalITC:x.portalITC,rcm:x.rcm,source:x.raw?.source,error:x.error,differences:r.differences})));
 const cols=['status','id','side',...required,'portalITC','rcm','source','error','differences'];
 addSheet(wb,'Reconciliation',cols,detail);addSheet(wb,'Books only',cols,detail.filter(r=>r.status==='books_only'));addSheet(wb,'2B only',cols,detail.filter(r=>r.status==='portal_only'));
 addSheet(wb,'Supplier followup',['recipient','gstin','booksOnly','portalOnly','reviewRows','positiveINR','negativeINR'],assessment.supplierFollowUp.map(r=>({...r,positiveINR:r.booksOnlyPositiveTaxPaise/100,negativeINR:r.booksOnlyNegativeTaxPaise/100})));
 addSheet(wb,'ITC review',['id','supplier','invoice','bucket','reason','side','amountINR'],assessment.flags.map(r=>({...r,amountINR:r.amountPaise/100})));
 addSheet(wb,'Special records',['classification','section','period','supplier','invoice','date','port','originalInvoice','originalDate','historyStatus','deltaStatus','action','booksIndices','portalIndices','taxHeads','prior','deltaPaise','matchStatus','path','books','portal','reason'],special.map(r=>({...r,books:r.books?.map(x=>({id:x.id,record:x.record,amounts:x.amounts,error:x.error})),portal:r.portal?.map(x=>({id:x.id,record:x.record,amounts:x.amounts,error:x.error}))})));
 addSheet(wb,'Audit trail',['at','action','booksId','portalId','reviewer','reason'],state.audit??[]);return wb.xlsx.writeBuffer();
}
