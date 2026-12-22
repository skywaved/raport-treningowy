// Klocki wspólne dla obu stron: arkusze, liczby, tarcza wagi, klawiatura, fiolki, wykresy.
import { html, render, h, useState, useEffect, useRef, useLayoutEffect, useMemo } from 'https://cdn.jsdelivr.net/npm/htm@3.1.1/preact/standalone.module.js';
import { fmt, TINTS, clamp, plus, gap, dm, DOW, dow, done, today, day } from './model.js';
import { Figure } from './figure.js';
export { html, render, useState, useEffect, useRef, useLayoutEffect, useMemo };

// Ruch: domyślnie jak w systemie, a przełącznik w aplikacji (albo ?animacje w adresie) ma pierwszeństwo.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, picked = (() => { try { if (/[?&]animacje\b/.test(location.search)) { localStorage.setItem('rel.ruch', '1'); history.replaceState(history.state, '', location.pathname + location.hash); } return localStorage.getItem('rel.ruch'); } catch { return null; } })();
export const still = picked ? picked === '0' : calm, quiet = calm && !picked;
export const motion = on => { try { localStorage.setItem('rel.ruch', on ? '1' : '0'); } catch { /* bez pamięci */ } location.reload(); };
document.documentElement.classList.toggle('still', still);
export const buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* brak wibracji */ } };
// Przejście jest ozdobą: jeśli przeglądarka zwleka z klatką, ekran i tak się zmienia.
export const go = fn => { if (!document.startViewTransition || still || document.hidden) return fn(); let done = false; const once = () => { if (!done) { done = true; fn(); } }; setTimeout(once, 400); try { const t = document.startViewTransition(() => { once(); return new Promise(r => setTimeout(r, 0)); }); t.ready.catch(() => { }); t.finished.catch(() => { }); } catch { once(); } };
export const tint = c => { const [, a, b] = TINTS[c] || TINTS.morze; return `--h1:${a};--h2:${b}`; };

const P = {
  food: 'M7 3.500v6a2.500 2.500 0 0 1-5 0v-6M4.500 3.500V20.500M17 20.500V3.500c-2.500 1-4 3.700-4 7.500v2.500h4', find: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L20 20',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', left: 'M14.5 5.5L8 12l6.5 6.5', right: 'M9.5 5.5L16 12l-6.5 6.5', close: 'M6 6l12 12M18 6L6 18', back: 'M20 12H5M11 5.5L4.5 12l6.5 6.5',
  day: 'M12 3.5c3.6 4.2 5.8 7.2 5.8 10.2a5.8 5.8 0 0 1-11.6 0c0-3 2.2-6 5.8-10.2z', chart: 'M4 17.5l5-6 4 3.5 7-9', 
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.300l-1.2 1.200M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.700l1.2-1.2', copy: 'M9 9h10v10H9zM5 15V5h10', share: 'M12 15V4M8 7.500L12 3.500l4 4M6 11.500H5v8.500h14v-8.500h-1',
  users: 'M9 11.500a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 19.500c.6-3.4 3.2-5.2 6.5-5.200s5.9 1.8 6.5 5.200M16 5a3.3 3.3 0 0 1 0 6.200M18 14.700c2 .7 3.2 2.4 3.6 4.8', more: 'M5.5 12h.01M12 12h.01M18.5 12h.01', back2: 'M20 6H9.500L4 12l5.5 6H20zM12 9.500l5 5M17 9.500l-5 5', tape: 'M3.5 9h17v7.500h-17zM7 9v3M10.5 9v4M14 9v3M17.5 9v4', pen: 'M5 19l1-4L16.5 4.500l3 3L9 18z', trash: 'M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7', phone: 'M8 3.500h8a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1zM11 17.500h2', down: 'M12 4v11M8 11.500l4 4 4-4M5 19.500h14', out: 'M14 5H6v14h8M11 12h9M16.5 8l4 4-4 4', undo: 'M8 5L4 9l4 4M4 9h9a6 6 0 0 1 0 12H9',
};
export const Icon = ({ n, s = 24 }) => html`<svg width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${n === 'more' ? 3 : 1.9} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${P[n]} /></svg>`;

