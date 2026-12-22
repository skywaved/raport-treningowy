// Konta: Supabase. Kto co może, pilnuje baza (schema.sql), nie ten plik.
import { S, box, emit, fresh, mutate, use } from './store.js';
import { cleanDay, cleanWeek, cleanMeas, cleanFood, edge, whole } from './model.js';
import { URL as BASE, KEY } from './config.js';

export const on = () => !!(BASE && KEY);
const make = async role => (await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm')).createClient(BASE, KEY, { auth: { storageKey: `rel-${role}`, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
const kept = {}; export const client = role => kept[role] ||= make(role).catch(e => { kept[role] = null; throw e; });
const get = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const set = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* pełna pamięć: działamy dalej bez kopii */ } };
// Kopia danych na urządzeniu. IndexedDB, bo 40 osób przez rok nie mieści się w localStorage.
let idb = null; const base = () => idb ||= new Promise((ok, no) => { const r = indexedDB.open('rel', 1); setTimeout(() => no(Error('timeout')), 2000); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }).catch(e => { idb = null; throw e; });
const kv = async (mode, f) => { try { const r = f((await base()).transaction('kv', mode).objectStore('kv')); return await new Promise((ok, no) => { r.onsuccess = () => ok(r.result ?? null); r.onerror = () => no(r.error); }); } catch { return null; } }; // bez kopii też działamy
const recall = k => kv('readonly', s => s.get(k)), store = (k, v) => kv('readwrite', s => v === null ? s.delete(k) : s.put(v, k));
const offline = e => !navigator.onLine || /fetch|network|load failed|timeout/i.test(e?.message || '') || e?.status >= 500 || e?.status === 429 || e?.status === 0;

/* ---------- logowanie ---------- */
export async function trainerIn(email, pass, name) {
  const c = await client('t');
  const { data, error } = name ? await c.auth.signUp({ email, password: pass }) : await c.auth.signInWithPassword({ email, password: pass });
  if (error) throw error;
  if (!data.session) throw Error('confirm');
  const uid = data.user.id;
  if (get('rel.uid.t') !== uid) { await store('rel.cache.t', null); set('rel.out.t', null); set('rel.uid.t', uid); } // inny trener na tym komputerze
  const { data: row } = await c.from('trainers').select('*').eq('id', uid);
  if (!row?.length) { const r = await c.from('trainers').insert({ id: uid, name: (name || email.split('@')[0]).slice(0, 60) }); if (r.error) throw r.error; }
  return begin('t');
}
export async function claim(token) {
  const c = await client('c'); let { data: { session } } = await c.auth.getSession();
  if (!session) { const r = await c.auth.signInAnonymously(); if (r.error) throw r.error; }
  const { data, error } = await c.rpc('claim_link', { t: token });
  if (error) throw error;
  if (!data) return false;
  if (!(await recall('rel.cache.c'))?.boxes?.[data]) { await store('rel.cache.c', null); set('rel.out.c', null); } // ta sama osoba: niewysłane wpisy zostają
  await begin('c'); return true;
}

