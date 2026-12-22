// Strona podopiecznego: dziś, postępy, trener.
import { html, useState, useEffect, useRef, Icon, Num, Sheet, Vial, Tubes, Fig, Dial, Pad, Seg, Face, Line, toast, buzz, go, tint, theFigure, copy, saveFile, still, motion, useHero } from './ui.js';
import { S, box, put, patchDay, addNote, seen, leave, readOwn } from './store.js';
import * as M from './model.js';
import { linkFor, QR, demoBar } from './app.js';
import { Plan } from './trener.js';
import { Meal } from './posilki.js';
const { fmt, signed, D, today, plus, plural, PARTS, KEYS } = M;

/* ---------- główny widok ---------- */
export function Client() {
  const b = box(), [tab, setTab] = useState('day'), [d, setD] = useState(today()), [open, setOpen] = useState(null);
  const news = M.unread(b, 'c'), pick = t => t !== tab && go(() => { setTab(t); scrollTo(0, 0); });
  useEffect(() => { if (tab === 'chat' && news) seen(b.id); }, [tab, news]);
  const now = useRef(today()), [, tick] = useState(0);
  useEffect(() => { // aplikacja otwarta przez noc: rano ma być dziś, nie wczoraj
    const f = () => { const t = today(), old = now.current; if (document.hidden || t === old || document.querySelector('dialog[open]')) return; now.current = t; setD(x => x === old ? t : x); tick(n => n + 1); };
    document.addEventListener('visibilitychange', f); const i = setInterval(f, 20000); return () => { document.removeEventListener('visibilitychange', f); clearInterval(i); };
  }, []);
  const isT = d === today();
  return html`<div class="app klient tint" style=${tint(b.color)}>
    ${demoBar()}
    <header class="top"><div>${tab === 'day' ? html`<h1 key=${d}>${isT ? 'Dziś' : M.weekday(d)}</h1><p>${isT ? `${M.weekday(d)}, ` : ''}${M.dayMonth(d)}</p>` : html`<h1>${tab === 'way' ? 'Postępy' : S.trainer.name || 'Trener'}</h1>`}</div>
      <button class="me" onClick=${() => setOpen('me')} aria-label="Ustawienia"><${Vial} v=${.55} text=${b.name[0]} size=${46} /></button></header>
    <main key=${tab}>${tab === 'day' ? html`<${Day} b=${b} d=${d} setD=${setD} open=${open} setOpen=${setOpen} />` : tab === 'way' ? html`<${Way} b=${b} setOpen=${setOpen} />` : html`<${Coach} b=${b} />`}</main>
    <nav class="tabs" aria-label="Widoki">${[['day', 'day', 'Dziś'], ['way', 'chart', 'Postępy'], ['chat', 'chat', 'Trener']].slice(0, S.mode === 'own' ? 2 : 3).map(([k, i, t]) => html`<button key=${k} aria-current=${tab === k ? 'page' : null} onClick=${() => pick(k)}><span><${Icon} n=${i} />${k === 'chat' && news > 0 && html`<b class="dot">${news}</b>`}</span>${t}</button>`)}</nav>
    ${open === 'me' && html`<${Me} b=${b} onClose=${x => setOpen(x || null)} />`}
    ${open === 'plan' && html`<${Plan} b=${b} own onClose=${() => setOpen(null)} />`}
    ${open === 'week' && html`<${CheckIn} b=${b} s=${dueWeek(b) || M.weekStart(b, today())} onClose=${() => setOpen(null)} />`}
    ${open?.week && html`<${CheckIn} b=${b} s=${open.week} onClose=${() => setOpen(null)} />`}
    ${open === 'meas' && html`<${Measure} b=${b} onClose=${() => setOpen(null)} />`}
    ${open === 'shape' && html`<${Shape} b=${b} onClose=${() => setOpen(null)} />`}
    ${open?.see && html`<${WeekSheet} b=${b} s=${open.see} onClose=${() => setOpen(null)} onEdit=${() => setOpen({ week: open.see })} />`}
  </div>`;
}

// Tydzień do podsumowania: bieżący w ostatnim dniu albo poprzedni, jeśli został pusty.
export function dueWeek(b) {
  const s = M.weekStart(b, today()), prev = plus(s, -7), has = x => M.weekDays(x).some(d => b.days[d]);
  if (M.gap(s, today()) === 6 && !M.weekRow(b, s).v && has(s)) return s;
  return prev >= b.plan.start && M.gap(s, today()) <= 2 && !M.weekRow(b, prev).v && has(prev) ? prev : null;
}