/* ---------- komunikat ---------- */
let say; export const toast = (t, act, fn) => say?.({ t, act, fn, k: Math.random() });
export function Toast() {
  const [m, set] = useState(null); say = set;
  useEffect(() => { if (!m) return; const t = setTimeout(() => set(null), m.act ? 6500 : 2800); return () => clearTimeout(t); }, [m?.k]);
  const ref = useRef(); useEffect(() => { const el = ref.current; if (!el?.showPopover) return; try { if (el.matches(':popover-open')) el.hidePopover(); if (m) el.showPopover(); } catch { /* starsza przeglądarka: zwykły element */ } }, [m?.k]);
  return html`<div class=${`toast${m ? ' on' : ''}`} role="status" popover="manual" ref=${ref}>${m && html`<span>${m.t}</span>${m.act && html`<button onClick=${() => { m.fn(); set(null); }}>${m.act}</button>`}`}</div>`;
}
export const copy = async (t, msg = 'Skopiowano') => { try { await navigator.clipboard.writeText(t); toast(msg); return true; } catch { return false; } };
export const saveFile = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };

/* ---------- liczba, która dobiega do celu ---------- */
export function Num({ v, d = 0 }) {
  const el = useRef(), cur = useRef(v), run = useRef();
  useLayoutEffect(() => {
    const put = x => { if (el.current) el.current.textContent = fmt(x, d); }; cancelAnimationFrame(run.current);
    const a = cur.current; if (still || document.hidden || a === v) { cur.current = v; return put(v); }
    const t0 = performance.now(), f = t => { const k = Math.min(1, (t - t0) / 650); cur.current = a + (v - a) * (1 - (1 - k) ** 4); put(cur.current); if (k < 1) run.current = requestAnimationFrame(f); else { cur.current = v; put(v); } };
    run.current = requestAnimationFrame(f); return () => cancelAnimationFrame(run.current);
  }, [v, d]);
  return html`<span ref=${el} class="num"></span>`;
}

/* ---------- arkusz z dołu (na dużym ekranie okno) ---------- */
export function Sheet({ onClose, title, children, full, cls = '', bare, back }) {
  const ref = useRef(), gone = useRef(false), y = useRef(null);
  const close = () => { if (gone.current) return; gone.current = true; const d = ref.current; d.classList.add('out'); setTimeout(() => { d.open && d.close(); onClose(); }, still ? 0 : 240); };
  useEffect(() => { const d = ref.current; d.showModal(); document.body.classList.add('sheeting'); return () => { d.open && d.close(); if (!document.querySelector('dialog[open]')) document.body.classList.remove('sheeting'); }; }, []);
  const drag = full ? {} : {
    onPointerDown: e => { if (e.target.closest('button')) return; y.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); ref.current.style.transition = 'none'; },
    onPointerMove: e => { if (y.current !== null) ref.current.style.transform = `translateY(${Math.max(0, e.clientY - y.current)}px)`; },
    onPointerUp: e => { if (y.current === null) return; const d = e.clientY - y.current; y.current = null; ref.current.style.transition = ''; ref.current.style.transform = ''; if (d > 90) close(); },
  };
  return html`<dialog ref=${ref} class=${`sheet ${full ? 'full' : ''} ${cls}`} aria-label=${title} onCancel=${e => { e.preventDefault(); close(); }} onClick=${e => { if (e.target === ref.current && !full) close(); }}>
    <div class="body">${!bare && html`<header ...${drag}>${back && html`<button class="ic" onClick=${back} aria-label="Wróć"><${Icon} n="back" /></button>`}<h2>${title}</h2><button class="ic" onClick=${close} aria-label="Zamknij"><${Icon} n="close" /></button></header>`}${typeof children === 'function' ? children(close) : children}</div></dialog>`;
}

