const icons={
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 person:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
 people:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2M16 5a3 3 0 0 1 0 6M18 14a6 6 0 0 1 4 6"/>',
 briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18"/>',
 cap:'<path d="m2 9 10-5 10 5-10 5-10-5zm4 3v5l6 3 6-3v-5"/>',
 award:'<circle cx="12" cy="9" r="6"/><path d="m8 14-2 8 6-3 6 3-2-8"/>',
 book:'<path d="M12 6C9 3 5 3 2 4v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-3-1-7-1-10 2zm0 0v15"/>',
 chart:'<path d="M3 21h18M6 17v-5m6 5V7m6 10V3"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 10h18"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',
 file:'<path d="M6 2h9l5 5v15H6zM14 2v6h6M9 12h8m-8 4h8"/>',
 qr:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM19 14h2v4m-7 2h4m2 0h1v2"/>',
 search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
 plus:'<path d="M12 4v16M4 12h16"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
 edit:'<path d="m4 16 12-12 4 4L8 20H4zM13 7l4 4"/>',
 trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
 check:'<path d="m4 12 5 5L20 6"/>'
};
function icon(k){return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[k]||icons.file)+'</svg>';}
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state={modules:{},personnel:[],records:[],accounts:[]}, page='dashboard', role='Administrator', query='', selectedPerson='', previewPerson='', profileId='';
function visiblePeople(){return role==='Personnel'?state.personnel.filter(p=>p.id===Number(previewPerson)):state.personnel;}
function visibleRecords(){return role==='Personnel'?state.records.filter(r=>r.personnel_id===Number(previewPerson)):state.records;}
async function api(url,method='GET',data){const r=await fetch(url,{method,headers:{'Content-Type':'application/json','X-CSRF':state.me?.csrf||''},body:data?JSON.stringify(data):undefined});if(r.status===401)location.href='/login';const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j;}
async function refresh(){state=await api('/api/bootstrap');role=state.me.role==='admin'?'Administrator':'Personnel';previewPerson=String(state.me.personnelId||'');render();}
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');setTimeout(()=>$('#toast').classList.remove('show'),2800);}
function nav(label,key,ico){if(role==='Personnel'&&(key==='leave'||key==='directory'))return '';if(key==='leave')return '';return '<button class="navitem '+(page===key?'active':'')+'" data-page="'+key+'">'+icon(ico)+'<span>'+label+(role==='Administrator'&&pending(key).length&&NOTIFY.includes(key)?' <b class="badge">'+pending(key).length+'</b>':'')+'</span></button>';}
function sidebar(){
 $('#sidebar').innerHTML='<div class="brand"><div class="seal"><svg viewBox="0 0 40 40" fill="none"><path d="M5 13 20 6l15 7-15 7z" fill="currentColor"/><path d="M11 19v8l9 5 9-5v-8l-9 5z" fill="currentColor"/></svg></div><div><strong>SHS Department</strong><small>Personnel Records</small></div></div><div class="navlabel">WORKSPACE</div>'+nav('Dashboard','dashboard','grid')+nav('Personnel directory','directory','people')+nav('Personnel profile','profile','person')+(role==='Administrator'?nav('Reports','reports','chart'):'')+(role==='Administrator'?'<a class="navitem" href="/accounts" style="text-decoration:none">'+icon('people')+'<span>Accounts</span></a><a class="navitem" href="/audit" style="text-decoration:none">'+icon('file')+'<span>Audit log</span></a>':'')+'<div class="navlabel">RECORDS MODULES</div>'+Object.entries(state.modules).map(([k,v])=>nav(v.name,k,v.icon)).join('')+'<div class="sidefoot"><span class="dot"></span> SHS Records workspace</div>';
}
function header(title,sub){return '<header class="top"><div><div class="eyebrow">SHS DEPARTMENT / RECORDS WORKSPACE</div><h1>'+title+'</h1><p>'+sub+'</p></div><div class="viewcontrols"><strong>'+esc(state.me.name)+'</strong>'+'<form method="post" action="/logout"><input type="hidden" name="csrf" value="'+esc(state.me.csrf)+'"><button class="secondary">Log out</button></form></div></header>';}
function art(){return '<svg class="heroart" viewBox="0 0 260 160" aria-hidden="true"><circle cx="135" cy="80" r="69" fill="#ffffff" opacity=".07"/><circle cx="135" cy="80" r="53" fill="none" stroke="#ffffff" opacity=".16"/><g transform="rotate(-9 100 75)"><rect x="46" y="25" width="100" height="113" rx="9" fill="#bce7df"/><rect x="57" y="38" width="78" height="10" rx="3" fill="#60b6a9"/><circle cx="75" cy="69" r="11" fill="#4c9e95"/><path d="M59 93a16 16 0 0 1 32 0" fill="#4c9e95"/><path d="M98 65h31m-31 9h25m-62 31h68m-68 10h48" stroke="#60b6a9" stroke-width="4" stroke-linecap="round"/></g><g transform="rotate(10 170 99)"><rect x="132" y="59" width="76" height="77" rx="8" fill="#f3fbf8"/><path d="M143 70h20v20h-20zm32 0h20v20h-20zm-32 32h20v20h-20zM175 101h9v9h-9zm13 11h8v10h-8zm-13 4h7v6h-7z" fill="#207a70"/><path d="M148 75h10v10h-10zm32 0h10v10h-10zm-32 32h10v10h-10z" fill="#f3fbf8"/></g></svg>';}
function stats(){const people=visiblePeople();return [['Personnel',people.length,'people','teal','Registered profiles'],['Active staff',people.filter(p=>p.status==='Active').length,'person','blue','Current personnel'],['Records',visibleRecords().length,'file','amber','Across all modules']].map(([l,n,i,c,d])=>'<div class="stat"><div class="staticon '+c+'">'+icon(i)+'</div><div class="statnum">'+n+'</div><strong>'+l+'</strong><small>'+d+'</small></div>').join('');}
function personTable(list){return '<div class="tablewrap"><table><thead><tr><th>Personnel</th><th>Department</th><th>Position</th><th>Status</th><th></th></tr></thead><tbody>'+list.map(p=>'<tr><td><div class="identity"><span class="avatar">'+esc(p.name.split(' ').map(x=>x[0]).slice(0,2).join(''))+'</span><div><strong>'+esc(p.name)+'</strong><small>'+esc(p.code)+'</small></div></div></td><td>'+esc(p.department)+'</td><td>'+esc(p.position)+'</td><td><span class="badge">'+esc(p.status)+'</span></td><td><button class="plain" data-person="'+p.id+'">View '+icon('arrow')+'</button></td></tr>').join('')+'</tbody></table>'+(list.length?'':'<div class="empty">No personnel found.</div>')+'</div>';}
function fileLinks(r){return (r.files||[]).map((x,i)=>'<a href="/files/'+x.id+'">v'+(i+1)+': '+esc(x.name)+'</a>').join('<br>')||'—';}
function moduleGrid(){return '<section class="panel"><div class="panelhead"><div><h2>Records modules</h2><p>Choose a module</p></div></div><div class="modulegrid">'+Object.entries(state.modules).map(([k,v])=>'<button class="modulecard" data-page="'+k+'"><span class="staticon teal">'+icon(v.icon)+'</span><span>'+esc(v.name)+'</span>'+icon('arrow')+'</button>').join('')+'</div></section>';}
function dashboard(){if(role==='Personnel')return (state.me.personnelId?'':'<section class="panel empty">Your account is not linked to a personnel profile yet. Ask the Admin to use the same email in both.</section>')+moduleGrid();return notices()+'<div class="hero"><div><div class="herokicker">PERSONNEL MANAGEMENT</div><h2>Personnel records overview</h2><p>Manage SHS staff profiles, and records in one workspace.</p></div>'+art()+'</div><div class="sectiontitle"><h2>At a glance</h2></div><div class="stats">'+stats()+'</div><section class="panel"><div class="panelhead"><div><h2>Personnel directory</h2><p>Recently registered personnel</p></div><button class="secondary" data-page="directory">View directory '+icon('arrow')+'</button></div>'+personTable(visiblePeople().slice(-5).reverse())+'</section><section class="panel"><div class="panelhead"><div><h2>Records modules</h2><p>Browse personnel record categories</p></div></div><div class="modulegrid">'+Object.entries(state.modules).map(([k,v])=>'<button class="modulecard" data-page="'+k+'"><span class="staticon teal">'+icon(v.icon)+'</span><span>'+esc(v.name)+'</span>'+icon('arrow')+'</button>').join('')+'</div></section>';}
function render(){
 sidebar();let content='';
 if(page==='profile')content=profilePage();
 else if(page==='reports')content=reportsPage();
 else if(PDS[page])content=pdsPage(page);
 else if(state.modules[page] && page!=='personal')content=modulePage();
 else if(page==='dashboard')content=header('Dashboard','Senior High School personnel information and records')+dashboard();
 else if(page==='directory'){
 const list=visiblePeople().filter(p=>Object.values(p).join(' ').toLowerCase().includes(query.toLowerCase()));
 content=header('Personnel directory','Browse and maintain personnel profiles')+'<section class="panel"><div class="panelhead"><div><h2>Personnel profiles</h2><p>'+list.length+' profiles</p></div>'+(role==='Administrator'?'<button class="primary" data-action="addperson">'+icon('plus')+' Add personnel</button>':'')+'</div><div class="filters"><label class="search">'+icon('search')+'<input id="search" placeholder="Search name, code or department" value="'+esc(query)+'"></label></div>'+personTable(list)+'</section>';
 } else if(page==='accounts'){
 content=header('QR accounts','Personnel identifiers and printable QR cards')+'<section class="panel"><div class="panelhead"><div><h2>Generated accounts</h2><p>Identifiers are generated when a personnel profile is added.</p></div><div class="rowactions"><button class="secondary" data-bulk-cards>Print bulk cards</button><button class="primary" data-action="addperson">'+icon('plus')+' Add personnel</button></div></div><div class="accountgrid">'+state.accounts.map(a=>'<button class="accountcard" data-qr="'+a.id+'">'+qrSvg(a.code)+'<strong>'+esc(a.name||'Administrator')+'</strong><small>'+esc(a.code)+'</small><span>View QR card</span></button>').join('')+'</div></section>';
 } else if(state.modules[page]){
 const m=state.modules[page], records=visibleRecords().filter(r=>r.module===page&&(!selectedPerson||r.personnel_id===Number(selectedPerson)));
 content=header(m.name,'Manage '+m.name.toLowerCase()+' for SHS personnel')+'<section class="panel"><div class="panelhead"><div><h2>'+esc(m.name)+'</h2><p>'+ (page==='personal'?visiblePeople().length:records.length)+' entries</p></div>'+(page!=='personal'&&role==='Administrator'?'<button class="primary" data-action="addrecord">'+icon('plus')+' Add record</button>':'')+'</div>'+(page==='personal'?personTable(visiblePeople()):'<div class="filters"><label>Personnel <select id="personfilter"><option value="">All personnel</option>'+visiblePeople().map(p=>'<option value="'+p.id+'" '+(selectedPerson==p.id?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label></div><div class="tablewrap"><table><thead><tr><th>Personnel</th>'+m.fields.map(f=>'<th>'+esc(f[1])+'</th>').join('')+'<th></th></tr></thead><tbody>'+records.map(r=>'<tr><td>'+esc(state.personnel.find(p=>p.id===r.personnel_id)?.name)+'</td>'+m.fields.map(f=>'<td>'+esc(r.data[f[0]])+'</td>').join('')+'<td>'+(role==='Administrator'?'<button class="plain" data-edit="'+r.id+'">Edit</button>':'')+'</td></tr>').join('')+'</tbody></table>'+(records.length?'':'<div class="empty">No records yet.</div>')+'</div>')+'</section>';
 }
 $('#main').innerHTML=content;$('#main').scrollTop=0;
}
function modal(title,body){const o=$('#overlay');o.innerHTML='<div class="dialog" role="dialog" aria-modal="true"><div class="dialoghead"><h2>'+esc(title)+'</h2><button class="close" data-action="close" aria-label="Close">×</button></div>'+body+'</div>';o.hidden=false;}
function closeModal(){$('#overlay').hidden=true;}
function input(k,label,val='',type='text',required=false){return '<label class="field">'+esc(label)+'<input name="'+k+'" type="'+type+'" '+(type==='number'?'step="any" min="0"':'')+' value="'+esc(val)+'" '+(required?'required':'')+'></label>';}
function personForm(p={}){modal(p.id?'Edit personnel':'Add personnel','<form id="personform" data-id="'+(p.id||'')+'"><div class="formgrid">'+input('name','Full name',p.name,'text',true)+input('email','Email',p.email,'email')+input('phone','Phone',p.phone)+input('address','Address',p.address)+input('position','Position',p.position)+input('department','Department',p.department||'SHS')+'<label class="field">Status<select name="status">'+['Active','Inactive','On leave'].map(s=>'<option '+(s===(p.status||'Active')?'selected':'')+'>'+s+'</option>').join('')+'</select></label></div><div class="actions"><button class="secondary" type="button" data-action="close">Cancel</button><button class="primary">Save profile</button></div></form>');}
function recordForm(r={}){const m=state.modules[page];modal(r.id?'Edit record':'Add '+m.name,'<form id="recordform" data-id="'+(r.id||'')+'"><div class="formgrid"><label class="field">Personnel<select name="personnel_id" required><option value="">Select personnel</option>'+visiblePeople().map(p=>'<option value="'+p.id+'" '+(p.id===r.personnel_id?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label>'+m.fields.map(([k,l,t])=>input(k,l,r.data?.[k],t||'text')).join('')+(m.workflow?'<label class="field">Attachment (PDF, Word, Excel, JPG, PNG; up to 10 MB)<input type="file" name="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png" '+(!r.id||role==='Personnel'?'required':'')+'></label>':'')+'</div><div class="actions">'+(r.id?'<button type="button" class="danger" data-delete-record="'+r.id+'">Delete</button>':'')+'<button type="button" class="secondary" data-action="close">Cancel</button><button class="primary">Save record</button></div></form>');}
function profile(id){const p=state.personnel.find(x=>x.id===id);if(!p)return;modal(p.name,'<div class="profileqr">'+qrSvg(p.code)+'<div><strong>'+esc(p.code)+'</strong><p>'+esc(p.position)+' · '+esc(p.department)+'</p><span class="badge">'+esc(p.status)+'</span></div></div><dl>'+[['Email',p.email],['Phone',p.phone],['Address',p.address]].map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v||'—')+'</dd>').join('')+'</dl><div class="actions"><button class="secondary" data-print>Print QR card</button>'+(role==='Administrator'?'<button class="danger" data-delete-person="'+p.id+'">Delete</button><button class="primary" data-edit-person="'+p.id+'">Edit profile</button>':'')+'</div>');}
function qrCard(id){const a=state.accounts.find(x=>x.id===id);if(a)modal('QR identification card','<div class="profileqr">'+qrSvg(a.code)+'<div><strong>'+esc(a.name||'Administrator')+'</strong><p>'+esc(a.role)+'</p><small>'+esc(a.code)+'</small></div></div><div class="actions"><button class="primary" data-print>Print QR card</button></div>');}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 try{
 if(d.page){page=d.page;query='';selectedPerson='';closeModal();render();}
 else if(d.action==='close')closeModal();
 else if(d.action==='addperson')personForm();
 else if(d.action==='addrecord')recordForm(role==='Personnel'?{personnel_id:Number(previewPerson)}:{});
 else if(d.person){profileId=d.person;page='profile';closeModal();render();}
 else if(d.editPerson)personForm(state.personnel.find(p=>p.id===Number(d.editPerson)));
 else if(d.decision){decisionForm(Number(d.decision),d.result);}
 else if(d.edit)recordForm(state.records.find(r=>r.id===Number(d.edit)));
 else if(d.qr)qrCard(Number(d.qr));
 else if('print' in d)window.print();
 else if(d.deletePerson){modal('Delete personnel?', '<p>This permanently deletes the profile and its associated records and QR account.</p><div class="actions"><button class="secondary" data-action="close">Cancel</button><button class="danger" data-confirm-person="'+d.deletePerson+'">Delete profile</button></div>');}
 else if(d.confirmPerson){await api('/api/personnel/'+d.confirmPerson,'DELETE');closeModal();await refresh();toast('Profile deleted');}
 else if(d.deleteRecord){modal('Delete record?','<p>This permanently removes the selected record.</p><div class="actions"><button class="secondary" data-action="close">Cancel</button><button class="danger" data-confirm-delete="'+d.deleteRecord+'">Delete record</button></div>');}
 else if(d.confirmDelete){await api('/api/records/'+d.confirmDelete,'DELETE');closeModal();await refresh();toast('Record deleted');}
 }catch(err){toast(err.message);}
});
document.addEventListener('change',e=>{if(e.target.id==='role'){role=e.target.value;profileId='';previewPerson=previewPerson||String(state.personnel[0]?.id||'');selectedPerson='';page='dashboard';closeModal();render();}if(e.target.id==='personfilter'){selectedPerson=e.target.value;render();}if(e.target.id==='previewperson'){previewPerson=e.target.value;selectedPerson='';render();}});
document.addEventListener('input',e=>{if(e.target.id==='search'){query=e.target.value;const pos=e.target.selectionStart;render();const el=$('#search');el.focus();el.setSelectionRange(pos,pos);}});
document.addEventListener('submit',async e=>{if(e.target.getAttribute('action')==='/logout')return;e.preventDefault();const f=e.target, obj=Object.fromEntries(new FormData(f));try{
 if(f.id==='personform'){await api('/api/personnel'+(f.dataset.id?'/'+f.dataset.id:''),f.dataset.id?'PUT':'POST',obj);}
 else if(f.id==='decisionform'){await api('/api/records/'+f.dataset.id+'/decision','POST',obj);}
 else if(f.id==='recordform'){const up=obj.file;delete obj.file;let file;
 if(up&&up.size){if(up.size>10485760)throw Error('File is larger than 10 MB.');file={name:up.name,b64:await new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(fr.result.split(',')[1]);fr.onerror=no;fr.readAsDataURL(up);})};}
 await api('/api/records'+(f.dataset.id?'/'+f.dataset.id:''),f.dataset.id?'PUT':'POST',{module:page,personnel_id:obj.personnel_id,data:obj,file});}
 else return;
 closeModal();await refresh();toast('Saved successfully');
 }catch(err){toast(err.message);}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal();});
refresh().catch(e=>{$('#main').textContent='Unable to load records. Please reload the page.';});

let idle;for(const ev of ['click','keydown','load'])addEventListener(ev,()=>{clearTimeout(idle);idle=setTimeout(()=>location.href='/login',901000);});

if(location.hash){page=location.hash.slice(1);history.replaceState(null,'','/');}