/* ---------- dziś ---------- */
function Day({ b, d, setD, open, setOpen }) {
  const x = D(b, d), P = b.plan, sup = P.sup, got = (x.s || []).filter(n => sup.some(s => s.n === n)).length, [live, setLive] = useState(null);
  const week = M.weekStart(b, d), weeks = [], first = M.weekStart(b, Object.keys(b.days).sort()[0] || P.start); for (let s = M.weekStart(b, today()); s >= first && weeks.length < 60; s = plus(s, -7)) weeks.unshift(s); if (!weeks.includes(week)) weeks.unshift(week);
  const strip = useRef(); useEffect(() => { const el = strip.current, i = weeks.indexOf(week); if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'instant' }); }, [weeks.length]);
  const full = M.core(b, d), was = useRef({ d, full }), k = live?.k ?? x.k, level = P.kcal ? (k || 0) / P.kcal : k ? .6 : 0;
  useEffect(() => { if (was.current.d === d && full && !was.current.full) { theFigure().celebrate(); buzz([10, 60, 20, 60, 30]); } was.current = { d, full }; }, [full, d]);
  const all = ['k', 'p', 'w', ...(sup.length ? ['s'] : [])], miss = all.filter(f => f === 's' ? !got : x[f] === undefined), due = d === today() && dueWeek(b), n = M.streak(b);
  const row = (f, name, val, sub, bar) => html`<button class=${`met${val === null ? ' empty' : ''}`} key=${f} onClick=${() => setOpen({ day: [f] })}><span>${name}</span>${val === null ? html`<strong class="add"><${Icon} n="plus" s=${26} /></strong>` : html`<strong>${val}</strong>`}<em>${sub}</em>${bar !== undefined && html`<i><u style=${`width:${Math.min(1, bar) * 100}%`}></u></i>`}</button>`;
  return html`<section class="today">
    <div class="strip" ref=${strip}>${weeks.map(s => html`<${Tubes} key=${s} b=${b} days=${M.weekDays(s)} sel=${d} onPick=${x => { buzz(6); setD(x); }} mark=${q => b.notes.some(n => n.by === 't' && n.day === q)} />`)}</div>
    <div class="stage"><${Fig} color=${b.color} level=${level} cls="hero" />
      <div class="mets">
        ${row('k', 'Kalorie', x.k === undefined ? null : html`<${Num} v=${x.k} />`, P.kcal ? `z ${fmt(P.kcal)} kcal` : 'kcal')}
        ${row('p', 'Białko', x.p === undefined ? null : html`<${Num} v=${x.p} /><small>g</small>`, P.p ? `z ${P.p} g` : 'g', P.p ? (x.p || 0) / P.p : undefined)}
        ${row('w', 'Waga', x.w === undefined ? null : html`<${Num} v=${x.w} d=${1} /><small>kg</small>`, wsub(b, d, x))}
        ${sup.length > 0 && row('s', 'Suplementy', got ? html`${got}<small>z ${sup.length}</small>` : null, html`<span class="pips">${sup.map(s => html`<i key=${s.n} class=${x.s?.includes(s.n) ? 'on' : ''}></i>`)}</span>`)}
      </div></div>
    <div class="cta"><button class="btn big line" onClick=${() => setOpen({ meal: 1 })}><${Icon} n="food" s=${22} /> Posiłek</button>${due ? html`<button class="btn big" onClick=${() => setOpen('week')}>Podsumuj tydzień</button>` : miss.length ? html`<button class="btn big" onClick=${() => setOpen({ day: miss, flow: 1 })}>${miss.length === all.length ? 'Uzupełnij dzień' : 'Dokończ dzień'}</button>` : html`<p class="ok"><${Icon} n="check" /> ${n > 1 && d === today() ? `${n} ${plural(n, 'dzień', 'dni', 'dni')} z rzędu` : 'Komplet'}</p>`}</div>
    ${open?.meal && html`<${Meal} b=${b} d=${d} setLive=${setLive} onClose=${() => { setLive(null); setOpen(null); }} />`}
    ${open?.day && html`<${Entry} key=${open.day.join() + d} b=${b} d=${d} steps=${open.day} setLive=${setLive} onMeal=${() => { setLive(null); setOpen({ meal: 1 }); }} onClose=${() => { setLive(null); setOpen(null); }} />`}
  </section>`;
}
const wsub = (b, d, x) => { const l = M.lastW(b, d); return l === null ? 'kg' : x.w === undefined ? `ostatnio ${fmt(l, 1)} kg` : Math.abs(x.w - l) < .05 ? 'bez zmian' : `${signed(x.w - l)} kg`; };

