// Personal Data Sheet forms. Field format: key|Label|type (select options separated by /)
const addr=p=>[['House','House/Block/Lot No.'],['Street','Street'],['Village','Subdivision/Village'],['Barangay','Barangay'],['City','City/Municipality'],['Province','Province'],['Zip','ZIP code']].map(([k,l])=>p+k+'|'+(p==='res'?'Residential: ':'Permanent: ')+l);
const person=(p,l)=>[p+'Surname|'+l+' surname',p+'First|'+l+' first name',p+'Ext|Name extension (Jr., Sr.)',p+'Middle|'+l+' middle name'];
const PDS={
 personal:[{title:'I. Personal information',f:['surname|Surname','first|First name','ext|Name extension (Jr., Sr.)','middle|Middle name','dob|Date of birth|date','pob|Place of birth','sex|Sex|/Male/Female','civil|Civil status|/Single/Married/Widowed/Separated/Other','height|Height (m)','weight|Weight (kg)','blood|Blood type','gsis|GSIS ID no.','pagibig|Pag-IBIG ID no.','philhealth|PhilHealth no.','sss|SSS no.','tin|TIN no.','empno|Agency employee no.','citizenship|Citizenship|/Filipino/Dual citizenship','dualBy|If dual: acquired by|/Birth/Naturalization','country|If dual: country',...addr('res'),...addr('per'),'tel|Telephone no.','mobile|Mobile no.','email|E-mail address|email']},
  {title:'II. Family background',f:[...person('spouse',"Spouse’s"),'spouseJob|Occupation','spouseEmployer|Employer/business name','spouseBiz|Business address','spouseTel|Telephone no.',...person('father',"Father’s"),...person('mother',"Mother’s maiden")]},
  {title:'Children',key:'child',cols:['name|Full name','dob|Date of birth|date']}],
 employment:[{title:'V. Work experience (most recent first)',key:'work',cols:['from|From|date','to|To (date or Present)','position|Position title','agency|Department / agency / office / company','salary|Monthly salary','grade|Salary grade and step','status|Status of appointment',"gov|Gov’t service|/Yes/No"]}],
 education:[{title:'III. Educational background',key:'edu',preset:['Elementary','Secondary','Vocational / Trade course','College','Graduate studies'],cols:['level|Level','school|Name of school','course|Basic education / degree / course','from|From','to|To','units|Highest level / units earned','year|Year graduated','honors|Scholarship / honors']}],
 eligibility:[{title:'IV. Civil service eligibility',key:'elig',cols:['title|Career service / board / eligibility / license','rating|Rating','date|Date of exam / conferment|date','place|Place of exam / conferment','number|License number','validity|Date of validity|date']}],
 training:[{title:'VII. Learning and development programs attended',key:'train',cols:['title|Title of program','from|From|date','to|To|date','hours|Number of hours|number','type|Type of L&D','sponsor|Conducted / sponsored by']}]
};
let pdsPid=0;
function pdsInput(spec,name,value){const [,label,type]=spec.split('|');
 const a=' name="'+name+'" aria-label="'+label+'" style="width:100%;min-width:110px;padding:8px"';
 if(type&&type[0]==='/')return '<select'+a+'>'+type.split('/').map(o=>'<option'+(o===value?' selected':'')+'>'+o+'</option>').join('')+'</select>';
 return '<input type="'+(type||'text')+'" maxlength="300" value="'+esc(value||'')+'"'+a+'>';}
