export function checkXlsx(buffer){
 const a=buffer instanceof ArrayBuffer?new Uint8Array(buffer):ArrayBuffer.isView(buffer)?new Uint8Array(buffer.buffer,buffer.byteOffset,buffer.byteLength):null;
 if(!a||a.length<22||a.length>20*1024*1024)throw Error("Workbook exceeds compressed size limit or is invalid");
 const v=new DataView(a.buffer,a.byteOffset,a.byteLength);let end=-1;
 for(let i=a.length-22;i>=Math.max(0,a.length-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===a.length){end=i;break}
 if(end<0)throw Error("Invalid XLSX ZIP directory");
 if(v.getUint16(end+4,true)||v.getUint16(end+6,true))throw Error("Multi-disk ZIP unsupported");
 const count=v.getUint16(end+10,true),size=v.getUint32(end+12,true),start=v.getUint32(end+16,true);
 if(count===65535||count>1500||v.getUint16(end+8,true)!==count||start+size!==end)throw Error("Unsupported ZIP directory");
 let pos=start,total=0;const names=new Set(),decode=new TextDecoder("utf-8",{fatal:true});
 for(let i=0;i<count;i++){
  if(pos+46>end||v.getUint32(pos,true)!==0x02014b50)throw Error("Invalid ZIP entry");
  const flag=v.getUint16(pos+8,true),method=v.getUint16(pos+10,true),compressed=v.getUint32(pos+20,true),plain=v.getUint32(pos+24,true),nl=v.getUint16(pos+28,true),ex=v.getUint16(pos+30,true),comment=v.getUint16(pos+32,true),offset=v.getUint32(pos+42,true);
  if(pos+46+nl+ex+comment>end||flag&1||![0,8].includes(method)||plain>64*1024*1024||compressed>20*1024*1024||offset+30>start)throw Error("Unsafe or unsupported ZIP entry");
  const name=decode.decode(a.subarray(pos+46,pos+46+nl));
  if(!name||name.startsWith("/")||name.includes("\\")||name.includes("\0")||name.split("/").some(x=>x==="..")||names.has(name)||/^(?:[A-Za-z]:)/.test(name))throw Error("Unsafe ZIP entry name");
  if(v.getUint32(offset,true)!==0x04034b50||v.getUint16(offset+8,true)!==method)throw Error("Invalid ZIP local header");
  const localNameLen=v.getUint16(offset+26,true),localExtra=v.getUint16(offset+28,true),dataStart=offset+30+localNameLen+localExtra;
  if(dataStart+compressed>start||decode.decode(a.subarray(offset+30,offset+30+localNameLen))!==name)throw Error("ZIP directory and local header disagree");
  if(plain>1024*1024&&plain>Math.max(1,compressed)*300)throw Error("Suspicious compression ratio");
  total+=plain;if(total>160*1024*1024)throw Error("Workbook exceeds decompression budget");
  if(/(?:vbaProject\.bin|externalLinks\/|embeddings\/|activeX\/)/i.test(name))throw Error("Macros, embedded objects and external links are unsupported");
  names.add(name);pos+=46+nl+ex+comment;
 }
 if(pos!==end||!names.has("[Content_Types].xml")||!names.has("xl/workbook.xml"))throw Error("Not a supported XLSX workbook");
 return {entries:count,declaredUncompressedBytes:total};
}
