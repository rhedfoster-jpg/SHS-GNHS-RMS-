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
 const pid=role==='Personnel'?state.me.personnelId:(pdsPid||=state.personnel[0]?.id);
 if(!pid)return '<section class="panel empty">No personnel profile yet.</section>';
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
 try{await api('/api/pds/'+section,{method:'PUT',body:JSON.stringify({personnel_id:Number(pid),data})});
  state=await api('/api/bootstrap');render();alert('Saved.');}
 catch(err){alert(err.message);}
},true);
document.addEventListener('click',e=>{const key=e.target.dataset?.pdsadd;if(!key)return;
 const s=Object.values(PDS).flat().find(x=>x.key===key), body=document.getElementById('rows-'+key);
 body.insertAdjacentHTML('beforeend',pdsRow(s,body.rows.length,{}));});
document.addEventListener('change',e=>{if(e.target.id==='pdswho'){pdsPid=Number(e.target.value);render();}});