/* ---------- wpisywanie: jedna rzecz na raz ---------- */
function Entry({ b, d, steps, setLive, onMeal, onClose }) {
  const [i, setI] = useState(0), f = steps[i], x = D(b, d), P = b.plan;
  const [t, setT] = useState(() => ({ k: x.k === undefined ? '' : String(x.k), p: x.p === undefined ? '' : String(x.p) })), [w, setW] = useState(x.w ?? M.lastW(b, d) ?? M.lastW(b) ?? 75), [type, setType] = useState(null);
  const touched = useRef({}), now = useRef(); now.current = { t, w, type };
  const parse = s => { const n = Number(String(s).replace(',', '.')); return s === '' || !Number.isFinite(n) ? null : n; };
  const save = g => { const c = now.current; if (!touched.current[g]) return true; if (g === 's') return true; let v = g === 'w' ? (c.type === null ? c.w : parse(c.type)) : parse(c.t[g]); if (g === 'w' && v !== null && (v < 20 || v > 400)) { toast('Waga od 20 do 400 kg'); return false; } if (g === 'k' && v > 20000) v = 20000; if ((D(box(b.id), d)[g] ?? null) !== v) { patchDay(b.id, d, { [g]: v }); if (g === 'k' && v) theFigure().splash(6); } touched.current[g] = false; return true; };
  useEffect(() => { const s = () => save(f); addEventListener('pagehide', s); return () => { removeEventListener('pagehide', s); save(f); }; }, [f]);
  useHero();
  const set = v => { touched.current[f] = true; setT({ ...t, [f]: v }); if (f === 'k') setLive({ k: Number(v) || 0 }); };
  const bump = n => { buzz(8); set(String(Math.max(0, (Number(t[f]) || 0) + n))); if (f === 'k') theFigure().splash(Math.min(14, 3 + n / 50 | 0)); };
  const next = close => { if (f === 'w' && type === null) touched.current.w = true; if (!save(f)) return; buzz(8); i < steps.length - 1 ? setI(i + 1) : close(); };
  const goal = f === 'k' ? P.kcal : P.p, val = Number(t[f]) || 0, left = goal ? goal - val : 0;
  const toggle = n => { buzz(8); const cur = D(box(b.id), d).s || []; patchDay(b.id, d, { s: cur.includes(n) ? cur.filter(q => q !== n) : [...cur, n] }); };
  const names = { k: 'Kalorie', p: 'Białko', w: 'Waga', s: 'Suplementy' };
  return html`<${Sheet} title=${names[f]} cls="entry" onClose=${onClose}>${close => html`
    ${steps.length > 1 && html`<div class="prog">${steps.map((s, j) => html`<i key=${s} class=${j <= i ? 'on' : ''}></i>`)}</div>`}
    <div class="step" key=${f}>
    ${(f === 'k' || f === 'p') && html`<p class=${`bigv${t[f] === '' ? ' ghost' : ''}`} aria-live="polite">${t[f] === '' ? '0' : fmt(val)}<small>${f === 'k' ? 'kcal' : 'g'}</small></p><p class="hint">${goal ? left > 0 ? `do celu ${fmt(left)}` : left < 0 ? `${fmt(-left)} ponad cel` : 'cel' : ' '}</p>
      <div class="chips">${(f === 'k' ? [100, 250, 500] : [10, 25, 40]).map(n => html`<button key=${n} onClick=${() => bump(n)}>+${n}</button>`)}</div><${Pad} v=${t[f]} onInput=${set} max=${f === 'k' ? 5 : 3} />`}
    ${f === 'w' && html`<button class="bigv" onClick=${() => { setType(type === null ? '' : null); }} aria-label="Zmień sposób wpisywania">${type === null ? fmt(w, 1) : type || html`<span class="ghost">${fmt(w, 1)}</span>`}<small>kg</small></button><p class="hint">${M.lastW(b, d) !== null ? `ostatnio ${fmt(M.lastW(b, d), 1)}` : ' '}</p>
      ${type === null ? html`<div class="dialrow"><button class="ic" aria-label="Mniej o 0,1" onClick=${() => { touched.current.w = true; setW(Math.round((w - .1) * 10) / 10); buzz(4); }}><${Icon} n="minus" /></button><${Dial} v=${w} min=${30} max=${250} label="Waga" onInput=${v => { touched.current.w = true; setW(v); }} /><button class="ic" aria-label="Więcej o 0,1" onClick=${() => { touched.current.w = true; setW(Math.round((w + .1) * 10) / 10); buzz(4); }}><${Icon} n="plus" /></button></div><button class="txt" onClick=${() => setType('')}>Wpisz z klawiatury</button>` : html`<${Pad} v=${type} comma onInput=${v => { touched.current.w = true; setType(v); }} max=${4} />`}`}
    ${f === 's' && html`<div class="sups">${P.sup.map(s => { const on = x.s?.includes(s.n); return html`<button key=${s.n} class=${on ? 'on' : ''} aria-pressed=${!!on} onClick=${() => toggle(s.n)}><i><${Icon} n="check" s=${20} /></i><b>${s.n}</b><small>${s.d}</small></button>`; })}</div>`}
    </div>
    <footer>${steps.length === 1 && (f === 'k' || f === 'p') ? html`<button class="btn big line" onClick=${() => { save(f); onMeal(); }}><${Icon} n="food" s=${20} /> Posiłek</button>` : ''}${f === 's' && P.sup.some(s => !x.s?.includes(s.n)) && P.sup.length > 1 ? html`<button class="btn big line" onClick=${() => { patchDay(b.id, d, { s: P.sup.map(s => s.n) }); buzz([8, 40, 8]); }}>Wszystkie</button>` : ''}<button class="btn big" onClick=${() => next(close)}>${i < steps.length - 1 ? 'Dalej' : 'Gotowe'}</button></footer>`}<//>`;
}

