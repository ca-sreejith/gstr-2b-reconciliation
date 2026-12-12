import {reconcile} from './engine.mjs';
import {parseCsv} from './csv.mjs';
import {importPortal2B} from './portal2b.mjs';
import {decide,exposure} from './review.mjs';
import {separatePortal,amendmentHistory} from './periods.mjs';
import {readWorkbook,workbook} from './excel.mjs';
import {specialMatch,amendmentDeltas} from './special.mjs';
import {portalWorkbook} from './portal-excel.mjs';
import {effectiveDomestic} from './effective.mjs';
import {imsReview,readIMSWorkbook} from './ims.mjs';
import {specialHistory} from './special-history.mjs';
import {reviewRestrictions} from './restrictions.mjs';
const $=id=>document.getElementById(id);
const format=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100);
const tax=o=>o.igst+o.cgst+o.sgst+o.cess;
const sample=(over={})=>({recipient:'32AAAAA0000A1Z1',supplier:'32BBBBB0000B1Z2',type:'INV',invoice:'INV-001',date:'2026-11-05',taxable:'10000',igst:'0',cgst:'900',sgst:'900',cess:'0',...over});
let current=null,page=0,generation=0,special=[],effective=null,imsSnapshot=[];
const cell=(row,value)=>{const td=document.createElement('td');td.textContent=String(value??'');row.append(td)};
function renderPage(){
 const items=current.results.filter(r=>!$('filter').value||r.status===$('filter').value);
 const pages=Math.max(1,Math.ceil(items.length/100));page=Math.min(page,pages-1);
 $('page').textContent=items.length+' groups · page '+(page+1)+' of '+pages;
 $('prev').disabled=page===0;$('next').disabled=page>=pages-1;$('rows').replaceChildren();
 for(const r of items.slice(page*100,(page+1)*100)){
   const tr=document.createElement('tr');const left=r.books,right=r.portal;
   cell(tr,r.status+' · '+[...left,...right].map(x=>x.id).join(' / '));cell(tr,left.map(x=>x.invoice??x.raw?.invoice??'').join(', '));cell(tr,right.map(x=>x.invoice??x.raw?.invoice??'').join(', '));cell(tr,left[0]?.supplier??right[0]?.supplier??'');
   cell(tr,r.reason??(r.differences?JSON.stringify(r.differences)+(r.rcmConflict?' · RCM conflict':''):'')+(r.candidateSearchLimited?' Candidate search limited':'')+(r.fuzzyCandidateCount?' '+r.fuzzyCandidateCount+' suggestions':'')+(r.reviewWarnings?' · '+r.reviewWarnings.join('; '):''));$('rows').append(tr);
 }
}
function render(out){
 current=out;const assessment=exposure(out);page=0;$('output').hidden=false;$('export').disabled=false;$('summary').replaceChildren();$('filter').replaceChildren(new Option('All records',''));
 const counts={};for(const r of out.results)counts[r.status]=(counts[r.status]||0)+1;
 for(const [k,v] of Object.entries(counts)){const box=document.createElement('div'),num=document.createElement('strong');num.textContent=v;box.append(num,document.createTextNode(k.replaceAll('_',' ')));$('summary').append(box);$('filter').append(new Option(k,k))}
 $('totals').textContent='Domestic books tax (valid rows): '+format(tax(out.totals.books.amounts))+' · Effective 2B document tax (valid rows, not ITC movement): '+format(tax(out.totals.portal.amounts))+' · Special ledger groups: '+special.length+' · Invalid rows excluded from amounts: '+(out.totals.books.invalid+out.totals.portal.invalid);
 $('suppliers').replaceChildren();for(const s of assessment.supplierFollowUp.slice(0,1000)){const tr=document.createElement('tr');for(const v of [s.gstin,s.booksOnly,s.portalOnly,s.reviewRows,format(s.booksOnlyPositiveTaxPaise),format(s.booksOnlyNegativeTaxPaise)])cell(tr,v);$('suppliers').append(tr)}
 $('suggestions').textContent=JSON.stringify(out.proposals.slice(0,100),null,2);
 $('message').textContent='Reconciliation complete. Supplier view shows up to 1,000 suppliers; suggestions show up to 100 groups. Audit JSON contains all results.';
 $('special').textContent=JSON.stringify(special.slice(0,100),null,2);$('exposure').textContent=JSON.stringify(assessment.sums,null,2);$('audit').textContent=JSON.stringify(out.audit??[],null,2);$('xlsxExport').disabled=false;
 renderPage();
}
function reset(){generation++;current=null;special=[];effective=null;imsSnapshot=[];$('xlsxExport').disabled=true;$('special').textContent='';$('exposure').textContent='';$('audit').textContent='';$('output').hidden=true;$('export').disabled=true;$('summary').replaceChildren();$('filter').replaceChildren();$('rows').replaceChildren();$('suppliers').replaceChildren();$('suggestions').textContent='';$('totals').textContent='';$('page').textContent='';$('message').textContent=''}
function run(a,b){const ids=new Set([...a,...b].map(x=>typeof x?.recipient==='string'?x.recipient.trim().toUpperCase():''));if(ids.size>1)throw Error('Use one recipient GSTIN per reconciliation; check both files.');const options={moneyTolerancePaise:Number($('money').value),daysTolerance:Number($('days').value)};const matched=specialMatch(a,special,options);special=matched.ledger;let state=reconcile(matched.domestic,b,options);state.specialCounts=matched.counts;if(effective){state.effectiveHistory=effective.history;state.unresolvedAmendments=effective.held;state.originalPortalRecords=effective.originalRecords;state.effectiveWarning=effective.warning;for(const r of state.results)if(r.status==='exact'&&r.portal.some(x=>x.raw?.amendmentReview))r.status='amended_match_review';}state=reviewRestrictions(state,effective?.held??[],imsSnapshot);render(state)}
async function read(file,side){if(!file)throw Error('Select both input files');if(file.size>20*1024*1024)throw Error('Preview file limit: 20 MB');if(file.name.toLowerCase().endsWith('.xlsx')){const buf=await file.arrayBuffer();if(side==='portal'&&$('portalFormat').value==='portal'){if($('portal').files.length!==1)throw Error('Import one raw portal Excel statement per run; use JSON for multiple periods.');const result=await portalWorkbook(buf,$('recipient').value,$('period').value);const imported=separatePortal(result.payload,importPortal2B);return {rows:imported.records,recipient:imported.recipient,period:imported.period,review:imported.review,skipped:result.skipped};}return {rows:await readWorkbook(buf,file.name)}};const s=await file.text();let rows=file.name.toLowerCase().endsWith('.json')?JSON.parse(s):parseCsv(s);if(side==='portal'&&!Array.isArray(rows)){const imported=separatePortal(rows,importPortal2B);rows=imported.records;return {rows,recipient:imported.recipient,period:imported.period,review:imported.review};}if(!Array.isArray(rows)||rows.length>50000)throw Error('Expected an array of up to 50,000 normalized rows');return {rows}}
$('run').onclick=async()=>{reset();const id=generation;try{const a=await read($('books').files[0],'books');const files=[...$('portal').files];if(!files.length)throw Error('Select GSTR-2B files');const parts=[];for(const file of files)parts.push(await read(file,'portal'));const periods=parts.map(p=>p.period).filter(Boolean);if(new Set(periods).size!==periods.length)throw Error('Multiple statements for same return period');const recipients=new Set(parts.map(p=>p.recipient).filter(Boolean));if(recipients.size>1)throw Error('Mixed portal recipient GSTIN');const b={rows:parts.flatMap(p=>p.rows),recipient:[...recipients][0],period:periods.join(', ')};const ledger=amendmentDeltas(amendmentHistory(b.rows,parts.flatMap(p=>p.review??[])));if(a.rows.length>50000||b.rows.length>50000)throw Error('Preview limit: 50,000 rows per input');if(b.recipient&&a.rows.some(x=>typeof x?.recipient!=='string'||x.recipient.trim().toUpperCase()!==b.recipient))throw Error('Purchase register recipient does not match portal statement');const imsFile=$('imsFile').files[0];let ims=[];if(imsFile){if(imsFile.size>20*1024*1024)throw Error('IMS file exceeds limit');const rec=b.recipient??a.rows[0]?.recipient??$('recipient').value;const data=imsFile.name.toLowerCase().endsWith('.xlsx')?await readIMSWorkbook(await imsFile.arrayBuffer(),rec):JSON.parse(await imsFile.text());if(!Array.isArray(data)||data.length>50000)throw Error('IMS JSON must be a normalized document array');ims=imsReview(data,a.rows,b.rows,rec);}if(id===generation){effective=effectiveDomestic(b.rows,ledger,importPortal2B);imsSnapshot=ims;special=[...specialHistory(ledger),...ims];run(a.rows,effective.records);if(effective.history.length||effective.held.length)$('message').textContent+=' Effective amendment replacements: '+effective.history.length+'; unresolved: '+effective.held.length+'.';if(b.period)$('message').textContent+=' GSTR-2B period: '+b.period+'.';const skipped=parts.flatMap(p=>p.skipped??[]);if(skipped.length)$('message').textContent+=' Ignored summary/help sheets: '+skipped.join(', ')+'.'}}catch(e){if(id===generation){reset();$('message').textContent=e.message}}};
$('demo').onclick=()=>{reset();try{run([sample(),sample({invoice:'INV-002'}),sample({invoice:'INV-003'}),sample({invoice:'INV-004'}),sample({invoice:'INV-004'})],[sample(),sample({invoice:'INV-002',cgst:'900.5'}),sample({invoice:'INV/003'}),sample({invoice:'INV-005'})])}catch(e){$('message').textContent=e.message}};
function download(name,body,type){const url=URL.createObjectURL(new Blob([body],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('template').onclick=()=>download('normalized-template.csv','recipient,supplier,type,invoice,date,taxable,igst,cgst,sgst,cess\n','text/csv');
$('export').onclick=()=>{if(current)download('reconciliation-audit.json',JSON.stringify({...current,special,exposure:exposure(current)},null,2),'application/json')};
$('clear').onclick=()=>{reset();$('books').value='';$('portal').value='';$('imsFile').value='';$('message').textContent='Session cleared.'};
$('filter').onchange=()=>{page=0;renderPage()};$('prev').onclick=()=>{page--;renderPage()};$('next').onclick=()=>{page++;renderPage()};

$('decision').onclick=()=>{if(!current)return;try{render(decide(current,{action:$('action').value,booksId:$('booksId').value.trim(),portalId:$('portalId').value.trim(),reviewer:$('reviewer').value,reason:$('reason').value}));$('message').textContent='Review recorded locally.'}catch(e){$('message').textContent=e.message}};
$('xlsxExport').onclick=async()=>{try{if(current)download('reconciliation.xlsx',await workbook(current,exposure(current),special),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}catch(e){$('message').textContent=e.message}};
$('xlsxTemplate').onclick=async()=>{try{download('purchase-template.xlsx',await workbook(null,null,null,true),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}catch(e){$('message').textContent=e.message}};
