import {test,expect} from '@playwright/test';
test('demo, manual approval, audit and workbook downloads',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');
 await page.locator('#demo').click();
 await expect(page.locator('#output')).toBeVisible();
 await expect(page.locator('#rows')).toContainText('exact');
 const proposals=JSON.parse(await page.locator('#suggestions').innerText());
 const p=proposals.find(x=>x.candidates.some(c=>c.invoice==='INV/003'));
 await page.locator('#booksId').fill(p.booksId);
 await page.locator('#portalId').fill(p.candidates.find(c=>c.invoice==='INV/003').portalId);
 await page.locator('#reviewer').fill('Browser QA');
 await page.locator('#reason').fill('Confirmed source');
 await page.locator('#decision').click();
 await expect(page.locator('#audit')).toContainText('Browser QA');
 await expect(page.locator('#rows')).toContainText('manual_match');
 const d=page.waitForEvent('download');await page.locator('#xlsxExport').click();expect((await d).suggestedFilename()).toBe('reconciliation.xlsx');
 const j=page.waitForEvent('download');await page.locator('#export').click();expect((await j).suggestedFilename()).toBe('reconciliation-audit.json');
 await page.locator('#clear').click();await expect(page.locator('#output')).toBeHidden();expect(errors).toEqual([]);
});
test('mobile normalized CSV file import and template download',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 const header='recipient,supplier,type,invoice,date,taxable,igst,cgst,sgst,cess\n';
 const row='32AAAAA0000A1Z1,32BBBBB0000B1Z2,INV,001,2026-11-01,100,0,9,9,0\n';
 for(const id of ['books','portal'])await page.locator('#'+id).setInputFiles({name:id+'.csv',mimeType:'text/csv',buffer:Buffer.from(header+row)});
 await page.locator('#run').click();await expect(page.locator('#rows')).toContainText('exact');
 const d=page.waitForEvent('download');await page.locator('#xlsxTemplate').click();expect((await d).suggestedFilename()).toBe('purchase-template.xlsx');
});

test('real XLSX bytes, portal JSON, IMS pending and exported workbook',async({page})=>{
 const {default:ExcelJS}=await import('exceljs');
 const rec='32AAAAA0000A1Z1',sup='32BBBBB0000B1Z2';
 const w=new ExcelJS.Workbook(),s=w.addWorksheet('Register');
 s.addRow(['recipient','supplier','type','invoice','date','taxable','igst','cgst','sgst','cess']);
 s.addRow([rec,sup,'INV','I-001','2026-11-01',100,0,9,9,0]);
 const portal={data:{gstin:rec,rtnprd:'112026',docdata:{b2b:[{ctin:sup,inv:[{inum:'I-001',dt:'01-11-2026',txval:100,igst:0,cgst:9,sgst:9,cess:0,itcavl:'Y'}]}]}}};
 const ims=[{recipient:rec,supplier:sup,type:'INV',invoice:'I-001',date:'2026-11-01',action:'Pending'}];
 await page.goto('/');
 await page.locator('#books').setInputFiles({name:'register.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(await w.xlsx.writeBuffer())});
 await page.locator('#portal').setInputFiles({name:'2b.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(portal))});
 await page.locator('#imsFile').setInputFiles({name:'ims.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(ims))});
 await page.locator('#run').click();
 await expect(page.locator('#rows')).toContainText('restricted_match_review');
 await expect(page.locator('#special')).toContainText('PENDING');
 const dl=page.waitForEvent('download');await page.locator('#xlsxExport').click();const result=await dl;
 const report=new ExcelJS.Workbook();await report.xlsx.readFile(await result.path());
 expect(report.getWorksheet('Reconciliation').rowCount).toBe(3);
 expect(report.getWorksheet('Special records').rowCount).toBe(2);
});
