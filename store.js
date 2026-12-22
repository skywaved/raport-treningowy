// Jeden stan dla całej aplikacji. Zmiana trafia od razu na ekran, a potem do zaplecza
// (demo i tryb lokalny: ta przeglądarka, konta: Supabase z kolejką na czas braku sieci).
import { cleanPlan, cleanDay, cleanWeek, cleanMeas, cleanFood, demo, TINTS, today } from './model.js';

export const S = { role: null, mode: null, trainer: { name: '' }, boxes: {}, me: null, ready: false, sync: 'ok' };
const subs = new Set(); let queued = false;
export const onChange = f => { subs.add(f); return () => subs.delete(f); };
export const emit = () => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; subs.forEach(f => f()); }); };
export const box = id => S.boxes[id || S.me] || null;

export function fresh(id, name, color, plan) { return { id, name, color: TINTS[color] ? color : 'morze', plan: cleanPlan(plan), days: {}, weeks: {}, meas: {}, foods: {}, notes: [], seenT: null, seenC: null, link: null, archived: false }; }

// Każda zmiana to [podopieczny, rodzaj, klucz, wartość].
export function mutate(b, kind, key, val) {
  if (!b) return;
  if (kind === 'day') { const o = val && cleanDay(val); b.days = { ...b.days }; if (o && Object.keys(o).length) b.days[key] = o; else delete b.days[key]; }
  else if (kind === 'week') { const o = val && cleanWeek(val); b.weeks = { ...b.weeks }; if (o && Object.keys(o).length) b.weeks[key] = o; else delete b.weeks[key]; }
  else if (kind === 'meas') { const o = val && cleanMeas(val); b.meas = { ...b.meas }; if (o && Object.keys(o).length) b.meas[key] = o; else delete b.meas[key]; }
  else if (kind === 'food') { const o = val && cleanFood(val); b.foods = { ...b.foods }; if (o) b.foods[key] = o; else delete b.foods[key]; }
  else if (kind === 'note') { if (!b.notes.some(n => n.id === key)) b.notes = [...b.notes, { id: key, ...val }].sort((x, y) => x.at < y.at ? -1 : 1); }
  else if (kind === 'unnote') b.notes = b.notes.filter(n => n.id !== key);
  else if (kind === 'plan') b.plan = cleanPlan(val);
  else if (kind === 'name') b.name = String(val).slice(0, 60);
  else if (kind === 'color') b.color = TINTS[val] ? val : 'morze';
  else if (kind === 'archived') b.archived = !!val;
  else if (kind === 'seen') b[key === 't' ? 'seenT' : 'seenC'] = val;
}

let back = null;
export function put(id, kind, key, val) {
  const b = S.boxes[id]; if (!b) return;
  const c = { ...b }; mutate(c, kind, key, val); S.boxes = { ...S.boxes, [id]: c }; emit(); back?.push(id, kind, key, val);
}
export const patchDay = (id, d, p) => { const o = { ...(S.boxes[id].days[d] || {}), ...p }; for (const k in o) if (o[k] === null || o[k] === undefined) delete o[k]; put(id, 'day', d, o); };
export const addNote = (id, by, body, day = null) => put(id, 'note', crypto.randomUUID(), { by, body: body.slice(0, 2000), day, at: new Date().toISOString() });
export const seen = id => { const who = S.role; put(id, 'seen', who, new Date().toISOString()); };
export const addClient = (name, color, plan) => back.addClient(name, color, plan);
export const newLink = id => back.newLink(id);
export const removeClient = async id => { await back.remove(id); const o = { ...S.boxes }; delete o[id]; S.boxes = o; emit(); };
export async function leave() { await back?.leave?.(); back?.stop?.(); back = null; Object.assign(S, { role: null, mode: null, boxes: {}, me: null, ready: false, sync: 'ok' }); emit(); }
export function use(b) { back?.stop?.(); back = b; }

/* ---------- ta przeglądarka: demo i korzystanie bez konta ---------- */
const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
export function local(key, role, me) {
  let db = read(key), ch = null;
  const save = () => { try { localStorage.setItem(key, JSON.stringify(db)); return true; } catch { return false; } };
  const show = () => { S.boxes = db.clients; S.trainer = db.trainer; emit(); };
  try { ch = new BroadcastChannel(key); ch.onmessage = () => { db = read(key) || db; show(); }; } catch { /* starsza przeglądarka: bez podglądu na żywo */ }
  Object.assign(S, { role, me, ready: true, sync: 'ok' });
  const b = {
    push(id, kind, k, v) { const n = read(key) || db; mutate(n.clients[id], kind, k, v); db = n; if (!save()) { S.sync = 'full'; emit(); } ch?.postMessage(1); },
    async addClient(name, color, plan) { const id = crypto.randomUUID(); db = read(key) || db; db.clients[id] = { ...fresh(id, name, color, plan), link: 'demo' }; save(); ch?.postMessage(1); show(); return id; },
    async newLink() { return 'demo'; },
    async remove(id) { db = read(key) || db; delete db.clients[id]; save(); ch?.postMessage(1); },
    stop() { ch?.close(); },
  };
  use(b); show();
}
export const DEMO = 'demo.v3', OWN = 'rel.own';
export function startDemo(role, reset) { let d = read(DEMO); if (reset || !d || d.made !== today()) { d = demo(); try { localStorage.setItem(DEMO, JSON.stringify(d)); } catch { /* pełna pamięć */ } } S.mode = 'demo'; local(DEMO, role, d.me); }
export const hasOwn = () => !!read(OWN);
export function startOwn() { S.mode = 'own'; local(OWN, 'c', 'ja'); }
export function makeOwn(v) { const b = fresh('ja', v?.name || 'Ja', 'morze', v?.plan); if (v) Object.assign(b, { days: v.days, weeks: v.weeks, meas: v.meas }); localStorage.setItem(OWN, JSON.stringify({ trainer: { name: '' }, clients: { ja: b } })); }
export const readOwn = () => read(OWN)?.clients?.ja || null;
