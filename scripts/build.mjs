import {mkdir,copyFile,writeFile,readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname,relative,resolve} from 'node:path';
import browserify from 'browserify';
import {Transform,PassThrough} from 'node:stream';
import {transformSync} from 'esbuild';
const require=createRequire(import.meta.url);
await mkdir('vendor',{recursive:true});
const files=new Set();
const b=browserify({entries:[require.resolve('exceljs/lib/exceljs.bare.js')],standalone:'ExcelJS'});
b.transform(function transpile(file){
 if(!/\.[cm]?js$/.test(file))return new PassThrough();
 let source='';return new Transform({transform(chunk,encoding,done){source+=chunk.toString();done()},flush(done){try{this.push(transformSync(source,{loader:'js',target:'es2018',format:'cjs',sourcefile:file,legalComments:'inline'}).code);done()}catch(e){done(e)}}});
},{global:true});
b.on('file',file=>files.add(file));
const bytes=await new Promise((resolve,reject)=>b.bundle((err,data)=>err?reject(err):resolve(data)));
await writeFile('vendor/exceljs.min.js',bytes);
const packages=new Map();
for(const file of files){
 let dir=dirname(file);
 while(dir!==dirname(dir)){
  try{
   const p=JSON.parse(await readFile(resolve(dir,'package.json'),'utf8'));
   if(p.name&&p.version){
    const id=p.name+'@'+p.version;
    if(!packages.has(id)){
     let licenseText='';
     for(const n of ['LICENSE','LICENSE.md','LICENSE.txt','license','license.md','COPYING','LICENCE']){try{licenseText=await readFile(resolve(dir,n),'utf8');break}catch{}}
     packages.set(id,{name:p.name,version:p.version,license:p.license??'unknown',licenseText});
    }
    break;
   }
  }catch{}
  dir=dirname(dir);
 }
}
const manifest=[...packages.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.version.localeCompare(b.version));
await writeFile('vendor/dependencies.json',JSON.stringify(manifest.map(({licenseText,...p})=>p),null,2));
await writeFile('vendor/THIRD-PARTY-NOTICES.txt',manifest.map(p=>p.name+'@'+p.version+' ('+p.license+')\n'+(p.licenseText||'See upstream package for full license.')+'\n').join('\n-----\n'));
await copyFile('node_modules/exceljs/LICENSE','vendor/EXCELJS-LICENSE');
console.log('Browser bundle generated from installed source: '+manifest.length+' package identities');