/* ---------- podsumowanie tygodnia ---------- */
function CheckIn({ b, s, onClose }) {
  const row = M.weekRow(b, s), [v, setV] = useState(row.v || { }), [i, setI] = useState(0), [sent, setSent] = useState(false), upd = (k, x) => setV({ ...v, [k]: x });
  const slide = (k, q, kind) => { const x = v[k] || 5; return html`<h2>${q}</h2><${Vial} v=${x / 10 * .92} size=${210}><${Face} v=${x} kind=${kind} size=${150} /><//><p class="bigv">${x}<small>/ 10</small></p><input type="range" min="1" max="10" value=${x} style=${`--v:${(x - 1) / 9 * 100}%`} aria-label=${q} onInput=${e => { buzz(4); upd(k, +e.target.value); }} />`; };
  const pages = [
    () => html`<h2>Ile treningów?</h2><div class="count"><button class="ic xl" aria-label="Mniej" onClick=${() => { buzz(6); upd('gym', Math.max(0, (v.gym ?? 3) - 1)); }}><${Icon} n="minus" s=${30} /></button><b key=${v.gym}>${v.gym ?? 3}</b><button class="ic xl" aria-label="Więcej" onClick=${() => { buzz(6); upd('gym', Math.min(30, (v.gym ?? 3) + 1)); }}><${Icon} n="plus" s=${30} /></button></div><div class="bells">${Array.from({ length: Math.min(12, v.gym ?? 3) }, (_, j) => html`<i key=${j} style=${`--d:${j * 40}ms`}></i>`)}</div>`,
    () => html`<h2>Ruch poza siłownią</h2><div class="form"><label>Kroki w tygodniu<input inputmode="numeric" value=${v.steps ?? ''} placeholder="np. 60000" onInput=${e => { const n = Number(e.target.value.replace(/\D/g, '')); upd('steps', e.target.value.trim() === '' ? undefined : Math.min(2e6, n)); }} /></label><label>Cardio<input maxlength="200" value=${v.cardio || ''} placeholder="np. 2 × 30 min" onInput=${e => upd('cardio', e.target.value)} /></label><label>Inne<input maxlength="200" value=${v.other || ''} placeholder="np. basen" onInput=${e => upd('other', e.target.value)} /></label></div>`,
    () => slide('mood', 'Jak się czujesz?', 'mood'), () => slide('sleep', 'Jak sen?', 'sleep'), () => slide('self', 'Jak oceniasz swój tydzień?', 'mood'),
    () => html`<h2>Coś dla trenera?</h2><textarea rows="6" maxlength="2000" aria-label="Wiadomość dla trenera" placeholder="Co poszło dobrze, co przeszkadzało" onInput=${e => upd('note', e.target.value)}>${v.note || ''}</textarea>`,
  ];
  const next = close => { buzz(8); if (i < pages.length - 1) { const need = { 0: ['gym', 3], 2: ['mood', 5], 3: ['sleep', 5], 4: ['self', 5] }[i]; if (need && v[need[0]] === undefined) setV({ ...v, [need[0]]: need[1] }); return setI(i + 1); } put(b.id, 'week', row.key, v); setSent(true); buzz([10, 50, 20]); setTimeout(close, still ? 900 : 1700); };
  return html`<${Sheet} full bare title="Podsumowanie tygodnia" cls="story" onClose=${onClose}>${close => sent ? html`<div class="sent"><${Vial} v=${1} size=${170}><${Icon} n="check" s=${96} /><//><h2>Wysłane</h2></div>` : html`
    <div class="prog">${pages.map((_, j) => html`<i key=${j} class=${j <= i ? 'on' : ''}></i>`)}</div>
    <div class="bar"><button class="ic" aria-label="Wstecz" style=${i ? '' : 'visibility:hidden'} onClick=${() => setI(i - 1)}><${Icon} n="back" /></button><span>Tydzień ${M.weekNo(b, s)}</span><button class="ic" aria-label="Zamknij" onClick=${close}><${Icon} n="close" /></button></div>
    <div class="page" key=${i}>${pages[i]()}</div><footer><button class="btn big" onClick=${() => next(close)}>${i < pages.length - 1 ? 'Dalej' : 'Wyślij trenerowi'}</button></footer>`}<//>`;
}

