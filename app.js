// Raport treningowy. Stan żyje w localStorage; nic nie jest wysyłane na serwer.
const $ = id => document.getElementById(id);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- liczby i daty ---------- */
const fmt = (n, d = 0) => n.toLocaleString('pl-PL', { minimumFractionDigits: d, maximumFractionDigits: d });
const kg = n => fmt(n, 1);
const signed = (n, d = 1) => (n > 0 ? '+' : n < 0 ? '−' : '±') + fmt(Math.abs(n), d);
const parse = s => {
  const t = String(s).replace(/[\s\u00a0]/g, '').replace(',', '.');
  return t === '' ? null : /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
};
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const plus = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
const gap = (a, b) => Math.round((day(b) - day(a)) / 864e5);
const today = () => iso(new Date());
const SHORT = ['ND', 'PN', 'WT', 'ŚR', 'CZ', 'PT', 'SB'];
const LONG = ['NIEDZIELA', 'PONIEDZIAŁEK', 'WTOREK', 'ŚRODA', 'CZWARTEK', 'PIĄTEK', 'SOBOTA'];
const dm = s => `${day(s).getDate()}.${String(day(s).getMonth() + 1).padStart(2, '0')}`;
const cap = s => s[0].toUpperCase() + s.slice(1);
const longDate = s => cap(day(s).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' }));
const plural = (n, one, few, many) => n === 1 ? one : n % 10 > 1 && n % 10 < 5 && !(n % 100 > 11 && n % 100 < 15) ? few : many;
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const sum = a => a.reduce((x, y) => x + y, 0);

/* ---------- pola ---------- */
const FIELDS = {
  k: { name: 'kalorie', unit: 'kcal', goal: 'kcal', min: 0, max: 20000, d: 0 },
  p: { name: 'białko', unit: 'g', goal: 'p', min: 0, max: 1000, d: 0 },
  w: { name: 'wagę', unit: 'kg', min: 20, max: 400, d: 1 },
};
const PARTS = [
  { id: 'chest', n: 'Klatka' },
  { id: 'waist', n: 'Talia' },
  { id: 'belly', n: 'Pas', h: 'na wysokości pępka' },
  { id: 'calf', n: 'Łydka max' },
  { id: 'thighT', n: 'Udo góra', h: 'najszersze miejsce', two: 1 },
  { id: 'thighB', n: 'Udo dół', h: '3 cm nad kolanem', two: 1 },
  { id: 'armR', n: 'Biceps luźny', two: 1 },
  { id: 'armF', n: 'Biceps max', h: 'napięty', two: 1 },
  { id: 'weight', n: 'Waga', unit: 'kg' },
];
const MKEYS = PARTS.flatMap(p => p.two ? [p.id + 'P', p.id + 'L'] : [p.id]);

const wait = {};                      // odroczone zapisy pól dnia

/* ---------- stan ---------- */
const KEY = 'raport.v1', PREV = 'raport.v1.prev';
const blank = () => ({ v: 1, plan: null, days: {}, weeks: {}, meas: [] });

// Przyjmuje dowolny JSON (link, plik, pamięć) i przepuszcza tylko to, co znamy.
function clean(raw) {
  const out = blank(), r = raw && typeof raw === 'object' ? raw : {};
  const num = (x, a, b) => typeof x === 'number' && isFinite(x) && x >= a && x <= b ? x : null;
  const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
  const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(day(s)) === s;
  const p = r.plan;
  if (p && isDate(p.start)) out.plan = {
    name: str(p.name, 40), start: p.start, goal: str(p.goal, 120),
    kcal: num(p.kcal, 1, 20000), p: num(p.p, 1, 1000), f: num(p.f, 0, 1000), c: num(p.c, 0, 3000),
    weeks: Math.round(num(p.weeks, 1, 104) ?? 4),
    sup: (Array.isArray(p.sup) ? p.sup : []).slice(0, 20).map(s => ({ n: str(s?.n, 40), d: str(s?.d, 40) })).filter(s => s.n),
  };
  for (const [k, d] of Object.entries(r.days || {}).slice(0, 1500)) if (isDate(k) && d) {
    const o = {};
    for (const f in FIELDS) { const x = num(d[f], FIELDS[f].min, FIELDS[f].max); if (x !== null) o[f] = x; }
    if (Array.isArray(d.s)) { const s = d.s.map(x => str(x, 40)).filter(Boolean).slice(0, 20); if (s.length) o.s = s; }
    if (Object.keys(o).length) out.days[k] = o;
  }
  for (const [k, w] of Object.entries(r.weeks || {}).slice(0, 110)) if (/^\d{1,3}$/.test(k) && w) {
    const o = {};
    for (const f of ['gym', 'mood', 'sleep', 'self']) { const x = num(w[f], 0, f === 'gym' ? 30 : 10); if (x) o[f] = Math.round(x); }
    const st = num(w.steps, 0, 2e6); if (st !== null) o.steps = Math.round(st);
    for (const f of ['cardio', 'other', 'note']) { const x = str(w[f], f === 'note' ? 2000 : 200); if (x) o[f] = x; }
    if (Object.keys(o).length) out.weeks[k] = o;
  }
  for (const m of (Array.isArray(r.meas) ? r.meas : []).slice(0, 60)) if (isDate(m?.date)) {
    const v = {};
    for (const k of MKEYS) { const x = num(m.v?.[k], 1, 400); if (x !== null) v[k] = x; }
    out.meas.push({ date: m.date, v });
  }
  out.meas.sort((a, b) => a.date.localeCompare(b.date));
  return out;
}

let own = blank(), storageOk = true;
try { own = clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { /* uszkodzony zapis: zaczynamy od pustego */ }
let S = own, mode = 'own';            // own | demo | view
let sel = today(), week = 1, metric = 'k', mi = 0, sound = false;
try { sound = localStorage.getItem('raport.sound') === '1'; } catch { /* prywatny tryb */ }

function save() {
  if (mode !== 'own') return;
  own = S;
  try { localStorage.setItem(KEY, JSON.stringify(S)); storageOk = true; }
  catch { if (storageOk) toast('Przeglądarka nie pozwala zapisać danych na tym urządzeniu'); storageOk = false; }
}

/* ---------- pomocnicze widoki na stan ---------- */
const plan = () => S.plan;
const weekOf = d => Math.floor(gap(plan().start, d) / 7) + 1;
const weekDays = n => Array.from({ length: 7 }, (_, i) => plus(plan().start, (n - 1) * 7 + i));
const D = d => S.days[d] || {};
const filled = d => ['k', 'p', 'w'].filter(f => D(d)[f] !== undefined).length;
const weekCount = () => Math.max(plan().weeks, weekOf(today()), ...Object.keys(S.days).map(weekOf), ...Object.keys(S.weeks).map(Number), 1);
const vals = (days, f) => days.map(d => D(d)[f]).filter(x => x !== undefined);
const lastWeight = d => { const k = Object.keys(S.days).filter(x => x < d && S.days[x].w !== undefined).sort().pop(); return k ? S.days[k].w : undefined; };

/* ---------- komunikat ---------- */
let toastT;
function toast(text, act, fn) {
  const t = $('toast'); t.textContent = text;
  if (act) { const b = document.createElement('button'); b.type = 'button'; b.textContent = act; b.onclick = () => { t.classList.remove('show'); fn(); }; t.append(b); }
  t.classList.add('show'); clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), act ? 7000 : 3200);
}
const run = {};
function count(el, to, d, unit = '') {        // liczba dobiega do celu
  const from = Number(el.dataset.n || 0); el.dataset.n = to;
  cancelAnimationFrame(run[el.id]);
  const put = v => { el.innerHTML = `${fmt(v, d)}<small>${unit}</small>`; };
  if (still || from === to || document.hidden) return put(to);
  const t0 = performance.now();
  const f = t => { const k = Math.min(1, (t - t0) / 700); put(from + (to - from) * (1 - (1 - k) ** 4)); if (k < 1) run[el.id] = requestAnimationFrame(f); };
  run[el.id] = requestAnimationFrame(f);
}

