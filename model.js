// Liczby, daty i wnioski. Bez interfejsu i bez sieci.
import { BASE, per } from './food.js';
export const fmt = (n, d = 0) => n.toLocaleString('pl-PL', { minimumFractionDigits: d, maximumFractionDigits: d });
export const signed = (n, d = 1) => (Number(n.toFixed(d)) > 0 ? '+' : Number(n.toFixed(d)) < 0 ? '−' : '') + fmt(Math.abs(n), d);
export const plural = (n, one, few, many) => n === 1 ? one : n % 10 > 1 && n % 10 < 5 && !(n % 100 > 11 && n % 100 < 15) ? few : many;
export const sum = a => a.reduce((x, y) => x + y, 0);
export const mean = a => a.length ? sum(a) / a.length : null;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const plus = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
export const gap = (a, b) => Math.round((day(b) - day(a)) / 864e5);
export const today = () => iso(new Date());
export const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(day(s)) === s;
export const cap = s => s[0].toUpperCase() + s.slice(1);
export const DOW = ['N', 'P', 'W', 'Ś', 'C', 'P', 'S'];
export const DOW3 = ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb'];
export const dow = s => day(s).getDay();
export const dm = s => `${day(s).getDate()}.${String(day(s).getMonth() + 1).padStart(2, '0')}`;
export const weekday = s => cap(day(s).toLocaleDateString('pl-PL', { weekday: 'long' }));
export const dayMonth = s => day(s).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' });
export const ago = d => { const n = gap(d, today()); return n <= 0 ? 'dziś' : n === 1 ? 'wczoraj' : `${n} dni temu`; };
export const clock = at => { const d = new Date(at), t = d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }); return iso(d) === today() ? t : `${dm(iso(d))}, ${t}`; };

/* ---------- kolory podopiecznych: dwa odcienie płynu ---------- */
export const TINTS = {
  morze: ['Morze', 195, 245], malina: ['Malina', 5, 345], mango: ['Mango', 72, 42],
  las: ['Las', 160, 175], wrzos: ['Wrzos', 320, 295], cytryna: ['Cytryna', 118, 145],
};

/* ---------- pomiary ---------- */
export const PARTS = [
  { id: 'chest', n: 'Klatka', at: 'w najszerszym miejscu' },
  { id: 'waist', n: 'Talia', at: 'w najwęższym miejscu' },
  { id: 'belly', n: 'Pas', at: 'na wysokości pępka' },
  { id: 'armR', n: 'Biceps luźny', at: 'ręka opuszczona', two: 1 },
  { id: 'armF', n: 'Biceps napięty', at: 'w najszerszym miejscu', two: 1 },
  { id: 'thighT', n: 'Udo góra', at: 'w najszerszym miejscu', two: 1 },
  { id: 'thighB', n: 'Udo dół', at: '3 cm nad kolanem', two: 1 },
  { id: 'calf', n: 'Łydka', at: 'w najszerszym miejscu' },
];
export const KEYS = PARTS.flatMap(p => p.two ? [p.id + 'P', p.id + 'L'] : [p.id]);
export const partOf = k => PARTS.find(p => p.id === k || p.two && (p.id + 'P' === k || p.id + 'L' === k));
export const keyName = k => { const p = partOf(k); return p.two ? `${p.n} ${k.slice(-1)}` : p.n; };

