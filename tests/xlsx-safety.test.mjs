import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {checkXlsx} from '../src/xlsx-safety.mjs';
const w=new ExcelJS.Workbook();w.addWorksheet('Test').addRow(['Test']);
const bytes=Buffer.from(await w.xlsx.writeBuffer());
assert.ok(checkXlsx(bytes).entries>0);
assert.throws(()=>checkXlsx(new Uint8Array(5)));
assert.throws(()=>checkXlsx(Buffer.from('Not a workbook')));
assert.throws(()=>checkXlsx(bytes.subarray(0,bytes.length-1)));
const changed=Buffer.from(bytes);for(let i=0;i<changed.length-46;i++){if(changed.readUInt32LE(i)===0x02014b50){changed.writeUInt32LE(0xffffffff,i+24);break}}
assert.throws(()=>checkXlsx(changed));
console.log('5 workbook safety assertions passed');