/* ---------- dźwięk talerza ---------- */
let ac;
function clank(power) {
  if (!sound) return;
  try {
    ac ||= new AudioContext(); if (ac.state !== 'running') { ac.resume(); }
    const t = ac.currentTime, out = ac.createGain(); out.gain.value = .16 * power; out.connect(ac.destination);
    [[214, .5], [487, .34], [1130, .2], [2310, .12]].forEach(([f, len], i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = i ? 'triangle' : 'sine'; o.frequency.value = f * (.97 + Math.random() * .06);
      g.gain.setValueAtTime(1 / (i + 1), t); g.gain.exponentialRampToValueAtTime(.001, t + len);
      o.connect(g).connect(out); o.start(t); o.stop(t + len);
    });
  } catch { /* brak dźwięku niczego nie psuje */ }
}

/* ---------- sztanga ---------- */
let bar = null, introT;
const hero = $('dzien');
import('./barbell.js').then(m => m.createBarbell($('bar'), {
  still,
  onPick: i => { if (plan()) { sel = weekDays(week)[i]; render(); } },
  onHit: p => { clank(p); hero.classList.remove('hit'); void hero.offsetWidth; hero.classList.add('hit'); },
})).then(b => { bar = b; document.documentElement.classList.add('ready'); drawBar(); })
  .catch(e => { console.warn('Sztanga 3D niedostępna:', e); document.documentElement.classList.add('no3d'); });

let wasFull = null;
function drawBar() {
  clearInterval(introT);
  if (!bar) return;
  if (!plan()) {                              // pusty start: sztanga ładuje się sama
    let n = 0;
    const show = () => {
      bar.set(SHORT.map((s, i) => ({ short: s, name: LONG[i], text: 'KONSEKWENCJA', frac: i < n ? 1 : 0 })), Math.min(6, n), 'intro');
      if (n === 7) bar.raise();
      n = n >= 10 ? 0 : n + 1;
    };
    show(); if (!still) introT = setInterval(show, 1100);
    return;
  }
  const days = weekDays(week);
  bar.set(days.map(d => ({
    short: SHORT[day(d).getDay()], name: LONG[day(d).getDay()],
    text: D(d).k !== undefined ? `${fmt(D(d).k)} KCAL` : 'BEZ WPISU', frac: filled(d) / 3,
  })), days.indexOf(sel), mode + plan().start + week);
  const full = days.every(d => filled(d) === 3), id = `${mode}${week}`;
  if (full && wasFull && wasFull.id === id && !wasFull.full) {
    setTimeout(() => bar.raise(), 900);
    setTimeout(() => toast('Pełna sztanga: 7 z 7 dni'), 1900);
  }
  wasFull = { id, full };
}

/* ---------- rysowanie ---------- */
function render() {
  const p = plan();
  document.body.classList.toggle('nop', !p);
  $('start').hidden = !!p; $('app').hidden = !p; $('weekbar').hidden = $('days').hidden = $('facts').hidden = !p;
  $('nav').hidden = $('b-share').hidden = !p;
  $('who').innerHTML = p?.name ? `<i>Raport: </i>${esc(p.name)}` : 'Raport treningowy';
  renderBanner();
  $('m-demo').textContent = mode === 'demo' ? 'Zakończ demo' : 'Zobacz demo';
  $('m-sound').textContent = `Dźwięk talerzy: ${sound ? 'włączony' : 'wyłączony'}`; $('m-sound').setAttribute('aria-pressed', sound);
  if (!p) { $('load').textContent = 'Każdy wpisany dzień dokłada talerz.'; drawBar(); return; }
  if (sel < p.start) sel = p.start;
  week = weekOf(sel);
  renderHero(); renderEntry(); renderWeek(); renderCheck(); renderMeasure(); renderRoad(); drawBar();
}

function renderBanner() {
  const b = $('banner'); b.hidden = mode === 'own';
  if (mode === 'demo') b.innerHTML = `<span>Demo na przykładowych danych. Wpisz wagę i zobacz, co zrobi sztanga. Nic się nie zapisze.</span><button class="btn" type="button" data-do="demo">Zakończ demo</button>`;
  if (mode === 'view') {
    const n = Object.keys(S.days).length;
    b.innerHTML = `<span>${n ? `Podgląd raportu${S.plan.name ? `: ${esc(S.plan.name)}` : ''}, ${n} ${plural(n, 'dzień', 'dni', 'dni')} z wpisem. Tylko do odczytu.` : `Plan${S.plan.name ? ` dla: ${esc(S.plan.name)}` : ''} jest gotowy. Zapisz go na tym urządzeniu, żeby zacząć.`}</span><div class="row"><button class="btn" type="button" data-do="adopt">Zapisz na tym urządzeniu</button><button class="btn line" type="button" data-do="leave">Zamknij podgląd</button></div>`;
  }
}

function renderHero() {
  const p = plan(), days = weekDays(week), n = days.filter(d => filled(d) === 3).length;
  $('load').textContent = n === 7 ? 'Pełna sztanga: 7 z 7 dni.' : `Na sztandze: ${n} z 7 dni.`;
  const macro = [['Białko', p.p], ['Tłuszcze', p.f], ['Węgle', p.c]].filter(x => x[1] !== null);
  $('facts').innerHTML = (p.goal ? `<div><dt>Cel</dt><dd>${esc(p.goal)}</dd></div>` : '')
    + (p.kcal ? `<div><dt>Kalorie</dt><dd>${fmt(p.kcal)} kcal</dd></div>` : '')
    + (macro.length ? `<div class="mac">${macro.map(([a, b]) => `<div><dt>${a}</dt><dd>${fmt(b)} g</dd></div>`).join('')}</div>` : '');
  const ro = mode === 'view';
  $('weekbar').innerHTML = `<p>Tydzień ${week}, ${dm(days[0])} do ${dm(days[6])}</p><div class="pills" role="group" aria-label="Wybór tygodnia">${
    Array.from({ length: weekCount() }, (_, i) => `<button type="button" data-week="${i + 1}" aria-pressed="${i + 1 === week}" aria-label="Tydzień ${i + 1}">${i + 1}</button>`).join('')
  }${ro ? '' : '<button type="button" id="addweek" aria-label="Dodaj tydzień">+</button>'}</div>`;
  const box = $('days');
  if (box.children.length !== 7) box.innerHTML = days.map(() => '<button type="button" class="day"><span></span><span class="disc"></span></button>').join('');
  [...box.children].forEach((b, i) => {        // te same węzły, więc przejścia CSS działają
    const d = days[i], f = filled(d);
    b.dataset.day = d; b.className = `day${f === 3 ? ' full' : ''}${d === today() ? ' now' : ''}`;
    b.setAttribute('aria-pressed', d === sel);
    b.setAttribute('aria-label', `${longDate(d)}, ${f === 3 ? 'komplet' : f ? `${f} z 3 pól` : 'bez wpisu'}`);
    b.children[0].textContent = SHORT[day(d).getDay()]; b.children[1].textContent = day(d).getDate();
    b.children[1].style.setProperty('--p', f / 3);
  });
}