/* ---------- walidacja wszystkiego, co przychodzi z zewnątrz ---------- */
const num = (x, a, b) => typeof x === 'number' && isFinite(x) && x >= a && x <= b ? x : null;
const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
export function cleanPlan(p = {}) {
  p = p && typeof p === 'object' ? p : {};
  return {
    start: isDate(p.start) ? p.start : today(), goal: str(p.goal, 160),
    dir: ['down', 'keep', 'up'].includes(p.dir) ? p.dir : 'down',
    kcal: num(p.kcal, 1, 20000), p: num(p.p, 1, 1000), f: num(p.f, 0, 1000), c: num(p.c, 0, 3000),
    sup: (Array.isArray(p.sup) ? p.sup : []).slice(0, 20).map(s => ({ n: str(s?.n, 40), d: str(s?.d, 40) })).filter(s => s.n),
  };
}
export function cleanDay(d = {}) {
  const o = {}, k = num(d.k, 0, 20000), p = num(d.p, 0, 1000), w = num(d.w, 20, 400);
  if (k !== null) o.k = Math.round(k); if (p !== null) o.p = Math.round(p); if (w !== null) o.w = Math.round(w * 10) / 10;
  if (Array.isArray(d.m)) { const m = d.m.slice(0, 40).map(cleanMeal).filter(Boolean); if (m.length) o.m = m; }
  if (Array.isArray(d.s)) { const s = d.s.map(x => str(x, 40)).filter(Boolean).slice(0, 20); if (s.length) o.s = s; }
  return o;
}
function cleanMeal(m) { const n = str(m?.n, 60), g = num(m?.g, 1, 20000), k = num(m?.k, 0, 20000), p = num(m?.p, 0, 1000); return n && g !== null && k !== null && p !== null ? { n, g: Math.round(g), k: Math.round(k), p: Math.round(p), ...(typeof m.r === 'string' ? { r: m.r.slice(0, 40) } : {}) } : null; }
// Przepis (t: 'r', składniki na 100 g i waga gotowego dania) albo własny produkt (t: 'p').
export function cleanFood(v) {
  const n = str(v?.n, 60).trim(); if (!n) return null;
  if (v.t === 'p') { const k = num(v.k, 0, 900), p = num(v.p, 0, 100); return k === null || p === null ? null : { t: 'p', n, k, p }; }
  const ing = (Array.isArray(v.ing) ? v.ing : []).slice(0, 40).map(i => ({ n: str(i?.n, 60), g: num(i?.g, 0, 20000), k: num(i?.k, 0, 900), p: num(i?.p, 0, 100) })).filter(i => i.n && i.g && i.k !== null && i.p !== null), w = num(v.w, 1, 100000);
  return ing.length ? { t: 'r', n, ing, ...(w ? { w: Math.round(w) } : {}) } : null;
}
export function cleanWeek(w = {}) {
  const o = {};
  for (const f of ['gym', 'mood', 'sleep', 'self']) { const x = num(w[f], 0, f === 'gym' ? 30 : 10); if (x !== null) o[f] = Math.round(x); }
  const st = num(w.steps, 0, 2e6); if (st !== null) o.steps = Math.round(st);
  for (const f of ['cardio', 'other', 'note']) { const x = str(w[f], f === 'note' ? 2000 : 200); if (x) o[f] = x; }
  return o;
}
export function cleanMeas(v = {}) { const o = {}; for (const k of KEYS) { const x = num(v[k], 1, 400); if (x !== null) o[k] = Math.round(x * 10) / 10; } return o; }

// Dane z pierwszej wersji strony (telefon, kopia zapasowa albo link #z=).
export function fromV1(r) {
  if (!r?.plan || !isDate(r.plan.start)) return null;
  const plan = cleanPlan(r.plan), days = {}, weeks = {}, meas = {};
  if (/mas/i.test(plan.goal) && !/reduk/i.test(plan.goal)) plan.dir = 'up';
  for (const [k, d] of Object.entries(r.days || {}).slice(0, 1500)) if (isDate(k) && d) { const o = cleanDay(d); if (Object.keys(o).length) days[k] = o; }
  for (const [n, w] of Object.entries(r.weeks || {}).slice(0, 110)) if (/^\d{1,3}$/.test(n) && w) { const o = cleanWeek(w); if (Object.keys(o).length) weeks[plus(plan.start, (n - 1) * 7)] = o; }
  for (const m of (Array.isArray(r.meas) ? r.meas : []).slice(0, 60)) if (isDate(m?.date)) { const v = cleanMeas(m.v); if (Object.keys(v).length) meas[m.date] = v; }
  return { name: str(r.plan.name, 40) || 'Ja', plan, days, weeks, meas };
}

/* ---------- widoki na dane jednego podopiecznego ---------- */
export const D = (b, d) => b.days[d] || {};
export const weekStart = (b, d) => plus(b.plan.start, Math.floor(gap(b.plan.start, d) / 7) * 7);
export const weekNo = (b, d) => Math.floor(gap(b.plan.start, d) / 7) + 1;
export const weekDays = s => Array.from({ length: 7 }, (_, i) => plus(s, i));
export const weekRow = (b, s) => { for (const d of weekDays(s)) if (b.weeks[d]) return { key: d, v: b.weeks[d] }; return { key: s, v: null }; };
export const vals = (b, days, f) => days.map(d => D(b, d)[f]).filter(x => x !== undefined);
export const lastW = (b, before = '9999') => { const k = Object.keys(b.days).filter(d => d < before && b.days[d].w !== undefined).sort().pop(); return k ? b.days[k].w : null; };
export const lastDay = b => Object.keys(b.days).filter(d => d <= today()).sort().pop() || null;
export const measList = b => Object.keys(b.meas).sort().map(date => ({ date, v: b.meas[date] }));