/* ---------- pomiary: sylwetka pokazuje, gdzie przyłożyć miarkę ---------- */
const TYP = { chest: 95, waist: 78, belly: 84, armR: 31, armF: 33, thighT: 57, thighB: 42, calf: 37 };
function Measure({ b, onClose }) {
  const list = M.measList(b), d = today(), cur0 = b.meas[d], prev = {}; for (const m of list) if (m.date < d) Object.assign(prev, m.v);
  const steps = PARTS.flatMap(p => p.two ? [[p, 'P'], [p, 'L']] : [[p, '']]), [i, setI] = useState(0), [v, setV] = useState(cur0 || {}), [touch, setTouch] = useState({});
  const [p, side] = steps[i], key = p.id + side, twin = side === 'L' ? v[p.id + 'P'] : undefined, val = v[key] ?? prev[key] ?? twin ?? TYP[p.id], known = v[key] !== undefined || prev[key] !== undefined;
  const set = x => { setV({ ...v, [key]: x }); setTouch({ ...touch, [key]: 1 }); };
  const next = (close, skip) => { buzz(8); let n = v; if (!skip && v[key] === undefined && prev[key] !== undefined) { n = { ...v, [key]: prev[key] }; setV(n); } if (i < steps.length - 1) return setI(i + 1); end(n, close); };
  const end = (n, close) => { if (Object.keys(n).length) { put(b.id, 'meas', d, n); toast('Pomiar zapisany'); } close(); };
  return html`<${Sheet} full bare title="Pomiary" cls="measure" onClose=${onClose}>${close => html`
    <div class="prog">${steps.map((_, j) => html`<i key=${j} class=${j <= i ? 'on' : ''}></i>`)}</div>
    <div class="bar"><button class="ic" aria-label="Wstecz" style=${i ? '' : 'visibility:hidden'} onClick=${() => setI(i - 1)}><${Icon} n="back" /></button><span></span><button class="ic" aria-label="Zapisz i zamknij" onClick=${() => end(v, close)}><${Icon} n="close" /></button></div>
    <${Fig} color=${b.color} solid=${1} level=${0} view=${p.id} side=${side === 'P' ? 1 : side === 'L' ? 2 : 0} cls="big" />
    <div class="mbox"><h2 key=${key}>${p.n}${side && html` <span>${side === 'P' ? 'prawy' : 'lewy'}</span>`}</h2><p class="hint">${p.at}</p>
      <p class=${`bigv${!known && !touch[key] ? ' ghost' : ''}`}>${fmt(val, 1)}<small>cm</small>${prev[key] !== undefined && v[key] !== undefined && Math.abs(v[key] - prev[key]) > .04 && html`<em>${signed(v[key] - prev[key])}</em>`}</p>
      <${Dial} key=${key} v=${val} min=${10} max=${200} unit="cm" label=${`${p.n} ${side}`} onInput=${set} />
      <footer>${!touch[key] && html`<button class="btn big line" onClick=${() => next(close, 1)}>Pomiń</button>`}${(touch[key] || known) && html`<button class="btn big" onClick=${() => next(close)}>${i === steps.length - 1 ? 'Zapisz' : !touch[key] && v[key] === undefined ? 'Bez zmian' : 'Dalej'}</button>`}</footer></div>`}<//>`;
}