function noteFor(f, v) {
  const p = plan(), goal = f === 'w' ? null : p[FIELDS[f].goal];
  if (f === 'w') {
    const prev = lastWeight(sel);
    if (v === undefined) return prev === undefined ? 'Najlepiej rano, na czczo' : `Ostatnio ${kg(prev)} kg`;
    return prev === undefined ? 'Pierwszy pomiar, punkt odniesienia' : Math.abs(v - prev) < .05 ? 'Bez zmian od ostatniego wpisu' : `${signed(v - prev)} kg od ostatniego wpisu`;
  }
  if (!goal) return '';
  const left = goal - (v || 0), u = FIELDS[f].unit;
  if (v === undefined) return `Cel: ${fmt(goal)} ${u}`;
  if (f === 'k') return left > 0 ? `Zostało ${fmt(left)} z ${fmt(goal)} kcal` : left === 0 ? 'Dokładnie w cel' : `${fmt(-left)} kcal ponad cel`;
  return left > 0 ? `Brakuje ${fmt(left)} z ${fmt(goal)} g` : left === 0 ? 'Cel zrobiony' : `Cel zrobiony, ${fmt(-left)} g ponad`;
}
function meterFor(f, v) {
  if (v === undefined) return 0;
  if (f === 'w') return 1;
  const g = plan()[FIELDS[f].goal]; return g ? Math.min(1, v / g) : 1;
}
function renderEntry() {
  $('daytitle').textContent = longDate(sel);
  $('today').hidden = sel === today() || today() < plan().start;
  $('prev').disabled = sel <= plan().start;
  for (const f in FIELDS) {
    const v = D(sel)[f], inp = $(`in-${f}`), box = inp.closest('.fld');
    // nie nadpisuj pola, w którym ktoś właśnie pisze albo które czeka na zapis
    if (inp.dataset.day !== sel || (inp !== document.activeElement && !(f in wait))) inp.value = v === undefined ? '' : fmt(v, FIELDS[f].d).replace(/\s/g, '');
    inp.dataset.day = sel; inp.readOnly = mode === 'view';
    box.classList.remove('bad'); inp.removeAttribute('aria-invalid');
    box.querySelector('.note').textContent = noteFor(f, v);
    box.style.setProperty('--v', meterFor(f, v));
    $$('.chips button', box).forEach(b => { b.disabled = mode === 'view'; });
  }
  const done = D(sel).s || [];
  $('sups').hidden = !plan().sup.length;
  $('sups').innerHTML = plan().sup.map((s, i) => `<button type="button" data-sup="${i}" aria-pressed="${done.includes(s.n)}"${mode === 'view' ? ' disabled' : ''}><span>${esc(s.n)}${s.d ? `<br><small>${esc(s.d)}</small>` : ''}</span></button>`).join('');
}

function setDay(d, f, v) {
  const o = { ...D(d) };
  if (v === null) delete o[f]; else o[f] = v;
  S = { ...S, days: { ...S.days } };
  if (Object.keys(o).length) S.days[d] = o; else delete S.days[d];
  save();
}
function commit(f, now) {
  const inp = $(`in-${f}`), c = FIELDS[f], d = inp.dataset.day, v = parse(inp.value);
  if (mode === 'view' || !d) return true;
  if (v !== null && (Number.isNaN(v) || v < c.min || v > c.max)) {
    if (now) { const b = inp.closest('.fld'); b.classList.add('bad'); inp.setAttribute('aria-invalid', 'true'); b.querySelector('.note').textContent = f === 'w' ? 'Wpisz wagę od 20 do 400 kg' : `Wpisz samą liczbę, najwyżej ${fmt(c.max)}`; }
    return false;
  }
  const r = v === null ? null : Number(v.toFixed(c.d));
  if ((D(d)[f] ?? null) === r) { if (now) renderEntry(); return true; }
  const before = filled(d);
  setDay(d, f, r);
  renderHero(); renderEntry(); renderWeek(); renderRoad();
  // komplet za dzień: pokaż sztangę, zanim spadnie talerz (chyba że ktoś dalej pisze)
  if (before < 3 && filled(d) === 3 && $('stage').getBoundingClientRect().bottom < innerHeight * .45) setTimeout(() => {
    if (document.activeElement?.matches('input, textarea') || document.querySelector('dialog[open]')) return drawBar();
    hero.scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); setTimeout(drawBar, 650);
  }, 260);
  else drawBar();
  return true;
}