// 0..1: ile z dzisiejszych rzeczy jest wpisane
export function done(b, d) {
  const x = D(b, d), n = b.plan.sup.length;
  const got = (x.k !== undefined) + (x.p !== undefined) + (x.w !== undefined);
  return n ? (got + Math.min(1, (x.s || []).filter(s => b.plan.sup.some(q => q.n === s)).length / n)) / 4 : got / 3;
}
export const core = (b, d) => { const x = D(b, d); return x.k !== undefined && x.p !== undefined && x.w !== undefined; };
export function streak(b) { let d = today(), n = 0; if (!core(b, d)) d = plus(d, -1); while (core(b, d)) { n++; d = plus(d, -1); } return n; }

export function weekStats(b, s) {
  const days = weekDays(s), k = vals(b, days, 'k'), p = vals(b, days, 'p'), w = vals(b, days, 'w'), prev = vals(b, weekDays(plus(s, -7)), 'w');
  return { days, k: mean(k), kn: k.length, ksum: sum(k), p: mean(p), w: mean(w), dw: w.length && prev.length ? mean(w) - mean(prev) : null, filled: days.filter(d => core(b, d)).length };
}

// Wygładzona waga: codzienne wahania wody nie przesłaniają kierunku.
export function trend(b) {
  const pts = Object.keys(b.days).filter(d => b.days[d].w !== undefined).sort(); let t = null, last = null;
  return pts.map(d => { const w = b.days[d].w; if (t === null) t = w; else { const a = 1 - .82 ** gap(last, d); t += a * (w - t); } last = d; return { d, w, t }; });
}
// kg na dzień z ostatnich `n` dni (regresja liniowa)
export function slope(b, n = 21) {
  const from = plus(today(), -n + 1), p = Object.keys(b.days).filter(d => d >= from && b.days[d].w !== undefined).map(d => [gap(from, d), b.days[d].w]);
  if (p.length < 6 || Math.max(...p.map(x => x[0])) - Math.min(...p.map(x => x[0])) < 9) return null;
  const mx = mean(p.map(x => x[0])), my = mean(p.map(x => x[1]));
  return sum(p.map(([x, y]) => (x - mx) * (y - my))) / sum(p.map(([x]) => (x - mx) ** 2));
}
// Szacowane zapotrzebowanie: średnie kalorie minus energia ze zmiany masy (ok. 7700 kcal na kg).
export function tdee(b, n = 21) {
  const from = plus(today(), -n + 1), k = Object.keys(b.days).filter(d => d >= from && d < today() && b.days[d].k !== undefined).map(d => b.days[d].k), s = slope(b, n);
  return s === null || k.length < 10 ? null : Math.round((mean(k) - s * 7700) / 10) * 10;
}

// Na co trener ma spojrzeć, od najważniejszego. Krótko, po ludzku.
export function flags(b) {
  const out = [], t = today(), last = lastDay(b), P = b.plan;
  if (!last) return [{ lvl: 1, t: 'Jeszcze bez wpisów' }];
  const quiet = gap(last, t); if (quiet >= 2) out.push({ lvl: 2, t: `Brak wpisów od ${quiet} dni` });
  const s = slope(b), w = lastW(b), pc = s !== null && w ? s * 7 / w * 100 : null;
  if (pc !== null) {
    if (P.dir === 'down' && pc < -1) out.push({ lvl: 2, t: `Szybki spadek: ${fmt(-pc, 1)}% tygodniowo` });
    else if (P.dir === 'down' && pc > -.12) out.push({ lvl: 2, t: 'Waga stoi od 3 tygodni' });
    else if (P.dir === 'up' && pc > .6) out.push({ lvl: 2, t: `Szybki wzrost: ${fmt(pc, 1)}% tygodniowo` });
    else if (P.dir === 'up' && pc < .05) out.push({ lvl: 2, t: 'Masa nie rośnie' });
  }
  const wk = Array.from({ length: 7 }, (_, i) => plus(t, -1 - i));
  const k = vals(b, wk, 'k'), p = vals(b, wk, 'p');
  if (P.p && p.length >= 4) { const low = p.filter(x => x < P.p * .9).length; if (low >= 4) out.push({ lvl: 1, t: `Mało białka w ${low} z ${p.length} dni` }); }
  if (P.kcal && k.length >= 4) { const m = mean(k) - P.kcal; if (Math.abs(m) > P.kcal * .08) out.push({ lvl: 1, t: `Kalorie ${signed(m, 0)} dziennie względem planu` }); }
  const wr = Object.keys(b.weeks).sort().pop(), c = wr && gap(wr, t) < 14 ? b.weeks[wr] : null;
  if (c?.sleep && c.sleep <= 4) out.push({ lvl: 1, t: `Słaby sen: ${c.sleep}/10` });
  if (c?.mood && c.mood <= 4) out.push({ lvl: 1, t: `Słabe samopoczucie: ${c.mood}/10` });
  return out.sort((a, z) => z.lvl - a.lvl);
}
export const unread = (b, me) => { const seen = me === 't' ? b.seenT : b.seenC; return b.notes.filter(n => n.by !== me && (!seen || n.at > seen)).length; };

