function modulePage(){
 const m=state.modules[page], rows=visibleRecords().filter(r=>r.module===page&&(!selectedPerson||r.personnel_id===Number(selectedPerson)));
 const canSubmit=role==='Administrator'||(!!m.workflow&&!!previewPerson);
 return header(m.name,'Manage '+m.name.toLowerCase()+' and submission history')+'<section class="panel"><div class="panelhead"><div><h2>'+esc(m.name)+'</h2><p>'+rows.length+' entries</p></div>'+(canSubmit?'<button class="primary" data-action="addrecord">'+icon('plus')+' '+(m.workflow?'Upload file and submit':'Add record')+'</button>':'')+'</div><div class="filters"'+(role==='Personnel'?' hidden style="display:none"':'')+'><label>Personnel <select id="personfilter"><option value="">All personnel</option>'+visiblePeople().map(p=>'<option value="'+p.id+'" '+(selectedPerson==p.id?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label></div><div class="tablewrap"><table><thead><tr><th>Personnel</th>'+m.fields.map(f=>'<th>'+esc(f[1])+'</th>').join('')+(m.workflow?'<th>Status</th><th>Files</th>':'')+'<th>Actions</th></tr></thead><tbody>'+rows.map(r=>{
 const status=r.data.status||'Pending', editable=role==='Administrator'||(m.workflow&&status==='Returned');
 return '<tr><td>'+esc(state.personnel.find(p=>p.id===r.personnel_id)?.name)+'</td>'+m.fields.map(f=>'<td>'+esc(r.data[f[0]]||'—')+'</td>').join('')+(m.workflow?'<td><span class="badge">'+esc(status)+'</span></td><td>'+fileLinks(r)+'</td>':'')+'<td><div class="rowactions">'+(editable?'<button class="plain" data-edit="'+r.id+'">'+(status==='Returned'?'Revise':'Edit')+'</button>':'')+(m.workflow&&role==='Administrator'&&status==='Pending'?m.workflow.map(d=>'<button class="plain" data-decision="'+r.id+'" data-result="'+d+'">'+d+'</button>').join(''):'')+'</div></td></tr>';
 }).join('')+'</tbody></table>'+(rows.length?'':'<div class="empty">No submissions or records yet.</div>')+'</div></section>';
}
function decisionForm(id,result){
 const r=state.records.find(x=>x.id===id);if(!r)return;
 modal(result+' submission','<form id="decisionform" data-id="'+id+'"><p>Record a decision for '+esc(state.personnel.find(p=>p.id===r.personnel_id)?.name)+'.</p><input type="hidden" name="decision" value="'+esc(result)+'"><label class="field">Decision notes<textarea name="note" rows="3" placeholder="Required when rejecting or returning"></textarea></label><div class="actions"><button type="button" class="secondary" data-action="close">Cancel</button><button class="primary">Confirm '+esc(result.toLowerCase())+'</button></div></form>');
}
function serviceSummary(personId){
 const rows=state.records.filter(r=>r.personnel_id===personId&&r.module==='service');
 const total=rows.reduce((sum,r)=>sum+(Number(r.data.credits)||0),0);
 return '<section class="panel"><div class="panelhead"><div><h2>Service credits</h2><p>Total credits earned</p></div><strong class="credittotal">'+esc(Number(total.toFixed(4)))+'</strong></div><div class="tablewrap"><table><thead><tr><th>Service period</th><th>Date earned</th><th>Credits</th><th>Reference</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.data.period||'—')+'</td><td>'+esc(r.data.date||'—')+'</td><td>'+esc(r.data.credits||'0')+'</td><td>'+esc(r.data.reference||'—')+'</td></tr>').join('')+'</tbody></table>'+(rows.length?'':'<div class="empty">No service credits recorded.</div>')+'</div></section>';
}
function profilePage(){
 const people=visiblePeople(), p=people.find(x=>x.id===Number(profileId))||people[0];
 if(!p)return header('Personnel profile','Individual submission history')+'<section class="panel empty">No personnel profiles available.</section>';
 profileId=String(p.id);
 const records=state.records.filter(r=>r.personnel_id===p.id);
 const events=(state.activity||[]).filter(a=>a.personnel_id===p.id);
 const history=[...events.map(a=>({date:a.created_at,label:a.action,module:state.modules[a.module]?.name||'Personal Information',note:a.note})),...records.filter(r=>!events.some(a=>a.record_id===r.id&&a.action==='Submitted')).map(r=>({date:r.created_at,label:'Record created',module:state.modules[r.module]?.name||r.module,note:''}))].sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 return header('Personnel profile','Individual profile and submission history')+'<section class="panel"><div class="panelhead"><div><h2>'+esc(p.name)+'</h2><p>'+esc(p.code)+' · '+esc(p.department)+'</p></div>'+(role==='Administrator'?'<button class="primary" data-edit-person="'+p.id+'">Edit profile</button>':'')+'</div><div class="profiledetail"><div class="profileqr">'+qrSvg(p.code)+'<div><strong>'+esc(p.position)+'</strong><p>'+esc(p.status)+'</p><small>'+esc(p.code)+'</small></div></div><dl>'+[['Email',p.email],['Phone',p.phone],['Address',p.address]].map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v||'—')+'</dd>').join('')+'</dl>'+(role==='Administrator'?'<label class="field">Select personnel<select id="profilepicker">'+people.map(x=>'<option value="'+x.id+'" '+(x.id===p.id?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></label>':'')+'</div></section>'+serviceSummary(p.id)+'<section class="panel"><div class="panelhead"><div><h2>Submission history</h2><p>'+records.length+' current records</p></div></div><div class="tablewrap"><table><thead><tr><th>Date</th><th>Module</th><th>Activity</th><th>Notes</th></tr></thead><tbody>'+history.map(h=>'<tr><td>'+esc(h.date)+'</td><td>'+esc(h.module)+'</td><td>'+esc(h.label)+'</td><td>'+esc(h.note||'—')+'</td></tr>').join('')+'</tbody></table>'+(history.length?'':'<div class="empty">No activity recorded yet.</div>')+'</div></section><section class="panel"><div class="panelhead"><h2>Current submissions and records</h2></div>'+records.map(r=>'<div class="historyrow"><strong>'+esc(state.modules[r.module]?.name)+'</strong><span>'+esc(r.data.status||r.data.title||r.data.degree||r.created_at)+'</span><span>'+(r.files.length?fileLinks(r):'')+'</span></div>').join('')+'</section>';
}
function reportsPage(){
 return header('Reports','Generate printable PDF and Excel reports')+'<section class="panel"><div class="panelhead"><div><h2>Report options</h2><p>Choose a module and personnel scope.</p></div></div><div class="profiledetail"><div class="formgrid"><label class="field">Module<select id="reportmodule"><option value="all">All records</option><option value="personnel">Personnel directory</option>'+Object.entries(state.modules).filter(([k])=>k!=='personal').map(([k,v])=>'<option value="'+k+'">'+esc(v.name)+'</option>').join('')+'</select></label><label class="field">Personnel<select id="reportperson"><option value="">All personnel</option>'+state.personnel.map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join('')+'</select></label></div><div class="actions"><button class="secondary" data-report="pdf">Download PDF</button><button class="primary" data-report="xlsx">Download Excel</button></div></div></section>';
}
function bulkCards(){
 modal('Print QR account cards','<p>Select accounts to include in the printout.</p><div class="bulklist"><label><input type="checkbox" id="selectall" checked> Select all</label>'+state.accounts.map(a=>'<label><input type="checkbox" class="cardcheck" value="'+a.id+'" checked> '+esc(a.name||'Administrator')+' · '+esc(a.code)+'</label>').join('')+'</div><div class="actions"><button class="secondary" data-action="close">Cancel</button><button class="primary" data-bulkprint>Print selected cards</button></div>');
}
function printCards(){
 const ids=[...document.querySelectorAll('.cardcheck:checked')].map(x=>Number(x.value));
 if(!ids.length){toast('Select at least one account');return;}
 $('#printarea').innerHTML=state.accounts.filter(a=>ids.includes(a.id)).map(a=>'<div class="printcard"><strong>SHS Department</strong>'+qrSvg(a.code)+'<b>'+esc(a.name||'Administrator')+'</b><span>'+esc(a.role)+' · '+esc(a.code)+'</span></div>').join('');
 document.body.classList.add('bulkprinting');window.print();
}
window.addEventListener('afterprint',()=>{document.body.classList.remove('bulkprinting');$('#printarea').innerHTML='';});
document.addEventListener('change',e=>{
 if(e.target.id==='profilepicker'){profileId=e.target.value;render();}
 if(e.target.id==='selectall')document.querySelectorAll('.cardcheck').forEach(c=>c.checked=e.target.checked);
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if('bulkprint' in b.dataset)printCards();
 if(b.dataset.report)exportReport(b.dataset.report);
 if('bulkCards' in b.dataset)bulkCards();
});