/* ---------- tydzień ---------- */
function renderWeek() {
  const days = weekDays(week), w = vals(days, 'w'), k = vals(days, 'k'), pr = vals(days, 'p');
  $('weektitle').textContent = `Tydzień ${week} w liczbach`;
  const prev = week > 1 ? mean(vals(weekDays(week - 1), 'w')) : null, avg = mean(w), goal = plan().kcal;
  if (!$('s-w')) $('stats').innerHTML = [['w', 'Średnia waga'], ['t', 'Kalorie w tygodniu'], ['a', 'Średnio dziennie']].map(([i, l]) => `<div><p>${l}</p><b id="s-${i}"></b><p id="sn-${i}"></p></div>`).join('');
  const put = (i, v, d, u, note) => { if (v === null) { cancelAnimationFrame(run[`s-${i}`]); $(`s-${i}`).textContent = 'brak'; $(`s-${i}`).dataset.n = 0; } else count($(`s-${i}`), v, d, u); $(`sn-${i}`).textContent = note; };
  put('w', avg, 1, 'kg', avg === null ? 'Pojawi się po pierwszym ważeniu' : prev === null ? `Z ${w.length} ${plural(w.length, 'ważenia', 'ważeń', 'ważeń')}` : `${signed(Number(avg.toFixed(1)) - Number(prev.toFixed(1)))} kg względem tygodnia ${week - 1}`);
  put('t', k.length ? sum(k) : null, 0, 'kcal', goal && k.length ? `Plan na ${k.length} ${plural(k.length, 'dzień', 'dni', 'dni')}: ${fmt(goal * k.length)}` : '');
  put('a', k.length ? Math.round(mean(k)) : null, 0, 'kcal', pr.length ? `Białko średnio ${fmt(Math.round(mean(pr)))} g` : '');
  $$('#metric button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === metric));
  const el = $('weekchart');
  if (metric === 'w') {
    delete el.dataset.kind;
    line(el, days.map((d, i) => ({ x: i, y: D(d).w, t: SHORT[day(d).getDay()], tip: `${longDate(d)}\n` })), 6);
  } else bars(el, days);
}

function bars(el, days) {
  const g = plan()[FIELDS[metric].goal], v = days.map(d => D(d)[metric]);
  const top = Math.max(g || 0, ...v.filter(x => x !== undefined), 1) * 1.16;
  if (el.dataset.kind !== 'bars') {
    el.dataset.kind = 'bars';
    el.innerHTML = `<div class="bars7">${days.map((_, i) => `<button type="button" style="--i:${i}"><i></i><span></span><em></em></button>`).join('')}<div class="goal"><b></b></div></div>`;
    void el.offsetWidth;
  }
  $$('.bars7 button', el).forEach((b, i) => {
    b.dataset.day = days[i]; b.style.setProperty('--h', (v[i] || 0) / top);
    b.setAttribute('aria-pressed', days[i] === sel);
    b.children[1].textContent = v[i] === undefined ? '' : fmt(v[i]); b.children[2].textContent = SHORT[day(days[i]).getDay()];
    const u = FIELDS[metric].unit;
    b.dataset.tip = v[i] === undefined ? `${longDate(days[i])}\nbez wpisu` : `${longDate(days[i])}\n${fmt(v[i])} ${u}${g ? `, ${signed(v[i] - g, 0)} ${u} od celu` : ''}`;
    b.setAttribute('aria-label', b.dataset.tip.replace('\n', ': '));
  });
  const goal = el.querySelector('.goal'); goal.hidden = !g;
  if (g) { goal.style.setProperty('--g', g / top); goal.firstChild.textContent = `cel\n${fmt(g)}`; }
}

/* Linia wagi. points: [{x, y|undefined, t, tip}], xMax: ostatni indeks osi */
function line(el, points, xMax, weeks) {
  const have = points.filter(p => p.y !== undefined);
  if (!have.length) { el.innerHTML = '<p class="none">Wpisz pierwszą wagę, a linia ruszy.</p>'; return; }
  const W = el.clientWidth, H = el.clientHeight, L = 40, R = 52, T = 16, B = 30;
  if (!W) return;
  const ys = have.map(p => p.y), pad = Math.max(.4, (Math.max(...ys) - Math.min(...ys)) * .18);
  const lo = Math.min(...ys) - pad, hi = Math.max(...ys) + pad;
  const X = x => L + (W - L - R) * (xMax ? x / xMax : .5), Y = y => T + (H - T - B) * (1 - (y - lo) / (hi - lo));
  const step = [.2, .5, 1, 2, 5, 10, 20].find(s => (hi - lo) / s <= 5) || 50;
  let g = '';
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) g += `<line class="g" x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${L - 8}" y="${Y(t) + 4}" text-anchor="end">${fmt(t, step < 1 ? 1 : 0)}</text>`;
  g += points.filter(p => p.t).map(p => `<text x="${X(p.x)}" y="${H - 6}" text-anchor="${p.anchor || 'middle'}">${esc(p.t)}</text>`).join('');
  const path = have.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('');
  const last = have.at(-1), many = have.length > 14;
  const av = (weeks || []).map(w => `<line class="av" x1="${X(w.a)}" x2="${X(w.b)}" y1="${Y(w.v)}" y2="${Y(w.v)}"/>`).join('');
  el.innerHTML = `<svg role="img" aria-label="Waga od ${kg(have[0].y)} do ${kg(last.y)} kg">${g}
    <path class="ar" d="${path}L${X(last.x)} ${H - B}L${X(have[0].x)} ${H - B}Z"/>${av}<path class="ln" pathLength="1" d="${path}"/>
    ${have.filter(p => !many || p === last).map(p => `<circle class="pt" r="5.5" cx="${X(p.x)}" cy="${Y(p.y)}"/>`).join('')}
    <text class="v" x="${X(last.x) + 11}" y="${Y(last.y) + 5}">${kg(last.y)}</text><line class="cross" y1="${T}" y2="${H - B}" visibility="hidden"/><circle class="pt" r="6.5" visibility="hidden"/></svg>`;
  const svg = el.firstChild, cross = svg.querySelector('.cross'), dot = svg.lastElementChild;
  const move = e => {
    const x = e.clientX - svg.getBoundingClientRect().left;
    const p = have.reduce((a, b) => Math.abs(X(b.x) - x) < Math.abs(X(a.x) - x) ? b : a);
    for (const n of [cross, dot]) n.setAttribute('visibility', 'visible');
    cross.setAttribute('x1', X(p.x)); cross.setAttribute('x2', X(p.x)); dot.setAttribute('cx', X(p.x)); dot.setAttribute('cy', Y(p.y));
    const b = svg.getBoundingClientRect(); tip(`${p.tip}${kg(p.y)} kg`, b.left + X(p.x), b.top + Y(p.y));
  };
  svg.onpointermove = svg.onpointerdown = move;
  svg.onpointerleave = () => { tip(); for (const n of [cross, dot]) n.setAttribute('visibility', 'hidden'); };
}
function tip(text, x, y) {
  const t = $('tip'); t.hidden = !text; if (!text) return;
  t.textContent = text; const b = t.getBoundingClientRect();
  t.style.transform = `translate(${Math.max(8, Math.min(innerWidth - b.width - 8, x - b.width / 2))}px, ${Math.max(8, y - b.height - 14)}px)`;
}

/* ---------- ankieta tygodnia ---------- */
const WK = () => S.weeks[week] || {};
function setWeek(f, v) {
  const o = { ...WK() }; if (v === null || v === '' || v === 0) delete o[f]; else o[f] = v;
  S = { ...S, weeks: { ...S.weeks } };
  if (Object.keys(o).length) S.weeks[week] = o; else delete S.weeks[week];
  save();
}
function renderCheck() {
  const w = WK(), ro = mode === 'view';
  $('o-gym').textContent = w.gym || 0;
  $$('[data-step]').forEach(b => { b.disabled = ro; });
  $$('[data-w]').forEach(i => { if (i !== document.activeElement || i.dataset.week !== String(week)) i.value = i.dataset.w === 'steps' ? (w.steps === undefined ? '' : fmt(w.steps)) : w[i.dataset.w] || ''; i.dataset.week = week; i.readOnly = ro; });
  $$('.rate').forEach(c => {
    const v = w[c.dataset.r] || 0, box = c.querySelector('.bars'), r = c.querySelector('input');
    if (!box.children.length) box.innerHTML = Array.from({ length: 10 }, (_, i) => `<i style="--i:${i + 1}"></i>`).join('');
    [...box.children].forEach((b, i) => b.classList.toggle('on', i < v));
    r.value = v; r.disabled = ro; r.setAttribute('aria-valuetext', v ? `${v} na 10` : 'bez oceny'); c.querySelector('output').textContent = v ? `${v}/10` : '';
  });
}

