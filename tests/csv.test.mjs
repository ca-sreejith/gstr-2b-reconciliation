import {parseCsv} from '../src/csv.mjs';
import assert from 'node:assert/strict';
const h="recipient,supplier,type,invoice,date,taxable,igst,cgst,sgst,cess",r="32AAAAA0000A1Z1,32BBBBB0000B1Z2,INV,001,2026-11-01,\"1,25,000\",0,11250,11250,0";
assert.equal(parseCsv(h+'\r\n'+r)[0].taxable,'1,25,000');
assert.equal(parseCsv('\uFEFF'+h+'\n'+r)[0].invoice,'001');
assert.equal(parseCsv(h+'\n'+r+'\n\n').length,1);
for(const bad of [h+'\n'+r+',"x"',h+'\n'+r.slice(0,-1)+'"x',h+'\n"oops',h+',cess\n'+r+',0'])assert.throws(()=>parseCsv(bad));
console.log('7 CSV assertions passed');