/* ---------- dane ---------- */
const toBox = r => { const b = fresh(r.id, r.name, r.color, r.plan); b.archived = r.archived; b.first = r.first_day; return b; };
const toDay = r => cleanDay({ k: r.k ?? undefined, p: r.p ?? undefined, w: r.w == null ? undefined : Number(r.w), s: r.s, m: r.m });
async function all(c, table, order, pick = q => q) {
  const out = []; for (let i = 0; ; i += 1000) { let q = pick(c.from(table).select('*')); for (const o of order) q = q.order(o); const { data, error } = await q.range(i, i + 999); if (error) throw error; out.push(...data); if (data.length < 1000) return out; }
}
const TABLES = [['days', 'days', 'day', toDay], ['weeks', 'weeks', 'day', r => cleanWeek(r.v)], ['measures', 'meas', 'day', r => cleanMeas(r.v)], ['foods', 'foods', 'id', r => cleanFood(r.v)]];
// Pierwszy raz: ostatnie tygodnie, pomiary i przepisy. Potem tylko lista osób i wiersze zmienione od ostatniego razu
// (z 5 minutami zapasu). Starsze dni pobiera dopiero older().
async function load(c, known, since) {
  const [cl, keys, tr] = await Promise.all([all(c, 'clients', ['id']), all(c, 'client_keys', ['client_id']), all(c, 'trainers', ['id'])]);
  const add = since ? cl.map(r => r.id).filter(id => !known.includes(id)) : [], from = since && new Date(new Date(since) - 3e5).toISOString();
  const rows = await Promise.all(TABLES.map(async ([t, , id]) => { const near = q => t === 'days' || t === 'weeks' ? q.gte('day', edge()) : q; return (await Promise.all([all(c, t, ['client_id', id], since ? q => q.gte('at', from) : near), add.length ? all(c, t, ['client_id', id], q => near(q.in('client_id', add))) : []])).flat(); }));
  return { cl, keys, rows, trainer: { name: tr[0]?.name || '' } };
}
// Świeże wiersze na to, co już mamy. Pusty wiersz to usunięty wpis.
function merge(d, old, at) {
  const B = {}; let top = at ? +new Date(at) : 0;
  for (const r of d.cl) { B[r.id] = toBox(r); B[r.id].all = !!old[r.id]?.all; for (const [, f] of TABLES) B[r.id][f] = { ...old[r.id]?.[f] }; }
  for (const r of d.keys) if (B[r.client_id]) B[r.client_id].link = r.token;
  TABLES.forEach(([, f, id, clean], i) => { for (const r of d.rows[i]) { top = Math.max(top, +new Date(r.at)); const o = B[r.client_id]?.[f], v = clean(r); if (!o) continue; if (v && Object.keys(v).length) o[r[id]] = v; else delete o[r[id]]; } });
  return { boxes: B, trainer: d.trainer, at: d.cl.length && top ? new Date(top).toISOString() : null };
}
async function send(c, role, [id, kind, key, val]) {
  const ok = q => q.then(r => { if (r.error) throw r.error; });
  if (kind === 'day') return ok(c.from('days').upsert({ client_id: id, day: key, k: val?.k ?? null, p: val?.p ?? null, w: val?.w ?? null, s: val?.s || [], m: val?.m || [] }));
  if (kind === 'week' || kind === 'meas') return ok(c.from(kind === 'week' ? 'weeks' : 'measures').upsert({ client_id: id, day: key, v: val || {} }));
  if (kind === 'food') return ok(c.from('foods').upsert({ client_id: id, id: key, v: val || {} }));
  if (role === 'c') return ok(c.rpc('client_prefs', { new_color: val }));
  return ok(c.from('clients').update({ [kind]: val }).eq('id', id));
}

