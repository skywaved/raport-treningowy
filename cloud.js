// Konta: Supabase. Kto co może, pilnuje baza (schema.sql), nie ten plik.
import { S, box, emit, fresh, mutate, use } from './store.js';
import { cleanDay, cleanWeek, cleanMeas, cleanFood } from './model.js';
import { URL as BASE, KEY } from './config.js';

export const on = () => !!(BASE && KEY);
const make = async role => (await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm')).createClient(BASE, KEY, { auth: { storageKey: `rel-${role}`, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
const kept = {}; export const client = role => kept[role] ||= make(role).catch(e => { kept[role] = null; throw e; });
const get = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const set = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* pełna pamięć: działamy dalej bez kopii */ } };
const offline = e => !navigator.onLine || /fetch|network|load failed|timeout/i.test(e?.message || '') || e?.status >= 500 || e?.status === 429 || e?.status === 0;

/* ---------- logowanie ---------- */
export async function trainerIn(email, pass, name) {
  const c = await client('t');
  const { data, error } = name ? await c.auth.signUp({ email, password: pass }) : await c.auth.signInWithPassword({ email, password: pass });
  if (error) throw error;
  if (!data.session) throw Error('confirm');
  const uid = data.user.id;
  if (get('rel.uid.t') !== uid) { set('rel.cache.t', null); set('rel.out.t', null); set('rel.uid.t', uid); } // inny trener na tym komputerze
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
  if (!get('rel.cache.c')?.boxes?.[data]) { set('rel.cache.c', null); set('rel.out.c', null); } // ta sama osoba: niewysłane wpisy zostają
  await begin('c'); return true;
}

/* ---------- dane ---------- */
const toBox = r => { const b = fresh(r.id, r.name, r.color, r.plan); b.archived = r.archived; b.seenT = stamp(r.seen_t); b.seenC = stamp(r.seen_c); return b; };
const stamp = x => x ? new Date(x).toISOString() : null;
const toDay = r => cleanDay({ k: r.k ?? undefined, p: r.p ?? undefined, w: r.w == null ? undefined : Number(r.w), s: r.s, m: r.m });
const toNote = r => ({ by: r.by, body: r.body, day: r.day, at: stamp(r.at) });
async function all(c, table, order) {
  const out = []; for (let i = 0; ; i += 1000) { let q = c.from(table).select('*'); for (const o of order) q = q.order(o); const { data, error } = await q.range(i, i + 999); if (error) throw error; out.push(...data); if (data.length < 1000) return out; }
}
async function load(c) {
  const [cl, keys, days, weeks, meas, foods, notes, tr] = await Promise.all([all(c, 'clients', ['id']), all(c, 'client_keys', ['client_id']), all(c, 'days', ['client_id', 'day']), all(c, 'weeks', ['client_id', 'day']), all(c, 'measures', ['client_id', 'day']), all(c, 'foods', ['client_id', 'id']), all(c, 'notes', ['client_id', 'at', 'id']), all(c, 'trainers', ['id'])]);
  const B = {}; for (const r of cl) B[r.id] = toBox(r);
  for (const r of keys) if (B[r.client_id]) B[r.client_id].link = r.token;
  for (const r of days) if (B[r.client_id]) B[r.client_id].days[r.day] = toDay(r);
  for (const r of weeks) if (B[r.client_id]) B[r.client_id].weeks[r.day] = cleanWeek(r.v);
  for (const r of meas) if (B[r.client_id]) B[r.client_id].meas[r.day] = cleanMeas(r.v);
  for (const r of foods) if (B[r.client_id]) { const f = cleanFood(r.v); if (f) B[r.client_id].foods[r.id] = f; }
  for (const r of notes) if (B[r.client_id]) B[r.client_id].notes.push({ id: r.id, ...toNote(r) });
  return { boxes: B, trainer: { name: tr[0]?.name || '' } };
}
async function send(c, role, [id, kind, key, val]) {
  const ok = q => q.then(r => { if (r.error) throw r.error; });
  if (kind === 'day') return ok(val ? c.from('days').upsert({ client_id: id, day: key, k: val.k ?? null, p: val.p ?? null, w: val.w ?? null, s: val.s || [], m: val.m || [] }) : c.from('days').delete().eq('client_id', id).eq('day', key));
  if (kind === 'week' || kind === 'meas') { const t = kind === 'week' ? 'weeks' : 'measures'; return ok(val ? c.from(t).upsert({ client_id: id, day: key, v: val }) : c.from(t).delete().eq('client_id', id).eq('day', key)); }
  if (kind === 'food') return ok(val ? c.from('foods').upsert({ client_id: id, id: key, v: val }) : c.from('foods').delete().eq('client_id', id).eq('id', key));
  if (kind === 'note') { const r = await c.from('notes').insert({ id: key, client_id: id, ...val }); if (r.error && r.error.code !== '23505') throw r.error; return; }
  if (kind === 'unnote') return ok(c.from('notes').delete().eq('id', key));
  if (role === 'c') return ok(c.rpc('client_prefs', { new_color: kind === 'color' ? val : null, seen: kind === 'seen' }));
  return ok(c.from('clients').update(kind === 'seen' ? { seen_t: val } : { [kind]: val }).eq('id', id));
}