// Sylwetka wjeżdża nad arkusz, żeby było widać, jak się napełnia.
export function useHero() {
  useEffect(() => {
    const h = document.querySelector('.figbox.hero'), st = h?.parentNode, dl = document.querySelector('dialog.entry .body'); if (!h || !dl) return;
    const fit = () => { const r = st.getBoundingClientRect(), free = Math.max(120, innerHeight - dl.offsetHeight - (matchMedia('(min-width:700px)').matches ? 24 : 0)), s = Math.min(1, (free - 14) / r.height), w = r.width * .62, app = st.closest('.app').getBoundingClientRect(); h.style.transform = `translate(${app.left + app.width / 2 - w * s / 2 - (r.left + r.width * .38)}px, ${10 - r.top}px) scale(${s})`; };
    fit(); const o = new ResizeObserver(fit); o.observe(dl); document.body.classList.add('entering'); return () => { o.disconnect(); h.style.transform = ''; document.body.classList.remove('entering'); };
  }, []);
}

/* ---------- fiolka: kółko z płynem ---------- */
let uid = 0;
export function Vial({ v = 0, size = 44, text, color, children, name }) {
  const id = useMemo(() => 'v' + ++uid, []), y = 100 - clamp(v, 0, 1) * 100;
  return html`<span class="vial tint" style=${`${color ? tint(color) + ';' : ''}width:${size}px;height:${size}px;${name ? `view-transition-name:${name}` : ''}`}><svg viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id=${id}><circle cx="50" cy="50" r="50" /></clipPath><linearGradient id=${id + 'g'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--a)" /><stop offset="1" stop-color="var(--b)" /></linearGradient></defs>
    <g clip-path=${`url(#${id})`}><rect width="100" height="100" fill="var(--glass)" /><g class="lv" style=${`transform:translateY(${v >= 1 ? -8 : v <= 0 ? 112 : y}px)`}><path class="wv" fill=${`url(#${id}g)`} d="M-100 4c12.5-6 37.5-6 50 0s37.5 6 50 0 37.5-6 50 0 37.5 6 50 0v110h-200z" /></g></g></svg>${children || (text && html`<b style=${`font-size:${size * .4}px`}>${text}</b>`)}</span>`;
}

/* ---------- tydzień w probówkach ---------- */
export function Tubes({ b, days, sel, onPick, small }) {
  const t = today();
  return html`<div class=${`tubes${small ? ' small' : ''}`}>${days.map(d => {
    const v = done(b, d), off = d > t, El = onPick ? 'button' : 'span';
    return h(El, { key: d, class: `tube${d === sel ? ' sel' : ''}${d === t ? ' now' : ''}${off ? ' off' : ''}`, disabled: onPick && off, onClick: onPick && (() => onPick(d)), 'aria-label': onPick ? `${day(d).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })}, ${Math.round(v * 100)}%` : undefined, 'aria-pressed': onPick ? d === sel : undefined },
      !small && html`<small>${DOW[dow(d)]}</small>`, html`<i><u style=${`height:${v * 100}%`}></u></i>`, !small && html`<em>${day(d).getDate()}</em>`);
  })}</div>`;
}

/* ---------- sylwetka ---------- */
let fig; export const theFigure = () => fig ||= new Figure(still);
const rgb = (el, name) => { const c = rgb.c ||= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true }); const s = document.createElement('span'); s.style.color = `var(${name})`; el.append(s); c.clearRect(0, 0, 1, 1); c.fillStyle = '#888'; c.fillStyle = getComputedStyle(s).color; s.remove(); c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map(x => x / 255); };
export function Fig({ color, cls = '', ...p }) {
  const ref = useRef(), f = theFigure();
  const paint = () => ref.current && f.colors({ c1: rgb(ref.current, '--a'), c2: rgb(ref.current, '--b'), g1: rgb(ref.current, '--g1'), g2: rgb(ref.current, '--g2'), dark: matchMedia('(prefers-color-scheme: dark)').matches ? 1 : 0 });
  useLayoutEffect(() => { if (f.gl) f.mount(ref.current); return () => f.gl && f.unmount(ref.current); }, []);
  useEffect(() => { paint(); const m = matchMedia('(prefers-color-scheme: dark)'); m.addEventListener('change', paint); return () => m.removeEventListener('change', paint); }, [color]);
  const key = JSON.stringify(p); const top = () => f.hosts[f.hosts.length - 1] === ref.current;
  useEffect(() => { if (f.gl && top()) f.set(p); }, [key]);
  useEffect(() => { const back = () => { if (f.gl && top()) { paint(); f.set(p); } }; addEventListener('figure:back', back); return () => removeEventListener('figure:back', back); }, [key]);
  useEffect(() => () => setTimeout(() => dispatchEvent(new Event('figure:back')), 0), []);
  return html`<div class=${`figbox ${cls}`} ref=${ref}>${!f.gl && html`<${Vial} v=${p.level || 0} size=${190} />`}</div>`;
}

