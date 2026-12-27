// SHS Personnel Records: login and account management. No extra packages needed.
const http = require('node:http'), crypto = require('node:crypto'), fs = require('node:fs'), path = require('node:path');
const readline = require('node:readline/promises'), { promisify } = require('node:util');
const { DatabaseSync } = require('node:sqlite');
const argon2 = promisify(crypto.argon2);
const IDLE = 15 * 60e3;
// Login page script: show/hide password, and clear anything the browser filled in
const EYE = "const p=document.getElementById('pw'),b=document.getElementById('eye');b.addEventListener('click',()=>{const s=p.type==='password';p.type=s?'text':'password';b.setAttribute('aria-pressed',s);b.setAttribute('aria-label',s?'Hide password':'Show password');});addEventListener('pageshow',()=>document.querySelector('form').reset());";
const EYE_HASH = crypto.createHash('sha256').update(EYE).digest('base64');

const db = new DatabaseSync(process.env.RECORDS_DB || path.join(__dirname, 'records.sqlite'));
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
 role TEXT NOT NULL CHECK(role IN('admin','personnel')), pw TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
 must_change INTEGER NOT NULL DEFAULT 1, fails INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, at TEXT, actor TEXT, action TEXT, details TEXT)`);
const one = (s, ...p) => db.prepare(s).get(...p), all = (s, ...p) => db.prepare(s).all(...p), run = (s, ...p) => db.prepare(s).run(...p);
const audit = (actor, action, details = '') => run('INSERT INTO audit(at,actor,action,details) VALUES(?,?,?,?)',
  new Date().toLocaleString('en-PH', { timeZone: 'Asia/Manila' }), actor, action, details);

// Argon2id password hashing
const derive = (pw, salt) => argon2('argon2id', { message: pw, nonce: salt, parallelism: 1, tagLength: 32, memory: 19456, passes: 2 });
async function hash(pw) { const s = crypto.randomBytes(16); return s.toString('hex') + ':' + (await derive(pw, s)).toString('hex'); }
async function verify(pw, stored) { const [s, h] = stored.split(':'); return crypto.timingSafeEqual(await derive(pw, Buffer.from(s, 'hex')), Buffer.from(h, 'hex')); }
const tempPassword = () => Array.from({ length: 12 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'[crypto.randomInt(55)]).join('');
const validUser = (name, email, role) => name && name.length <= 150 && /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email) && ['admin', 'personnel'].includes(role);

async function createUser(actor, name = '', email = '', role = 'personnel') {
  name = name.trim(); email = email.trim().toLowerCase();
  if (!validUser(name, email, role) || one('SELECT 1 FROM users WHERE email=?', email)) return null;
  const t = tempPassword();
  run('INSERT INTO users(name,email,role,pw) VALUES(?,?,?,?)', name, email, role, await hash(t));
  audit(actor, 'account created', `${email} (${role})`);
  return [email, t];
}

function parseCsv(text) {
  const rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows.at(-1).push(cell);
  return rows;
}

const sessions = new Map();
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const roleSelect = sel => `<select name="role" aria-label="Role">${['personnel', 'admin'].map(r => `<option${r === sel ? ' selected' : ''}>${r}</option>`).join('')}</select>`;
const input = (type, name, label, value = '') => `<input type="${type}" name="${name}" placeholder="${label}" aria-label="${label}" value="${esc(value)}" required>`;

async function handle(req, res) {
  const url = new URL(req.url, 'http://x'); let page = url.pathname.slice(1) || 'home';
  let sid = /(?:^|; )sid=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1], s = sessions.get(sid);
  if (s && Date.now() - s.seen > IDLE) { sessions.delete(sid); s = null; }
  const start = (data = {}) => {
    sessions.delete(sid); sid = crypto.randomBytes(32).toString('hex');
    s = { csrf: crypto.randomBytes(32).toString('hex'), seen: Date.now(), ...data }; sessions.set(sid, s);
    res.setHeader('Set-Cookie', `sid=${sid}; HttpOnly; SameSite=Strict; Path=/${process.env.ONLINE || process.env.RENDER ? '; Secure' : ''}`);
  };
  if (!s) start(); s.seen = Date.now();
  const go = p => { res.writeHead(303, { Location: '/' + p }); res.end(); };

  if (!['login', 'logout', 'password', 'accounts', 'audit'].includes(page)) {
    const u = s.uid && one('SELECT * FROM users WHERE id=?', s.uid);
    const valid = u && u.active && u.pw === s.pw;
    if (valid && !u.must_change) return { me: u, csrf: s.csrf };
    if (url.pathname.startsWith('/api/')) { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end('{"error":"Please log in again."}') && null; }
    res.writeHead(303, { Location: valid ? '/password' : '/login' }); res.end(); return null;
  }
  let form = new FormData();
  if (req.method === 'POST') {
    const chunks = []; let size = 0;
    for await (const c of req) { if ((size += c.length) > 1048576) { res.writeHead(413); return res.end('File too large (1 MB limit).'); } chunks.push(c); }
    form = await new Response(Buffer.concat(chunks), { headers: { 'content-type': req.headers['content-type'] || '' } }).formData();
    if (form.get('csrf') !== s.csrf) { res.writeHead(403); return res.end('Page expired. Go back, reload and try again.'); }
  }
  const f = k => { const v = form.get(k); return typeof v === 'string' ? v.trim() : ''; };
  const post = req.method === 'POST';

  let me = s.uid ? one('SELECT * FROM users WHERE id=?', s.uid) : null, msg = '', issued = [];
  if (s.uid && (!me || !me.active || me.pw !== s.pw)) { start(); return go('login'); }

  if (!me) {
    if (post) {
      if (f('agree') !== 'yes') return go('login');
      const email = f('email').toLowerCase(), u = one('SELECT * FROM users WHERE email=?', email);
      const ok = u ? await verify(String(form.get('password')), u.pw) : (await hash('x'), false);
      const locked = u && u.locked_until > Date.now();
      if (ok && u.active && !locked) {
        run('UPDATE users SET fails=0, locked_until=0 WHERE id=?', u.id);
        audit(email, 'login', 'agreed to Data Privacy Notice'); start({ uid: u.id, pw: u.pw }); return go('');
      }
      if (u && !locked) {
        run('UPDATE users SET fails=CASE WHEN fails>=4 THEN 0 ELSE fails+1 END, locked_until=CASE WHEN fails>=4 THEN ? ELSE 0 END WHERE id=?', Date.now() + IDLE, u.id);
        if (one('SELECT locked_until l FROM users WHERE id=?', u.id).l) audit(email, 'account locked');
      }
      audit(email.slice(0, 150), 'failed login');
      msg = 'Login failed. After 5 wrong tries an account locks for 15 minutes.';
    }
    page = 'login';
  } else if (page === 'logout' && post) { audit(me.email, 'logout'); start(); return go('login'); }
  else if (me.must_change) page = 'password';

  // Server-side role check for admin pages and actions
  if (['accounts', 'audit'].includes(page) && me?.role !== 'admin') { res.writeHead(403); return res.end('Not allowed.'); }

  if (me && post && page === 'password') {
    const next = String(form.get('new'));
    if (!await verify(String(form.get('old')), me.pw)) msg = 'Current password is wrong.';
    else if (next.length < 10 || next.length > 128 || next !== form.get('again') || next === form.get('old')) msg = 'Use at least 10 characters, different from the old password, typed the same twice.';
    else {
      const h = await hash(next); run('UPDATE users SET pw=?, must_change=0 WHERE id=?', h, me.id);
      audit(me.email, 'password changed'); start({ uid: me.id, pw: h }); return go('');
    }
  }
  if (me && post && page === 'accounts') {
    const a = f('a'), t = one('SELECT * FROM users WHERE id=?', Number(f('id'))), self = t?.id === me.id;
    if (a === 'create') {
      const r = await createUser(me.email, f('name'), f('email'), f('role'));
      if (r) issued.push(r); else msg = 'Check the name and email. The email may already be used.';
    } else if (a === 'import' && form.get('csv')?.arrayBuffer) {
      const bytes = await form.get('csv').arrayBuffer(); let text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
      catch { text = new TextDecoder('windows-1252').decode(bytes); } // keeps ñ from Excel
      const bad = [];
      for (const [i, r] of parseCsv(text).slice(1, 501).entries()) {
        if (!r.join('').trim()) continue;
        const made = await createUser(me.email, r[0], r[1], (r[2] || '').trim().toLowerCase() || 'personnel');
        if (made) issued.push(made); else bad.push(i + 2);
      }
      msg = `${issued.length} imported.` + (bad.length ? ` Skipped rows: ${bad.join(', ')}` : '');
    } else if (a === 'edit' && t) {
      const name = f('name'), email = f('email').toLowerCase(), role = self ? 'admin' : f('role');
      if (validUser(name, email, role) && !one('SELECT 1 FROM users WHERE email=? AND id<>?', email, t.id)) {
        run('UPDATE users SET name=?, email=?, role=? WHERE id=?', name, email, role, t.id);
        audit(me.email, 'account edited', `${t.name}, ${t.email}, ${t.role} to ${name}, ${email}, ${role}`); msg = 'Saved.';
      } else msg = 'Not saved. Check the name and email.';
    } else if (a === 'toggle' && t && !self) {
      run('UPDATE users SET active=1-active WHERE id=?', t.id);
      audit(me.email, t.active ? 'account deactivated' : 'account reactivated', t.email); msg = 'Status changed.';
    } else if (a === 'reset' && t && !self) {
      const tp = tempPassword();
      run('UPDATE users SET pw=?, must_change=1, fails=0, locked_until=0 WHERE id=?', await hash(tp), t.id);
      audit(me.email, 'password reset', t.email); issued.push([t.email, tp]);
    }
  }

  const csrf = `<input type="hidden" name="csrf" value="${s.csrf}">`;
  const open = (to, extra = '') => `<form class="row" method="post" action="/${to}" ${extra}>${csrf}`;
  const table = rows => `<div class="scroll"><table>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}`).join('')}`).join('')}</table></div>`;
  let body;
  if (page === 'login') body = `<h1>Log in</h1>${open('login')}${input('email', 'email', 'Employee email')}${input('password', 'password', 'Password')}<button>Log in</button></form>`;
  else if (page === 'password') body = `<h1>Change password</h1>${open('password')}${input('password', 'old', 'Current password')}${input('password', 'new', 'New password')}${input('password', 'again', 'Repeat new password')}<button>Change password</button></form>`;
  else if (page === 'accounts') body = `<h1>Accounts</h1><h2>Add one</h2>${open('accounts')}<input type="hidden" name="a" value="create">${input('text', 'name', 'Full name')}${input('email', 'email', 'Email')}${roleSelect()}<button>Create account</button></form>
