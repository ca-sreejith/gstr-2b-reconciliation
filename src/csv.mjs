export function parseCsv(text){
  const input=text.replace(/^\uFEFF/,"");
  const rows=[];let row=[],field="",quoted=false,closed=false;
  const push=()=>{row.push(field);field="";closed=false};
  const finish=()=>{push();if(row.some(v=>v!==""))rows.push(row);row=[]};
  for(let i=0;i<input.length;i++){
    const c=input[i];
    if(quoted){if(c==='"'){if(input[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=c;continue}
    if(c===","){push();continue}
    if(c==="\r"||c==="\n"){if(c==="\r"&&input[i+1]==="\n")i++;finish();continue}
    if(closed)throw Error("Unexpected characters after quoted field");
    if(c==='"'){if(field!=="")throw Error("Unexpected quote");quoted=true;continue}
    field+=c;
  }
  if(quoted)throw Error("Unclosed CSV quote");
  if(row.length||field||closed)finish();
  if(!rows.length)throw Error("Empty CSV");
  const headers=rows.shift().map(s=>s.trim());
  if(headers.some(h=>!h)||new Set(headers).size!==headers.length)throw Error("Blank or duplicate header");
  const required=["recipient","supplier","type","invoice","date","taxable","igst","cgst","sgst","cess"];
  for(const h of required)if(!headers.includes(h))throw Error("Missing column: "+h);
  return rows.map((r,i)=>{if(r.length!==headers.length)throw Error("Wrong column count in data row "+(i+1));return Object.fromEntries(headers.map((h,j)=>[h,r[j]]))});
}