/* ---------- postępy ---------- */
export const morphOf = (a, z) => { const o = {}; for (const k of KEYS) if (a?.[k] && z?.[k]) o[k] = z[k] / a[k]; return o; };
export function diffs(list) { if (list.length < 2) return []; const out = []; for (const k of KEYS) { const h = list.filter(m => m.v[k] !== undefined); if (h.length > 1) out.push({ k, d: h[h.length - 1].v[k] - h[0].v[k] }); } return out; }
function Way({ b, setOpen }) {
  const tr = M.trend(b), [r, setR] = useState(30), [hv, setHv] = useState(null), t = today(), list = M.measList(b), df = diffs(list).filter(x => !/L$/.test(x.k)).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 3);
  const from = r ? plus(t, -r) : tr[0]?.d || plus(t, -30), first = tr.find(p => p.d >= from), last = tr[tr.length - 1], delta = first && last ? last.t - first.t : null;
  const weeks = []; for (let s = M.weekStart(b, t); s >= b.plan.start && weeks.length < 60; s = plus(s, -7)) if (M.weekDays(s).some(d => b.days[d]) || M.weekRow(b, s).v) weeks.push(s);
  const [all, setAll] = useState(false), [more, setMore] = useState(false);
  return html`<section class="way">
    <article class="card"><div class="hd"><div><span>Waga</span><strong>${delta === null ? '–' : html`${delta > .04 ? '+' : delta < -.04 ? '−' : ''}<${Num} v=${Math.abs(delta)} d=${1} />`}<small>kg</small></strong></div><${Seg} v=${r} set=${setR} label="Zakres" items=${[[30, '30 dni'], [90, '90'], [0, 'Całość']]} /></div>
      <${Line} pts=${tr.map(p => ({ d: p.d, v: p.w, t: p.t }))} from=${from < (tr[0]?.d || from) ? tr[0].d : from} to=${t} dots unit="kg" label="Waga" hover=${hv} setHover=${setHv} /></article>
    <article class="card body2"><button class="over" aria-label="Zobacz sylwetkę" onClick=${() => setOpen(list.length ? 'shape' : 'meas')}></button><div><span>Sylwetka</span>${df.length ? df.map(x => html`<p key=${x.k}><b>${signed(x.d)}</b><small>cm ${M.partOf(x.k).n.toLowerCase()}</small></p>`) : html`<p class="soft">${list.length ? 'Zmierz się ponownie, żeby zobaczyć zmianę.' : 'Pierwszy pomiar to punkt startu.'}</p>`}<button class="btn" onClick=${() => setOpen('meas')}><${Icon} n="tape" s=${20} /> Zmierz się</button></div><${Fig} color=${b.color} solid=${1} level=${0} ghost=${list.length > 1} morph=${morphOf(list[0]?.v, list[list.length - 1]?.v)} cls="mini" /></article>
    <article class="card list"><span>Tygodnie</span>${(all ? weeks : weeks.slice(0, 4)).map(s => { const w = M.weekStats(b, s), c = M.weekRow(b, s).v; return html`<button key=${s} onClick=${() => setOpen({ see: s })}><b>${M.weekNo(b, s)}</b><${Tubes} small b=${b} days=${w.days} /><strong>${w.w === null ? '–' : fmt(w.w, 1)}<small>kg</small></strong><${Icon} n="right" s=${20} /></button>`; })}${weeks.length > 4 && !all && html`<button class="txt" onClick=${() => setAll(true)}>Wszystkie (${weeks.length})</button>`}</article>
    ${more ? html`<${More} b=${b} from=${from} hv=${hv} setHv=${setHv} />` : html`<button class="txt mid" onClick=${() => setMore(true)}>Więcej wykresów</button>`}
  </section>`;
}
export const series = (b, f) => Object.keys(b.days).filter(d => b.days[d][f] !== undefined).sort().map(d => ({ d, v: b.days[d][f] }));
export const smooth = pts => { let t = null; return pts.map(p => ({ ...p, t: t = t === null ? p.v : t + .3 * (p.v - t) })); };
function More({ b, from, hv, setHv }) {
  return [['k', 'Kalorie', 'kcal', b.plan.kcal], ['p', 'Białko', 'g', b.plan.p]].map(([f, n, u, g]) => html`<article class="card" key=${f}><div class="hd"><div><span>${n}</span></div></div><${Line} pts=${smooth(series(b, f))} from=${from} to=${today()} d=${0} dots unit=${u} target=${g} height=${160} label=${n} hover=${hv} setHover=${setHv} /></article>`);
}
export function CheckView({ v }) {
  if (!v) return html`<p class="soft">Bez podsumowania.</p>`;
  return html`<div class="cv">${['mood', 'sleep', 'self'].map(k => v[k] ? html`<div key=${k}><${Vial} v=${v[k] / 10 * .92} size=${64}><${Face} v=${v[k]} kind=${k === 'sleep' ? 'sleep' : 'mood'} size=${46} /><//><b>${v[k]}</b><small>${{ mood: 'samopoczucie', sleep: 'sen', self: 'ocena tygodnia' }[k]}</small></div>` : '')}</div>
    <dl class="kv">${[['Treningi', v.gym], ['Kroki', v.steps && fmt(v.steps)], ['Cardio', v.cardio], ['Inne', v.other]].map(([a, x]) => x !== undefined && x !== '' && x !== 0 && html`<div key=${a}><dt>${a}</dt><dd>${x}</dd></div>`)}</dl>${v.note && html`<blockquote>${v.note}</blockquote>`}`;
}
function WeekSheet({ b, s, onClose, onEdit }) {
  const w = M.weekStats(b, s);
  return html`<${Sheet} title=${`Tydzień ${M.weekNo(b, s)}`} onClose=${onClose}><p class="hint l">${M.dm(s)} – ${M.dm(plus(s, 6))}</p>
    <div class="trio"><div><strong>${w.w === null ? '–' : fmt(w.w, 1)}</strong><small>kg średnio${w.dw !== null ? `, ${signed(w.dw)}` : ''}</small></div><div><strong>${w.k === null ? '–' : fmt(w.k)}</strong><small>kcal dziennie</small></div><div><strong>${w.p === null ? '–' : fmt(w.p)}</strong><small>g białka</small></div></div>
    <${CheckView} v=${M.weekRow(b, s).v} /><footer><button class="btn big line" onClick=${onEdit}>${M.weekRow(b, s).v ? 'Popraw podsumowanie' : 'Podsumuj'}</button></footer><//>`;
}