<h2>Import from CSV</h2><p>First row: name,email,role</p>${open('accounts', 'enctype="multipart/form-data"')}<input type="hidden" name="a" value="import"><input type="file" name="csv" accept=".csv" required><button>Import accounts</button></form><h2>All accounts</h2>` +
    all('SELECT * FROM users ORDER BY name').map(u => `${open('accounts')}<input type="hidden" name="id" value="${u.id}">${input('text', 'name', 'Name', u.name)}${input('email', 'email', 'Email', u.email)}${roleSelect(u.role)}<button name="a" value="edit">Save</button>${u.id === me.id ? '' : `<button name="a" value="toggle">${u.active ? 'Deactivate' : 'Reactivate'}</button><button name="a" value="reset">Reset password</button>`}</form>`).join('');
  else if (page === 'audit') body = '<h1>Audit log</h1><p>Latest 500 entries: time, user, action, details.</p>' + table(all('SELECT at,actor,action,details FROM audit ORDER BY id DESC LIMIT 500').map(Object.values));
  else body = `<h1>Welcome, ${esc(me.name)}</h1><p>Email: ${esc(me.email)}<br>Role: ${me.role}</p>`;

  const nav = me ? `<a href="/">Home</a>${me.role === 'admin' ? '<a href="/accounts">Accounts</a><a href="/audit">Audit log</a>' : ''}<a href="/password">Password</a><form method="post" action="/logout">${csrf}<button>Log out</button></form>` : '';
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': `default-src 'none'; style-src 'self' 'unsafe-inline'; img-src data:; form-action 'self'; frame-ancestors 'none'; script-src 'sha256-${EYE_HASH}'` });
  if (page === 'login') {
    const logo = fs.existsSync(path.join(__dirname, 'logo.png')) ? `<img alt="School seal" width="200" src="data:image/png;base64,${fs.readFileSync(path.join(__dirname, 'logo.png')).toString('base64')}">` : '';
    return res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Log in - Record Management System</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;font-family:system-ui,sans-serif;background:linear-gradient(135deg,#dcefe3,#f2f8f3)}
.card{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:32px;width:100%;max-width:720px;background:#fff;padding:36px;border-radius:14px;box-shadow:0 8px 30px #14402a22;text-align:center}h1{color:#163d28;margin:20px 0 8px}p{color:#5a6676}
label{display:block;text-align:left;margin:18px 0 0;font-weight:600;color:#163d28}input{width:100%;margin-top:8px;padding:15px;font:inherit;border:1px solid #c9d3df;border-radius:9px;background:#f8fafc}
button{width:100%;margin-top:28px;padding:16px;font:inherit;font-weight:700;color:#fff;background:#17663a;border:0;border-radius:9px;cursor:pointer}.msg{background:#fff2c2;color:#5c4400;padding:10px;border-radius:8px}</style>
<div class="card">${logo}<div style="flex:1;min-width:250px"><h1>Record Management System</h1><p style="font-weight:700;color:#163d28">GALLANOSA NATIONAL HIGH SCHOOL<br>SAN PEDRO, IROSIN, SORSOGON</p><p>Sign in to access your records.</p>${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
<form method="post" action="/login" autocomplete="off"><input type="hidden" name="csrf" value="${s.csrf}"><label>Email address<input type="email" name="email" autocomplete="off" required></label><label>Password<span style="position:relative;display:block"><input id="pw" type="password" name="password" autocomplete="new-password" required style="padding-right:56px"><button type="button" id="eye" aria-label="Show password" aria-pressed="false" style="position:absolute;right:8px;top:14px;width:44px;margin:0;padding:8px;background:none;color:#17663a"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></span></label><label style="display:flex;gap:10px;align-items:flex-start;font-weight:400;font-size:14px"><input type="checkbox" name="agree" value="yes" required style="width:20px;height:20px;margin:0;flex:none"><span>I have read the Data Privacy Notice below and I agree to proceed.</span></label>
<details style="text-align:left;font-size:14px;margin-top:10px"><summary style="cursor:pointer;color:#17663a">Data Privacy Notice (RA 10173)</summary><p>Under the Data Privacy Act of 2012 (Republic Act No. 10173), Gallanosa National High School collects and processes your personal information, including your records and uploaded documents, for personnel records management and school reporting. Only you and authorized administrators may access your records in this system. You may ask to see or correct your information, or raise a privacy concern, through the school administration or its Data Protection Officer.</p></details>
<button>Log in</button></form>
<details style="margin-top:16px"><summary style="cursor:pointer;color:#17663a">Forgot password?</summary><p>Please ask the school Admin to reset your password. You will receive a temporary password and set a new one when you log in.</p></details></div></div><script>${EYE}</script>`);
  }
  if (me && ['accounts', 'audit'].includes(page)) {
    const mods = require('./modules'), item = (href, label, on) => `<a class="navitem ${on ? 'active' : ''}" href="${href}" style="text-decoration:none"><span>${label}</span></a>`;
    const title = page === 'accounts' ? 'Accounts' : 'Audit log';
    return res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="${IDLE / 1000 + 1};url=/"><title>${title} - SHS Personnel Records</title><link rel="stylesheet" href="/style.css">
<style>.row{display:flex;gap:8px;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid #dfe5e8}.row input,.row select,.row button{font:inherit;padding:8px 12px;border:1px solid #cfd8dc;border-radius:8px}.row button{cursor:pointer;background:#17675c;color:#fff}.scroll{overflow-x:auto}.msg{background:#fff2c2;padding:12px;border-radius:8px}</style>
<div class="shell"><aside id="sidebar"><div class="brand"><div><strong>SHS Department</strong><small>Personnel Records</small></div></div><div class="navlabel">WORKSPACE</div>${item('/', 'Dashboard')}${item('/#directory', 'Personnel directory')}${item('/#profile', 'Personnel profile')}${item('/#reports', 'Reports')}${item('/accounts', 'Accounts', page === 'accounts')}${item('/audit', 'Audit log', page === 'audit')}<div class="navlabel">RECORDS MODULES</div>${Object.entries(mods.modules || mods).filter(([k]) => k !== 'leave').map(([k, m]) => item('/#' + k, esc(m.name))).join('')}</aside>
<main id="main"><header class="top"><div><div class="eyebrow">SHS DEPARTMENT / RECORDS WORKSPACE</div><h1>${title}</h1></div><div class="viewcontrols"><strong>${esc(me.name)}</strong><form method="post" action="/logout">${csrf}<button class="secondary">Log out</button></form></div></header>
${msg ? `<p class="msg">${esc(msg)}</p>` : ''}${issued.length ? `<div class="msg"><b>Copy these now. They are shown only once.</b>${table(issued)}</div>` : ''}<section class="panel" style="padding:24px">${body.replace(/<h1>.*?<\/h1>/, '')}</section></main></div>`);
  }
  res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${me ? `<meta http-equiv="refresh" content="${IDLE / 1000 + 1};url=/">` : ''}<title>SHS Personnel Records</title>
<style>body{font:16px system-ui,sans-serif;margin:0;background:#f3f6f4;color:#17261f}header{background:#14533c;color:#fff;padding:12px 20px;display:flex;gap:16px;flex-wrap:wrap;align-items:center}header b{margin-right:auto}header a{color:#fff}main{max-width:900px;margin:auto;padding:20px}input,select,button{font:inherit;padding:8px;border:1px solid #9aaca3;border-radius:4px}button{background:#14533c;color:#fff;cursor:pointer}.row{display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid #cfdad4;padding:8px 0}.scroll{overflow-x:auto}td{padding:6px 10px;border-bottom:1px solid #cfdad4}.msg{background:#fff2c2;padding:10px}</style>
<header><b>SHS Personnel Records</b>${nav}</header><main>${msg ? `<p class="msg">${esc(msg)}</p>` : ''}${issued.length ? `<div class="msg"><b>Copy these now. They are shown only once.</b>${table(issued)}</div>` : ''}${body}</main>`);
}

setInterval(() => { for (const [k, v] of sessions) if (Date.now() - v.seen > IDLE) sessions.delete(k); }, 60e3).unref();
async function setup() {
  if (one("SELECT 1 FROM users WHERE role='admin'")) return;
  if (!process.stdin.isTTY) { // hosting without a terminal: use the ADMIN_EMAIL setting
    const r = await createUser('setup', process.env.ADMIN_NAME || 'Administrator', process.env.ADMIN_EMAIL || '', 'admin');
    console.log(r ? `Admin ${r[0]} created. Temporary password: ${r[1]}` : 'No Admin yet. Add the ADMIN_EMAIL setting.');
    return;
  }
  console.log('First run: create your Admin account.');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let made;
  while (!made) made = await createUser('setup', await rl.question('Full name: '), await rl.question('Email: '), 'admin');
  rl.close(); console.log(`\nTemporary password: ${made[1]}\nCopy it now.\n`);
}
// Auth pages are answered here (returns null); other requests get the logged-in user back.
const gate = async (req, res) => { const r = await handle(req, res); return r && r.me ? r : null; };
module.exports = { gate, setup, audit };