/* ---------- tarcza: przeciągana miarka ---------- */
export function Dial({ v, onInput, min, max, unit = 'kg', label }) {
  const cv = useRef(), st = useRef({ x: v * 10, vx: 0, last: Math.round(v * 10) }), raf = useRef();
  const PX = 11, cb = useRef(); cb.current = onInput;
  const draw = () => {
    const c = cv.current; if (!c) return; const d = Math.min(3, devicePixelRatio || 1), w = c.clientWidth, hh = c.clientHeight; if (c.width !== (w * d | 0)) { c.width = w * d; c.height = hh * d; }
    const g = c.getContext('2d'), cs = getComputedStyle(c), ink = cs.color, x0 = st.current.x; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, hh); g.textAlign = 'center'; g.font = `600 15px ${cs.fontFamily}`; g.lineCap = 'round';
    for (let i = Math.floor(x0 - w / 2 / PX) - 1; i <= x0 + w / 2 / PX + 1; i++) {
      if (i < min * 10 || i > max * 10) continue; const x = w / 2 + (i - x0) * PX, e = 1 - Math.min(1, Math.abs(x - w / 2) / (w / 2)), big = i % 10 === 0, mid = i % 5 === 0;
      g.globalAlpha = .12 + e * (big ? .88 : .5); g.strokeStyle = g.fillStyle = ink; g.lineWidth = big ? 2.5 : 1.6; g.beginPath(); g.moveTo(x, 12); g.lineTo(x, big ? 46 : mid ? 36 : 28); g.stroke(); if (big) g.fillText(String(i / 10), x, 68);
    }
    g.globalAlpha = 1;
  };
  const tell = () => { const n = clamp(Math.round(st.current.x), min * 10, max * 10); if (n !== st.current.last) { st.current.last = n; buzz(n % 10 ? 3 : 9); cb.current(n / 10); } };
  const spin = () => { cancelAnimationFrame(raf.current); let t0 = performance.now(); const f = t => { const s = st.current, dt = Math.min(.04, (t - t0) / 1000); t0 = t; if (Math.abs(s.vx) > 8) { s.x += s.vx * dt; s.vx *= Math.exp(-dt * 4.2); } else { const to = Math.round(s.x); s.vx = 0; s.x += (to - s.x) * (1 - Math.exp(-dt * 22)); if (Math.abs(to - s.x) < .01) { s.x = to; draw(); return tell(); } } s.x = clamp(s.x, min * 10, max * 10); draw(); tell(); raf.current = requestAnimationFrame(f); }; raf.current = requestAnimationFrame(f); };
  useEffect(() => { const s = st.current; if (Math.round(v * 10) !== s.last) { s.last = Math.round(v * 10); s.vx = 0; const a = s.x, b = v * 10, t0 = performance.now(); cancelAnimationFrame(raf.current); if (still || Math.abs(a - b) > 400) { s.x = b; return draw(); } const f = t => { const k = Math.min(1, (t - t0) / 260); s.x = a + (b - a) * (1 - (1 - k) ** 3); draw(); if (k < 1) raf.current = requestAnimationFrame(f); }; raf.current = requestAnimationFrame(f); } }, [v]);
  useLayoutEffect(() => { draw(); const r = new ResizeObserver(draw); r.observe(cv.current); document.fonts?.ready.then(draw); return () => { r.disconnect(); cancelAnimationFrame(raf.current); }; }, []);
  const p = useRef(null);
  return html`<div class="dial" role="slider" tabindex="0" aria-label=${label} aria-valuemin=${min} aria-valuemax=${max} aria-valuenow=${v} aria-valuetext=${`${fmt(v, 1)} ${unit}`}
    onKeyDown=${e => { const s = { ArrowRight: .1, ArrowUp: .1, ArrowLeft: -.1, ArrowDown: -.1, PageUp: 1, PageDown: -1 }[e.key]; if (s) { e.preventDefault(); cb.current(Math.round(clamp(v + s, min, max) * 10) / 10); } }}
    onPointerDown=${e => { cancelAnimationFrame(raf.current); p.current = { x: e.clientX, t: e.timeStamp }; st.current.vx = 0; e.currentTarget.setPointerCapture(e.pointerId); }}
    onPointerMove=${e => { const q = p.current; if (!q) return; const dx = (q.x - e.clientX) / PX, dt = Math.max(1, e.timeStamp - q.t) / 1000; st.current.x = clamp(st.current.x + dx, min * 10, max * 10); st.current.vx = st.current.vx * .6 + clamp(dx / dt, -420, 420) * .4; p.current = { x: e.clientX, t: e.timeStamp }; draw(); tell(); }}
    onPointerUp=${e => { if (p.current && e.timeStamp - p.current.t > 80) st.current.vx = 0; p.current = null; spin(); }} onPointerCancel=${() => { p.current = null; spin(); }}><canvas ref=${cv}></canvas><i></i></div>`;
}

