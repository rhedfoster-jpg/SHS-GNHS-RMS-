const http = require('node:http');
const {DatabaseSync} = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const modules = require('./modules');
const auth = require('./auth');
const crypto = require('node:crypto');
const uploads = process.env.UPLOADS_DIR || path.join(__dirname,'uploads');
fs.mkdirSync(uploads,{recursive:true});
// Checks the file's real content, not only its extension
function checkFile(file){
 const name=String(file?.name||'').replace(/[\\/\x00-\x1f]/g,'_').slice(-150), b=Buffer.from(String(file?.b64||''),'base64');
 const ext=path.extname(name).toLowerCase(), starts=h=>b.subarray(0,h.length/2).toString('hex')===h;
 const zip=d=>starts('504b0304')&&b.includes('[Content_Types].xml')&&b.includes(d), ole=s=>starts('d0cf11e0a1b11ae1')&&b.includes(Buffer.from(s,'utf16le'));
 const ok={'.pdf':()=>starts('255044462d'),'.png':()=>starts('89504e47'),'.jpg':()=>starts('ffd8ff'),'.jpeg':()=>starts('ffd8ff'),'.docx':()=>zip('word/'),'.xlsx':()=>zip('xl/'),'.doc':()=>ole('WordDocument'),'.xls':()=>ole('Workbook')}[ext];
 return b.length && b.length<=10485760 && ok?.() ? {name,b} : null;
}
const db = new DatabaseSync(process.env.RECORDS_DB || path.join(__dirname,'records.sqlite'));
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS personnel(id INTEGER PRIMARY KEY, code TEXT UNIQUE, name TEXT NOT NULL, email TEXT DEFAULT '', phone TEXT DEFAULT '', address TEXT DEFAULT '', position TEXT DEFAULT '', department TEXT DEFAULT 'SHS', status TEXT DEFAULT 'Active');
CREATE TABLE IF NOT EXISTS records(id INTEGER PRIMARY KEY, personnel_id INTEGER NOT NULL REFERENCES personnel(id) ON DELETE CASCADE, module TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS accounts(id INTEGER PRIMARY KEY, personnel_id INTEGER UNIQUE REFERENCES personnel(id) ON DELETE CASCADE, role TEXT NOT NULL, code TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY, personnel_id INTEGER NOT NULL REFERENCES personnel(id) ON DELETE CASCADE, record_id INTEGER, module TEXT NOT NULL, action TEXT NOT NULL, note TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);`);
function logActivity(personId,recordId,module,action,note=''){
 db.prepare('INSERT INTO activity(personnel_id,record_id,module,action,note) VALUES(?,?,?,?,?)').run(personId,recordId,module,action,note);
}
function addPerson(p) {
 const r=db.prepare('INSERT INTO personnel(name,email,phone,address,position,department,status) VALUES(?,?,?,?,?,?,?)').run(p.name,p.email||'',p.phone||'',p.address||'',p.position||'',p.department||'SHS',p.status||'Active');
 const id=Number(r.lastInsertRowid), code='SHS'+String(id).padStart(6,'0');
 db.prepare('UPDATE personnel SET code=? WHERE id=?').run(code,id);
 db.prepare('INSERT INTO accounts(personnel_id,role,code) VALUES(?,?,?)').run(id,'Personnel',code);
 return id;
}
if (!db.prepare('SELECT count(*) n FROM personnel').get().n && !db.prepare("SELECT count(*) n FROM accounts").get().n) {
 db.exec('BEGIN');
 try {
 db.prepare('INSERT INTO accounts(role,code) VALUES(?,?)').run('Administrator','SHSADMIN');
 const samples=[
 ['Maria Santos','Master Teacher I','English'],['Daniel Reyes','Teacher III','Mathematics'],['Angela Cruz','Teacher II','Science'],['Jose Mendoza','Teacher III','Humanities'],['Liza Ramos','Teacher I','English'],['Paolo Garcia','Teacher II','Technology'],['Elena Flores','Teacher III','Science'],['Noel Rivera','Teacher I','Mathematics']
 ];
 for (const [name,position,department] of samples) {
 const id=addPerson({name,position,department,email:name.toLowerCase().replace(' ','.')+'@example.edu'});
 db.prepare('INSERT INTO records(personnel_id,module,data) VALUES(?,?,?)').run(id,'employment',JSON.stringify({position,department,status:'Active',date:'2023-06-01'}));
 db.prepare('INSERT INTO records(personnel_id,module,data) VALUES(?,?,?)').run(id,'education',JSON.stringify({degree:'Master of Education',institution:'State University',year:2020}));
 }
 db.exec('COMMIT');
 } catch(e){db.exec('ROLLBACK');throw e;}
}
function send(res,status,obj){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(obj));}
async function body(req){let s='';for await(const c of req){s+=c;if(s.length>15000000) throw Error('Request too large');}req.raw=JSON.stringify(JSON.parse(s||'{}'),(k,v)=>k==='file'?undefined:v);return JSON.parse(s||'{}');}
function str(v){return String(v??'').trim().slice(0,500);}
const fields=['name','email','phone','address','position','department','status'];
const server=http.createServer(async(req,res)=>{
 try {
 const u=new URL(req.url,'http://localhost'), p=u.pathname, method=req.method;
 const s=await auth.gate(req,res);if(!s)return;
 if(method==='DELETE')res.on('finish',()=>db.exec('DELETE FROM files WHERE record_id NOT IN (SELECT id FROM records);DELETE FROM pds WHERE personnel_id NOT IN (SELECT id FROM personnel)'));
 const admin=s.me.role==='admin', own=db.prepare('SELECT id FROM personnel WHERE lower(email)=?').all(s.me.email), pid=own.length===1?own[0].id:!admin&&!own.length?addPerson({name:s.me.name,email:s.me.email}):0;
 const deny=()=>send(res,403,{error:'Not allowed.'});
 if(method!=='GET'){
  if(req.headers['x-csrf']!==s.csrf || !admin && (method==='DELETE' || !/^\/api\/(records(\/\d+)?|pds\/\w+)$/.test(p))) return deny();
  res.on('finish',()=>{if(res.statusCode<300)auth.audit(s.me.email,method+' '+p,(req.raw||'').slice(0,500));});
 }
 db.exec('CREATE TABLE IF NOT EXISTS files(id INTEGER PRIMARY KEY, record_id INTEGER NOT NULL, name TEXT, stored TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP)');
 const fm=p.match(/^\/files\/(\d+)$/);
 if(fm){
  const x=db.prepare('SELECT f.*,r.personnel_id owner FROM files f JOIN records r ON r.id=f.record_id WHERE f.id=?').get(Number(fm[1]));
  if(!x||!admin&&x.owner!==pid){res.writeHead(404);return res.end('Not found');}
  res.writeHead(200,{'Content-Type':'application/octet-stream','X-Content-Type-Options':'nosniff','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(x.name).replace(/['()*]/g,'_')});
  return fs.createReadStream(path.join(uploads,x.stored)).pipe(res);
 }
 db.exec('CREATE TABLE IF NOT EXISTS pds(personnel_id INTEGER, section TEXT, data TEXT, updated_at TEXT, PRIMARY KEY(personnel_id,section))');
 const pm=p.match(/^\/api\/pds\/(personal|employment|education|eligibility|training|service|performance)$/);
 if(pm&&method==='PUT'){
  const b=await body(req), id=Number(b.personnel_id);
  if(!admin&&(id!==pid||['service','performance'].includes(pm[1])))return deny();
  if(!db.prepare('SELECT 1 FROM personnel WHERE id=?').get(id))return send(res,400,{error:'Choose a personnel profile.'});
  const e=Object.entries(b.data||{});
  if(e.length>1500||e.some(([k,v])=>k.length>40||typeof v!=='string'||v.length>300))return send(res,400,{error:'Some entries are too long.'});
  db.prepare("INSERT OR REPLACE INTO pds VALUES(?,?,?,datetime('now'))").run(id,pm[1],JSON.stringify(b.data));
  return send(res,200,{ok:true});
 }
 db.exec('CREATE TABLE IF NOT EXISTS forms(id INTEGER PRIMARY KEY, name TEXT, stored TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP)');
 const gm=p.match(/^\/(api\/)?forms(?:\/(\d+))?$/);
 if(gm){
  if(method==='GET'&&!gm[1]&&gm[2]){
   const x=db.prepare('SELECT * FROM forms WHERE id=?').get(Number(gm[2]));
   if(!x){res.writeHead(404);return res.end('Not found');}
   res.writeHead(200,{'Content-Type':'application/octet-stream','X-Content-Type-Options':'nosniff','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(x.name).replace(/['()*]/g,'_')});
   return fs.createReadStream(path.join(uploads,x.stored)).pipe(res);
  }
  if(!admin)return deny();
  if(method==='DELETE'&&gm[2]){db.prepare('DELETE FROM forms WHERE id=?').run(Number(gm[2]));return send(res,200,{ok:true});}
  if(method==='POST'){
   const b=await body(req), up=checkFile(b.file);
   if(!up)return send(res,400,{error:'Upload a real PDF, Word, Excel, JPG or PNG file, up to 10 MB.'});
   const stored=crypto.randomBytes(24).toString('hex');fs.writeFileSync(path.join(uploads,stored),up.b);
   db.prepare('INSERT INTO forms(name,stored) VALUES(?,?)').run(up.name,stored);return send(res,200,{ok:true});
  }
 }
 if(p==='/api/bootstrap' && method==='GET'){const all={modules,personnel:db.prepare('SELECT * FROM personnel ORDER BY id').all(),accounts:db.prepare('SELECT a.*,p.name FROM accounts a LEFT JOIN personnel p ON p.id=a.personnel_id').all(),records:db.prepare('SELECT * FROM records ORDER BY id DESC').all().filter(r=>modules[r.module]).map(r=>({...r,data:JSON.parse(r.data)})),activity:db.prepare('SELECT * FROM activity ORDER BY id DESC').all()};
 if(!admin){all.personnel=all.personnel.filter(x=>x.id===pid);for(const k of ['records','activity','accounts'])all[k]=all[k].filter(x=>x.personnel_id===pid);}
 for(const r of all.records)r.files=db.prepare('SELECT id,name,at FROM files WHERE record_id=? ORDER BY id').all(r.id);
 return send(res,200,{...all,forms:db.prepare('SELECT id,name,at FROM forms ORDER BY name').all(),pds:db.prepare('SELECT * FROM pds').all().filter(x=>admin||x.personnel_id===pid),me:{role:s.me.role,name:s.me.name,personnelId:pid,csrf:s.csrf}});}
 if(p==='/api/personnel' && method==='POST'){
 const b=await body(req);if(!str(b.name))return send(res,400,{error:'Full name is required.'});
 db.exec('BEGIN');try{const id=addPerson(Object.fromEntries(fields.map(k=>[k,str(b[k])])));logActivity(id,null,'personal','Profile created');db.exec('COMMIT');return send(res,201,{id});}catch(e){db.exec('ROLLBACK');throw e;}
 }
 let m=p.match(/^\/api\/personnel\/(\d+)$/);
 if(m && method==='PUT'){const b=await body(req);if(!str(b.name))return send(res,400,{error:'Full name is required.'});db.prepare('UPDATE personnel SET name=?,email=?,phone=?,address=?,position=?,department=?,status=? WHERE id=?').run(...fields.map(k=>str(b[k])),Number(m[1]));logActivity(Number(m[1]),null,'personal','Profile updated');return send(res,200,{ok:true});}
 if(m && method==='DELETE'){db.prepare('DELETE FROM personnel WHERE id=?').run(Number(m[1]));return send(res,200,{ok:true});}
 if(p==='/api/records' && method==='POST' || /^\/api\/records\/\d+$/.test(p) && method==='PUT'){
 const b=await body(req);if(!modules[b.module] || b.module==='personal')return send(res,400,{error:'Choose a records module.'});
 if(!admin){
  if(!pid||!modules[b.module].workflow)return deny();
  b.personnel_id=pid;
  if(method==='PUT'){const o=db.prepare('SELECT * FROM records WHERE id=?').get(Number(p.split('/').pop()));if(!o||o.personnel_id!==pid||o.module!==b.module||JSON.parse(o.data).status!=='Returned')return deny();}
 }
 if(b.module==='service' && (b.data?.credits==null || String(b.data.credits).trim()==='' || !Number.isFinite(Number(b.data.credits)) || Number(b.data.credits)<0))return send(res,400,{error:'Enter a valid non-negative credit amount.'});
 const data=Object.fromEntries(modules[b.module].fields.map(([k])=>[k,str(b.data?.[k])]));
 if(modules[b.module].workflow)data.status='Pending';
 const upload=modules[b.module].workflow&&b.file?checkFile(b.file):null;
 if(b.file&&!upload)return send(res,400,{error:'Upload a real PDF, Word, Excel, JPG or PNG file, up to 10 MB.'});
 if(modules[b.module].workflow&&!upload&&(method==='POST'||!admin))return send(res,400,{error:'Please attach a file.'});
 const attach=id=>{if(!upload)return;const stored=crypto.randomBytes(24).toString('hex');fs.writeFileSync(path.join(uploads,stored),upload.b);db.prepare('INSERT INTO files(record_id,name,stored) VALUES(?,?,?)').run(id,upload.name,stored);};
 if(method==='POST'){const result=db.prepare('INSERT INTO records(personnel_id,module,data) VALUES(?,?,?)').run(Number(b.personnel_id),b.module,JSON.stringify(data));attach(Number(result.lastInsertRowid));logActivity(Number(b.personnel_id),Number(result.lastInsertRowid),b.module,'Submitted');}
 else {const id=Number(p.split('/').pop());const old=db.prepare('SELECT * FROM records WHERE id=?').get(id);if(!old)return send(res,404,{error:'Record not found.'});const previous=JSON.parse(old.data).status;if(modules[b.module].workflow)data.status=previous==='Returned'?'Pending':previous||'Pending';db.prepare('UPDATE records SET personnel_id=?,module=?,data=? WHERE id=?').run(Number(b.personnel_id),b.module,JSON.stringify(data),id);attach(id);logActivity(Number(b.personnel_id),id,b.module,previous==='Returned'?'Resubmitted':'Updated');}
 return send(res,200,{ok:true});
 }
 m=p.match(/^\/api\/records\/(\d+)\/decision$/);
 if(m && method==='POST'){
 const b=await body(req),id=Number(m[1]),r=db.prepare('SELECT * FROM records WHERE id=?').get(id);
 if(!r || !modules[r.module]?.workflow?.includes(b.decision))return send(res,400,{error:'Invalid decision.'});
 if(b.decision!=='Approved'&&!str(b.note))return send(res,400,{error:'Please give a reason.'});
 if(b.decision==='Approved'&&!db.prepare('SELECT 1 FROM files WHERE record_id=?').get(id))return send(res,400,{error:'No file is attached yet.'});
 const data=JSON.parse(r.data);if(data.status && data.status!=='Pending' && data.status!=='Returned')return send(res,400,{error:'This submission has already been decided.'});
 data.status=b.decision;db.prepare('UPDATE records SET data=? WHERE id=?').run(JSON.stringify(data),id);
 logActivity(r.personnel_id,id,r.module,b.decision,str(b.note));return send(res,200,{ok:true});
 }
 m=p.match(/^\/api\/records\/(\d+)$/);if(m && method==='DELETE'){db.prepare('DELETE FROM records WHERE id=?').run(Number(m[1]));return send(res,200,{ok:true});}
 if(p.startsWith('/api/'))return send(res,404,{error:'Not found'});
 const files={'/':'index.html','/app.js':'app.js','/pds.js':'pds.js','/style.css':'style.css','/qr.js':'qr.js','/reports.js':'reports.js','/features.js':'features.js'};
 if(!files[p]){res.writeHead(404);return res.end('Not found');}
 const file=files[p], ext=path.extname(file);res.writeHead(200,{'Content-Type':({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'})[ext]});fs.createReadStream(path.join(__dirname,'public',file)).pipe(res);
 } catch(e){send(res,400,{error:'Unable to complete request. Check the supplied record.'});}
});
auth.setup().then(()=>server.listen(Number(process.env.PORT||3000),process.env.ONLINE||process.env.RENDER?'0.0.0.0':'127.0.0.1',function(){console.log('SHS Records running at http://127.0.0.1:'+this.address().port);}));