export function csv(b) {
  const rows = [['data', 'kcal', 'białko', 'waga', 'suplementy', 'posiłki']], q = s => `"${String(s ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  for (const d of Object.keys(b.days).sort()) { const x = b.days[d]; rows.push([d, x.k ?? '', x.p ?? '', x.w === undefined ? '' : fmt(x.w, 1), (x.s || []).join(', '), (x.m || []).map(m => `${m.n} ${m.g} g`).join(', ')]); }
  return '\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n');
}

/* ---------- dane przykładowe ---------- */
export function demo() {
  const t = today(), db = { made: t, trainer: { id: 't', name: 'Marek' }, me: 'ola', clients: {} };
  const rnd = seed => () => { seed = (seed * 16807) % 2147483647; return (seed & 0xfffffff) / 0x10000000; };
  const mk = (id, name, color, o) => {
    const r = rnd(o.seed), start = plus(t, -o.len + 1), b = { id, name, color, plan: cleanPlan({ start, ...o.plan }), days: {}, weeks: {}, meas: {}, foods: {}, notes: [], seenT: null, seenC: null, link: 'demo' };
    let water = 0;
    for (let i = 0; i < o.len - (o.quiet || 0); i++) {
      const d = plus(start, i), last = i === o.len - 1; if (!last && r() < (o.skip || .03)) continue;
      water = water * .55 + (r() - .5) * .75;
      const w = o.from + o.perDay * (o.stall && i > o.len - 22 ? o.len - 22 : i) + water;
      const x = { k: Math.round((o.plan.kcal * (1 + (o.over || 0)) + (r() - .5) * 360) / 10) * 10, p: Math.round(o.plan.p * (o.lowP || 1) + (r() - .5) * 30), w: Math.round(w * 10) / 10, s: b.plan.sup.filter(() => r() < .9).map(s => s.n) };
      b.days[d] = last && o.part ? { k: Math.round(o.plan.kcal * .58 / 10) * 10, p: Math.round(o.plan.p * .55), s: b.plan.sup.slice(0, 1).map(s => s.n) } : x;
    }
    for (let i = 0; i + 7 <= o.len - (o.quiet || 0); i += 7) b.weeks[plus(start, i)] = { gym: 3 + Math.round(r()), steps: Math.round((52 + r() * 22)) * 1000, mood: Math.round(6 + r() * 3), sleep: o.sleep && i + 14 > o.len ? 4 : Math.round(6 + r() * 3), self: Math.round(6 + r() * 3), cardio: '2 × 30 min' };
    (o.meas || []).forEach((v, i, a) => { b.meas[plus(start, Math.round(i * (o.len - 6) / Math.max(1, a.length - 1)))] = v; });
    (o.notes || []).forEach(([by, back, body, dd]) => { const at = new Date(); at.setDate(at.getDate() - back); at.setHours(9 + back % 9, 12 + back * 7 % 40); b.notes.push({ id: id + b.notes.length, by, body, day: dd ? plus(t, -dd) : null, at: at.toISOString() }); });
    b.notes.sort((x, y) => x.at < y.at ? -1 : 1); b.seenT = o.seen ? new Date().toISOString() : null;
    db.clients[id] = b;
  };
  const sup = [{ n: 'Omega 3', d: '1 porcja' }, { n: 'Witamina D', d: '2000 j.' }, { n: 'Kreatyna', d: '5 g' }, { n: 'Woda', d: 'min. 2,5 l' }];
  const M = (a, k = 1) => Object.fromEntries(KEYS.map((key, i) => [key, Math.round(a[i] * k * 10) / 10]));
  mk('ola', 'Ola', 'morze', { seed: 41, len: 40, from: 71.8, perDay: -.062, part: 1, plan: { kcal: 1900, p: 125, f: 62, c: 210, dir: 'down', goal: 'Redukcja, mocniejsze nogi', sup },
    meas: [M([94, 76.5, 84, 29, 28.6, 31, 30.5, 59.5, 59, 41.5, 41, 37.5]), M([93, 75, 82, 29, 28.7, 31.2, 30.6, 58.6, 58.2, 41, 40.6, 37.3]), M([92.4, 73.6, 80.2, 29.2, 28.9, 31.6, 31, 57.8, 57.5, 40.6, 40.2, 37.2])],
    notes: [['t', 12, 'Świetny tydzień. Dołóż 15 minut spaceru po treningu.'], ['c', 5, 'Kolano lekko ciągnie przy wykrokach.', 5], ['t', 4, 'Zamień wykroki na wejścia na skrzynię, niska wysokość.'], ['c', 0, 'Dziś kolacja na mieście, mogę przekroczyć kalorie.', 0]] });
  const ola = db.clients.ola, g = rnd(23), base = n => { const f = BASE.find(f => f.n === n); return { n, k: f.k, p: f.p }; }, rec = (n, w, ...i) => ({ t: 'r', n, w, ing: i.map(([a, q]) => ({ ...base(a), g: q })) });
  ola.foods = {
    carb: rec('Carbonara', 1180, ['Makaron suchy', 400], ['Boczek wędzony', 150], ['Jajko', 220], ['Parmezan', 60]),
    curry: rec('Kurczak curry z ryżem', 1750, ['Pierś z kurczaka surowa', 600], ['Ryż basmati suchy', 250], ['Mleczko kokosowe', 400], ['Papryka', 200], ['Olej rzepakowy', 15]),
    owsianka: rec('Owsianka z borówkami', 420, ['Płatki owsiane', 60], ['Mleko 2%', 250], ['Borówki', 100], ['Odżywka białkowa WPC', 25]),
  };
  const dish = (r, q) => { const f = ola.foods[r] || base(r), v = per(f); return { n: f.n, g: q, k: Math.round(v.k * q / 100), p: Math.round(v.p * q / 100), ...(ola.foods[r] ? { r } : {}) }; };
  for (let i = 0; i < 12; i++) { const x = ola.days[plus(t, -i)]; if (!x) continue; x.m = [dish('owsianka', 380 + Math.round(g() * 40)), dish(i % 3 === 1 ? 'carb' : 'curry', 360 + Math.round(g() * 60)), ...(i ? [dish('Skyr naturalny', 150)] : [])]; if (!i) { x.k = x.m.reduce((s, m) => s + m.k, 0); x.p = x.m.reduce((s, m) => s + m.p, 0); } }
  mk('tomek', 'Tomek', 'mango', { seed: 77, len: 54, from: 94.6, perDay: -.075, stall: 1, over: .11, seen: 1, plan: { kcal: 2400, p: 180, f: 75, c: 250, dir: 'down', goal: 'Zejść poniżej 88 kg', sup: sup.slice(0, 3) },
    meas: [M([112, 98, 104, 36, 35.6, 39, 38.4, 63, 62.5, 46, 45.8, 41]), M([110.5, 95, 100, 36, 35.7, 39.3, 38.7, 62, 61.6, 45.6, 45.2, 40.8])], notes: [['t', 9, 'Sprawdźmy wagę kuchenną, kalorie wyglądają na zaniżone.'], ['c', 8, 'Racja, nie liczyłem oliwy.']] });
  mk('kuba', 'Kuba', 'las', { seed: 15, len: 33, from: 72.1, perDay: .036, lowP: .8, seen: 1, plan: { kcal: 3100, p: 160, f: 90, c: 410, dir: 'up', goal: 'Masa, plecy i ramiona', sup }, meas: [M([98, 80, 82, 33, 32.8, 36, 35.5, 57, 56.6, 41, 41, 37]), M([99.4, 80.4, 82.6, 33.6, 33.3, 36.8, 36.2, 57.9, 57.6, 41.4, 41.3, 37.4])] });
  mk('magda', 'Magda', 'malina', { seed: 102, len: 47, from: 66.4, perDay: -.04, sleep: 1, plan: { kcal: 1750, p: 115, f: 58, c: 190, dir: 'down', goal: 'Forma na wiosnę', sup: sup.slice(1) }, notes: [['c', 1, 'Mało śpię, dużo pracy w tym tygodniu.']] });
  mk('piotr', 'Piotr', 'wrzos', { seed: 9, len: 26, quiet: 4, from: 83.2, perDay: -.02, seen: 1, plan: { kcal: 2600, p: 165, f: 80, c: 305, dir: 'keep', goal: 'Utrzymanie, bieganie', sup: sup.slice(0, 2) } });
  return db;
}