function pdsRow(s,i,d){return '<tr>'+s.cols.map(c=>{const k=c.split('|')[0],n=s.key+'.'+i+'.'+k;return '<td>'+pdsInput(c,n,d[n]??(k==='level'?s.preset?.[i]:''))+'</td>';}).join('')+'</tr>';}
function pdsPage(section){
 if(section==='documents')return formsPage();
 const pid=role==='Personnel'?state.me.personnelId:(pdsPid||=state.personnel[0]?.id);
 if(!pid)return '<section class="panel empty">No personnel profile yet.</section>';
 if(section==='service')return servicePage(pid);
 if(section==='performance')return performancePage(pid);
 const row=state.pds.find(x=>x.personnel_id===pid&&x.section===section), d=row?JSON.parse(row.data):{};
 const blocks=PDS[section].map(s=>{
  if(s.f)return '<h3>'+s.title+'</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">'+s.f.map(f=>{const [k,l]=f.split('|');return '<label>'+l+pdsInput(f,k,d[k])+'</label>';}).join('')+'</div>';
  const used=Object.keys(d).filter(k=>k.startsWith(s.key+'.')).map(k=>+k.split('.')[1]+1);
  const n=Math.max(s.preset?.length||3,...used);
  return '<h3>'+s.title+'</h3><div style="overflow-x:auto"><table><thead><tr>'+s.cols.map(c=>'<th>'+c.split('|')[1]+'</th>').join('')+'</tr></thead><tbody id="rows-'+s.key+'">'+Array.from({length:n},(_,i)=>pdsRow(s,i,d)).join('')+'</tbody></table></div><button type="button" class="secondary" data-pdsadd="'+s.key+'">Add row</button>';
 }).join('');
 const who=role==='Administrator'?'<label>Personnel <select id="pdswho">'+state.personnel.map(p=>'<option value="'+p.id+'"'+(p.id===pid?' selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label>':'';
 return '<section class="panel" style="padding:24px"><h2>'+esc(state.modules[section].name)+'</h2>'+who+'<p>'+(row?'Last saved: '+esc(row.updated_at)+' UTC':'Not saved yet. Write N/A if not applicable.')+'</p><form id="pdsform" data-section="'+section+'" data-pid="'+pid+'">'+blocks+'<p><button class="primary" '+(row?'disabled':'')+'>Save</button> <button class="primary" '+(row?'':'disabled')+'>Update</button></p></form></section>';
}
document.addEventListener('submit',async e=>{
 if(e.target.id!=='pdsform')return;
 e.preventDefault();e.stopImmediatePropagation();
 const {section,pid}=e.target.dataset, data=Object.fromEntries([...new FormData(e.target)].filter(([,v])=>v.trim()));
 // A preset level name alone does not count as an entry
 try{await api('/api/pds/'+section,'PUT',{personnel_id:Number(pid),data});
  state=await api('/api/bootstrap');render();alert('Saved.');}
 catch(err){alert(err.message);}
},true);
document.addEventListener('click',e=>{const key=e.target.dataset?.pdsadd;if(!key)return;
 const s=Object.values(PDS).flat().find(x=>x.key===key), body=document.getElementById('rows-'+key);
 body.insertAdjacentHTML('beforeend',pdsRow(s,body.rows.length,{}));});
document.addEventListener('change',e=>{if(e.target.id==='pdswho'){pdsPid=Number(e.target.value);render();}});

// Service credits: Admin enters figures per month; Personnel can only view
PDS.service=[];
let svcYear=new Date().getFullYear(), svcMonth=new Date().getMonth();
const SVC=[['sc','Service credits'],['wl','Wellness leave'],['sp','Solo parent (R.A. 8972)'],['lsc','Local service credits']];
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const monthNo=k=>{const [y,m]=k.split('.')[0].split('-');return y*12+(+m);};
function wellness(d,upTo){const t=Object.entries(d).reduce((t,[k,v])=>monthNo(k)<=upTo?t+(k.endsWith('.wl')?+v:k.endsWith('.wlu')?-v:0):t,0);return Math.round(t*1000)/1000;}
function servicePage(pid){
 const get=s=>state.pds.find(x=>x.personnel_id===pid&&x.section===s);
 const row=get('service'), d=row?JSON.parse(row.data):{}, info=get('personal')?JSON.parse(get('personal').data):{};
 const person=state.personnel.find(p=>p.id===pid), words=person.name.trim().split(/\s+/);
 const names=[info.surname||(words.length>1?words.at(-1):''),info.first||(words.length>1?words.slice(0,-1).join(' '):words[0]),info.middle||''];
 const key=svcYear+'-'+(svcMonth+1), admin=role==='Administrator';
 const sum=c=>Math.round(Object.entries(d).filter(([k])=>k.endsWith('.'+c)).reduce((t,[,v])=>t+(Number(v)||0),0)*1000)/1000;
 const table=(heads,cells)=>'<div style="overflow-x:auto"><table><thead><tr>'+heads.map(h=>'<th style="text-align:center">'+h+'</th>').join('')+'</tr></thead><tbody><tr>'+cells.map(c=>'<td style="text-align:center">'+esc(c)+'</td>').join('')+'</tr></tbody></table></div>';
 const who=admin?'<label>Personnel <select id="pdswho">'+state.personnel.map(p=>'<option value="'+p.id+'"'+(p.id===pid?' selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label>':'';
 const years=[...new Set([svcYear,new Date().getFullYear(),new Date().getFullYear()-1,...Object.keys(d).map(k=>+k.slice(0,4))])].sort((a,b)=>b-a);
 const months=MONTHS.map((m,i)=>{const has=[...SVC,['wlu']].some(([c])=>d[svcYear+'-'+(i+1)+'.'+c]);return '<button type="button" class="'+(i===svcMonth?'primary':'secondary')+'" data-month="'+i+'">'+m+(has?' •':'')+'</button>';}).join(' ');
 return '<section class="panel" style="padding:24px"><h2>Service credit balance'+(row?' as of '+esc(row.updated_at.slice(0,10)):'')+'</h2>'+who
 +table(['Last name','First name','Middle name',...SVC.map(s=>s[1])],[...names,...SVC.map(([c])=>c==='wl'?Math.max(0,wellness(d,Infinity)).toFixed(1):sum(c)||'-')])
 +'<h3>Monthly record</h3><label>Year <select id="svcyear">'+years.map(y=>'<option'+(y===svcYear?' selected':'')+'>'+y+'</option>').join('')+'</select></label><p>'+months+'</p><h3>'+MONTHS[svcMonth]+' '+svcYear+'</h3>'
 +'<p>Wellness leave</p>'+table(['Earned this month','Used this month','Remaining balance'],[d[key+'.wl']||0,d[key+'.wlu']||0,Math.max(0,wellness(d,Infinity)).toFixed(1)])
 +(admin?'<form id="svcform" data-pid="'+pid+'">'+[...SVC.slice(0,2),['wlu','Wellness leave used'],...SVC.slice(2)].map(([c,l])=>'<label>'+l+' <input type="number" step="0.001" name="'+c+'" value="'+esc(d[key+'.'+c]||'')+'" style="padding:8px;width:100px;text-align:center"></label> ').join('')+'<p><button class="primary">Save month</button></p><small>Enter a negative number for credits used.</small></form>'
 :table(SVC.map(s=>s[1]),SVC.map(([c])=>d[key+'.'+c]||'-')))+'</section>';
}
document.addEventListener('click',e=>{const m=e.target.dataset?.month;if(m===undefined||page!=='service')return;svcMonth=Number(m);render();});
document.addEventListener('change',e=>{if(e.target.id==='svcyear'){svcYear=Number(e.target.value);render();}});
document.addEventListener('submit',async e=>{
 if(e.target.id!=='svcform')return;
 e.preventDefault();e.stopImmediatePropagation();
 const pid=Number(e.target.dataset.pid), row=state.pds.find(x=>x.personnel_id===pid&&x.section==='service'), data=row?JSON.parse(row.data):{};
 for(const [c,v] of new FormData(e.target)){const k=svcYear+'-'+(svcMonth+1)+'.'+c;if(v)data[k]=v;else delete data[k];}
 if(Object.keys(data).some(k=>wellness(data,monthNo(k))<0))return alert('Not saved. Wellness leave used is more than the balance available at that month.');
 try{await api('/api/pds/service','PUT',{personnel_id:pid,data});state=await api('/api/bootstrap');render();alert('Saved.');}
 catch(err){alert(err.message);}
},true);

// Performance records: Admin enters, Personnel view by school year
PDS.performance=[];PDS.documents=[];
let perfYear='';
const PERF=[['position','Position'],['rating','Numerical rating'],['adj','Adjectival rating']];
const ADJ=['','Outstanding','Very Satisfactory','Satisfactory','Unsatisfactory','Poor'];
function performancePage(pid){
 const row=state.pds.find(x=>x.personnel_id===pid&&x.section==='performance'), d=row?JSON.parse(row.data):{}, admin=role==='Administrator';
 const now=new Date(), sy=now.getMonth()>=5?now.getFullYear():now.getFullYear()-1;
 const years=[...new Set([...Array.from({length:sy+11-2019},(_,i)=>(2019+i)+'-'+(2020+i)),...Object.keys(d).map(k=>k.split('.')[0])])].sort();
 perfYear||=sy+'-'+(sy+1);
 const val=k=>d[perfYear+'.'+k]||'', box='style="padding:8px;text-align:center"';
 const who=admin?'<label>Personnel <select id="pdswho">'+state.personnel.map(p=>'<option value="'+p.id+'"'+(p.id===pid?' selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label> ':'';
 const cell=([k])=>!admin?esc(val(k)||'-'):k==='adj'?'<select name="adj" '+box+'>'+ADJ.map(o=>'<option'+(o===val(k)?' selected':'')+'>'+o+'</option>').join('')+'</select>':'<input name="'+k+'" value="'+esc(val(k))+'" '+(k==='rating'?'type="number" step="0.001" min="0" max="5" ':'')+box+'>';
 return '<section class="panel" style="padding:24px"><h2>Individual Performance Commitment and Review Form (IPCRF)</h2>'+(admin?ipcrfImport():'')+who+'<label>School year <select id="perfyear">'+years.map(y=>'<option'+(y===perfYear?' selected':'')+'>'+y+'</option>').join('')+'</select></label><form id="perfform" data-pid="'+pid+'"><div style="overflow-x:auto"><table><thead><tr>'+['School year',...PERF.map(p=>p[1])].map(h=>'<th style="text-align:center">'+h+'</th>').join('')+'</tr></thead><tbody><tr><td style="text-align:center">'+perfYear+'</td>'+PERF.map(p=>'<td style="text-align:center">'+cell(p)+'</td>').join('')+'</tr></tbody></table></div>'+(admin?'<p><button class="primary">Save</button></p>':'')+'</form></section>';
}
function formsPage(){
 const admin=role==='Administrator';
 return '<section class="panel" style="padding:24px"><h2>Download forms</h2>'+(admin?'<form id="formsform"><input type="file" name="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png" required> <button class="primary">Upload form</button></form>':'')
 +(state.forms.length?state.forms.map(f=>'<p><a href="/forms/'+f.id+'">'+esc(f.name)+'</a>'+(admin?' <button class="danger" data-delform="'+f.id+'">Remove</button>':'')+'</p>').join(''):'<p>No forms uploaded yet.</p>')+'</section>';
}
const NOTIFY=['sf2','sf6','travel','clearance'];
const pending=m=>state.records.filter(r=>NOTIFY.includes(r.module)&&(!m||r.module===m)&&r.data.status==='Pending');
function notices(){
 const list=pending();
 return '<section class="panel" style="padding:24px"><h2>Notifications ('+list.length+')</h2>'+(list.length?list.map(r=>'<p><button class="secondary" data-page="'+r.module+'">'+esc(state.personnel.find(p=>p.id===r.personnel_id)?.name||'Personnel')+' submitted '+esc(state.modules[r.module].name)+' →</button></p>').join(''):'<p>No new submissions.</p>')+'</section>';
}
document.addEventListener('change',e=>{if(e.target.id==='perfyear'){perfYear=e.target.value;render();}});
document.addEventListener('click',async e=>{const id=e.target.dataset?.delform;if(!id||!confirm('Remove this form?'))return;
 try{await api('/api/forms/'+id,'DELETE');state=await api('/api/bootstrap');render();}catch(err){alert(err.message);}});
document.addEventListener('submit',async e=>{
 const f=e.target;if(f.id!=='perfform'&&f.id!=='formsform')return;
 e.preventDefault();e.stopImmediatePropagation();
 try{
  if(f.id==='formsform'){const up=f.elements.file.files[0];if(up.size>10485760)throw Error('File is larger than 10 MB.');
   const b64=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(up);});
   await api('/api/forms','POST',{file:{name:up.name,b64}});}
  else{const pid=Number(f.dataset.pid), row=state.pds.find(x=>x.personnel_id===pid&&x.section==='performance'), data=row?JSON.parse(row.data):{};
   for(const [k,v] of new FormData(f)){if(v)data[perfYear+'.'+k]=v;else delete data[perfYear+'.'+k];}
   await api('/api/pds/performance','PUT',{personnel_id:pid,data});}
  state=await api('/api/bootstrap');render();alert('Saved.');
 }catch(err){alert(err.message);}
},true);

// IPCRF import from CSV (Admin)
function ipcrfImport(){
 const sample='School year,Name,Position,Numerical rating,Adjectival rating\n2026-2027,Juan Peña,Teacher I,4.500,Outstanding\n';
 return '<div><h3>Import from CSV</h3><p>Columns: School year, Name, Position, Numerical rating, Adjectival rating. <a download="ipcrf-sample.csv" href="data:text/csv;charset=utf-8,%EF%BB%BF'+encodeURIComponent(sample)+'">Download sample</a></p><input type="file" id="ipcrfcsv" accept=".csv"></div><br>';
}
function csvRows(text){const rows=[[]];let cell='',q=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(q){if(c!=='"')cell+=c;else if(text[i+1]==='"'){cell+='"';i++;}else q=false;}
  else if(c==='"')q=true;else if(c===','){rows.at(-1).push(cell);cell='';}
  else if(c==='\n'){rows.at(-1).push(cell);cell='';rows.push([]);}else if(c!=='\r')cell+=c;}
 rows.at(-1).push(cell);return rows;}
document.addEventListener('change',async e=>{
 if(e.target.id!=='ipcrfcsv'||!e.target.files[0])return;
 try{
  const bytes=await e.target.files[0].arrayBuffer();let text;
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{text=new TextDecoder('windows-1252').decode(bytes);}
  const norm=s=>s.normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase(), changes=new Map(), bad=[];let count=0;
  csvRows(text).slice(1).forEach((r,i)=>{
   if(!r.join('').trim())return;
   const [year='',name='',position='',rating='',adj='']=r.map(v=>v.trim());
   const found=state.personnel.filter(p=>norm(p.name)===norm(name)), word=ADJ.find(a=>a&&norm(a)===norm(adj));
   const y=/^(\d{4})-(\d{4})$/.exec(year);
   if(found.length!==1||!y||+y[2]!==+y[1]+1||(rating&&!(+rating>=0&&+rating<=5))||(adj&&!word))return bad.push(i+2);
   const id=found[0].id;
   if(!changes.has(id)){const row=state.pds.find(x=>x.personnel_id===id&&x.section==='performance');changes.set(id,row?JSON.parse(row.data):{});}
   for(const [k,v] of [['position',position],['rating',rating],['adj',word]])if(v)changes.get(id)[year+'.'+k]=v;
   count++;
  });
  for(const [id,data] of changes)await api('/api/pds/performance','PUT',{personnel_id:id,data});
  state=await api('/api/bootstrap');render();
  alert(count+' row(s) imported.'+(bad.length?' Skipped rows (check the name, school year or rating): '+bad.join(', '):''));
 }catch(err){alert(err.message);}
});
