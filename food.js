// Produkty: kcal i białko na 100 g. Wartości orientacyjne z ogólnych tabel; z etykiety można wpisać dokładne.
const T = `Makaron suchy:350:12|Makaron pełnoziarnisty suchy:345:13|Makaron ugotowany:150:5.5|Ryż biały suchy:350:7|Ryż basmati suchy:350:8.5|Ryż brązowy suchy:360:7.5|Ryż ugotowany:130:2.7|Kasza gryczana sucha:343:12.5|Kasza gryczana ugotowana:110:4|Kasza jaglana sucha:370:11|Kasza jęczmienna sucha:345:9|Kasza bulgur sucha:345:12|Kuskus suchy:370:12.5|Komosa ryżowa sucha:368:14|Płatki owsiane:370:13|Płatki kukurydziane:370:7.5|Granola:450:9|Mąka pszenna:345:10|Bułka kajzerka:280:9|Chleb żytni:225:6|Chleb pszenny:255:8.5|Chleb pełnoziarnisty:235:9|Tortilla pszenna:310:8|Bułka tarta:350:11|Wafle ryżowe:385:8
Pierś z kurczaka surowa:110:23|Pierś z kurczaka pieczona:165:31|Udo z kurczaka bez skóry surowe:120:19.5|Pierś z indyka surowa:107:23.5|Indyk mielony surowy:150:20|Wołowina mielona chuda:135:21|Wołowina mielona 15% tłuszczu:215:18.5|Rostbef wołowy surowy:150:21.5|Schab surowy:130:21.5|Karkówka surowa:230:17|Polędwiczka wieprzowa surowa:110:21.5|Wieprzowina mielona:260:17|Boczek wędzony:460:13|Szynka gotowana:110:19|Szynka z indyka:100:19|Kiełbasa śląska:230:14|Kabanosy:480:26
Łosoś surowy:205:20|Łosoś wędzony:180:22|Dorsz surowy:78:17.5|Mintaj surowy:73:16.5|Tuńczyk w sosie własnym:110:25|Tuńczyk w oleju odsączony:190:26|Makrela wędzona:220:21|Śledź w oleju:300:16|Krewetki:90:19
Jajko:140:12.5|Białko jaja:48:11|Żółtko jaja:320:16|Mleko 0,5%:39:3.5|Mleko 2%:50:3.4|Mleko 3,2%:61:3.2|Jogurt naturalny:60:4.5|Jogurt grecki:120:4.5|Skyr naturalny:64:12|Kefir:50:3.4|Twaróg chudy:99:20|Twaróg półtłusty:133:18.5|Twaróg tłusty:175:17.5|Serek wiejski:97:11|Ser gouda:356:25|Mozzarella:250:18|Parmezan:400:36|Feta:265:14|Camembert:290:20|Ricotta:150:9|Mascarpone:400:4.5|Śmietana 18%:185:2.5|Śmietanka 30%:287:2.2|Masło:735:0.7
Tofu naturalne:130:13|Ciecierzyca z puszki:120:6.5|Fasola czerwona z puszki:100:7|Soczewica czerwona sucha:340:24|Hummus:240:7|Groszek zielony:80:5.5|Kukurydza z puszki:90:2.9|Oliwa z oliwek:884:0|Olej rzepakowy:884:0|Masło orzechowe:600:25|Orzechy włoskie:655:15|Orzechy laskowe:640:14|Orzechy nerkowca:555:18|Migdały:580:21|Pestki dyni:560:25|Słonecznik łuskany:580:21|Nasiona chia:440:17|Awokado:160:2|Mleczko kokosowe:185:1.8|Majonez:680:1.2
Ziemniaki:77:2|Bataty:86:1.6|Frytki pieczone:190:3|Marchew:41:0.9|Pomidor:18:0.9|Pomidory z puszki:22:1.2|Passata pomidorowa:32:1.5|Koncentrat pomidorowy:90:4.5|Ogórek:13:0.7|Ogórek kiszony:12:0.7|Papryka:30:1|Cebula:37:1.2|Czosnek:145:6.4|Brokuł:33:2.9|Kalafior:25:2|Cukinia:17:1.2|Bakłażan:25:1|Szpinak:23:2.9|Sałata:15:1.4|Rukola:25:2.6|Kapusta biała:27:1.5|Kapusta kiszona:16:1.1|Pieczarki:22:3|Burak:43:1.7|Por:30:2|Fasolka szparagowa:31:2|Mieszanka warzyw mrożona:45:2.5
Banan:90:1.1|Jabłko:52:0.3|Borówki:57:0.7|Truskawki:32:0.7|Maliny:45:1.3|Pomarańcza:47:0.9|Mandarynka:48:0.8|Kiwi:61:1.1|Gruszka:57:0.4|Winogrona:69:0.7|Arbuz:30:0.6|Ananas:50:0.5|Mango:62:0.7|Śliwki:46:0.7|Rodzynki:300:3|Daktyle suszone:285:2.5
Miód:320:0.3|Cukier:400:0|Dżem:160:0.4|Czekolada gorzka:580:8.5|Czekolada mleczna:540:7.5|Krem czekoladowo-orzechowy:540:6.3|Odżywka białkowa WPC:390:78|Izolat białka WPI:370:87|Kakao:350:21|Ketchup:105:1.3|Musztarda:120:6|Sos sojowy:60:8|Lody waniliowe:200:3.5|Pizza margherita:250:11|Pierogi ruskie:190:6|Sok pomarańczowy:45:0.7|Cola:42:0|Piwo:43:0.5|Napój owsiany:45:1|Napój sojowy:40:3.3`;
export const BASE = T.split(/[|\n]/).map(r => { const [n, k, p] = r.split(':'); return { n, k: +k, p: +p, base: 1 }; });
const flat = s => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Danie: wartości składników dzielone przez wagę gotowego (makaron pije wodę, mięso ją traci).
export function per(f) {
  if (f.t !== 'r') return { k: f.k, p: f.p };
  const raw = f.ing.reduce((s, i) => s + i.g, 0), w = f.w || raw, sum = x => f.ing.reduce((s, i) => s + i.g * i[x], 0);
  return { k: sum('k') / w, p: sum('p') / w, w, raw };
}
const own = b => Object.entries(b.foods || {}).map(([r, f]) => ({ r, n: f.n, t: f.t, ...per(f) }));
export function search(b, q, not) {
  const w = flat(q).split(/\s+/).filter(Boolean); if (!w.length) return [];
  const mine = own(b).filter(f => f.r !== not), names = new Set(mine.map(f => flat(f.n)));
  return [...mine, ...BASE.filter(f => !names.has(flat(f.n)))].map(f => ({ f, s: flat(f.n) })).filter(({ s }) => w.every(x => s.includes(x))).sort((x, y) => (y.s.startsWith(w[0]) - x.s.startsWith(w[0])) || (!!y.f.r - !!x.f.r)).slice(0, 8).map(x => x.f);
}
// Lista do wyboru: ostatnio jedzone, potem przepisy, których jeszcze nie było.
export function shelf(b) {
  const out = new Map(), mine = own(b);
  for (const d of Object.keys(b.days).sort().reverse().slice(0, 60)) for (const m of [...(b.days[d].m || [])].reverse()) {
    const key = m.r && b.foods?.[m.r] ? m.r : flat(m.n); if (out.has(key) || out.size > 11) continue;
    const f = mine.find(x => x.r === m.r) || mine.find(x => flat(x.n) === flat(m.n)) || BASE.find(x => x.n === m.n) || { n: m.n, k: m.k / m.g * 100, p: m.p / m.g * 100 };
    if (!out.has(f.r || key)) out.set(f.r || key, { ...f, last: m.g });
  }
  for (const f of mine) if (f.t === 'r' && !out.has(f.r)) out.set(f.r, f);
  return [...out.values()];
}