// Z kopią na urządzeniu startujemy od razu, także bez sieci i z wygasłym tokenem; reszta dogrywa się w tle.
export async function resume(role) {
  let saved = null; try { saved = localStorage.getItem(`rel-${role}`); } catch { /* brak pamięci */ }
  const copy = saved && await recall(`rel.cache.${role}`); if (copy) { begin(role, copy).catch(() => { }); return true; }
  const c = await client(role), { data: { session } } = await c.auth.getSession(); return session ? begin(role) : false;
}
export async function begin(role, cached) {
  const CK = `rel.cache.${role}`, OK = `rel.out.${role}`; cached ??= await recall(CK);
  let c = null, since = cached?.at || null; // do kiedy mamy wszystko
  let out = get(OK) || [], busy = false, stopped = false, rev = 0, keep, timer, chan;
  const overlay = () => { for (const [id, kind, key, val] of out) mutate(S.boxes[id], kind, key, val); };
  const remember = () => { clearTimeout(keep); keep = setTimeout(() => store(CK, { boxes: S.boxes, trainer: S.trainer, at: since }), 400); };
  const show = d => { S.boxes = d.boxes; S.trainer = d.trainer; overlay(); S.boxes = { ...S.boxes }; if (role === 'c') S.me = Object.keys(d.boxes)[0] || null; S.ready = true; remember(); emit(); };
  Object.assign(S, { role, mode: 'cloud', sync: 'ok' });
  // trener ma wiele osób: kopia trzyma tylko ostatnie tygodnie, żeby nie rosła latami
  if (cached && role === 't') for (const b of Object.values(cached.boxes)) { b.all = false; for (const f of ['days', 'weeks']) for (const d in b[f]) if (d < edge()) delete b[f][d]; }
  if (cached) show(cached);
  // brak sesji to nie brak sieci: wpisy czekają w kolejce, a ekran prosi o ponowne wejście z linku
  const signed = async () => { c ||= await client(role); const { data, error } = await c.auth.getSession(); if (data?.session) return true; if (error && offline(error) || !navigator.onLine) throw error || Error('network'); stopped = true; S.role = null; S.mode = null; try { localStorage.removeItem('rel.role'); } catch { /* bez pamięci */ } emit(); return false; };
  const pull = async full => { try { if (!await signed()) return; let d, at, n = 0; const from = full ? null : since; do { at = rev; d = await load(c, Object.keys(S.boxes), from); } while (at !== rev && ++n < 4 && !stopped); if (stopped) return; d = merge(d, from ? S.boxes : {}, from); since = d.at; show(d); if (!busy) { S.sync = out.length ? 'wait' : 'ok'; emit(); } } catch (e) { if (stopped) return; S.sync = 'off'; S.ready = S.ready || !!cached; emit(); if (!cached && !offline(e)) throw e; } };
  const asked = {};
  const older = id => asked[id] ||= (async () => {
    if (!S.boxes[id] || whole(S.boxes[id]) || !await signed()) return;
    const get = t => all(c, t, ['client_id', 'day'], q => q.eq('client_id', id).lt('day', edge())), [days, weeks] = await Promise.all([get('days'), get('weeks')]), b = { ...S.boxes[id], all: true };
    const add = (f, rows, clean) => { const o = {}; for (const r of rows) { const v = clean(r); if (Object.keys(v).length) o[r.day] = v; } b[f] = { ...o, ...b[f] }; };
    add('days', days, toDay); add('weeks', weeks, r => cleanWeek(r.v)); S.boxes = { ...S.boxes, [id]: b }; overlay(); remember(); emit();
  })().finally(() => { delete asked[id]; });
  const flush = async () => {
    if (busy || stopped || !out.length) return; busy = true; clearTimeout(timer);
    try { if (!await signed()) { busy = false; return; } } catch { S.sync = 'off'; emit(); timer = setTimeout(flush, 15000); busy = false; return; }
    while (out.length && !stopped) {
      const op = out[0];
      try { await send(c, role, op); rev++; if (out[0] === op) out.shift(); else { const i = out.indexOf(op); if (i >= 0) out.splice(i, 1); } set(OK, out); }
      catch (e) { if (offline(e)) { S.sync = 'off'; emit(); timer = setTimeout(flush, 15000); busy = false; return; } out = out.filter(x => x !== op); set(OK, out); S.sync = 'bad'; emit(); busy = false; since = null; remember(); await pull(true); return flush(); }
    }
    busy = false; if (S.sync !== 'ok') { S.sync = 'ok'; emit(); }
  };
  const wake = async () => { if (document.hidden || stopped) return; await flush(); await pull(); listen(); };
  use({
    older,
    push(id, kind, key, val) {
      const v = kind === 'day' ? S.boxes[id].days[key] || null : kind === 'week' ? S.boxes[id].weeks[key] || null : kind === 'meas' ? S.boxes[id].meas[key] || null : kind === 'food' ? S.boxes[id].foods[key] || null : kind === 'plan' ? S.boxes[id].plan : val;
      out = out.filter((x, i) => i === 0 && busy || !(x[0] === id && x[1] === kind && x[2] === key));
      out.push([id, kind, key ?? null, v]); set(OK, out); remember(); flush();
    },
    async addClient(name, color, plan) { const b = fresh('x', name, color, plan), id = crypto.randomUUID(); const r = await c.from('clients').insert({ id, name: b.name, color: b.color, plan: b.plan }); if (r.error) throw r.error; await pull(); return id; },
    async newLink(id) { const { data, error } = await c.rpc('reset_link', { c: id }); if (error) throw error; S.boxes = { ...S.boxes, [id]: { ...S.boxes[id], link: data } }; emit(); return data; },
    async remove(id) { const r = await c.from('clients').delete().eq('id', id); if (r.error) throw r.error; },
    async leave() { for (let i = 0; busy && i < 50; i++) await new Promise(r => setTimeout(r, 100)); await flush(); if (out.length) throw Error('offline'); const r = await c.auth.signOut({ scope: 'local' }); if (r?.error) throw r.error; stopped = true; clearTimeout(keep); await store(CK, null); set(OK, null); localStorage.removeItem('rel.role'); },
    stop() { stopped = true; clearTimeout(timer); clearTimeout(keep); removeEventListener('online', wake); document.removeEventListener('visibilitychange', wake); if (chan) c.removeChannel(chan); },
  });
  addEventListener('online', wake); document.addEventListener('visibilitychange', wake);
  try { localStorage.setItem('rel.role', role); } catch { /* bez pamięci */ } 
  // zmiany drugiej strony na żywo; własne, jeszcze niewysłane, mają pierwszeństwo
  const mine = (id, kind, key) => out.some(o => o[0] === id && o[1] === kind && o[2] === key);
  const got = (kind, f, by = 'day') => p => { const r = p.new || {}, id = r.client_id; if (!S.boxes[id] || mine(id, kind, r[by])) return; rev++; const b = { ...S.boxes[id] }; mutate(b, kind, r[by], f(r)); S.boxes = { ...S.boxes, [id]: b }; remember(); emit(); };
  const listen = () => { if (chan || !c || stopped) return; let again = false; chan = c.channel('zmiany')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'days' }, got('day', toDay))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'weeks' }, got('week', r => r.v))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'measures' }, got('meas', r => r.v))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'foods' }, got('food', r => r.v, 'id'))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'clients' }, () => pull())
    .subscribe(s => { if (s === 'SUBSCRIBED') { if (again) pull(); again = true; } }); }; // po zerwaniu połączenia doczytujemy, co uciekło
  await pull(); listen(); flush();
  if (role === 'c' && !box()) { S.ready = true; emit(); }
  return true;
}
