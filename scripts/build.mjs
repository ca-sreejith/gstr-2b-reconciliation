import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('vendor',{recursive:true});
await copyFile('node_modules/exceljs/dist/exceljs.min.js','vendor/exceljs.min.js');
await copyFile('node_modules/exceljs/LICENSE','vendor/EXCELJS-LICENSE');
