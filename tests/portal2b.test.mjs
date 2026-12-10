import {importPortal2B} from '../src/portal2b.mjs';
function testImport(importPortal2B){
  let checks=0;const ok=(v,l)=>{if(!v)throw Error(l);checks++};const fail=(fn,l)=>{let caught=false;try{fn()}catch{caught=true}ok(caught,l)};
  const doc=(over={})=>({inum:"0001",dt:"05-11-2026",txval:1000,igst:0,cgst:90,sgst:90,cess:0,rev:"N",itcavl:"Y",...over});
  const wrap=(sections)=>({data:{gstin:"32AAAAA0000A1Z1",rtnprd:"112026",docdata:sections}});
  const b2b=(...inv)=>[{ctin:"32BBBBB0000B1Z2",inv}];
  const a=importPortal2B(wrap({b2b:b2b(doc())}));
  ok(a.records.length===1,"row count");ok(a.records[0].invoice==="0001","leading zero");ok(a.records[0].date==="2026-11-05","date");ok(a.records[0].cgst==="90.00","tax");ok(a.records[0].portalITC==="Y","itc");ok(a.records[0].rcm==="N","rcm");ok(a.records[0].source.path==="b2b[0].inv[0]","lineage");
  const note={ntnum:"C1",typ:"C",dt:"05-11-2026",txval:100,igst:0,cgst:9,sgst:9,cess:0};
  ok(importPortal2B(wrap({cdnr:[{ctin:"32BBBBB0000B1Z2",nt:[note]}]})).records[0].cgst==="-9.00","credit note");
  ok(importPortal2B(wrap({cdnr:[{ctin:"32BBBBB0000B1Z2",nt:[{...note,typ:"D"}]}]})).records[0].cgst==="9.00","debit note");
  const detail={inum:"I1",dt:"05-11-2026",items:[{txval:100,igst:0,cgst:9,sgst:9,cess:0},{txval:200,igst:0,cgst:18,sgst:18,cess:0}]};
  ok(importPortal2B(wrap({b2b:b2b(detail)})).records[0].taxable==="300.00","item sum");
  ok(importPortal2B(wrap({b2b:b2b({...detail,items:[{txval:100,iamt:0,camt:9,samt:9,csamt:0}]})})).records[0].cgst==="9.00","alternate amount fields");
  ok(importPortal2B(wrap({b2b:[],b2ba:[],isd:[]})).records.length===0,"empty sections");
  fail(()=>importPortal2B(wrap({b2b:b2b(doc()),b2ba:[{}]})),"amendment gate");
  fail(()=>importPortal2B(wrap({impg:[{}]})),"import gate");
  fail(()=>importPortal2B(wrap({unknown:{}})),"unknown gate");
  fail(()=>importPortal2B(wrap({b2b:b2b(doc({cgst:"bad"}))})),"bad money");
  fail(()=>importPortal2B(wrap({b2b:b2b(doc({cgst:undefined}))})),"missing money");
  fail(()=>importPortal2B(wrap({b2b:b2b(doc({dt:"30-02-2026"}))})),"bad date");
  fail(()=>importPortal2B(wrap({b2b:b2b(doc({items:detail.items}))})),"conflicting totals");
  fail(()=>importPortal2B(wrap({b2b:b2b(doc({cgst:-90}))})),"bad sign");
  fail(()=>importPortal2B(wrap({cdnr:[{ctin:"32BBBBB0000B1Z2",nt:[{...note,typ:"X"}]}]})),"unknown note");
  fail(()=>importPortal2B({data:{gstin:"32AAAAA0000A1Z1",rtnprd:"132026",docdata:{}}}),"invalid period");
  return checks;
}
console.log(`${testImport(importPortal2B)} portal import assertions passed`);
