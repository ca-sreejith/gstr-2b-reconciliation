import {checkXlsx} from './xlsx-safety.mjs';
// Independently authored portal-style Excel adapter. Requires explicit statement identity.
const canon=v=>String(v??'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
const aliases={
 ctin:['gstin of supplier','supplier gstin','gstin of isd','gstin of supplier / isd','gstin of isd supplier','gstin of sez supplier'],
 inum:['invoice number','invoice no','document number'],ntnum:['note number','credit/debit note number','debit note/credit note number','document number'],
 dt:['invoice date','note date','credit/debit note date','debit note/credit note date','document date'],
 typ:['note type','document type','credit/debit note type','invoice type'],
 oinum:['original invoice number','invoice number original details','invoice number (original details)'],
 oidt:['original invoice date','invoice date original details','invoice date (original details)'],
 ontnum:['original note number','note number original details'],ontdt:['original note date','note date original details'],onttyp:['original note type','note type original details'],
 docnum:['isd document number','isd invoice number','document number'],docdt:['isd document date','isd invoice date','document date'],doctyp:['isd document type','document type'],
 odocnum:['original document number','document number original details'],odocdt:['original document date','document date original details'],odoctyp:['original document type','document type original details'],
 boenum:['bill of entry number','bill of entry no'],boedt:['bill of entry date'],portcode:['port code','portcode'],isamd:['amendment status','is amended','amendment flag'],
 txval:['taxable value','taxable amount','taxable value in rupees'],igst:['integrated tax','igst','integrated tax amount','integrated tax amount in rupees'],cgst:['central tax','cgst','central tax amount','central tax amount in rupees'],sgst:['state/ut tax','sgst','state tax','state/ut tax amount','state/ut tax amount in rupees'],cess:['cess','cess amount','cess amount in rupees'],
 rev:['supply attracts reverse charge','reverse charge','rcm'],itcavl:['itc availability','itc available'],rsn:['reason','reason for itc unavailability'],itcelg:['itc eligibility','itc availability'],imsStatus:['ims status','ims action']
};
const definitions={b2b:['inv','inum','dt'],b2ba:['inv','inum','dt','oinum','oidt'],cdnr:['nt','ntnum','dt','typ'],cdnra:['nt','ntnum','dt','typ','ontnum','ontdt','onttyp'],isd:['doclist','docnum','docdt','doctyp'],isda:['doclist','docnum','docdt','doctyp','odocnum','odocdt','odoctyp'],impg:[null,'boenum','boedt','portcode'],impgsez:['boe','boenum','boedt','portcode'],impga:[null,'boenum','boedt','portcode'],impgseza:['boe','boenum','boedt','portcode'],ecom:['inv','inum','dt'],ecoma:['inv','inum','dt','oinum','oidt']};
const periodValid=s=>typeof s==='string'&&/^(0[1-9]|1[0-2])\d{4}$/.test(s);
const gstinValid=s=>typeof s==='string'&&/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(s);
function value(cell){const v=cell.value;if(v==null)return '';if(v instanceof Date)return v.toISOString().slice(0,10);if(typeof v==='number'||typeof v==='string')return v;if(Array.isArray(v.richText))return v.richText.map(x=>x.text).join('');throw Error('Unsupported cell '+cell.address)}
function header(cell){return canon(cell.text)}
function date(v){const s=String(v).trim();if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s.slice(8)+'-'+s.slice(5,7)+'-'+s.slice(0,4);if(/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(s))return s.replaceAll('/','-');throw Error('Unsupported document date: '+s)}
// Match repeated child labels using explicitly identified parent groups.
export function findHeader(ws,required,fields){
 const max=Math.min(ws.rowCount,40);
 const originals={inum:'oinum',dt:'oidt',ntnum:'ontnum',typ:'onttyp',docnum:'odocnum',docdt:'odocdt',doctyp:'odoctyp'};
 // Prefer the original/current grouped interpretation over a bare row when repeated.
 for(let row=1;row<=max;row++){
  for(const depth of [2,3,1]){
   if(row-depth+1<1)continue;
   const columns=Array.from({length:ws.columnCount},(_,i)=>{
    const labels=[];for(let k=row-depth+1;k<=row;k++){const c=ws.getRow(k).getCell(i+1);labels.push(header(c.isMerged?c.master:c));}
    return labels;
   });
   const map={},ambiguous=[];
   for(const f of fields){
    const names=aliases[f].map(canon);
    const hits=[];
    for(const [i,labels] of columns.entries()){
     const leaf=labels.at(-1),parents=labels.slice(0,-1);
     const original=parents.some(x=>/^(original|originaldetails|originaldocumentdetails|originalinvoicedetails|originalnotedetails|originalisddetails|beforerevision|originaldocument|originalinvoice|originalnote)$/.test(x));
     const base=Object.keys(originals).find(k=>originals[k]===f);
     let hit=names.includes(leaf)||names.includes(parents.at(-1)+leaf)||names.includes(leaf+parents.at(-1));
     if(base&&original&&aliases[base].map(canon).includes(leaf))hit=true;
     if(original&&Object.hasOwn(originals,f))hit=false;
     if(hit)hits.push(i+1);
    }
    if(hits.length===1)map[f]=hits[0];else if(hits.length>1)ambiguous.push(f);
   }
   if(!ambiguous.length&&required.every(f=>map[f])&&new Set(required.map(f=>map[f])).size===required.length)return {row,map};
  }
 }
 throw Error('Unsupported or ambiguous headers on '+ws.name);
}
function note(v){const s=canon(v);if(['c','credit','creditnote'].includes(s))return 'C';if(['d','debit','debitnote'].includes(s))return 'D';throw Error('Unknown credit/debit note type')}
function isd(v){const s=canon(v);if(['isdi','isdinvoice','invoice','i'].includes(s))return 'ISDI';if(['isdc','isdcreditnote','creditnote','c'].includes(s))return 'ISDC';throw Error('Unknown ISD type')}
export async function portalWorkbook(buffer,recipient,period){
 recipient=String(recipient??'').trim().toUpperCase();period=String(period??'').trim();
 if(!gstinValid(recipient)||!periodValid(period))throw Error('Enter the recipient GSTIN and return period (MMYYYY) for portal Excel files.');
 if(!globalThis.ExcelJS)throw Error('Excel support unavailable.');
 checkXlsx(buffer);const wb=new globalThis.ExcelJS.Workbook();await wb.xlsx.load(buffer);
 const docdata={},docRejdata={},skipped=[];let recognized=0;
 for(const ws of wb.worksheets){
  if(ws.rowCount>50001||ws.columnCount>200)throw Error('Workbook exceeds supported dimensions');
  const name=canon(ws.name),rejected=/^(rejected|itcrejected)/.test(name)||/(rejected|itcrejected)$/.test(name);
  const rawSection=name.replace(/^(rejected|itcrejected)/,'').replace(/(rejected|itcrejected)$/,'');
  const sheetAliases={b2binvoices:'b2b',b2bamendments:'b2ba',creditdebitnotes:'cdnr',creditdebitnotesamendments:'cdnra',isddocuments:'isd',isdamendments:'isda',importofgoods:'impg',importfromsez:'impgsez',importofgoodsamendments:'impga',ecommerce:'ecom',ecommerceamendments:'ecoma'};
  const section=sheetAliases[rawSection]??rawSection;
  const def=definitions[section];
  if(!def){if(!ws.actualRowCount)continue;if(['summary','readme','instructions','help','gstr2b','itcsummary','tablesummary'].includes(name)){skipped.push(ws.name);continue}throw Error('Unrecognized non-empty portal sheet: '+ws.name)}
  recognized++;
  const [list,...ids]=def,imported=section.startsWith('impg'),isdDoc=section.startsWith('isd');
  const required=[...ids,...(section==='impg'||section==='impga'?[]:['ctin']),...(isdDoc?[]:['txval']),'igst','cess',...(imported?[]:['cgst','sgst'])];
  const fields=[...new Set([...required,'rev','itcavl','rsn','itcelg','imsStatus','isamd'])];
  const {row,map}=findHeader(ws,required,fields);
  const target=rejected?docRejdata:docdata;target[section]??=[];
  for(let i=row+1;i<=ws.rowCount;i++){
   const r=ws.getRow(i);if(!r.hasValues)continue;
   const x=Object.fromEntries(Object.entries(map).map(([f,j])=>[f,value(r.getCell(j))]));
   if(Object.values(x).every(v=>v===''))continue;
   for(const f of ['inum','ntnum','oinum','ontnum','docnum','odocnum'])if(f in x&&(typeof x[f]!=='string'||!x[f].trim()))throw Error('Document number must be text: '+ws.name+' row '+i);
   for(const f of ['dt','oidt','ontdt','docdt','odocdt','boedt'])if(f in x)x[f]=date(x[f]);
   if(section.startsWith('cdnr')){x.typ=note(x.typ);if('onttyp'in x)x.onttyp=note(x.onttyp)}
   if(isdDoc){x.doctyp=isd(x.doctyp);if('odoctyp'in x)x.odoctyp=isd(x.odoctyp)}
   if('ctin'in x&&!gstinValid(String(x.ctin).trim().toUpperCase()))throw Error('Invalid supplier GSTIN: '+ws.name+' row '+i);
   const ctin=x.ctin;delete x.ctin;
   x.excelSource={sheet:ws.name,row:i};
   if(list)target[section].push({ctin:String(ctin??'').trim().toUpperCase(),[list]:[x]});else target[section].push(x);
  }
 }
 if(!recognized)throw Error('No supported portal document sheets; summary-only files are not reconciliation inputs.');
 return {payload:{data:{gstin:recipient,rtnprd:period,docdata,docRejdata}},skipped};
}