/* ---------- klawiatura liczbowa ---------- */
export function Pad({ v, onInput, comma, max = 5 }) {
  const clean = useRef(true), cur = useRef(v); cur.current = v;
  const hit = k => { buzz(5); let t = clean.current && k !== '⌫' ? '' : cur.current; clean.current = false; if (k === '⌫') t = t.slice(0, -1); else if (k === ',') { if (!t || t.includes(',')) return; t += k; } else { t = (t === '0' ? '' : t) + k; if (t.replace(',', '').length > max || /,\d\d/.test(t)) return; } onInput(t); };
  useEffect(() => { const f = e => { if (e.target.matches?.('input,textarea') || e.ctrlKey || e.metaKey) return; if (/^\d$/.test(e.key)) hit(e.key); else if (e.key === 'Backspace') hit('⌫'); else if ((e.key === ',' || e.key === '.') && comma) hit(','); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  return html`<div class="pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', comma ? ',' : '', '0', '⌫'].map(k => k ? html`<button key=${k} onPointerDown=${e => { e.preventDefault(); hit(k); }} onClick=${e => { if (!e.detail) hit(k); }} aria-label=${k === '⌫' ? 'Usuń cyfrę' : k}>${k === '⌫' ? html`<${Icon} n="back2" />` : k}</button>` : html`<span key="x"></span>`)}</div>`;
}

export const Seg = ({ v, set, items, label }) => { const i = Math.max(0, items.findIndex(x => x[0] === v)); return html`<div class="seg" role="group" aria-label=${label} style=${`--n:${items.length};--i:${i}`}><i></i>${items.map(([k, t]) => html`<button key=${k} aria-pressed=${k === v} onClick=${() => set(k)}>${t}</button>`)}</div>`; };

/* ---------- buzia: 1 smutna, 10 zadowolona ---------- */
export function Face({ v = 5, kind = 'mood', size = 64 }) {
  const k = (v - 1) / 9, m = 62 + (1 - k) * 6, c = m - 12 + k * 28, eye = kind === 'sleep' ? .12 + k * .95 : 1;
  return html`<svg class="face" width=${size} height=${size} viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" aria-hidden="true"><path style=${`d:path("M32 ${m}Q50 ${c} 68 ${m}")`} d=${`M32 ${m}Q50 ${c} 68 ${m}`} /><g fill="currentColor" stroke="none"><ellipse cx="35" cy="41" rx="5.5" ry=${6.5 * eye} /><ellipse cx="65" cy="41" rx="5.5" ry=${6.5 * eye} /></g></svg>`;
}

/* ---------- wykres liniowy z wodzikiem ---------- */
// Kilka lat na jednym wykresie: zamiast tysięcy kropek średnie z tygodnia, a przy wielu latach z dłuższych okresów.
const dayNo = s => Date.UTC(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5, avg = (a, f) => a.reduce((s, p) => s + f(p), 0) / a.length;
const thin = (a, size) => { if (a.length <= 400) return a; const g = new Map(); for (const p of a) { const n = Math.floor(dayNo(p.d) / size); g.has(n) ? g.get(n).push(p) : g.set(n, [p]); } return [...g.values()].map(q => ({ ...q[q.length - 1], v: avg(q, p => p.v), ...(q[0].t === undefined ? {} : { t: avg(q, p => p.t) }) })); };
export function Line({ pts, from, to, d = 1, unit = '', target, height = 190, hover, setHover, dots, label }) {
  const box = useRef(), [w, setW] = useState(0), [dom, setDom] = useState(null), cur = useRef(null), raf = useRef(), id = useMemo(() => 'l' + ++uid, []);
  useLayoutEffect(() => { const f = () => setW(box.current?.clientWidth || 0); f(); const r = new ResizeObserver(f); r.observe(box.current); return () => r.disconnect(); }, []);
  const X = dayNo, size = Math.max(7, Math.ceil(gap(from, to) / 130)), vis = thin(pts.filter(p => p.d >= from && p.d <= to), size), long = gap(from, to) > 400, when = s => long ? `${s.slice(5, 7)}.${s.slice(0, 4)}` : dm(s), ys = vis.flatMap(p => p.t === undefined ? [p.v] : [p.v, p.t]).concat(target ?? []);
  const lo = ys.length ? Math.min(...ys) : 0, hi = ys.length ? Math.max(...ys) : 1, padY = (hi - lo || 1) * .14;
  const goal = [X(from), Math.max(X(to), X(from) + 1), lo - padY, hi + padY];
  useEffect(() => { cancelAnimationFrame(raf.current); const a = cur.current; if (!a || still || document.hidden) { cur.current = goal; setDom(goal); return; } const t0 = performance.now(), f = t => { const k = Math.min(1, (t - t0) / 520), e = 1 - (1 - k) ** 4; cur.current = a.map((x, i) => x + (goal[i] - x) * e); setDom(cur.current); if (k < 1) raf.current = requestAnimationFrame(f); }; raf.current = requestAnimationFrame(f); return () => cancelAnimationFrame(raf.current); }, [goal.join()]);
  const H = height, L = 4, R = 46, T = 14, B = 24, [x0, x1, y0, y1] = dom || goal, px = x => L + (x - x0) / (x1 - x0) * (w - L - R), py = y => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
  const on = pts.filter(p => X(p.d) >= x0 - 14 && X(p.d) <= x1 + 14), draw = thin(on, size), line = f => draw.map((p, i) => `${i ? 'L' : 'M'}${px(X(p.d)).toFixed(1)} ${py(f(p)).toFixed(1)}`).join(''), f = p => p.t ?? p.v, main = line(f), last = vis[vis.length - 1];
  const near = e => { const r = box.current.getBoundingClientRect(), x = x0 + (e.clientX - r.left - L) / (w - L - R) * (x1 - x0); let b = null; for (const p of vis) if (!b || Math.abs(X(p.d) - x) < Math.abs(X(b.d) - x)) b = p; setHover?.(b?.d || null); };
  const wk = s => Math.floor(dayNo(s) / size), hp = hover && (vis.find(p => p.d === hover) || long && vis.find(p => wk(p.d) === wk(hover))), step = (() => { const s = (y1 - y0) / 3, m = 10 ** Math.floor(Math.log10(s)); return [1, 2, 5, 10].map(q => q * m).find(q => q >= s) || s; })(), ticks = []; for (let y = Math.ceil(y0 / step) * step; y < y1; y += step) ticks.push(y);
  const shown = hp || last, tx = [0, .5, 1].map(q => new Date(Math.round(x0 + (x1 - x0) * q) * 864e5).toISOString().slice(0, 10));
  return html`<div class="line" ref=${box} style=${`height:${H}px`} tabindex="0" role="img" aria-label=${`${label || 'Wykres'}${last ? `, ostatnio ${fmt(f(last), d)} ${unit}` : ', brak danych'}`} onPointerMove=${near} onPointerDown=${near} onPointerLeave=${() => setHover?.(null)}
    onKeyDown=${e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!s || !vis.length) return; e.preventDefault(); const i = hp ? vis.indexOf(hp) : vis.length; setHover?.(vis[clamp(i + s, 0, vis.length - 1)].d); }} onBlur=${() => setHover?.(null)}>
    ${w > 0 && html`<svg width=${w} height=${H}><defs><linearGradient id=${id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--a)" stop-opacity=".34" /><stop offset="1" stop-color="var(--a)" stop-opacity="0" /></linearGradient><clipPath id=${id + 'c'}><rect x="0" y="0" width=${w - R + 6} height=${H} /></clipPath></defs>
      ${ticks.map(y => html`<g key=${y.toFixed(3)}><line x1=${L} x2=${w - R} y1=${py(y)} y2=${py(y)} class="grid" /><text x=${w - R + 10} y=${py(y) + 4}>${fmt(y, step < 1 ? 1 : 0)}</text></g>`)}
      ${tx.map((s, i) => html`<text key=${i} x=${[L, (L + w - R) / 2, w - R][i]} y=${H - 4} text-anchor=${['start', 'middle', 'end'][i]}>${when(s)}</text>`)}
      <g clip-path=${`url(#${id}c)`}>${draw.length > 1 && html`<path d=${`${main}L${px(X(draw[draw.length - 1].d))} ${H - B}L${px(X(draw[0].d))} ${H - B}Z`} fill=${`url(#${id})`} class="area" />`}
      ${dots && vis.map(p => html`<circle key=${p.d} cx=${px(X(p.d))} cy=${py(p.v)} r="2.6" class="dot" />`)}${target !== undefined && target !== null && html`<line x1=${L} x2=${w - R} y1=${py(target)} y2=${py(target)} class="goal" />`}
      <path d=${main} class="ln" pathLength="1" /></g>
      ${shown && html`<g class="cur">${hp && html`<line x1=${px(X(hp.d))} x2=${px(X(hp.d))} y1=${T - 6} y2=${H - B} class="hair" />`}<circle cx=${px(X(shown.d))} cy=${py(f(shown))} r="6" class="end" /></g>`}</svg>
      ${hp && html`<div class="tip" style=${`left:${clamp(px(X(hp.d)), 52, w - 60)}px`}><b>${fmt(hp.v, d)}</b> ${unit}<small>${dm(hp.d)}${long ? `.${hp.d.slice(0, 4)}` : ''}</small></div>`}`}${!vis.length && html`<p class="none">Brak danych</p>`}</div>`;
}
export const Spark = ({ pts, w = 96, h: hh = 34 }) => { if (pts.length < 2) return html`<svg width=${w} height=${hh}></svg>`; const ys = pts.map(p => p.t), lo = Math.min(...ys), hi = Math.max(...ys), s = hi - lo || 1, xy = pts.map((p, i) => [3 + i / (pts.length - 1) * (w - 9), 4 + (1 - (p.t - lo) / s) * (hh - 8)]); return html`<svg class="spark" width=${w} height=${hh} aria-hidden="true"><path d=${'M' + xy.map(q => q.map(z => z.toFixed(1)).join(' ')).join('L')} /><circle cx=${xy[xy.length - 1][0]} cy=${xy[xy.length - 1][1]} r="3" /></svg>`; };