/* ---------- sylwetka w czasie ---------- */
export function ShapeView({ b, cls = 'big' }) {
  const list = M.measList(b), [i, setI] = useState(list.length - 1), [part, setPart] = useState(null), n = Math.min(i, list.length - 1), first = list[0]?.v || {}, cur = {}; for (const m of list.slice(0, n + 1)) Object.assign(cur, m.v);
  if (!list.length) return html`<p class="soft pad">Brak pomiarów.</p>`;
  return html`<${Fig} color=${b.color} solid=${1} level=${0} view=${part || 'body'} ghost=${n > 0 && !part} morph=${morphOf(first, cur)} cls=${cls} />
    <div class="sbox">${list.length > 1 && html`<div class="scrub"><input type="range" min="0" max=${list.length - 1} value=${n} style=${`--v:${n / (list.length - 1) * 100}%`} aria-label="Data pomiaru" aria-valuetext=${M.dayMonth(list[n].date)} onInput=${e => { buzz(6); setI(+e.target.value); }} /><div>${list.map((m, j) => html`<button key=${m.date} aria-pressed=${j === n} onClick=${() => setI(j)}>${M.dm(m.date)}</button>`)}</div></div>`}
    <div class="parts">${PARTS.map(p => { const ks = p.two ? [p.id + 'P', p.id + 'L'] : [p.id]; if (!ks.some(k => cur[k])) return ''; return html`<button key=${p.id} aria-pressed=${part === p.id} onClick=${() => { buzz(6); setPart(part === p.id ? null : p.id); }}><span>${p.n}</span><b>${ks.map(k => cur[k] ? fmt(cur[k], 1) : '–').join(' / ')}</b>${n > 0 && html`<em>${signed(M.mean(ks.filter(k => cur[k] && first[k]).map(k => cur[k] - first[k])) ?? 0)}</em>`}</button>`; })}</div></div>`;
}
const Shape = ({ b, onClose }) => html`<${Sheet} full title="Sylwetka" cls="shape" onClose=${onClose}><${ShapeView} b=${b} /><//>`;

