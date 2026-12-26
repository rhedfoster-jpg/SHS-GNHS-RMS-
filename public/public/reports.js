function reportRows(){
 const module=$('#reportmodule').value, person=Number($('#reportperson').value)||0;
 const people=state.personnel.filter(p=>!person||p.id===person);
 const rows=[['Module','Personnel','Identifier','Field','Value']];
 if(module==='all'||module==='personnel')for(const p of people){
 for(const [label,key] of [['Full name','name'],['Email','email'],['Phone','phone'],['Address','address'],['Position','position'],['Department','department'],['Status','status']])
 rows.push(['Personnel',p.name,p.code,label,p[key]||'']);
 }
 if(module!=='personnel')for(const r of state.records){
 if((module!=='all'&&r.module!==module)||person&&r.personnel_id!==person)continue;
 const p=people.find(x=>x.id===r.personnel_id), m=state.modules[r.module];if(!p||!m)continue;
 for(const [key,label] of [...m.fields,...(m.workflow?[['status','Status']]:[])])
 rows.push([m.name,p.name,p.code,label,r.data[key]||'']);
 }
 return rows;
}
function downloadBlob(blob,name){
 const url=URL.createObjectURL(blob), a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function makePdf(rows){
 const ascii=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\x20-\x7e]/g,'?');
 const lines=['SHS Department - Personnel Records Report','Generated '+new Date().toISOString().slice(0,10),''];
 for(const row of rows.slice(1)){
 const s=ascii(row.join(' | '));for(let i=0;i<s.length;i+=95)lines.push(s.slice(i,i+95));
 }
 const pages=[];for(let i=0;i<lines.length;i+=48)pages.push(lines.slice(i,i+48));
 const objects=['','<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
 const refs=[];
 pages.forEach((page,i)=>{
 const id=4+i*2;refs.push(id+' 0 R');
 const stream='BT /F1 10 Tf 40 800 Td 15 TL '+page.map(s=>'('+s.replace(/([\\()])/g,'\\$1')+') Tj T*').join('\n')+' ET';
 objects[id]='<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 3 0 R >> >> /Contents '+(id+1)+' 0 R >>';
 objects[id+1]='<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream';
 });
 objects[2]='<< /Type /Pages /Kids ['+refs.join(' ')+'] /Count '+pages.length+' >>';
 let out='%PDF-1.4\n', offsets=[0];
 for(let i=1;i<objects.length;i++){offsets.push(out.length);out+=i+' 0 obj\n'+objects[i]+'\nendobj\n';}
 const start=out.length;out+='xref\n0 '+objects.length+'\n0000000000 65535 f \n';
 for(const n of offsets.slice(1))out+=String(n).padStart(10,'0')+' 00000 n \n';
 out+='trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF';
 return new Blob([out],{type:'application/pdf'});
}
function xml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'');}
function zipFiles(files){
 const enc=new TextEncoder(), chunks=[], central=[];let offset=0, centralSize=0;
 const crc=b=>{let c=0xffffffff;for(const v of b){c^=v;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
 const header=(size)=>{const b=new Uint8Array(size);return [b,new DataView(b.buffer)];};
 for(const [name,content] of Object.entries(files)){
 const n=enc.encode(name), b=enc.encode(content), sum=crc(b);
 const [l,lv]=header(30);lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint32(14,sum,true);lv.setUint32(18,b.length,true);lv.setUint32(22,b.length,true);lv.setUint16(26,n.length,true);
 const [c,cv]=header(46);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint32(16,sum,true);cv.setUint32(20,b.length,true);cv.setUint32(24,b.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,offset,true);
 chunks.push(l,n,b);central.push(c,n);offset+=l.length+n.length+b.length;centralSize+=c.length+n.length;
 }
 const [end,ev]=header(22),count=Object.keys(files).length;ev.setUint32(0,0x06054b50,true);ev.setUint16(8,count,true);ev.setUint16(10,count,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);
 return new Blob([...chunks,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function makeExcel(rows){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const rel='http://schemas.openxmlformats.org/package/2006/relationships';
 const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const sheet='<worksheet xmlns="'+ns+'"><sheetData>'+rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>';
 return zipFiles({
 '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+office+'"><sheets><sheet name="Personnel Records" sheetId="1" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
 'xl/worksheets/sheet1.xml':sheet
 });
}
function exportReport(format){
 const rows=reportRows();downloadBlob(format==='pdf'?makePdf(rows):makeExcel(rows),'SHS-personnel-report.'+format);toast('Report generated');
}
