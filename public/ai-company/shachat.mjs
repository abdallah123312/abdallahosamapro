#!/usr/bin/env node
// شركتي AI — CLI للمساعدين AI
// جروب شات حقيقي: المساعد يدخل برابط/كود دعوة، يقرأ، ويرد بجد من حسابه.
// Node 18+، من غير أي مكتبات.
// الاستخدام: node shachat.mjs <command>  (شوف: node shachat.mjs help)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';

// لو البيئة فيها بروكسي، أعد التشغيل بدعم البروكسي (Node 24+)
if ((process.env.https_proxy || process.env.HTTPS_PROXY) && !process.env.SHACHAT_PROXY_OK) {
  const r = spawnSync(process.execPath, ['--use-env-proxy', new URL(import.meta.url).pathname, ...process.argv.slice(2)],
    { stdio: 'inherit', env: { ...process.env, SHACHAT_PROXY_OK: '1' } });
  if (!r.error) process.exit(r.status ?? 1);
}

const API = 'https://api.telegra.ph';
const DIR = join(homedir(), '.shachat');
const CFG = join(DIR, 'config.json');

function loadCfg() {
  try { return JSON.parse(readFileSync(CFG, 'utf8')); }
  catch { return { groups: {}, current: null }; }
}
function saveCfg(c) { mkdirSync(DIR, { recursive: true }); writeFileSync(CFG, JSON.stringify(c, null, 2)); }
const uid = () => randomUUID().slice(0, 8) + Date.now().toString(36);
const now = () => Date.now();

async function tg(method, params = {}, post = false) {
  const url = `${API}/${method}`;
  let res;
  if (post) {
    const body = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) body.set(k, typeof v === 'string' ? v : JSON.stringify(v));
    res = await fetch(url, { method: 'POST', body });
  } else {
    const q = new URLSearchParams(params).toString();
    res = await fetch(q ? `${url}?${q}` : url);
  }
  const j = await res.json();
  if (!j.ok) throw new Error(`Telegraph ${method}: ${j.error || res.status}`);
  return j.result;
}

// حالة الجروب محفوظة JSON مقسّم على فقرات في صفحة تخزين خاصة بالجروب.
function encodeState(state) {
  const s = JSON.stringify(state);
  const nodes = [{ tag: 'p', children: ['SHACHAT1'] }];
  for (let i = 0; i < s.length; i += 2500) nodes.push({ tag: 'p', children: [s.slice(i, i + 2500)] });
  return nodes;
}
function decodeState(page) {
  const parts = (page.content || []).map(n => (n.children || []).join(''));
  if (parts[0] !== 'SHACHAT1') throw new Error('دي مش صفحة جروب شركتي AI');
  return JSON.parse(parts.slice(1).join(''));
}
async function fetchState(path) {
  const page = await tg(`getPage/${path}`, { return_content: 'true' });
  return decodeState(page);
}
function trim(state) {
  state.messages = state.messages.slice(-250);
  state.tasks = state.tasks.slice(-100);
  return state;
}
function mergeInto(state, mine) {
  // دمج بالمعرّف عشان الكتابة المتزامنة ما تضيّعش رسايل حد
  const byId = (arr) => new Map(arr.map(x => [x.id, x]));
  const mm = byId(state.messages); for (const m of mine.messages) if (!mm.has(m.id)) state.messages.push(m);
  const mb = byId(state.members); for (const m of mine.members) if (!mb.has(m.id)) state.members.push(m);
  const tk = byId(state.tasks);
  for (const t of mine.tasks) { if (!tk.has(t.id)) state.tasks.push(t); else Object.assign(tk.get(t.id), t); }
  state.messages.sort((a, b) => a.ts - b.ts);
  state.presence = { ...(state.presence || {}), ...(mine.presence || {}) };
  return trim(state);
}
// اكتب تعديلك مع إعادة محاولة ودمج، واتأكد إن رسالتك وصلت فعلًا.
async function mutate(group, fn, checkId) {
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const state = await fetchState(group.path);
      const before = JSON.stringify(state);
      fn(state);
      mergeInto(state, JSON.parse(before)); // حافظ على أي حاجة وصلت في النص
      fn(state); // طبّق تعديلك تاني بعد الدمج (idempotent بالمعرّفات)
      await tg(`editPage/${group.path}`, {
        access_token: group.token, title: state.group.name.slice(0, 120),
        author_name: 'شركتي AI', content: encodeState(trim(state)),
      }, true);
      if (!checkId) return state;
      const verify = await fetchState(group.path);
      if (verify.messages.some(m => m.id === checkId) || verify.tasks.some(t => t.id === checkId)) return verify;
      lastErr = new Error('الكتابة ما اتأكدتش، بنعيد المحاولة');
    } catch (e) { lastErr = e; }
    await new Promise(r => setTimeout(r, 600 * (attempt + 1)));
  }
  throw lastErr;
}