/* ---------- trener: plan i rozmowa ---------- */
export function Talk({ b, me, day, setDay }) {
  const [t, setT] = useState(''), end = useRef(), notes = b.notes;
  useEffect(() => { const el = end.current?.parentNode; if (el) el.scrollTop = el.scrollHeight; }, [notes.length]);
  const send = e => { e?.preventDefault(); const x = t.trim(); if (!x) return; addNote(b.id, me, x, day || null); setT(''); setDay?.(null); buzz(10); };
  return html`<div class="talk"><div class="msgs">${!notes.length && html`<p class="soft">${me === 't' ? 'Napisz pierwszą notatkę.' : 'Tu pojawią się notatki trenera.'}</p>`}${notes.map(n => html`<div key=${n.id} class=${`msg ${n.by === me ? 'mine' : ''}`}><p>${n.day && html`<small>${M.weekday(n.day)}, ${M.dm(n.day)}</small>`}${n.body}</p><time>${M.clock(n.at)}</time></div>`)}<span ref=${end}></span></div>
    <form onSubmit=${send}>${day && html`<button type="button" class="tag" onClick=${() => setDay(null)}>${M.dm(day)} <${Icon} n="close" s=${14} /></button>`}<textarea rows="1" maxlength="2000" value=${t} aria-label="Wiadomość" placeholder=${me === 't' ? 'Notatka' : 'Napisz do trenera'} onInput=${e => { setT(e.target.value); e.target.style.height = 'auto'; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px'; }} onKeyDown=${e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); send(); } }}></textarea><button class="ic go" aria-label="Wyślij" disabled=${!t.trim()}><${Icon} n="send" /></button></form></div>`;
}
function Coach({ b }) {
  const P = b.plan;
  return html`<section class="coach">${P.kcal && html`<article class="card plan"><div class="q"><strong>${fmt(P.kcal)}</strong><small>kcal dziennie</small></div><div class="mac">${[['p', 'białko', 4], ['f', 'tłuszcze', 9], ['c', 'węgle', 4]].map(([k, n, e]) => P[k] ? html`<div key=${k} style=${`--w:${P[k] * e}`}><i></i><b>${P[k]} g</b><small>${n}</small></div>` : '')}</div>${P.goal && html`<p>${P.goal}</p>`}</article>`}<${Talk} b=${b} me="c" /></section>`;
}

/* ---------- ustawienia ---------- */
function Me({ b, onClose }) {
  const [v, setV] = useState('main'), link = linkFor(b), own = S.mode === 'own', ios = /iphone|ipad/i.test(navigator.userAgent), old = S.mode === 'cloud' && readOwn();
  return html`<${Sheet} title=${v === 'dev' ? 'Drugie urządzenie' : b.name} onClose=${onClose}>${close => v === 'dev' ? html`<${QR} text=${link} /><p class="hint">Zeskanuj telefonem, na którym chcesz się zalogować.</p><footer><button class="btn big" onClick=${() => copy(link, 'Link skopiowany')}><${Icon} n="copy" s=${20} /> Kopiuj link</button></footer>` : html`
    <div class="tints">${Object.entries(M.TINTS).map(([k, [n]]) => html`<button key=${k} aria-pressed=${k === b.color} aria-label=${n} onClick=${() => { buzz(8); put(b.id, 'color', null, k); theFigure().splash(10); }}><${Vial} v=${.62} color=${k} size=${46} /></button>`)}</div>
    <div class="menu">${old && Object.keys(old.days).length > 0 && html`<button onClick=${() => { for (const [k, x] of Object.entries(old.days)) if (!b.days[k]) put(b.id, 'day', k, x); for (const [k, x] of Object.entries(old.weeks)) if (!b.weeks[k]) put(b.id, 'week', k, x); for (const [k, x] of Object.entries(old.meas)) if (!b.meas[k]) put(b.id, 'meas', k, x); for (const [k, x] of Object.entries(old.foods || {})) if (!b.foods[k]) put(b.id, 'food', k, x); toast('Wpisy przeniesione'); close(); }}><${Icon} n="down" /> Przenieś wpisy z tego telefonu</button>`}
      ${own ? html`<button onClick=${() => onClose('plan')}><${Icon} n="pen" /> Plan</button>` : html`<button onClick=${() => setV('dev')}><${Icon} n="phone" /> Zaloguj inne urządzenie</button>`}
      <button onClick=${() => saveFile(`raport-${today()}.csv`, M.csv(b), 'text/csv')}><${Icon} n="down" /> Pobierz dane (CSV)</button>
      <button onClick=${() => motion(still)}><${Icon} n="day" /> ${still ? 'Włącz animacje' : 'Wyłącz animacje'}</button>
      ${ios && !navigator.standalone && html`<p class="hint l">Ikona na ekranie: Udostępnij, potem „Do ekranu początkowego”.</p>`}
      <button onClick=${async () => { try { await leave(); location.hash = ''; } catch { toast('Najpierw połącz się z siecią'); } }}><${Icon} n="out" /> ${S.mode === 'demo' ? 'Zakończ demo' : own ? 'Ekran startowy' : 'Wyloguj'}</button></div>`}<//>`;
}