/* ---------- pomiary ---------- */
const TAPES = {   // [y, środek x od osi, pół szerokości]
  chest: [[118, 0, 43]], waist: [[176, 0, 31]], belly: [[203, 0, 33]],
  thighT: [[262, -22, 20], [262, 22, 20]], thighB: [[316, -21, 13], [316, 21, 13]], calf: [[368, -23, 13], [368, 23, 13]],
  armR: [[134, -53, 9.5], [134, 53, 9.5]], armF: [[134, -53, 9.5], [134, 53, 9.5]],
};
const HALF_BODY = [[8, 46], [9, 70], [21, 80], [42, 85], [55, 98], [60, 122], [61, 150], [66, 178], [70, 200], [73, 226], [79, 242], [77, 262], [70, 268], [65, 252], [62, 228], [56, 196], [50, 168], [46, 146], [43, 122], [40, 142], [33, 172], [32, 192], [37, 216], [42, 240], [43, 266], [38, 300], [33, 328], [35, 352], [37, 370], [32, 398], [25, 426], [27, 440], [34, 452], [24, 456], [13, 452], [13, 432], [14, 408], [11, 376], [9, 340], [6, 300], [2, 250]];
function curve(pts) {
  let d = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, e] = [pts[i - 1] || pts[i], pts[i], pts[i + 1], pts[i + 2] || pts[i + 1]];
    d += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)} ${c[1]}`;
  }
  return d;
}
let part = 'chest';
function renderBody() {
  const cx = 110, R = HALF_BODY.map(([x, y]) => [cx + x, y]), L = HALF_BODY.map(([x, y]) => [cx - x, y]).reverse();
  const v = S.meas[mi]?.v || {}, seen = new Set();
  const mus = [
    'M110 92C100 112 84 122 70 114', 'M110 92C120 112 136 122 150 114', 'M110 92V206', 'M92 150C98 153 104 153 110 151C116 153 122 153 128 150', 'M92 172C98 175 104 175 110 173C116 175 122 175 128 172',
    'M78 226C88 236 98 244 106 250', 'M142 226C132 236 122 244 114 250', 'M82 334C87 339 95 339 99 334', 'M121 334C125 339 133 339 138 334', 'M56 100C60 108 60 116 57 124', 'M164 100C160 108 160 116 163 124',
  ];
  const tapes = Object.entries(TAPES).filter(([id]) => id !== (part === 'armF' ? 'armR' : 'armF')).map(([id, list]) => {
    const two = PARTS.find(p => p.id === id).two, has = two ? v[id + 'P'] !== undefined || v[id + 'L'] !== undefined : v[id] !== undefined;
    seen.add(id);
    return `<g class="tape${id === part ? ' on' : ''}${has ? ' has' : ''}" data-part="${id}">${list.map(([y, x, r]) => { const d = `M${cx + x - r} ${y}Q${cx + x} ${y + r * .3 + 3} ${cx + x + r} ${y}`; return `<path class="zone" d="${d}"/><path d="${d}"/>`; }).join('')}</g>`;
  }).join('');
  const t = TAPES[part], two = PARTS.find(p => p.id === part).two;
  const lab = !t ? '' : t.map(([y, x, r], i) => {
    const val = two ? v[part + 'PL'[i]] : i ? undefined : v[part]; if (val === undefined) return '';
    const out = two ? (i ? 1 : -1) : 1, lx = two ? (Math.abs(x) > 40 ? cx + x + out * (r + 20) : cx + out * 74) : cx + 92;
    return `<text x="${lx}" y="${y + 4}">${kg(val)}</text>`;
  }).join('');
  $('body').innerHTML = `<path class="sil" d="M${R[0][0]} ${R[0][1]}${curve(R)}L${L[0][0]} ${L[0][1]}${curve(L)}Z"/><ellipse class="sil" cx="110" cy="35" rx="17" ry="23"/>${mus.map(d => `<path class="mus" d="${d}"/>`).join('')}${tapes}${lab}<text class="side" x="26" y="20">prawa</text><text class="side" x="194" y="20">lewa</text>`;
}
function renderMeasure() {
  const ro = mode === 'view', ms = S.meas;
  if (mi >= ms.length) mi = Math.max(0, ms.length - 1);
  $('mtabs').innerHTML = ms.map((m, i) => `<button type="button" data-mi="${i}" aria-pressed="${i === mi}">${i ? dm(m.date) : `Start ${dm(m.date)}`}</button>`).join('') + (ro ? '' : `<button type="button" id="madd">${ms.length ? 'Nowy pomiar' : 'Dodaj pierwszy pomiar'}</button>`);
  renderBody();
  const m = ms[mi];
  $('mdate').innerHTML = m ? `<label for="m-date">Data pomiaru</label><input type="date" id="m-date" value="${m.date}"${ro ? ' readonly' : ''}>${ro ? '' : '<button class="btn line" type="button" id="mdel">Usuń pomiar</button>'}`
    : `<p>${ro ? 'W tym raporcie nie ma jeszcze pomiarów.' : 'Zmierz się raz na start, potem co kilka tygodni. Różnice policzą się same.'}</p>`;
  const cell = (k, side) => {
    const v = m?.v[k];
    return `<label class="${side ? '' : 'one'}">${side || ''}<input id="m-${k}" data-mk="${k}" inputmode="decimal" autocomplete="off" value="${v === undefined ? '' : kg(v)}" aria-label="${esc(nameOf(k))}"${!m || ro ? ' readonly' : ''}><span>${k === 'weight' ? 'kg' : 'cm'}</span></label>`;
  };
  $('mlist').innerHTML = PARTS.map(p => `<div class="mrow${p.two ? '' : ' single'}" data-row="${p.id}"><p>${p.n}${p.h ? `<small>${p.h}</small>` : ''}</p>${p.two ? cell(p.id + 'P', 'P') + cell(p.id + 'L', 'L') : cell(p.id)}</div>`).join('');
  renderCompare();
}
const nameOf = k => { const p = PARTS.find(x => x.id === k || (x.two && k.slice(0, -1) === x.id)); return p.n + (p.two ? (k.endsWith('P') ? ', prawa strona' : ', lewa strona') : ''); };
function renderCompare() {
  const ms = S.meas;
  if (ms.length < 2) { $('mtable').innerHTML = ''; return; }
  const base = ms[0].v;
  $('mtable').innerHTML = `<div class="scroll"><table><thead><tr><th>Zmiana od startu</th>${ms.map((m, i) => `<th>${i ? dm(m.date) : 'Start'}</th>`).join('')}</tr></thead><tbody>${
    MKEYS.filter(k => ms.some(m => m.v[k] !== undefined)).map(k => `<tr><td>${nameOf(k).replace(', prawa strona', ' P').replace(', lewa strona', ' L')}</td>${ms.map((m, i) => `<td>${m.v[k] === undefined ? '' : kg(m.v[k])}${i && m.v[k] !== undefined && base[k] !== undefined ? `<small>${signed(Number((m.v[k] - base[k]).toFixed(1)))}</small>` : ''}</td>`).join('')}</tr>`).join('')
  }</tbody></table></div>`;
}
function setMeas(i, patch) { S = { ...S, meas: S.meas.map((m, j) => j === i ? { ...m, ...patch } : m) }; save(); }

/* ---------- cała droga ---------- */
function renderRoad() {
  const p = plan(), n = weekCount(), all = Object.keys(S.days).filter(d => d >= p.start && S.days[d].w !== undefined).sort();
  const xMax = n * 7 - 1, avg = [];
  for (let i = 1; i <= n; i++) { const v = mean(vals(weekDays(i), 'w')); if (v !== null) avg.push({ a: (i - 1) * 7, b: i * 7 - 1, v }); }
  const every = Math.ceil(n / Math.max(2, Math.floor(($('roadchart').clientWidth || 600) / 84)));
  const pts = all.map(d => ({ x: gap(p.start, d), y: S.days[d].w, tip: `${longDate(d)}\n` }));
  for (let i = 0; i < n; i += every) pts.push({ x: i * 7, y: undefined, t: `tydz. ${i + 1}`, anchor: 'start' });
  line($('roadchart'), pts, xMax, avg);
  if (all.length > 1) { const df = Number((S.days[all.at(-1)].w - S.days[all[0]].w).toFixed(1)); $('roadtitle').textContent = df ? `${signed(df)} kg od pierwszego ważenia` : 'Waga stoi w miejscu od pierwszego ważenia'; }
  else $('roadtitle').textContent = 'Cała droga';
  $('roadtable').innerHTML = `<table><thead><tr><th>Tydzień</th><th>Śr. waga</th><th>Śr. kcal</th><th>Siłownia</th><th>Dni</th></tr></thead><tbody>${
    Array.from({ length: n }, (_, i) => { const w = weekDays(i + 1), a = mean(vals(w, 'w')), k = mean(vals(w, 'k')); return `<tr data-week="${i + 1}"><th><button type="button" data-week="${i + 1}">Tydzień ${i + 1}</button><small>od ${dm(w[0])}</small></th><td>${a === null ? '' : `${kg(a)}`}</td><td>${k === null ? '' : fmt(Math.round(k))}</td><td>${S.weeks[i + 1]?.gym || ''}</td><td>${w.filter(d => filled(d) === 3).length} z 7</td></tr>`; }).join('')
  }</tbody></table>`;
}

/* ---------- raport, linki, pliki ---------- */
function report() {
  const days = weekDays(week), w = WK(), k = vals(days, 'k'), a = mean(vals(days, 'w')), out = [`Raport, tydzień ${week} (${dm(days[0])} do ${dm(days[6])})${plan().name ? `, ${plan().name}` : ''}`, ''];
  for (const d of days) {
    const x = D(d), bits = [x.k !== undefined && `${fmt(x.k)} kcal`, x.p !== undefined && `${fmt(x.p)} g białka`, x.w !== undefined && `${kg(x.w)} kg`].filter(Boolean);
    out.push(`${cap(SHORT[day(d).getDay()].toLowerCase())} ${dm(d)}: ${bits.join(', ') || 'bez wpisu'}`);
  }
  out.push('');
  const add = (l, v) => { if (v !== undefined && v !== null && v !== '') out.push(`${l}: ${v}`); };
  add('Średnia waga', a === null ? null : `${kg(a)} kg`); add('Kalorie w tygodniu', k.length ? `${fmt(sum(k))} kcal` : null); add('Średnio dziennie', k.length ? `${fmt(Math.round(mean(k)))} kcal` : null);
  add('Treningi na siłowni', w.gym); add('Cardio', w.cardio); add('Inne aktywności', w.other); add('Kroki w tygodniu', w.steps === undefined ? null : fmt(w.steps));
  add('Samopoczucie', w.mood && `${w.mood}/10`); add('Sen', w.sleep && `${w.sleep}/10`); add('Ocena swoich działań', w.self && `${w.self}/10`);
  if (w.note) out.push('', `Dodatkowe info: ${w.note}`);
  return out.join('\n').trim();
}
const b64 = { enc: u => { let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, dec: s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) };
const pipe = async (u, t) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(t)).arrayBuffer());
async function link() {   // dane siedzą po znaku #, więc przeglądarka nie wysyła ich na serwer
  const u = new TextEncoder().encode(JSON.stringify(S)), base = location.href.split('#')[0];
  return 'CompressionStream' in window ? `${base}#z=${b64.enc(await pipe(u, new CompressionStream('deflate-raw')))}` : `${base}#j=${b64.enc(u)}`;
}
async function unlink(text) {
  const m = /#([zj])=([\w-]+)/.exec(text.trim()); if (!m || m[2].length > 4e5) return null;
  try { let u = b64.dec(m[2]); if (m[1] === 'z') u = await pipe(u, new DecompressionStream('deflate-raw')); const s = clean(JSON.parse(new TextDecoder().decode(u))); return s.plan ? s : null; } catch { return null; }
}
async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch { const t = document.createElement('textarea'); t.value = text; ($$('dialog[open]')[0] || document.body).append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); toast(ok ? msg : 'Nie udało się skopiować. Zaznacz tekst i skopiuj ręcznie'); }
}
function file(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function csv() {
  const q = x => { let s = x === undefined || x === null ? '' : typeof x === 'number' ? String(x).replace('.', ',') : String(x); if (/^[=+\-@\t]/.test(s) && typeof x === 'string') s = `'${s}`; return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = [['Data', 'Dzień', 'Tydzień', 'Kalorie', 'Białko', 'Waga', 'Suplementy']];
  for (const d of Object.keys(S.days).sort()) { const x = S.days[d]; rows.push([d, LONG[day(d).getDay()].toLowerCase(), weekOf(d), x.k, x.p, x.w, (x.s || []).join(', ')]); }
  rows.push([], ['Tydzień', 'Średnia waga', 'Suma kcal', 'Średnio kcal', 'Siłownia', 'Cardio', 'Inne', 'Kroki', 'Samopoczucie', 'Sen', 'Ocena', 'Info']);
  for (let i = 1; i <= weekCount(); i++) { const w = S.weeks[i] || {}, ds = weekDays(i), a = mean(vals(ds, 'w')), k = vals(ds, 'k'); rows.push([i, a === null ? null : Number(a.toFixed(1)), k.length ? sum(k) : null, k.length ? Math.round(mean(k)) : null, w.gym, w.cardio, w.other, w.steps, w.mood, w.sleep, w.self, w.note]); }
  if (S.meas.length) { rows.push([], ['Pomiar', ...S.meas.map(m => m.date)]); for (const k of MKEYS) rows.push([nameOf(k), ...S.meas.map(m => m.v[k])]); }
  return '\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n');
}

/* ---------- demo ---------- */
function demo() {
  let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  const s = blank(), start = plus(today(), -27);
  s.plan = { name: 'Demo', start, goal: 'redukcja', kcal: 2400, p: 160, f: 75, c: 270, weeks: 4, sup: [{ n: 'Omega 3', d: '1 porcja' }, { n: 'Witamina D', d: '2000 j.' }, { n: 'Kreatyna', d: '5 g' }, { n: 'Woda', d: 'min. 2,5 l' }] };
  for (let i = 0; i < 28; i++) {
    const x = { k: Math.round((2380 + (rnd() - .45) * 380) / 10) * 10, p: Math.round(156 + (rnd() - .4) * 34), w: Number((91.6 - i * .094 + (rnd() - .5) * .8).toFixed(1)), s: s.plan.sup.filter(() => rnd() > .25).map(q => q.n) };
    if (i === 27) { delete x.w; x.s = ['Omega 3']; }
    if (!x.s.length) delete x.s;
    s.days[plus(start, i)] = x;
  }
  s.weeks = {
    1: { gym: 3, cardio: '2 × 20 min rower', steps: 52400, mood: 6, sleep: 6, self: 7, note: 'Ciężki początek, wieczorami głód.' },
    2: { gym: 4, cardio: '2 × 30 min bieżnia', steps: 61800, mood: 7, sleep: 6, self: 8 },
    3: { gym: 3, cardio: '1 × 30 min', other: 'basen', steps: 58200, mood: 7, sleep: 8, self: 7, note: 'W środę wyjazd, jeden trening mniej.' },
    4: { gym: 4, cardio: '3 × 30 min', steps: 66900, mood: 8, sleep: 8 },
  };
  const A = { chest: 108, waist: 92, belly: 96.5, calf: 39, thighTP: 62, thighTL: 61.5, thighBP: 43, thighBL: 42.5, armRP: 35, armRL: 34.5, armFP: 38, armFL: 37.5, weight: 91.6 };
  const B = { chest: 107, waist: 89.5, belly: 93, calf: 39, thighTP: 61, thighTL: 60.5, thighBP: 42.5, thighBL: 42, armRP: 35, armRL: 34.5, armFP: 38.5, armFL: 38, weight: 89.9 };
  s.meas = [{ date: start, v: A }, { date: plus(start, 15), v: B }];
  return s;
}
function enter(state, m) { flush(); if (mode === 'own') own = S; S = state; mode = m; wasFull = null; mi = 99; sel = m === 'view' ? Object.keys(state.days).sort().pop() || (today() > state.plan.start ? today() : state.plan.start) : today(); render(); scrollTo({ top: 0 }); }
function leave() { if (location.hash.length > 1) history.replaceState(null, '', location.pathname + location.search); S = own; mode = 'own'; wasFull = null; sel = today(); mi = 99; render(); }
function replaceOwn(next, msg) {
  const before = own; own = S = next; mode = 'own'; wasFull = null; sel = today(); mi = 99; save(); render();
  navigator.storage?.persist?.().catch(() => {});
  toast(msg, before.plan ? 'Cofnij' : '', () => { S = own = before; save(); render(); });
}

/* ---------- okna ---------- */
const open = id => { const d = $(id); if (!d.open) d.showModal(); };
const supRow = s => `<div class="suprow"><input aria-label="Nazwa suplementu" placeholder="nazwa" maxlength="40" value="${esc(s.n)}"><input aria-label="Dawka" placeholder="dawka" maxlength="40" value="${esc(s.d)}"><button type="button" aria-label="Usuń suplement">×</button></div>`;
function openPlan() {
  const p = plan() || { name: '', start: today(), goal: '', sup: [{ n: '', d: '' }] };
  $('p-name').value = p.name; $('p-start').value = p.start; $('p-goal').value = p.goal;
  for (const k of ['kcal', 'p', 'f', 'c']) $(`p-${k}`).value = p[k] ?? '';
  $('p-sups').innerHTML = p.sup.map(supRow).join(''); $('p-err').textContent = ''; open('d-plan');
}
$('p-addsup').onclick = () => { $('p-sups').insertAdjacentHTML('beforeend', supRow({ n: '', d: '' })); $('p-sups').lastElementChild.firstElementChild.focus(); };
$('p-sups').onclick = e => { if (e.target.closest('button')) e.target.closest('.suprow').remove(); };
$('planform').onsubmit = e => {
  e.preventDefault();
  const n = {}, bad = ['kcal', 'p', 'f', 'c'].find(k => Number.isNaN(n[k] = parse($(`p-${k}`).value)));
  if (!$('p-start').value) { $('p-err').textContent = 'Podaj datę startu.'; return $('p-start').focus(); }
  if (bad) { $('p-err').textContent = 'W makro wpisz same liczby.'; return $(`p-${bad}`).focus(); }
  const next = clean({ plan: { name: $('p-name').value.trim(), start: $('p-start').value, goal: $('p-goal').value.trim(), ...n, weeks: plan()?.weeks ?? 4, sup: $$('.suprow').map(r => ({ n: r.children[0].value.trim(), d: r.children[1].value.trim() })) } }).plan;
  if (!next) { $('p-err').textContent = 'Sprawdź datę startu.'; return; }
  const first = !plan(); S = { ...S, plan: next }; save(); $('d-plan').close(); render();
  if (first) { navigator.storage?.persist?.().catch(() => {}); toast('Plan zapisany. Wpisz pierwszy dzień'); }
};
function openShare() { flush(); $('report').textContent = report(); $('s-send').hidden = !navigator.share; open('d-share'); }
$('s-send').onclick = async () => { try { await navigator.share({ title: 'Raport treningowy', text: report() }); } catch { /* anulowane */ } };
$('s-copy').onclick = () => copy(report(), 'Raport skopiowany');
$('s-link').onclick = async () => copy(await link(), 'Link z podglądem skopiowany');
$('s-csv').onclick = () => file(`raport-${today()}.csv`, csv(), 'text/csv;charset=utf-8');
$('pasteform').onsubmit = async e => {
  e.preventDefault(); const s = await unlink($('paste').value);
  if (!s) { $('paste-err').textContent = 'Ten link jest niepełny. Skopiuj go jeszcze raz w całości.'; return; }
  $('d-paste').close(); $('paste').value = ''; enter(s, 'view');
};
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let s = null; try { s = clean(JSON.parse(await f.text())); } catch { /* nie JSON */ }
  if (s?.plan) { $('d-menu').close(); replaceOwn(s, 'Kopia wczytana'); } else toast('To nie jest kopia z tej aplikacji');
};
let wipeT;
const DO = {
  plan() { if (mode === 'view') return toast('W podglądzie nie można zmieniać planu'); $('d-menu').close(); openPlan(); },
  demo() { $('d-menu').close(); mode === 'demo' ? leave() : enter(demo(), 'demo'); },
  paste() { $('d-menu').close(); $('paste-err').textContent = ''; open('d-paste'); },
  adopt() { const s = S; history.replaceState(null, '', location.pathname + location.search); replaceOwn(s, 'Zapisane na tym urządzeniu'); },
  leave,
  sound() { sound = !sound; try { localStorage.setItem('raport.sound', sound ? '1' : '0'); } catch { /* prywatny tryb */ } $('m-sound').textContent = `Dźwięk talerzy: ${sound ? 'włączony' : 'wyłączony'}`; $('m-sound').setAttribute('aria-pressed', sound); clank(1); },
  backup() { flush(); file(`raport-kopia-${today()}.json`, JSON.stringify(mode === 'own' ? S : own, null, 1), 'application/json'); },
  restore() { $('file').click(); },
  wipe() {
    const b = $('m-wipe');
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Na pewno? Dotknij jeszcze raz, żeby usunąć'; wipeT = setTimeout(() => { delete b.dataset.sure; b.textContent = 'Usuń wszystkie dane'; }, 5000); return; }
    clearTimeout(wipeT); delete b.dataset.sure; b.textContent = 'Usuń wszystkie dane'; $('d-menu').close(); replaceOwn(blank(), 'Dane usunięte');
  },
};
$('b-share').onclick = openShare; $('b-menu').onclick = () => open('d-menu');

