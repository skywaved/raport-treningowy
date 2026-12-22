// Posiłki: przepis składa się raz ze składników, potem wystarczy zważyć porcję.
import { html, useState, useEffect, useRef, Icon, Sheet, Pad, toast, buzz, theFigure, useHero } from './ui.js';
import { box, put, patchDay } from './store.js';
import { D, fmt } from './model.js';
import { per, search, shelf } from './food.js';

const n1 = s => { const n = Number(String(s ?? '').replace(',', '.')); return String(s ?? '').trim() === '' || !Number.isFinite(n) || n < 0 ? null : n; };
const cap = s => { const t = s.trim().slice(0, 60); return t[0].toUpperCase() + t.slice(1); };
const deci = s => s.replace(/[^\d.,]/g, '').slice(0, 6);
const at100 = f => `${fmt(Math.round(f.k))} kcal, ${fmt(f.p, f.p && f.p < 10 ? 1 : 0)} g białka / 100 g`;

export function eat(b, d, f, g) {
  const c = D(box(b.id), d), k = Math.round(f.k * g / 100), p = Math.round(f.p * g / 100);
  if ((c.m || []).length >= 40) { toast('Najwyżej 40 pozycji dziennie'); return false; }
  patchDay(b.id, d, { k: (c.k || 0) + k, p: (c.p || 0) + p, m: [...(c.m || []), { n: f.n, g, k, p, ...(f.r ? { r: f.r } : {}) }] });
  theFigure().splash(Math.min(14, 4 + k / 60 | 0)); buzz([8, 40, 12]); toast(`+${fmt(k)} kcal, ${p} g białka`); return true;
}
function spit(b, d, i) {
  const c = D(box(b.id), d), q = c.m[i], m = c.m.filter((_, j) => j !== i), k = Math.max(0, (c.k || 0) - q.k), p = Math.max(0, (c.p || 0) - q.p);
  patchDay(b.id, d, { k: !m.length && !k ? null : k, p: !m.length && !p ? null : p, m }); buzz(8);
}

export function Meal({ b, d, setLive, onClose }) {
  const [v, setV] = useState({ at: 'list' }), home = () => { setLive(null); setV({ at: 'list' }); };
  const title = v.at === 'list' ? 'Posiłek' : v.at === 'weigh' ? v.f.n : v.at === 'own' ? 'Z etykiety' : v.id ? 'Przepis' : 'Nowy przepis';
  return html`<${Sheet} title=${title} cls=${v.at === 'weigh' ? 'entry' : 'tall meal'} back=${v.cook ? () => setV({ ...v, cook: 0 }) : v.at !== 'list' && home} onClose=${onClose}>${close =>
    v.at === 'list' ? html`<${List} b=${b} d=${d} setV=${setV} />`
    : v.at === 'weigh' ? html`<${Weigh} key=${v.f.n} b=${b} d=${d} f=${v.f} setLive=${setLive} setV=${setV} done=${close} />`
    : v.at === 'own' ? html`<${Own} b=${b} f=${v.f} onSave=${f => setV({ at: 'weigh', f })} />`
    : html`<${Recipe} b=${b} id=${v.id} cook=${v.cook} setCook=${cook => setV({ ...v, cook })} onSave=${f => setV({ at: 'weigh', f })} onGone=${home} />`}<//>`;
}

function List({ b, d, setV }) {
  const [q, setQ] = useState(''), eaten = D(b, d).m || [], found = q.trim() ? search(b, q) : shelf(b);
  return html`<label class="seek"><${Icon} n="find" s=${20} /><input type="search" enterkeyhint="search" autocomplete="off" aria-label="Szukaj przepisu lub produktu" placeholder="Przepis lub produkt" value=${q} onInput=${e => setQ(e.target.value)} /></label>
    ${!q && eaten.length > 0 && html`<ul class="eaten">${eaten.map((m, i) => html`<li key=${m.n + i}><span>${m.n}<small>${fmt(m.g)} g</small></span><em>${fmt(m.k)} kcal</em><button class="ic" aria-label=${`Usuń ${m.n}`} onClick=${() => spit(b, d, i)}><${Icon} n="close" s=${16} /></button></li>`)}</ul>`}
    <div class="foods">${found.map(f => html`<div key=${f.r || f.n}><button onClick=${() => { buzz(6); setV({ at: 'weigh', f }); }}><b>${f.n}</b><small>${at100(f)}</small></button>${f.last && html`<button class="again" aria-label=${`Dodaj znowu ${f.last} g`} onClick=${() => eat(b, d, f, f.last)}>+${fmt(f.last)} g</button>`}</div>`)}
      ${q.trim() && html`<div><button onClick=${() => setV({ at: 'own', f: { n: q.trim() } })}><b>Dodaj „${q.trim()}”</b><small>wartości z etykiety</small></button></div>`}
      ${!q && !found.length && html`<p class="none">Złóż przepis raz, potem wystarczy waga porcji.</p>`}</div>
    <footer><button class="btn big" onClick=${() => setV({ at: 'edit' })}><${Icon} n="plus" s=${20} /> Nowy przepis</button></footer>`;
}

