// Start: rozpoznaje link, sesję albo demo i pokazuje właściwą stronę.
import { html, render, useState, useEffect, useRef, Icon, Vial, Fig, Toast, toast, tint, theFigure, still, quiet, motion } from './ui.js';
import { S, onChange, startDemo, startOwn, hasOwn, makeOwn, box, leave, DEMO } from './store.js';
import * as cloud from './cloud.js';
import { fromV1, today, demo as demoData } from './model.js';
import { Client } from './klient.js';
import { Trainer } from './trener.js';

const home = location.origin + location.pathname, inFrame = window.top !== window.self;
export const linkFor = b => S.mode === 'cloud' ? `${home}#/k/${b.link}` : `${home}#/demo/podopieczny`;
const root = document.getElementById('app'); let page = 'load', err = '';
const draw = () => render(html`<${App} />`, root);
const show = (p, e = '') => { page = p; err = e; draw(); };

/* ---------- kod QR ---------- */
export function QR({ text }) {
  const [d, setD] = useState(null);
  useEffect(() => { let on = true; import('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm').then(m => { const q = m.default(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let p = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p += `M${x} ${y}h1v1h-1z`; on && setD({ n, p }); }).catch(() => { }); return () => { on = false; }; }, [text]);
  return html`<div class="qr">${d && html`<svg viewBox=${`-2 -2 ${d.n + 4} ${d.n + 4}`} role="img" aria-label="Kod QR z linkiem"><rect x="-2" y="-2" width=${d.n + 4} height=${d.n + 4} fill="#fff" /><path d=${d.p} fill="#10151c" shape-rendering="crispEdges" /></svg>`}</div>`;
}

/* ---------- demo ---------- */
export const demoBar = () => S.mode === 'demo' && !inFrame ? html`<div class="demo"><span>Demo</span><div class="seg" style=${`--n:2;--i:${S.role === 'c' ? 0 : 1}`}><i></i><a href="#/demo/podopieczny" aria-current=${S.role === 'c' ? 'page' : null}>Podopieczny</a><a href="#/demo/trener" aria-current=${S.role === 't' ? 'page' : null}>Trener</a></div></div>` : '';
function Duo() {
  const [k, setK] = useState(0);
  return html`<div class="duo" key=${k}><header><a class="ic" href="#/" aria-label="Wróć"><${Icon} n="back" /></a><p>Wpisz coś w telefonie i patrz na panel trenera.</p>${quiet && html`<button class="txt" onClick=${() => motion(true)}><${Icon} n="day" s=${18} /> Włącz animacje</button>`}<button class="txt" onClick=${() => { localStorage.setItem(DEMO, JSON.stringify(demoData())); setK(k + 1); }}><${Icon} n="undo" s=${18} /> Od nowa</button></header>
    <div class="ph"><iframe title="Podopieczny" src=${`${home}?ramka=k#/demo/podopieczny`}></iframe></div><div class="pc"><iframe title="Trener" src=${`${home}?ramka=t#/demo/trener`}></iframe></div></div>`;
}

/* ---------- ekran startowy ---------- */
function Welcome() {
  const [v, setV] = useState('who'), [lvl, setLvl] = useState(.35), [busy, setBusy] = useState(false), [msg, setMsg] = useState(err), [isNew, setNew] = useState(false), live = cloud.on();
  useEffect(() => { if (still) return; const t = setInterval(() => { setLvl(.25 + Math.random() * .6); theFigure().splash(5); }, 3600); return () => clearInterval(t); }, []);
  const paste = e => { e.preventDefault(); const t = new FormData(e.target).get('l').trim(), m = /#(\/k\/[a-f0-9]{32}|[zj]=[\w-]+)/i.exec(t) || (/^[a-f0-9]{32}$/i.test(t) && [0, `/k/${t}`]); if (!m) return setMsg('To nie wygląda na link od trenera'); location.hash = m[1]; };
  const login = async e => { e.preventDefault(); const f = new FormData(e.target); setBusy(true); setMsg(''); try { await cloud.trainerIn(f.get('email').trim(), f.get('pass'), isNew ? f.get('name').trim() : ''); location.hash = ''; show('app'); } catch (x) { setBusy(false); const c = String(x.code || x.message); setMsg(/invalid_credentials|Invalid login/.test(c) ? 'Zły e-mail albo hasło' : /exist|registered/.test(c) ? 'Ten e-mail ma już konto. Zaloguj się' : /weak|least/.test(c) ? 'Hasło musi mieć co najmniej 8 znaków' : c === 'confirm' ? 'Potwierdź adres w wiadomości e-mail, potem się zaloguj' : 'Nie udało się połączyć. Spróbuj ponownie'); } };
  const back = html`<button class="txt" onClick=${() => { setV('who'); setMsg(''); }}><${Icon} n="back" s=${18} /> Wróć</button>`;
  return html`<div class="welcome tint" style=${tint('morze')}><${Fig} color="morze" level=${lvl} cls="wel" /><div class="wbox" key=${v}>
    ${v === 'who' ? html`<h1>Dziennik trenera i podopiecznego</h1><div class="who2"><button onClick=${() => live ? setV('k') : (location.hash = '/demo/podopieczny')}><${Vial} v=${.5} size=${56} color="morze"><${Icon} n="day" s=${28} /><//><b>Podopieczny</b>${!live && html`<small>demo</small>`}</button><button onClick=${async () => { if (!live) location.hash = '/demo/trener'; else if (await cloud.resume('t').catch(() => false)) show('app'); else setV('t'); }}><${Vial} v=${.5} size=${56} color="mango"><${Icon} n="users" s=${28} /><//><b>Trener</b>${!live && html`<small>demo</small>`}</button></div>
      <div class="more2">${live && html`<a class="txt" href="#/demo">Zobacz demo</a>`}${!live && html`<a class="txt duo-l" href="#/demo">Obie strony naraz</a>`}<button class="txt" onClick=${() => hasOwn() ? (startOwn(), show('app')) : (makeOwn(null), startOwn(), show('app'))}>${hasOwn() ? 'Mój dziennik na tym urządzeniu' : 'Używaj bez trenera'}</button>${quiet && html`<button class="txt" onClick=${() => motion(true)}>Włącz animacje</button>`}</div>`
    : v === 'k' ? html`<h1>Wklej link od trenera</h1><form class="form" onSubmit=${paste}><input name="l" autocomplete="off" aria-label="Link od trenera" placeholder="https://…" /><button class="btn big">Zaloguj</button></form>${back}`
    : html`<h1>${isNew ? 'Konto trenera' : 'Logowanie trenera'}</h1><form class="form" onSubmit=${login}>${isNew && html`<label>Imię<input name="name" required maxlength="60" autocomplete="given-name" /></label>`}<label>E-mail<input name="email" type="email" required autocomplete="email" /></label><label>Hasło<input name="pass" type="password" required minlength="8" autocomplete=${isNew ? 'new-password' : 'current-password'} /></label><button class="btn big" disabled=${busy}>${isNew ? 'Załóż konto' : 'Zaloguj'}</button></form><button class="txt" onClick=${() => { setNew(!isNew); setMsg(''); }}>${isNew ? 'Mam już konto' : 'Załóż konto'}</button>${back}`}
    ${msg && html`<p class="err" role="alert">${msg}</p>`}</div></div>`;
}

function App() {
  const [, tick] = useState(0); useEffect(() => { const off = onChange(() => tick(n => n + 1)); tick(n => n + 1); return off; }, []); // drugi raz: zmiana mogła przyjść przed podpięciem
  useEffect(() => { if (S.sync === 'full') toast('Pamięć przeglądarki jest pełna'); if (S.sync === 'bad') toast('Tej zmiany nie udało się zapisać'); }, [S.sync]);
  const view = page === 'duo' ? html`<${Duo} />` : page === 'hello' || page === 'app' && !S.role ? html`<${Welcome} key=${err} />` : page === 'load' || !S.ready ? html`<div class="load"><${Vial} v=${.5} size=${90} color="morze" /></div>` : S.role === 't' ? html`<${Trainer} key="t" />` : box() ? html`<${Client} key="c" />` : html`<div class="load"><p>Ten link już nie działa. Poproś trenera o nowy.</p><button class="btn" onClick=${async () => { await leave().catch(() => { }); location.hash = ''; show('hello'); }}>Wróć</button></div>`;
  return html`${view}${S.sync === 'off' && S.role && html`<p class="offline">Bez sieci. Wyślę później.</p>`}<${Toast} />`;
}

/* ---------- stary link i dane z pierwszej wersji ---------- */
async function oldLink(h) {
  const m = /^#([zj])=([\w-]+)$/.exec(h); if (!m) return null;
  try { let u = Uint8Array.from(atob(m[2].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); if (m[1] === 'z') u = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); return fromV1(JSON.parse(new TextDecoder().decode(u))); } catch { return null; }
}
async function route() {
  const h = location.hash, old = await oldLink(h);
  if (/^#([zj])=/.test(h)) { history.replaceState(null, '', home); if (!old) return show('hello', 'Ten link jest niepełny'); if (!hasOwn()) makeOwn(old); startOwn(); return show('app'); }
  const k = /^#\/k\/([a-f0-9]{32})$/i.exec(h);
  if (k) { if (!cloud.on()) return show('hello', 'Logowanie nie jest jeszcze włączone'); show('load'); try { const ok = await cloud.claim(k[1].toLowerCase()); history.replaceState(null, '', home); return ok ? show('app') : show('hello', 'Ten link już nie działa. Poproś trenera o nowy'); } catch { return show('hello', 'Nie udało się połączyć. Otwórz link jeszcze raz'); } }
  if (h === '#/demo' || h === '#demo') { if (innerWidth >= 1100 && !inFrame) { startDemo('c', true); await leave(); return show('duo'); } startDemo('c'); return show('app'); }
  if (h === '#/demo/trener') { startDemo('t'); return show('app'); }
  if (h === '#/demo/podopieczny') { startDemo('c'); return show('app'); }
  if (S.mode === 'demo') await leave();
  if (S.role) return show('app');
  let role = null; try { role = localStorage.getItem('rel.role'); if (!hasOwn()) { const v = fromV1(JSON.parse(localStorage.getItem('raport.v1') || 'null')); if (v) makeOwn(v); } } catch { /* uszkodzony zapis */ }
  if (role && cloud.on()) { try { if (await cloud.resume(role)) return show('app'); } catch { /* sesja wygasła */ } }
  if (hasOwn() && !cloud.on()) { startOwn(); return show('app'); }
  show('hello');
}
addEventListener('hashchange', route); route();
if ('serviceWorker' in navigator && location.protocol === 'https:' && !inFrame) navigator.serviceWorker.register('sw.js').catch(() => { });