/* ---------- zdarzenia ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button, a, tr, .tape'); if (e.target.matches('dialog')) return e.target.close(); if (!t) return;
  const d = t.dataset;
  if (t.matches('[data-close]')) return t.closest('dialog').close();
  if (d.do) return DO[d.do]();
  if (d.week) { flush(); week = +d.week; const w = weekDays(week); sel = w.includes(today()) ? today() : w.find(x => filled(x) < 3) || w[0]; render(); if (t.closest('#roadtable')) hero.scrollIntoView(); return; }
  if (d.day) { flush(); sel = d.day; return render(); }
  if (d.m) { metric = d.m; return renderWeek(); }
  if (d.sup) { const n = plan().sup[d.sup].n, s = D(sel).s || [], on = !s.includes(n), next = on ? [...s, n] : s.filter(x => x !== n); setDay(sel, 's', next.length ? next : null); t.setAttribute('aria-pressed', on); return; }
  if (d.step) { setWeek('gym', Math.max(0, Math.min(30, (WK().gym || 0) + +d.by))); renderCheck(); return renderRoad(); }
  if (d.mi) { mi = +d.mi; return renderMeasure(); }
  if (d.part) { part = d.part; const p = PARTS.find(x => x.id === part); renderBody(); return $(`m-${part}${p.two ? 'P' : ''}`)?.focus({ preventScroll: innerWidth > 760 }); }
  if (d.add) {
    const box = t.closest('.fld'), f = box.dataset.f, c = FIELDS[f]; flush();
    const base = D(sel)[f] ?? (f === 'w' ? lastWeight(sel) : 0);
    if (base === undefined) { $('in-w').focus(); return; }
    const v = Math.max(c.min, Math.min(c.max, Number((base + +d.add).toFixed(c.d))));
    $(`in-${f}`).value = fmt(v, c.d).replace(/\s/g, ''); $(`in-${f}`).dataset.day = sel; commit(f, true); return;
  }
  if (t.id === 'addweek') { S = { ...S, plan: { ...plan(), weeks: weekCount() + 1 } }; save(); return render(); }
  if (t.id === 'prev' || t.id === 'next') { flush(); sel = plus(sel, t.id === 'next' ? 1 : -1); return render(); }
  if (t.id === 'today') { flush(); sel = today(); return render(); }
  if (t.id === 'madd') {
    const m = { date: S.meas.some(x => x.date === today()) || S.meas.length ? today() : (today() > plan().start ? today() : plan().start), v: {} };
    S = { ...S, meas: [...S.meas, m].sort((a, b) => a.date.localeCompare(b.date)) }; mi = S.meas.indexOf(m); save(); renderMeasure(); return $('m-chest').focus();
  }
  if (t.id === 'mdel') { const old = S.meas; S = { ...S, meas: old.filter((_, i) => i !== mi) }; save(); renderMeasure(); return toast('Pomiar usunięty', 'Cofnij', () => { S = { ...S, meas: old }; save(); renderMeasure(); }); }
});

function flush() { for (const f in wait) { clearTimeout(wait[f]); delete wait[f]; commit(f, true); } }
for (const f in FIELDS) {
  const inp = $(`in-${f}`);
  inp.addEventListener('input', () => { clearTimeout(wait[f]); wait[f] = setTimeout(() => { delete wait[f]; commit(f, false); }, 900); });
  inp.addEventListener('blur', () => { clearTimeout(wait[f]); delete wait[f]; commit(f, true); });
  inp.addEventListener('focus', () => setTimeout(() => { if (document.activeElement === inp) inp.select(); }, 0));
}
$('three').addEventListener('submit', e => e.preventDefault());
$('three').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
  e.preventDefault(); const next = { 'in-k': 'in-p', 'in-p': 'in-w' }[e.target.id]; next ? $(next).focus() : e.target.blur();
});
$('check').addEventListener('input', e => {
  const f = e.target.dataset.w, r = e.target.closest('.rate');
  if (r) { setWeek(r.dataset.r, +e.target.value); return renderCheck(); }
  if (!f) return;
  if (f === 'steps') { const v = parse(e.target.value); if (!Number.isNaN(v) && (v ?? 0) <= 2e6) setWeek('steps', v === null ? null : Math.round(v)); return; }
  setWeek(f, e.target.value);
});
$('check').addEventListener('change', e => { if (e.target.dataset.w === 'steps') { if (Number.isNaN(parse(e.target.value))) toast('Kroki wpisz samą liczbą'); e.target.value = WK().steps === undefined ? '' : fmt(WK().steps); } });
$('mlist').addEventListener('focusin', e => { const r = e.target.closest('.mrow'); if (r && r.dataset.row !== part) { part = r.dataset.row; renderBody(); } });
$('mlist').addEventListener('input', e => {
  const k = e.target.dataset.mk, v = parse(e.target.value), ok = v === null || (v >= 1 && v <= 400);
  e.target.toggleAttribute('aria-invalid', false); if (!ok) return e.target.setAttribute('aria-invalid', 'true');
  const n = { ...S.meas[mi].v }; if (v === null) delete n[k]; else n[k] = Number(v.toFixed(1));
  setMeas(mi, { v: n }); renderBody(); renderCompare();
});
$('mlist').addEventListener('change', e => { if (e.target.getAttribute('aria-invalid')) toast('Tej wartości nie zapisano. Wpisz liczbę od 1 do 400'); });
$('mlist').addEventListener('keydown', e => { if (e.key === 'Enter') { const a = $$('#mlist input'), n = a[a.indexOf(e.target) + 1]; n ? n.focus() : e.target.blur(); } });
$('mdate').addEventListener('change', e => { if (e.target.id !== 'm-date' || !e.target.value) return; const m = { ...S.meas[mi], date: e.target.value }; S = { ...S, meas: S.meas.map((x, i) => i === mi ? m : x).sort((a, b) => a.date.localeCompare(b.date)) }; mi = S.meas.indexOf(m); save(); renderMeasure(); });

document.addEventListener('pointerover', e => { const b = e.target.closest?.('.bars7 button'); if (b) { const r = b.querySelector('i').getBoundingClientRect(); tip(b.dataset.tip, r.left + r.width / 2, r.top - 16); } else if (!e.target.closest?.('.chart svg')) tip(); });
addEventListener('scroll', () => tip(), { passive: true });
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
addEventListener('storage', e => { if (e.key === KEY && mode === 'own') { try { S = own = clean(JSON.parse(e.newValue || 'null')); render(); } catch { /* pomijamy */ } } });
let rw = innerWidth; addEventListener('resize', () => { if (innerWidth !== rw && plan()) { rw = innerWidth; if (metric === 'w') renderWeek(); renderRoad(); } });

const spy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) $$('#nav a').forEach(a => a.getAttribute('href') === `#${e.target.id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }), { rootMargin: '-35% 0px -60%' });
['dzien', 'tydzien', 'pomiary', 'droga'].forEach(id => spy.observe($(id)));

async function boot() {
  if (/^#[zj]=/.test(location.hash)) { const s = await unlink(location.hash); if (s) return enter(s, 'view'); toast('Link jest uszkodzony lub niepełny'); }
  if (location.hash === '#demo') return enter(demo(), 'demo');
  render();
}
addEventListener('hashchange', () => { if (/^#([zj]=|demo$)/.test(location.hash)) boot(); });
boot();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