// Z kopią na urządzeniu startujemy od razu, także bez sieci i z wygasłym tokenem; reszta dogrywa się w tle.
export async function resume(role) {
  let saved = null; try { saved = localStorage.getItem(`rel-${role}`); } catch { /* brak pamięci */ }
  if (saved && get(`rel.cache.${role}`)) { begin(role).catch(() => { }); return true; }
  const c = await client(role), { data: { session } } = await c.auth.getSession(); return session ? begin(role) : false;
}
export async function begin(role) {
  let c = null; const CK = `rel.cache.${role}`, OK = `rel.out.${role}`;
  let out = get(OK) || [], busy = false, stopped = false, rev = 0, keep, timer, chan;
  const overlay = () => { for (const [id, kind, key, val] of out) mutate(S.boxes[id], kind, key, val); };
  const remember = () => { clearTimeout(keep); keep = setTimeout(() => set(CK, { boxes: S.boxes, trainer: S.trainer }), 400); };
  const show = d => { S.boxes = d.boxes; S.trainer = d.trainer; overlay(); S.boxes = { ...S.boxes }; if (role === 'c') S.me = Object.keys(d.boxes)[0] || null; S.ready = true; remember(); emit(); };
  Object.assign(S, { role, mode: 'cloud', sync: 'ok' });
  const cached = get(CK); if (cached) show(cached);
  // brak sesji to nie brak sieci: wpisy czekają w kolejce, a ekran prosi o ponowne wejście z linku
  const signed = async () => { c ||= await client(role); const { data, error } = await c.auth.getSession(); if (data?.session) return true; if (error && offline(error) || !navigator.onLine) throw error || Error('network'); stopped = true; S.role = null; S.mode = null; try { localStorage.removeItem('rel.role'); } catch { /* bez pamięci */ } emit(); return false; };
  const pull = async () => { try { if (!await signed()) return; let d, at, n = 0; do { at = rev; d = await load(c); } while (at !== rev && ++n < 4 && !stopped); if (stopped) return; show(d); if (!busy) { S.sync = out.length ? 'wait' : 'ok'; emit(); } } catch (e) { if (stopped) return; S.sync = 'off'; S.ready = S.ready || !!cached; emit(); if (!cached && !offline(e)) throw e; } };
  const flush = async () => {
    if (busy || stopped || !out.length) return; busy = true; clearTimeout(timer);
    try { if (!await signed()) { busy = false; return; } } catch { S.sync = 'off'; emit(); timer = setTimeout(flush, 15000); busy = false; return; }
    while (out.length && !stopped) {
      const op = out[0];
      try { await send(c, role, op); rev++; if (out[0] === op) out.shift(); else { const i = out.indexOf(op); if (i >= 0) out.splice(i, 1); } set(OK, out); }
      catch (e) { if (offline(e)) { S.sync = 'off'; emit(); timer = setTimeout(flush, 15000); busy = false; return; } out = out.filter(x => x !== op); set(OK, out); S.sync = 'bad'; emit(); busy = false; await pull(); return flush(); }
    }
    busy = false; if (S.sync !== 'ok') { S.sync = 'ok'; emit(); }
  };
  const wake = async () => { if (document.hidden || stopped) return; await flush(); await pull(); listen(); };
  use({
    push(id, kind, key, val) {
      const v = kind === 'day' ? S.boxes[id].days[key] || null : kind === 'week' ? S.boxes[id].weeks[key] || null : kind === 'meas' ? S.boxes[id].meas[key] || null : kind === 'food' ? S.boxes[id].foods[key] || null : kind === 'plan' ? S.boxes[id].plan : val;
      if (kind !== 'note' && kind !== 'unnote') out = out.filter((x, i) => i === 0 && busy || !(x[0] === id && x[1] === kind && x[2] === key));
      out.push([id, kind, key ?? null, v]); set(OK, out); remember(); flush();
    },
    async addClient(name, color, plan) { const b = fresh('x', name, color, plan), id = crypto.randomUUID(); const r = await c.from('clients').insert({ id, name: b.name, color: b.color, plan: b.plan }); if (r.error) throw r.error; await pull(); return id; },
    async newLink(id) { const { data, error } = await c.rpc('reset_link', { c: id }); if (error) throw error; S.boxes = { ...S.boxes, [id]: { ...S.boxes[id], link: data } }; emit(); return data; },
    async remove(id) { const r = await c.from('clients').delete().eq('id', id); if (r.error) throw r.error; },
    async leave() { for (let i = 0; busy && i < 50; i++) await new Promise(r => setTimeout(r, 100)); await flush(); if (out.length) throw Error('offline'); const r = await c.auth.signOut({ scope: 'local' }); if (r?.error) throw r.error; stopped = true; clearTimeout(keep); set(CK, null); set(OK, null); localStorage.removeItem('rel.role'); },
    stop() { stopped = true; clearTimeout(timer); clearTimeout(keep); removeEventListener('online', wake); document.removeEventListener('visibilitychange', wake); if (chan) c.removeChannel(chan); },
  });
  addEventListener('online', wake); document.addEventListener('visibilitychange', wake);
  try { localStorage.setItem('rel.role', role); } catch { /* bez pamięci */ } 
  // zmiany drugiej strony na żywo; własne, jeszcze niewysłane, mają pierwszeństwo
  const mine = (id, kind, key) => out.some(o => o[0] === id && o[1] === kind && o[2] === key);
  const got = (kind, f, by = 'day') => p => { const r = p.new && Object.keys(p.new).length ? p.new : p.old, id = r.client_id; if (!S.boxes[id] || mine(id, kind, r[by])) return; rev++; const b = { ...S.boxes[id] }; mutate(b, kind, r[by], p.eventType === 'DELETE' ? null : f(r)); S.boxes = { ...S.boxes, [id]: b }; remember(); emit(); };
  const listen = () => { if (chan || !c || stopped) return; let again = false; chan = c.channel('zmiany')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'days' }, got('day', toDay))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'weeks' }, got('week', r => r.v))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'measures' }, got('meas', r => r.v))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'foods' }, got('food', r => r.v, 'id'))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notes' }, p => { if (p.eventType !== 'INSERT') return pull(); const r = p.new; if (!S.boxes[r.client_id]) return; rev++; const b = { ...S.boxes[r.client_id] }; mutate(b, 'note', r.id, toNote(r)); S.boxes = { ...S.boxes, [r.client_id]: b }; remember(); emit(); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'clients' }, () => pull())
    .subscribe(s => { if (s === 'SUBSCRIBED') { if (again) pull(); again = true; } }); }; // po zerwaniu połączenia doczytujemy, co uciekło
  await pull(); listen(); flush();
  if (role === 'c' && !box()) { S.ready = true; emit(); }
  return true;
}