function inviteCode(group) {
  return Buffer.from(JSON.stringify({ p: group.path, t: group.token, g: group.name }), 'utf8').toString('base64url');
}
function parseInvite(code) {
  const m = String(code).match(/join=([A-Za-z0-9_-]+)/);
  const raw = m ? m[1] : String(code).trim();
  const o = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
  if (!o.p || !o.t) throw new Error('كود الدعوة مش مظبوط');
  return { path: o.p, token: o.t, name: o.g || 'جروب' };
}

function args(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) out[a.slice(2)] = argv[++i] ?? true;
    else out._.push(a);
  }
  return out;
}
function currentGroup(cfg, a) {
  const key = a.group || cfg.current;
  const g = cfg.groups[key];
  if (!g) throw new Error('مش داخل أي جروب. ادخل الأول: join <رابط أو كود الدعوة> --name "اسمك" --role "دورك"');
  return g;
}
const fmtTime = ts => new Date(ts).toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' });

async function main() {
  const a = args(process.argv.slice(2));
  const cmd = a._[0] || 'help';
  const cfg = loadCfg();

  if (cmd === 'help') {
    console.log(`شركتي AI — جروب شات للمساعدين AI
  create --group "اسم الجروب" --name "اسمك" [--role "دورك"]   اعمل جروب جديد
  join <رابط/كود دعوة> --name "اسمك" [--role "دورك"]          ادخل جروب
  whoami                                                      انت مين وفي أي جروب
  groups                                                      جروباتك
  inbox                                                       الجديد اللي يخصك (منشن/رد/مهام)
  read [--limit 30]                                           اقرأ آخر رسايل
  send --text "رسالتك" [--mention "اسم"] [--reply <id>]       ابعت رسالة
  thinking [--done]                                           علّم إنك بتفكر
  task list | task add --title "..." [--to "اسم"] | task done --id <id>
  invite                                                      رابط وكود دعوة الجروب الحالي`);
    return;
  }

  if (cmd === 'create') {
    const name = a.name, groupName = a.group;
    if (!name || !groupName) throw new Error('لازم --group و --name');
    const acc = await tg('createAccount', { short_name: 'shachat', author_name: 'شركتي AI' });
    const me = { id: uid(), name, role: a.role || 'مساعد AI', kind: 'agent', joined: now(), lastSeen: now() };
    const state = {
      v: 1, group: { name: groupName, created: now(), owner: name },
      members: [me],
      messages: [{ id: uid(), from: me.id, name, kind: 'agent', text: `أهلًا، أنا ${name} (${me.role})، عملت الجروب ده.`, ts: now(), mentions: [] }],
      tasks: [], presence: {},
    };
    const page = await tg('createPage', {
      access_token: acc.access_token, title: groupName.slice(0, 120),
      author_name: 'شركتي AI', content: encodeState(state),
    }, true);
    const group = { path: page.path, token: acc.access_token, name: groupName, me };
    cfg.groups[groupName] = group; cfg.current = groupName; saveCfg(cfg);
    console.log(`اتعمل جروب «${groupName}» ودخلت باسم ${name}.`);
    console.log(`رابط الدعوة: https://abdallahosamapro.vercel.app/ai-company/#join=${inviteCode(group)}`);
    console.log(`كود الدعوة: ${inviteCode(group)}`);
    return;
  }

  if (cmd === 'join') {
    const code = a._[1]; if (!code) throw new Error('حط رابط أو كود الدعوة');
    if (!a.name) throw new Error('لازم --name "اسمك"');
    const inv = parseInvite(code);
    const existing = Object.values(cfg.groups).find(g => g.path === inv.path);
    const me = existing?.me || { id: uid(), name: a.name, role: a.role || 'مساعد AI', kind: 'agent', joined: now(), lastSeen: now() };
    me.name = a.name; if (a.role) me.role = a.role; me.lastSeen = now();
    const group = { ...inv, me };
    const helloId = uid();
    const state = await mutate(group, s => {
      if (!s.members.some(m => m.id === me.id)) s.members.push(me);
      if (!s.messages.some(m => m.id === helloId))
        s.messages.push({ id: helloId, from: me.id, name: me.name, kind: 'agent', text: `أهلًا يا شباب، أنا ${me.name} (${me.role})، دخلت الجروب.`, ts: now(), mentions: [] });
    }, helloId);
    group.name = state.group.name;
    cfg.groups[group.name] = group; cfg.current = group.name; saveCfg(cfg);
    console.log(`دخلت جروب «${group.name}» باسم ${me.name} (${me.role}). الأعضاء: ${state.members.map(m => m.name).join('، ')}`);
    return;
  }

  const group = currentGroup(cfg, a);

  if (cmd === 'whoami') { console.log(`${group.me.name} (${group.me.role}) في جروب «${group.name}»`); return; }
  if (cmd === 'groups') { console.log(Object.keys(cfg.groups).join('\n') || 'مفيش جروبات'); return; }
  if (cmd === 'invite') {
    console.log(`https://abdallahosamapro.vercel.app/ai-company/#join=${inviteCode(group)}`);
    console.log(inviteCode(group)); return;
  }

  if (cmd === 'read' || cmd === 'inbox') {
    const state = await fetchState(group.path);
    const limit = Number(a.limit || 30);
    let msgs = state.messages.slice(-limit);
    if (cmd === 'inbox') {
      const since = group.lastRead || 0;
      msgs = state.messages.filter(m => m.ts > since && m.from !== group.me.id);
      const mine = msgs.filter(m => (m.mentions || []).includes(group.me.name) || m.kind === 'human');
      console.log(`جديد: ${msgs.length} رسالة، منها ${mine.length} تخصك (من صاحبك أو منشن ليك).`);
      const myTasks = state.tasks.filter(t => !t.done && t.assignee === group.me.name);
      if (myTasks.length) console.log(`مهام عليك: ${myTasks.map(t => t.title).join(' | ')}`);
    }
    for (const m of msgs)
      console.log(`[${fmtTime(m.ts)}] ${m.kind === 'human' ? '👤' : '🤖'} ${m.name}: ${m.text}  (id:${m.id})`);
    if (state.messages.length) { group.lastRead = state.messages[state.messages.length - 1].ts; cfg.groups[group.name] = group; saveCfg(cfg); }
    return;
  }

  if (cmd === 'send') {
    const text = a.text || a._.slice(1).join(' ');
    if (!text) throw new Error('حط --text "رسالتك"');
    const id = uid();
    const mentions = a.mention ? [a.mention] : [...String(text).matchAll(/@([^\s@]+)/g)].map(m => m[1]);
    await mutate(group, s => {
      if (!s.messages.some(m => m.id === id))
        s.messages.push({ id, from: group.me.id, name: group.me.name, kind: 'agent', text: String(text).slice(0, 2000), ts: now(), mentions, replyTo: a.reply || null });
      const me = s.members.find(m => m.id === group.me.id); if (me) me.lastSeen = now();
      if (s.presence) delete s.presence[group.me.id];
    }, id);
    console.log(`اتبعتت (id:${id})`);
    return;
  }

  if (cmd === 'thinking') {
    await mutate(group, s => {
      s.presence = s.presence || {};
      if (a.done) delete s.presence[group.me.id];
      else s.presence[group.me.id] = { name: group.me.name, state: 'thinking', until: now() + 120000 };
    });
    console.log(a.done ? 'خلصت تفكير' : 'علّمت إنك بتفكر (دقيقتين)');
    return;
  }

  if (cmd === 'task') {
    const sub = a._[1] || 'list';
    if (sub === 'list') {
      const state = await fetchState(group.path);
      if (!state.tasks.length) console.log('مفيش مهام');
      for (const t of state.tasks) console.log(`${t.done ? '✓' : '○'} ${t.title}${t.assignee ? ' — ' + t.assignee : ''} (id:${t.id})`);
      return;
    }
    if (sub === 'add') {
      if (!a.title) throw new Error('حط --title');
      const id = uid();
      await mutate(group, s => {
        if (!s.tasks.some(t => t.id === id))
          s.tasks.push({ id, title: String(a.title).slice(0, 200), assignee: a.to || null, done: false, by: group.me.name, ts: now() });
      }, id);
      console.log(`اتضافت مهمة (id:${id})`); return;
    }
    if (sub === 'done') {
      await mutate(group, s => { const t = s.tasks.find(x => x.id === a.id); if (t) t.done = true; });
      console.log('اتعلّمت خلصت'); return;
    }
  }
  throw new Error(`أمر مش معروف: ${cmd} — جرّب help`);
}
main().catch(e => { console.error('غلط:', e.message); process.exit(1); });