function Weigh({ b, d, f, setLive, setV, done }) {
  const [t, setT] = useState(f.last ? String(f.last) : ''), g = Number(t) || 0, k = f.k * g / 100, p = f.p * g / 100, x = D(b, d), goal = b.plan.kcal, left = goal ? goal - (x.k || 0) - Math.round(k) : null;
  useHero(); useEffect(() => { setLive({ k: (x.k || 0) + k }); }, [g]);
  const set = n => { buzz(8); setT(String(Math.round(n))); theFigure().splash(5); };
  const chips = f.w ? [['Całość', f.w], ['½', f.w / 2], ['⅓', f.w / 3], ['¼', f.w / 4]] : [['50 g', 50], ['100 g', 100], ['150 g', 150], ['200 g', 200]];
  return html`<div class="step"><p class=${`bigv${t ? '' : ' ghost'}`} aria-live="polite">${t ? fmt(g) : '0'}<small>g</small></p>
      <p class="hint two2"><b>${fmt(Math.round(k))} kcal</b><b>${fmt(Math.round(p))} g białka</b></p>
      <div class="chips">${chips.map(([n, x]) => html`<button key=${n} onClick=${() => set(x)}>${n}</button>`)}</div><${Pad} v=${t} onInput=${setT} max=${4} /></div>
    <footer>${f.t === 'r' ? html`<button class="btn big line" onClick=${() => { setLive(null); setV({ at: 'edit', id: f.r }); }}>Przepis</button>` : html`<button class="btn big line" onClick=${() => { setLive(null); setV({ at: 'own', f }); }}>Etykieta</button>`}<button class="btn big" disabled=${!g} onClick=${() => { if (eat(b, d, f, g)) { setLive(null); done(); } }}>Dodaj</button></footer>
    <p class="fine">${left === null || !g ? (f.base ? 'Wartości przybliżone' : ' ') : left >= 0 ? `zostanie ${fmt(left)} kcal` : `${fmt(-left)} kcal ponad cel`}</p>`;
}

// Produkt z etykiety: zapisany zostaje na liście i w wyszukiwarce.
function Own({ b, f, onSave, inline }) {
  const [n, setN] = useState(f.n || ''), [k, setK] = useState(f.k === undefined ? '' : fmt(f.k, 0)), [p, setP] = useState(f.p === undefined ? '' : String(Math.round(f.p * 10) / 10).replace('.', ','));
  const save = e => { e.preventDefault(); const K = n1(k.replace(/\s/g, '')), Q = n1(p); if (!n.trim()) return toast('Wpisz nazwę'); if (K === null || K > 900) return toast('Kalorie na 100 g: od 0 do 900'); if (Q === null || Q > 100) return toast('Białko na 100 g: od 0 do 100'); const r = f.r && f.t !== 'r' ? f.r : crypto.randomUUID(), v = { t: 'p', n: cap(n), k: K, p: Q }; put(b.id, 'food', r, v); onSave({ ...v, r }); };
  return html`<form class="form own" onSubmit=${save}><label>Produkt<input maxlength="60" value=${n} onInput=${e => setN(e.target.value)} /></label><div class="two"><label>Kalorie na 100 g<span class="unit"><input inputmode="decimal" value=${k} onInput=${e => setK(deci(e.target.value))} /><em>kcal</em></span></label><label>Białko na 100 g<span class="unit"><input inputmode="decimal" value=${p} onInput=${e => setP(deci(e.target.value))} /><em>g</em></span></label></div><button class=${`btn${inline ? '' : ' big'}`}>${inline ? 'Dodaj składnik' : 'Dalej'}</button></form>`;
}

