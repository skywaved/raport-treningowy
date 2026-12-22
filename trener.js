// Strona trenera: lista podopiecznych i karta jednego z nich.
import { html, useState, useEffect, useRef, Icon, Num, Sheet, Vial, Tubes, Seg, Line, Spark, toast, buzz, go, tint, copy, saveFile, still, motion } from './ui.js';
import { S, put, seen, addClient, newLink, removeClient, leave } from './store.js';
import { Eaten } from './posilki.js';
import * as M from './model.js';
import { Talk, CheckView, ShapeView, series, smooth } from './klient.js';
import { linkFor, QR, demoBar } from './app.js';
const { fmt, signed, D, today, plus } = M;

const list = () => Object.values(S.boxes).filter(b => !b.archived).map(b => ({ b, f: M.flags(b), n: M.unread(b, 't') })).sort((x, y) => (y.n > 0) - (x.n > 0) || (y.f[0]?.lvl || 0) - (x.f[0]?.lvl || 0) || x.b.name.localeCompare(y.b.name, 'pl'));
const wide = () => matchMedia('(min-width: 980px)').matches;

export function Trainer() {
  const [id, setId] = useState(new URLSearchParams(location.search).get('ramka') === 't' ? S.me : null), [open, setOpen] = useState(null), [q, setQ] = useState(''), all = list(), rows = all.filter(x => x.b.name.toLowerCase().includes(q.trim().toLowerCase())), b = S.boxes[id], pick = x => go(() => { setId(x); scrollTo(0, 0); });
  useEffect(() => { const f = () => { if (!history.state?.id) setId(null); }; addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  const enter = x => { if (!wide() && !id) history.pushState({ id: x }, ''); pick(x); }, home = () => { if (history.state?.id) history.back(); else pick(null); };
  return html`<div class=${`app trener${b ? ' has' : ''}`}>${demoBar()}
    <aside><header class="top"><div><h1>Podopieczni</h1></div><button class="me" aria-label="Menu" onClick=${() => setOpen('me')}><span class="av">${(S.trainer.name || 'T')[0]}</span></button></header>
      ${all.length > 7 && html`<input class="find" type="search" placeholder="Szukaj" aria-label="Szukaj podopiecznego" value=${q} onInput=${e => setQ(e.target.value)} />`}
      <div class="people">${rows.map(({ b: c, f, n }) => { const l = M.lastDay(c), t = M.trend(c), w = M.lastW(c), a = t.length > 1 ? t[t.length - 1].t - t[Math.max(0, t.length - 15)].t : null; return html`<button key=${c.id} class=${`person tint${c.id === id ? ' sel' : ''}`} style=${tint(c.color)} onClick=${() => enter(c.id)}>
        <${Vial} v=${l === today() ? Math.max(.12, M.done(c, today())) : 0} text=${c.name[0]} size=${54} />
        <span class="who"><b>${c.name}</b><small class=${f[0]?.lvl === 2 ? 'warn' : ''}>${n ? `Nowa wiadomość${n > 1 ? ` (${n})` : ''}` : f[0]?.t || `Ostatnio ${M.ago(l)}`}</small></span>
        <span class="wk"><${Tubes} small b=${c} days=${Array.from({ length: 7 }, (_, i) => plus(today(), i - 6))} /></span>
        <span class="wt">${w !== null && html`<b>${fmt(w, 1)}</b><small>${a === null ? 'kg' : signed(a)}</small>`}</span><${Spark} pts=${t.slice(-30)} /></button>`; })}</div>
      ${!all.length && html`<div class="nobody"><${Vial} v=${.5} size=${120} /><h2>Dodaj pierwszą osobę</h2><p>Dostaniesz link, który wystarczy jej wysłać.</p></div>`}
      <button class="btn big new" onClick=${() => setOpen('add')}><${Icon} n="plus" s=${22} /> Podopieczny</button></aside>
    ${b ? html`<${Card} key=${b.id} b=${b} onBack=${home} onGone=${home} />` : html`<div class="blank"><${Vial} v=${.6} size=${150} /></div>`}
    ${open === 'add' && html`<${Add} onClose=${() => setOpen(null)} onDone=${enter} />`}
    ${open === 'me' && html`<${Sheet} title=${S.trainer.name || 'Trener'} onClose=${() => setOpen(null)}><div class="menu">${Object.values(S.boxes).filter(x => x.archived).map(x => html`<button key=${x.id} onClick=${() => { put(x.id, 'archived', null, false); toast(`${x.name} wraca na listę`); }}><${Icon} n="undo" /> Przywróć: ${x.name}</button>`)}<button onClick=${() => motion(still)}><${Icon} n="day" /> ${still ? 'Włącz animacje' : 'Wyłącz animacje'}</button><button onClick=${async () => { try { await leave(); location.hash = ''; } catch { toast('Najpierw połącz się z siecią'); } }}><${Icon} n="out" /> ${S.mode === 'demo' ? 'Zakończ demo' : 'Wyloguj'}</button></div><//>`}
  </div>`;
}

/* ---------- karta podopiecznego ---------- */
function Card({ b, onBack, onGone }) {
  const [tab, setTab] = useState('week'), [open, setOpen] = useState(null), [note, setNote] = useState(null), n = M.unread(b, 't'), big = useRef(wide()).current;
  const tabs = [['week', 'Tydzień'], ['look', 'Analiza'], ['shape', 'Sylwetka'], ['grid', 'Arkusz'], ...(big ? [] : [['talk', 'Notatki']])];
  useEffect(() => { if (n && (big || tab === 'talk')) { const t = setTimeout(() => seen(b.id), 1200); return () => clearTimeout(t); } }, [n, tab]);
  useEffect(() => { document.querySelector('.tabs2 [aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [tab]);
  const P = b.plan, comment = d => { setNote(d); setOpen(null); if (!big) setTab('talk'); setTimeout(() => document.querySelector('.talk textarea')?.focus(), 80); };
  return html`<main class=${`card1 tint${tab === 'talk' ? ' chatting' : ''}`} style=${tint(b.color)}>
    <header class="head"><button class="ic back" aria-label="Wróć do listy" onClick=${onBack}><${Icon} n="back" /></button><${Vial} v=${M.done(b, today())} text=${b.name[0]} size=${58} /><div><h1>${b.name}</h1><p>${P.goal || { down: 'Redukcja', keep: 'Utrzymanie', up: 'Masa' }[P.dir]}</p></div>
      <div class="acts"><button class="btn line" onClick=${() => setOpen('plan')}><${Icon} n="pen" s=${20} /><span>Plan</span></button><button class="btn line" onClick=${() => setOpen('link')}><${Icon} n="link" s=${20} /><span>Link</span></button></div></header>
    <div class="cols"><div class="mainc"><nav class="tabs2" aria-label="Widoki">${tabs.map(([k, t]) => html`<button key=${k} aria-current=${k === tab ? 'page' : null} onClick=${() => go(() => setTab(k))}>${t}${k === 'talk' && n > 0 && html`<b class="dot">${n}</b>`}</button>`)}</nav>
      <div class="view" key=${tab}>${tab === 'week' ? html`<${Week} b=${b} onDay=${d => setOpen({ d })} />` : tab === 'look' ? html`<${Look} b=${b} />` : tab === 'shape' ? html`<div class="shape2"><${ShapeView} b=${b} cls="wide" /></div>` : tab === 'grid' ? html`<${Grid} b=${b} onDay=${d => setOpen({ d })} />` : html`<${Talk} b=${b} me="t" day=${note} setDay=${setNote} />`}</div></div>
      ${big && html`<aside class="side"><h2>Notatki</h2><${Talk} b=${b} me="t" day=${note} setDay=${setNote} /></aside>`}</div>
    ${open === 'plan' && html`<${Plan} b=${b} onClose=${() => setOpen(null)} onGone=${onGone} />`}
    ${open === 'link' && html`<${Link} b=${b} onClose=${() => setOpen(null)} />`}
    ${open?.d && html`<${DaySheet} b=${b} d=${open.d} onClose=${() => setOpen(null)} onNote=${() => comment(open.d)} />`}
  </main>`;
}

const Pager = ({ b, s, setS }) => { const cur = M.weekStart(b, today()), first = M.weekStart(b, Object.keys(b.days).sort()[0] || today()); return html`<div class="pager"><button class="ic" aria-label="Poprzedni tydzień" disabled=${s <= first} onClick=${() => setS(plus(s, -7))}><${Icon} n="left" /></button><b>Tydzień ${M.weekNo(b, s)}</b><small>${M.dm(s)} – ${M.dm(plus(s, 6))}</small><button class="ic" aria-label="Następny tydzień" disabled=${s >= cur} onClick=${() => setS(plus(s, 7))}><${Icon} n="right" /></button></div>`; };

function Week({ b, onDay }) {
  const [s, setS] = useState(() => M.weekStart(b, today())), w = M.weekStats(b, s), P = b.plan, top = Math.max(P.kcal || 0, ...M.vals(b, w.days, 'k'), 1) * 1.08, f = s === M.weekStart(b, today()) ? M.flags(b) : [], c = M.weekRow(b, s).v || (M.gap(s, today()) < 7 ? M.weekRow(b, plus(s, -7)).v : null), old = !M.weekRow(b, s).v && c;
  const V = (v, d = 0) => v === null ? '–' : html`<${Num} v=${v} d=${d} />`;
  return html`<${Pager} b=${b} s=${s} setS=${setS} />
    ${f.length > 0 && html`<div class="flags">${f.map(x => html`<span key=${x.t} class=${x.lvl === 2 ? 'warn' : ''}>${x.t}</span>`)}</div>`}
    <div class="trio"><div><strong>${V(w.w, 1)}<small>kg</small></strong><small>${w.dw === null ? 'średnia waga' : `${signed(w.dw, 2)} kg do poprzedniego`}</small></div><div><strong>${V(w.k)}<small>kcal</small></strong><small>${P.kcal && w.k !== null ? `plan ${fmt(P.kcal)}` : 'średnio dziennie'}</small></div><div><strong>${V(w.p)}<small>g</small></strong><small>${P.p ? `białko, plan ${P.p}` : 'białko'}</small></div></div>
    <div class="bars" style=${`--goal:${(P.kcal || 0) / top * 100}%`}>${P.kcal && html`<hr />`}${w.days.map(d => { const x = D(b, d), off = d > today(); return html`<button key=${d} disabled=${off} class=${`${d === today() ? 'now' : ''}`} onClick=${() => onDay(d)} aria-label=${`${M.weekday(d)}, ${x.k === undefined ? 'brak kalorii' : fmt(x.k) + ' kcal'}`}><i><u style=${`height:${(x.k || 0) / top * 100}%`}></u></i><b>${M.DOW3[M.dow(d)]}</b><span>${x.k === undefined ? '–' : fmt(x.k)}</span><small>${x.p === undefined ? ' ' : `${x.p} g`}</small><small>${x.w === undefined ? ' ' : fmt(x.w, 1)}</small>${b.notes.some(n => n.day === d) && html`<s></s>`}</button>`; })}</div>
    <article class="card"><span>${old ? 'Podsumowanie poprzedniego tygodnia' : 'Podsumowanie'}</span><${CheckView} v=${c} /></article>`;
}

function Look({ b }) {
  const [r, setR] = useState(30), [hv, setHv] = useState(null), [on, setOn] = useState(['w', 'k', 'p']), t = today(), tr = M.trend(b), first = Object.keys(b.days).sort()[0] || t, from = r && plus(t, -r) > first ? plus(t, -r) : first;
  const s = M.slope(b), w = M.lastW(b), need = M.tdee(b), span = Math.min(28, M.gap(first, t) + 1), days = Array.from({ length: span }, (_, i) => plus(t, -i)), reg = days.filter(d => M.core(b, d)).length, P = b.plan;
  const wk = f => Object.keys(b.weeks).filter(d => b.weeks[d][f] !== undefined).sort().map(d => ({ d: plus(d, 6), v: b.weeks[d][f] }));
  const all = { w: ['Waga', 'kg', () => tr.map(p => ({ d: p.d, v: p.w, t: p.t })), 1], k: ['Kalorie', 'kcal', () => smooth(series(b, 'k')), 0, P.kcal], p: ['Białko', 'g', () => smooth(series(b, 'p')), 0, P.p], steps: ['Kroki', 'tygodniowo', () => wk('steps'), 0], gym: ['Treningi', 'w tygodniu', () => wk('gym'), 0], sleep: ['Sen', '/ 10', () => wk('sleep'), 0], mood: ['Samopoczucie', '/ 10', () => wk('mood'), 0] };
  return html`<div class="trio"><div><strong>${s === null ? '–' : signed(s * 7, 2)}<small>kg</small></strong><small>tempo tygodniowe${s !== null && w ? `, ${signed(s * 7 / w * 100, 1)}%` : ''}</small></div><div><strong>${need === null ? '–' : html`≈${fmt(need)}`}<small>kcal</small></strong><small>${need === null ? 'zapotrzebowanie: za mało danych' : 'szacowane zapotrzebowanie'}</small></div><div><strong>${reg}<small>z ${span} dni</small></strong><small>pełne wpisy</small></div></div>
    <div class="filt"><${Seg} v=${r} set=${setR} label="Zakres" items=${[[30, '30 dni'], [90, '90'], [0, 'Całość']]} /><div class="picks">${Object.entries(all).map(([k, [n]]) => html`<button key=${k} aria-pressed=${on.includes(k)} onClick=${() => setOn(on.includes(k) ? on.filter(x => x !== k) : Object.keys(all).filter(x => x === k || on.includes(x)))}>${n}</button>`)}</div></div>
    ${on.map(k => { const [n, u, get, d, g] = all[k], pts = get(), h = hv && pts.reduce((a, p) => !a || Math.abs(M.gap(p.d, hv)) < Math.abs(M.gap(a.d, hv)) ? p : a, null); return html`<article class="card" key=${k}><div class="hd"><span>${n}</span></div><${Line} pts=${pts} from=${from} to=${t} d=${d} unit=${u} target=${g} dots=${k.length < 2} height=${k === 'w' ? 220 : 150} label=${n} hover=${h?.d || null} setHover=${setHv} /></article>`; })}
    ${need !== null && html`<p class="hint l">Zapotrzebowanie liczone z ostatnich 21 dni: średnie kalorie i zmiana wagi, 7700 kcal na kilogram.</p>`}`;
}

function Grid({ b, onDay }) {
  const [n, setN] = useState(6), cur = M.weekStart(b, today()), first = M.weekStart(b, Object.keys(b.days).sort()[0] || today()), ws = []; for (let s = cur; s >= first; s = plus(s, -7)) ws.push(s);
  return html`<div class="hd"><span></span><button class="btn line" onClick=${() => saveFile(`${b.name}-${today()}.csv`, M.csv(b), 'text/csv')}><${Icon} n="down" s=${20} /> CSV</button></div><div class="scroll"><table><thead><tr><th>Dzień</th><th>kcal</th><th>Białko</th><th>Waga</th><th>Suple</th></tr></thead>
    ${ws.slice(0, n).map(s => { const w = M.weekStats(b, s), c = M.weekRow(b, s).v; return html`<tbody key=${s}><tr class="wkr"><th>Tydzień ${M.weekNo(b, s)}</th><td>${w.k === null ? '' : `śr. ${fmt(w.k)}`}</td><td>${w.p === null ? '' : `${fmt(w.p)}`}</td><td>${w.w === null ? '' : fmt(w.w, 1)}</td><td>${c?.gym !== undefined ? `${c.gym} tr.` : ''}</td></tr>
      ${w.days.filter(d => d <= today()).map(d => { const x = D(b, d); return html`<tr key=${d} onClick=${() => onDay(d)}><th><button>${M.DOW3[M.dow(d)]} ${M.dm(d)}</button>${b.notes.some(q => q.day === d) && html`<s></s>`}</th><td>${x.k === undefined ? '' : fmt(x.k)}</td><td>${x.p ?? ''}</td><td>${x.w === undefined ? '' : fmt(x.w, 1)}</td><td>${x.s ? `${x.s.length}/${Math.max(x.s.length, b.plan.sup.length)}` : ''}</td></tr>`; })}</tbody>`; })}</table></div>${ws.length > n && html`<button class="txt mid" onClick=${() => setN(n + 12)}>Starsze tygodnie</button>`}`;
}

function DaySheet({ b, d, onClose, onNote }) {
  const x = D(b, d), P = b.plan, ns = b.notes.filter(n => n.day === d);
  return html`<${Sheet} title=${`${M.weekday(d)}, ${M.dm(d)}`} onClose=${onClose}><div class="trio"><div><strong>${x.k === undefined ? '–' : fmt(x.k)}</strong><small>kcal${P.kcal && x.k !== undefined ? `, ${signed(x.k - P.kcal, 0) || '0'}` : ''}</small></div><div><strong>${x.p ?? '–'}</strong><small>g białka${P.p && x.p !== undefined ? `, ${signed(x.p - P.p, 0) || '0'}` : ''}</small></div><div><strong>${x.w === undefined ? '–' : fmt(x.w, 1)}</strong><small>kg</small></div></div>
    <${Eaten} b=${b} m=${x.m} />
    ${P.sup.length > 0 && html`<div class="tags">${P.sup.map(s => html`<span key=${s.n} class=${x.s?.includes(s.n) ? 'on' : ''}>${s.n}</span>`)}</div>`}
    ${ns.map(n => html`<blockquote key=${n.id}>${n.body}<small>${n.by === 't' ? 'Ty' : b.name}, ${M.clock(n.at)}</small></blockquote>`)}<footer><button class="btn big" onClick=${onNote}><${Icon} n="chat" s=${20} /> Skomentuj dzień</button></footer><//>`;
}

/* ---------- plan, link, nowa osoba ---------- */
const N = ({ l, v, set, u }) => html`<label>${l}<span class="unit"><input inputmode="numeric" value=${v ?? ''} onInput=${e => { const x = e.target.value.replace(/\D/g, '').slice(0, 5); set(x === '' ? null : +x); }} /><em>${u}</em></span></label>`;
export function Plan({ b, onClose, onGone, own }) {
  const [p, setP] = useState(b.plan), [name, setName] = useState(b.name), [del, setDel] = useState(false), up = (k, v) => setP({ ...p, [k]: v }), sum = (p.p || 0) * 4 + (p.f || 0) * 9 + (p.c || 0) * 4, okay = !p.kcal || !p.p || !p.f || !p.c || Math.abs(sum - p.kcal) <= p.kcal * .04, last = useRef();
  const save = close => { if (name.trim() && name.trim() !== b.name) put(b.id, 'name', null, name.trim()); put(b.id, 'plan', null, { ...p, sup: p.sup.filter(s => s.n.trim()) }); toast('Plan zapisany'); close(); };
  return html`<${Sheet} title="Plan" cls="tall" onClose=${onClose}>${close => html`<div class="form">
    <${Seg} v=${p.dir} set=${v => up('dir', v)} label="Kierunek" items=${[['down', 'Redukcja'], ['keep', 'Utrzymanie'], ['up', 'Masa']]} />
    <div class="two"><${N} l="Kalorie" u="kcal" v=${p.kcal} set=${v => up('kcal', v)} /><${N} l="Białko" u="g" v=${p.p} set=${v => up('p', v)} /><${N} l="Tłuszcze" u="g" v=${p.f} set=${v => up('f', v)} /><${N} l="Węgle" u="g" v=${p.c} set=${v => up('c', v)} /></div>
    ${!okay && html`<button class="fix" onClick=${() => up('kcal', sum)}>Makro daje ${fmt(sum)} kcal. Ustaw</button>`}
    <fieldset><legend>Suplementy</legend>${p.sup.map((s, i) => html`<div class="supr" key=${i}><input aria-label="Nazwa" maxlength="40" value=${s.n} placeholder="Nazwa" ref=${i === p.sup.length - 1 ? last : null} onInput=${e => up('sup', p.sup.map((q, j) => j === i ? { ...q, n: e.target.value } : q))} /><input aria-label="Dawka" maxlength="40" value=${s.d} placeholder="Dawka" onInput=${e => up('sup', p.sup.map((q, j) => j === i ? { ...q, d: e.target.value } : q))} /><button class="ic" aria-label="Usuń" onClick=${() => up('sup', p.sup.filter((_, j) => j !== i))}><${Icon} n="close" s=${20} /></button></div>`)}<button class="txt" onClick=${() => { up('sup', [...p.sup, { n: '', d: '' }]); setTimeout(() => last.current?.focus(), 40); }}><${Icon} n="plus" s=${18} /> Dodaj</button></fieldset>
    <details><summary>Więcej</summary><label>Imię<input maxlength="60" value=${name} onInput=${e => setName(e.target.value)} /></label><label>Cel słowami<input maxlength="160" value=${p.goal} onInput=${e => up('goal', e.target.value)} /></label><label>Pierwszy dzień tygodnia 1<input type="date" value=${p.start} onInput=${e => M.isDate(e.target.value) && up('start', e.target.value)} /></label>
      ${!own && html`<button class="txt" onClick=${() => { put(b.id, 'archived', null, true); toast('W archiwum', 'Cofnij', () => put(b.id, 'archived', null, false)); close(); onGone(); }}>Przenieś do archiwum</button>${del ? html`<div class="danger"><p>Usunąć ${b.name} i wszystkie wpisy? Tego nie da się cofnąć.</p><button class="btn line" onClick=${() => setDel(false)}>Nie</button><button class="btn red" onClick=${async () => { try { await removeClient(b.id); close(); onGone(); } catch { toast('Nie udało się usunąć. Sprawdź sieć'); } }}>Usuń na zawsze</button></div>` : html`<button class="txt red" onClick=${() => setDel(true)}>Usuń podopiecznego</button>`}`}</details></div>
    <footer><button class="btn big" onClick=${() => save(close)}>Zapisz</button></footer>`}<//>`;
}

function LinkBox({ b }) {
  const link = linkFor(b), send = async () => { try { await navigator.share({ text: `${b.name}, to Twój link do dziennika: ${link}` }); } catch { /* anulowane */ } };
  return html`<${QR} text=${link} /><p class="hint">Otwarcie linku loguje ${b.name}. Bez hasła. Nie pokazuj go innym.</p><div class="linkrow"><code>${link.replace(/^https?:\/\//, '')}</code></div>
    <div class="pair"><button class="btn big" onClick=${async () => { if (!await copy(link, 'Link skopiowany')) toast('Zaznacz link i skopiuj ręcznie'); }}><${Icon} n="copy" s=${20} /> Kopiuj</button>${navigator.share && html`<button class="btn big line" onClick=${send}><${Icon} n="share" s=${20} /> Wyślij</button>`}</div>`;
}
function Link({ b, onClose }) {
  const [ask, setAsk] = useState(false);
  return html`<${Sheet} title="Link do logowania" onClose=${onClose}><${LinkBox} b=${b} />${ask ? html`<div class="danger"><p>Stary link przestanie działać, a telefon ${b.name} zostanie wylogowany.</p><button class="btn line" onClick=${() => setAsk(false)}>Nie</button><button class="btn" onClick=${async () => { try { await newLink(b.id); setAsk(false); toast('Nowy link gotowy'); } catch { toast('Nie udało się. Sprawdź sieć'); } }}>Nowy link</button></div>` : html`<button class="txt mid" onClick=${() => setAsk(true)}>Wygeneruj nowy link</button>`}<//>`;
}
function Add({ onClose, onDone }) {
  const [name, setName] = useState(''), [dir, setDir] = useState('down'), [kcal, setK] = useState(null), [p, setP] = useState(null), [id, setId] = useState(null), [busy, setBusy] = useState(false), ref = useRef(), b = S.boxes[id];
  useEffect(() => { setTimeout(() => ref.current?.focus(), 260); }, []);
  const make = async e => { e.preventDefault(); if (!name.trim() || busy) return; setBusy(true); try { const used = Object.values(S.boxes).map(x => x.color), color = Object.keys(M.TINTS).find(c => !used.includes(c)) || Object.keys(M.TINTS)[used.length % 6]; const x = await addClient(name.trim(), color, { dir, kcal, p, start: today(), sup: [] }); buzz([8, 40, 8]); setId(x); } catch { toast('Nie udało się dodać. Sprawdź sieć'); } setBusy(false); };
  return html`<${Sheet} title=${b ? `${b.name} gotowe` .replace(' gotowe', '') : 'Nowy podopieczny'} onClose=${onClose}>${close => b ? html`<div class="made"><${LinkBox} b=${b} /></div><footer><button class="btn big line" onClick=${() => { close(); onDone(id); }}>Przejdź do karty</button></footer>` : html`<form class="form" onSubmit=${make}><label>Imię<input ref=${ref} maxlength="60" value=${name} onInput=${e => setName(e.target.value)} autocomplete="off" /></label><${Seg} v=${dir} set=${setDir} label="Kierunek" items=${[['down', 'Redukcja'], ['keep', 'Utrzymanie'], ['up', 'Masa']]} /><div class="two"><${N} l="Kalorie" u="kcal" v=${kcal} set=${setK} /><${N} l="Białko" u="g" v=${p} set=${setP} /></div><footer><button class="btn big" disabled=${!name.trim() || busy}>Utwórz link</button></footer></form>`}<//>`;
}