let draft = null; // niedokończony przepis przetrwa zamknięcie arkusza
function Recipe({ b, id, cook, setCook, onSave, onGone }) {
  const old = id && b.foods?.[id], from = old ? { n: old.n, ing: old.ing.map(i => ({ ...i, g: String(i.g) })), w: old.w ? String(old.w) : '' } : draft?.b === b.id ? draft : { n: '', ing: [], w: '' };
  const [n, setN] = useState(from.n), [ing, setIng] = useState(from.ing), [w, setW] = useState(from.w), [q, setQ] = useState(''), [own, setOwn] = useState(null), [del, setDel] = useState(false), grams = useRef();
  useEffect(() => { if (!id) draft = { b: b.id, n, ing, w }; }, [n, ing, w]);
  const ok = ing.map(i => ({ ...i, g: n1(i.g) || 0 })).filter(i => i.g > 0), raw = Math.round(ok.reduce((s, i) => s + i.g, 0)), sum = ok.length ? per({ t: 'r', ing: ok, w: n1(w) || 0 }) : null;
  const add = f => { setIng([...ing, { n: f.n, g: '', k: Math.round(f.k * 10) / 10, p: Math.round(f.p * 10) / 10 }]); setQ(''); setOwn(null); setTimeout(() => { const l = grams.current?.querySelectorAll('input'); l?.[l.length - 1]?.focus(); }, 30); };
  const next = () => { if (!n.trim()) return toast('Nazwij przepis'); if (!ok.length) return toast('Dodaj składniki z wagą'); if (ok.length < ing.length) return toast('Uzupełnij gramy składników'); buzz(8); setCook(true); };
  const save = W => { const r = id || crypto.randomUUID(), v = { t: 'r', n: cap(n), ing: ok, ...(W ? { w: Math.round(W) } : {}) }; put(b.id, 'food', r, v); if (!id) draft = null; buzz([10, 40, 14]); toast('Przepis zapisany'); onSave({ r, n: v.n, t: 'r', ...per(v) }); };
  const found = q.trim() ? search(b, q, id) : [];
  if (cook) return html`<div class="step cook"><h3>Ile waży gotowe danie?</h3><p class=${`bigv${w ? '' : ' ghost'}`} aria-live="polite">${fmt(n1(w) || raw)}<small>g</small></p><p class="hint">Zważ całość po ugotowaniu, bez garnka</p>
      <p class="sum"><b>${fmt(Math.round(sum.k))}<small>kcal</small></b><b>${fmt(sum.p, 1)}<small>g białka</small></b><span>w 100 g</span></p><${Pad} v=${w} onInput=${setW} max=${5} /></div>
    <footer><button class="btn big line" onClick=${() => save(0)}>Nie ważę</button><button class="btn big" disabled=${!n1(w)} onClick=${() => save(n1(w))}>Zapisz</button></footer>`;
  return html`<div class="form rec"><label>Nazwa<input maxlength="60" value=${n} placeholder="np. Carbonara" onInput=${e => setN(e.target.value)} /></label>
      <fieldset ref=${grams}><legend>Składniki</legend>
        ${ing.map((i, j) => html`<div class="ingr" key=${i.n + j}><b>${i.n}<small>${fmt(Math.round((n1(i.g) || 0) * i.k / 100))} kcal</small></b><span class="unit"><input inputmode="decimal" aria-label=${`${i.n}, gramy`} value=${i.g} placeholder="0" onInput=${e => setIng(ing.map((o, m) => m === j ? { ...o, g: deci(e.target.value) } : o))} /><em>g</em></span><button class="ic" aria-label=${`Usuń ${i.n}`} onClick=${() => setIng(ing.filter((_, m) => m !== j))}><${Icon} n="close" s=${16} /></button></div>`)}
        ${own ? html`<${Own} b=${b} f=${own} inline onSave=${add} />` : html`<label class="seek"><${Icon} n="plus" s=${20} /><input type="search" autocomplete="off" aria-label="Dodaj składnik" placeholder="Dodaj składnik" value=${q} onInput=${e => setQ(e.target.value)} /></label>`}
        ${q.trim() && !own && html`<div class="foods">${found.map(f => html`<div key=${f.r || f.n}><button onClick=${() => add(f)}><b>${f.n}</b><small>${at100(f)}</small></button></div>`)}<div><button onClick=${() => setOwn({ n: q.trim() })}><b>Dodaj „${q.trim()}”</b><small>wartości z etykiety</small></button></div></div>`}
      </fieldset>
      ${id && (del ? html`<div class="danger"><p>Usunąć przepis? Wpisane posiłki zostaną.</p><button class="btn line" onClick=${() => setDel(false)}>Nie</button><button class="btn" onClick=${() => { put(b.id, 'food', id, null); onGone(); }}>Usuń</button></div>` : html`<button class="txt mid" onClick=${() => setDel(true)}>Usuń przepis</button>`)}</div>
    <footer><button class="btn big" onClick=${next}>Dalej</button></footer>`;
}

/* ---------- u trenera: co było zjedzone, z przepisem po dotknięciu ---------- */
export const Eaten = ({ b, m }) => m?.length ? html`<div class="ate">${m.map((q, i) => { const f = q.r && b.foods?.[q.r], row = html`<span>${q.n}</span><b>${fmt(q.g)} g</b><em>${fmt(q.k)} kcal, ${q.p} g</em>`; return f?.t === 'r' ? html`<details key=${i}><summary>${row}</summary><p>${f.ing.map(x => `${x.n} ${fmt(x.g)} g`).join(', ')}${f.w ? `. Gotowe: ${fmt(f.w)} g` : ''}</p></details>` : html`<div key=${i}>${row}</div>`; })}</div>` : '';
