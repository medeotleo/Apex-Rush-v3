/* =====================================================================
   cargen.js — l'AUTO della sezione CUSTOM: modello a cubetti ricavato dal modello 3D di una F1 2026 (carmodel.js), pannelli (segmenti), livree di serie
   e immagini per la giostra e per la gara.

   Il modello (carmodel.js) è la mesh originale ridotta a una griglia di cubetti da 2,5 cm: 83 (larghezza) x 213 (lunghezza) x 48 (altezza). Ogni cubetto ha il
   suo pannello (id 60..79), assegnato in fase di conversione dai nomi dei pezzi della mesh e dalla posizione (vedi tools/car_pipeline). Mappa dei pannelli:
     60 Front wing       ala anteriore (piani e flap)           61 Front endplates   paratie dell'ala anteriore
     62 Nose             muso, dalla punta all'abitacolo        63 Cockpit           abitacolo, sedile, appoggiatesta
     64 Halo             halo e parabrezza                      65 Mirrors           specchietti e supporti
     66 Sidepods         pance                                   67 Engine cover      cofano motore (dorsale)
     68 Airbox           presa d'aria e camera sopra il pilota   69 Floor             fondo e bargeboard
     70 Diffuser         estrattore (fondo posteriore)           71 Gearbox           cambio e struttura posteriore
     72 Rear wing        ala posteriore (piano, flap, DRS)       73 Rear endplates    paratie posteriori
     74 Front suspension sospensioni anteriori e mozzi           75 Rear suspension   sospensioni posteriori
     76 Front tyres      gomme anteriori                         77 Rear tyres        gomme posteriori
     78 Rims             cerchi e dischi                         79 Driver helmet     casco del pilota (blocco nell'abitacolo, prende i colori del CASCO)
   Assi della griglia: vox x = larghezza (destra = x grande), vox y = lunghezza (muso verso y grande), z = altezza.
   Tipi di pannello (kind): body = verniciato (prende livrea e template), dark = carbonio/nero, tyre, rim, helmet.
   ===================================================================== */
(function () {
'use strict';
const V = window.Vox, CA = window.CarGen = {};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const KINDS = {
  body: { fin: 'gloss' }, dark: { fin: 'carbon', col: [26, 28, 33] }, tyre: { fin: 'matte', col: [28, 28, 31] }, rim: { fin: 'metallic', col: [78, 82, 92] }, helmet: { fin: 'gloss', col: [214, 36, 31] }
};
CA.SEGS = [
  { id: 60, name: 'Front wing', kind: 'body' }, { id: 61, name: 'Front endplates', kind: 'body' }, { id: 62, name: 'Nose', kind: 'body' }, { id: 63, name: 'Cockpit', kind: 'dark', col: [18, 19, 22], fin: 'matte' },
  { id: 64, name: 'Halo', kind: 'dark' }, { id: 65, name: 'Mirrors', kind: 'body' }, { id: 66, name: 'Sidepods', kind: 'body' }, { id: 67, name: 'Engine cover', kind: 'body' }, { id: 68, name: 'Airbox', kind: 'body' },
  { id: 69, name: 'Floor', kind: 'dark' }, { id: 70, name: 'Diffuser', kind: 'dark' }, { id: 71, name: 'Gearbox', kind: 'dark' }, { id: 72, name: 'Rear wing', kind: 'body' }, { id: 73, name: 'Rear endplates', kind: 'body' },
  { id: 74, name: 'Front suspension', kind: 'dark', col: [40, 42, 48], fin: 'matte' }, { id: 75, name: 'Rear suspension', kind: 'dark', col: [40, 42, 48], fin: 'matte' },
  { id: 76, name: 'Front tyres', kind: 'tyre' }, { id: 77, name: 'Rear tyres', kind: 'tyre' }, { id: 78, name: 'Rims', kind: 'rim' }, { id: 79, name: 'Driver helmet', kind: 'helmet' }
];
const INFO = {}; CA.SEGS.forEach(sg => { INFO[sg.id] = Object.assign({}, KINDS[sg.kind], sg); });
CA.segName = id => (INFO[id] || {}).name || '';
CA.segKind = id => (INFO[id] || {}).kind || 'body';
CA.defFin = id => (INFO[id] || {}).fin || 'gloss';                      // finitura di partenza del pannello
CA.dims = () => { const m = window.CARMODEL; return m ? { W: m.W, D: m.D, H: m.H } : { W: 83, D: 213, H: 48 }; };

/* ------------------------------ costruzione ------------------------------ */
// Restituisce { g (griglia), s (superficie), tops (Int16 per colonna: z massima + 1), W, D, H, hzc }
const AL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
let BUILT = null;
CA.build = function () {
  if (BUILT) return BUILT;
  const CM = window.CARMODEL; if (!CM) return null;
  const { W, D, H, half } = CM, g = new V.Grid(W, D, H), str = CM.data; let p = 0, L = 0;
  const rd = () => { let n = 0, sh = 0; for (;;) { const k = AL.indexOf(str[p++]); n |= (k & 31) << sh; sh += 5; if (k < 32) break; } return n; };
  while (p < str.length) {                                                  // tratti lungo z; è memorizzata solo la metà sinistra (con la colonna centrale), l'altra è lo specchio
    L += rd(); const len = rd(), seg = rd();
    for (let k = 0; k < len; k++) { const l = L + k, z = l % H, r = (l / H) | 0, x = r % half, y = (r / half) | 0; g.put(x, y, z, seg); g.put(W - 1 - x, y, z, seg); }
    L += len;
  }
  const s = V.surface(g), tops = new Int16Array(W * D);
  for (let i = 0; i < s.n; i++) { const c = s.X[i] * D + s.Y[i]; if (s.Z[i] + 1 > tops[c]) tops[c] = s.Z[i] + 1; }
  const mark = new Uint8Array(s.n);                                          // segno giallo sul fianco esterno delle gomme (mescola soft): anello in cima al battistrada
  [76, 77].forEach(sg => [0, 1].forEach(side => {
    const ix = []; let y0 = 1e9, y1 = -1, z0 = 1e9, z1 = -1;
    for (let i = 0; i < s.n; i++) if (s.P[i] === sg && (s.X[i] >= W / 2) === !!side) { ix.push(i); y0 = Math.min(y0, s.Y[i]); y1 = Math.max(y1, s.Y[i]); z0 = Math.min(z0, s.Z[i]); z1 = Math.max(z1, s.Z[i]); }
    const cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, R = Math.max(y1 - y0 + 1, z1 - z0 + 1) / 2;
    ix.forEach(i => { if (!(s.E[i] & (side ? 1 : 2))) return; const q = Math.hypot(s.Y[i] - cy, s.Z[i] - cz) / R; if (q > 0.8 && q < 0.92) mark[i] = 1; });
  }));
  let h0 = 1e9, h1 = -1; for (let i = 0; i < s.n; i++) if (s.P[i] === 79) { if (s.Z[i] < h0) h0 = s.Z[i]; if (s.Z[i] > h1) h1 = s.Z[i]; }
  return BUILT = { g, s, tops, W, D, H, hzc: (h0 + h1) / 2, tyreMark: mark };            // hzc = altezza del centro del casco del pilota
};

// atlante dell'auto: vista dall'alto (D x W), fianco destro e sinistro (D x H ciascuno), davanti, dietro, sotto
CA.atlasCfg = function (s) {
  const { W, D, H } = CA.dims();
  return { prio: [4, 0, 1, 2, 3, 5], layout: { 4: [0, 0], 0: [0, W + 1], 1: [0, W + H + 2], 2: [0, W + 2 * H + 3], 3: [W + 1, W + 2 * H + 3], 5: [0, W + 3 * H + 4] },
    dims: { 4: [D, W], 5: [D, W], 0: [D, H], 1: [D, H], 2: [W, H], 3: [W, H] },
    uv: (f, x, y, z) => f === 4 ? [y, x] : f === 5 ? [y, x] : f === 0 ? [y, H - 1 - z] : f === 1 ? [D - 1 - y, H - 1 - z] : f === 2 ? [W - 1 - x, H - 1 - z] : [x, H - 1 - z],
    mirror: 'x', labels: { 4: 'TOP', 0: 'RIGHT', 1: 'LEFT', 2: 'FRONT', 3: 'REAR', 5: 'FLOOR' } };
};

/* ------------------------------ livree di serie (originali, senza loghi) ------------------------------ */
// f(u, v, h) → indice colore 0..2, oppure numero negativo = sfumatura fra colore 0 e 1.
// u = posizione lungo l'auto (0 coda … 1 punta del muso), v = posizione laterale (−1 sinistra … +1 destra), h = altezza (0 … 1).
const ab = Math.abs;
CA.TEMPLATES = [
  { id: 'solid',   name: 'Solid',         f: () => 0 },
  { id: 'spine',   name: 'Center band',   f: (u, v) => ab(v) < 0.17 ? 1 : 0 },
  { id: 'twin',    name: 'Double band',   f: (u, v) => ab(v) > 0.12 && ab(v) < 0.25 ? 1 : 0 },
  { id: 'racing',  name: 'Racing stripes', f: (u, v) => (ab(v) > 0.07 && ab(v) < 0.15) || (ab(v) > 0.25 && ab(v) < 0.33) ? 1 : 0 },
  { id: 'sides',   name: 'Side panels',   f: (u, v) => ab(v) > 0.42 ? 1 : 0 },
  { id: 'half',    name: 'Half & half',   f: (u, v) => v < 0 ? 0 : 1 },
  { id: 'diag',    name: 'Diagonal',      f: (u, v) => ((u * 4 + v * 1.4) % 1 + 1) % 1 < 0.35 ? 1 : 0 },
  { id: 'chevron', name: 'Chevron',       f: (u, v) => (((u - 0.15) * 2 - ab(v) * 0.9) % 0.6 + 0.6) % 0.6 < 0.2 ? 1 : 0 },
  { id: 'fade',    name: 'Fade',          f: u => -clamp((u - 0.05) / 0.9, 0, 1) - 0.001 },
  { id: 'checker', name: 'Checker',       f: (u, v) => ((Math.floor(u * 28) + Math.floor((v + 1) * 10)) & 1) ? 1 : 0 },
  { id: 'hoops',   name: 'Hoops',         f: u => Math.floor(u * 16) % 3 === 0 ? 1 : 0 },
  { id: 'tips',    name: 'Nose & tail',   f: u => (u > 0.78 || u < 0.17) ? 1 : 0 },
  { id: 'sweep',   name: 'Sidepod sweep', f: (u, v) => (u > 0.3 && u < 0.8 && ab(v) > 0.26 + (u - 0.35) * 0.5) ? 1 : (u < 0.2 && ab(v) < 0.2 ? 2 : 0) },
  { id: 'spear',   name: 'Spearhead',     f: (u, v) => (u > 0.6 && ab(v) < (u - 0.6) * 0.8 + 0.04) ? 1 : (u < 0.2 ? 2 : 0) }
];
CA.tplColor = function (tpl, cols, u, v, h, out) {
  const T = CA.TEMPLATES.find(t => t.id === tpl); if (!T) return null;
  const r = T.f(u, v, h), C = cols.map(V.hex2rgb); let c;
  if (r < 0) c = V.mix(C[0], C[1], clamp(-r, 0, 1)); else c = C[r] || C[0];
  out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; return out;
};
/* ------------------------------ colori dell'auto ------------------------------ */
// d = design { tpl, tc[3], tscope, base{id:hex}, fin{id:finitura}, rules[zone], segs{id:{c,f}} (scelte del giocatore) }, hc = colore del casco [r,g,b]. Restituisce Float32Array(n*3) (0..255) coi colori di base di ogni cubetto di superficie,
// già ombreggiati in altezza (più scuro in basso). Pannelli verniciati: colore 1 (o il template); gli altri: il loro colore fisso; ogni pannello può avere un colore suo (segs).
CA.colors = function (m, d, hc) {
  const { s, tops, W, D, H } = m, n = s.n, col = new Float32Array(n * 3), tc = [0, 0, 0], prim = V.hex2rgb(d.tc[0]), basec = {}, YEL = [240, 196, 0];
  Object.keys(d.base || {}).forEach(k => { basec[k] = V.hex2rgb(d.base[k]); });
  const RU = (d.rules || []).map(q => ({ q, c: typeof q.c === 'number' ? V.hex2rgb(d.tc[q.c]) : V.hex2rgb(q.c), s: q.s ? new Set(q.s) : null }));
  const numMask = d.num && d.num.n ? CA.numberMask(m, String(d.num.n)) : null, numc = numMask ? V.hex2rgb(d.num.c || '#ffffff') : null;
  const segc = {}; Object.keys(d.segs || {}).forEach(k => { if (d.segs[k] && d.segs[k].c) segc[k] = V.hex2rgb(d.segs[k].c); });
  for (let i = 0; i < n; i++) {
    const seg = s.P[i], inf = INFO[seg] || INFO[60], c = s.X[i] * D + s.Y[i], f = 0.74 + 0.26 * Math.min(1, (s.Z[i] + 1) / Math.max(1, tops[c]));
    let r;
    if (inf.kind === 'helmet') { const visor = (s.E[i] & 4) && s.Z[i] >= m.hzc - 1 && s.Z[i] <= m.hzc + 1.5; r = visor ? [22, 27, 34] : (hc || [214, 36, 31]); }   // casco del pilota: colore del CASCO, visiera scura davanti
    else {
      const u = (s.Y[i] + 0.5) / D, v = Math.abs((s.X[i] + 0.5 - W / 2) / (W / 2)), h = (s.Z[i] + 0.5) / H;
      r = basec[seg] || (inf.kind !== 'body' ? (inf.kind === 'tyre' && m.tyreMark && m.tyreMark[i] && !segc[seg] ? YEL : inf.col || [200, 200, 200]) : prim);
      if (inf.kind === 'body' && !basec[seg] && d.tpl && (!d.tscope || d.tscope === seg) && CA.tplColor(d.tpl, d.tc, u, (s.X[i] + 0.5 - W / 2) / (W / 2), h, tc)) r = tc;
      if (inf.kind === 'tyre' && !basec[seg] && m.tyreMark && m.tyreMark[i] && !segc[seg]) r = YEL;
      for (let k = 0; k < RU.length; k++) {                               // zone di colore (u 0 coda…1 muso, v = distanza laterale dall'asse 0…1, h altezza 0…1)
        const q = RU[k].q; if (RU[k].s ? !RU[k].s.has(seg) : inf.kind !== 'body') continue;
        if (q.u && (u < q.u[0] || u > q.u[1])) continue; if (q.v && (v < q.v[0] || v > q.v[1])) continue; if (q.h && (h < q.h[0] || h > q.h[1])) continue;
        if (q.st) { const t = u * q.st[0] + v * q.st[1] + (q.st[3] || 0); if (t - Math.floor(t) >= q.st[2]) continue; }   // strisce oblique: frazione di (u·f + v·pendenza + fase) < larghezza
        if (q.g) {                                                          // sfumatura a puntini: probabilità 0…1 lungo u / v / h da a a b ('p' = costante a)
          const gv = q.g[0] === 'u' ? u : q.g[0] === 'v' ? v : h, p = q.g[0] === 'p' ? q.g[1] : clamp((gv - q.g[1]) / (q.g[2] - q.g[1]), 0, 1), xs = Math.min(s.X[i], W - 1 - s.X[i]);
          if ((((xs * 73856093) ^ (s.Y[i] * 19349663) ^ (s.Z[i] * 83492791)) >>> 0) % 997 / 997 >= p) continue;
        }
        r = RU[k].c;
      }
    }
    if (numc && numMask[i]) r = numc;                                       // numero di gara sul muso
    if (segc[seg] && inf.kind !== 'helmet') r = segc[seg];
    col[i * 3] = r[0] * f; col[i * 3 + 1] = r[1] * f; col[i * 3 + 2] = r[2] * f;
  }
  return col;
};
CA.finOf = (d, seg) => (d.segs && d.segs[seg] && d.segs[seg].f) || (d.fin && d.fin[seg]) || CA.defFin(seg);   // finitura: scelta del giocatore, poi quella della livrea, poi quella del pannello

/* ------------------------------ numero di gara sul muso ------------------------------ */
// cifre 3 x 5 (righe di 3 cubetti), ingrandite in modo che il numero stia nella larghezza del muso; si legge con il muso verso il basso (come nelle foto dall'alto)
const FONT = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111' };
const NUMC = {};
CA.numberMask = function (m, str) {
  if (NUMC[str]) return NUMC[str];
  const { s, D, W } = m, mask = new Uint8Array(s.n), cx = (W - 1) / 2, y0 = 0.78 * D, nd = str.length; let hw = 0;
  for (let i = 0; i < s.n; i++) if (s.P[i] === 62 && (s.E[i] & 16) && Math.abs(s.Y[i] - y0) < 3) hw = Math.max(hw, Math.abs(s.X[i] - cx));
  const k = Math.max(1, Math.min(4, Math.floor((hw * 2 * 0.85 + 1) / (4 * nd - 1)))), gw = (4 * nd - 1) * k, gh = 5 * k;
  for (let i = 0; i < s.n; i++) {
    if (s.P[i] !== 62 || !(s.E[i] & 16)) continue;
    const gx = Math.floor(-(s.X[i] - cx) + gw / 2), gy = Math.floor(s.Y[i] - y0 + gh / 2); if (gx < 0 || gx >= gw || gy < 0 || gy >= gh) continue;
    const dg = Math.floor(gx / (4 * k)), lx = gx % (4 * k); if (lx >= 3 * k) continue;
    const ch = FONT[str[dg]]; if (ch && ch[Math.floor(gy / k) * 3 + Math.floor(lx / k)] === '1') mask[i] = 1;
  }
  return NUMC[str] = mask;
};

/* ------------------------------ livrea di serie di ogni scuderia ------------------------------ */
// Solo colori e campiture (nessun logo, scritta o numero): le zone sono blocchi di colore sui pannelli, nello stesso spirito delle livree di riferimento.
// base = colore di un pannello intero · fin = finitura · rules = zone dipinte in ordine { s: pannelli, u: [da, a] lungo l'auto (0 coda … 1 muso), v: [da, a] distanza laterale (0 asse … 1 fianco),
// h: [da, a] altezza, st: [frequenza, pendenza, larghezza, fase] strisce oblique, c: colore }. tc[0] = colore dei pannelli verniciati senza regola.
const K = '#1c1d21', WH = '#f1f2f5', GL = 'gloss';
const LIVERY = {
  cobalt:   { tc: ['#ff7f2a', K, K], num: K,        // McLaren: papaya, pance nere con la parte davanti arancione a bordo sfrangiato, cofano con dorsale arancione
    base: { 66: K, 65: K, 61: K, 73: K },
    rules: [{ s: [60], h: [0, 0.14], c: K }, { s: [60], u: [0.85, 0.92], v: [0.55, 0.75], c: K }, { s: [66], u: [0.46, 0.7], c: '#ff7f2a' }, { s: [66], u: [0.3, 0.46], g: ['u', 0.3, 0.46], c: '#ff7f2a' },
      { s: [66], h: [0.58, 1], u: [0.17, 0.3], v: [0.27, 0.5], c: '#ff7f2a' }, { s: [67], v: [0.12, 1], c: K }, { s: [67], u: [0.55, 0.63], v: [0.08, 0.12], c: '#ff7f2a' }, { s: [62], u: [0.97, 1], v: [0, 0.05], c: K }] },
  ember:    { tc: ['#c8ccd2', K, '#2fd0c0'], num: K,   // Mercedes: argento, cofano e retro neri con stelline argento, strisce oblique argento sulle pance, filetti ciano
    base: { 60: K, 61: K, 66: K, 67: K, 68: K, 72: K, 73: K, 65: '#2fd0c0' },
    rules: [{ s: [66], u: [0.46, 0.7], c: '#c8ccd2' }, { s: [66], u: [0.18, 0.46], st: [14, 6, 0.42, 0], c: '#c8ccd2' }, { s: [61], h: [0.2, 1], c: '#2fd0c0' }, { s: [66], u: [0.6, 0.66], c: '#2fd0c0' }, { s: [62], v: [0.2, 0.3], c: '#2fd0c0' },
      { s: [67, 68], g: ['p', 0.07], c: '#c8ccd2' }, { s: [60], u: [0.985, 1], c: '#2fd0c0' }, { s: [60], u: [0.86, 0.9], v: [0, 0.6], c: '#2fd0c0' }, { s: [72], h: [0.74, 1], c: '#2fd0c0' }, { s: [66], h: [0.14, 0.2], c: '#2fd0c0' }] },
  falcon:   { tc: ['#26306a', '#e8262b', '#ffc61a'], num: WH,   // Red Bull: blu notte, dorsale rossa che sfuma nel giallo, presa d'aria e punta del muso gialle
    base: { 72: '#1e2230', 73: '#1e2230', 68: '#ffc61a' },
    rules: [{ s: [67], v: [0, 0.12], c: '#e8262b' }, { s: [67], v: [0, 0.12], u: [0.4, 0.63], g: ['u', 0.4, 0.63], c: '#ffc61a' }, { s: [62], u: [0.8, 1], c: '#ffc61a' }, { s: [60], u: [0.9, 1], v: [0.12, 0.7], h: [0.2, 1], c: '#e8262b' },
      { s: [68], u: [0, 0.27], c: '#26306a' }, { s: [68], u: [0.56, 1], c: '#26306a' }, { s: [66], u: [0.2, 0.5], v: [0.27, 0.45], h: [0.4, 1], g: ['h', 0.4, 0.8], c: '#e8262b' }, { s: [62], u: [0.7, 0.8], g: ['u', 0.7, 0.8], c: '#ffc61a' }] },
  solaris:  { tc: ['#3a58b0', WH, '#20242c'], num: WH,   // Williams: blu, ali scure con punte bianche, fondo delle pance scuro, filetto bianco sul muso
    base: { 60: '#20242c', 61: '#20242c', 72: '#20242c', 73: '#20242c' },
    rules: [{ s: [60], u: [0.93, 1], c: WH }, { s: [66], h: [0, 0.28], c: '#20242c' }, { s: [72], h: [0.72, 1], c: WH }, { s: [62], v: [0.2, 0.27], u: [0.7, 0.95], c: WH }, { s: [66], u: [0.2, 0.62], h: [0.28, 0.34], c: WH }, { s: [67], v: [0, 0.05], u: [0.2, 0.6], c: WH }] },
  aurora:   { tc: ['#1f5b4b', '#c8f03a', '#23262b'], num: '#e8e03a',   // Aston Martin: verde, ala dietro con il piano alto azzurro, sospensioni bianche, sfumatura lime a puntini sulle pance
    base: { 60: '#23262b', 61: '#23262b', 72: '#23262b', 73: '#23262b', 74: WH, 75: WH }, fin: { 74: GL, 75: GL },
    rules: [{ s: [72], h: [0.72, 1], c: '#5ea6dc' }, { s: [66], u: [0.22, 0.52], v: [0.5, 0.8], g: ['u', 0.52, 0.22], c: '#c8f03a' }, { s: [62], u: [0.64, 0.95], v: [0.22, 0.3], c: '#c8f03a' }, { s: [66], h: [0.14, 0.2], c: '#c8f03a' },
      { s: [60], u: [0.98, 1], c: '#c8f03a' }, { s: [67], v: [0, 0.04], u: [0.2, 0.6], c: '#c8f03a' }] },
  titan:    { tc: ['#2a2f66', '#e070d0', WH], num: '#2a2f66',   // Alpine: blu notte con muso, halo, ala davanti e dietro rosa; sospensioni bianche
    base: { 62: '#e070d0', 60: '#e070d0', 72: '#e070d0', 64: '#e070d0', 74: WH, 75: WH }, fin: { 64: GL, 74: GL, 75: GL },
    rules: [{ s: [66], u: [0.2, 0.55], v: [0.27, 0.38], h: [0.5, 1], c: '#e070d0' }, { s: [67], u: [0.16, 0.3], c: '#e070d0' }, { s: [61], c: '#2a2f66' }, { s: [73], c: '#2a2f66' },
      { s: [66], u: [0.46, 0.62], h: [0.3, 0.6], v: [0.5, 0.8], c: '#e070d0' }, { s: [66], u: [0.4, 0.46], g: ['u', 0.4, 0.46], c: '#e070d0' }, { s: [62], u: [0.64, 0.7], g: ['u', 0.7, 0.64], c: '#2a2f66' }] },
  obsidian: { tc: ['#eeeeef', '#d92b2f', K], num: K,   // Haas: bianco, ala dietro e presa d'aria rosse, fasce rosse sulle pance, pannello nero sul muso
    base: { 72: '#d92b2f', 73: '#d92b2f', 68: '#d92b2f', 61: K, 64: '#eeeeef' }, fin: { 64: GL },
    rules: [{ s: [66], h: [0.4, 0.5], c: '#d92b2f' }, { s: [62], u: [0.7, 0.9], v: [0, 0.14], c: K }, { s: [68], u: [0, 0.27], c: '#eeeeef' }, { s: [68], u: [0.56, 1], c: '#eeeeef' }, { s: [62], v: [0.2, 0.27], u: [0.7, 0.97], c: '#d92b2f' },
      { s: [60], u: [0.95, 1], v: [0.1, 0.6], c: K }, { s: [66], h: [0.58, 0.64], u: [0.2, 0.6], c: K }, { s: [67], v: [0.12, 0.2], c: '#d92b2f' }] },
  zephyr:   { tc: [WH, '#1b2a6b', '#e8262b'], num: '#1b2a6b',   // Racing Bulls: bianco, dorsale rossa, presa d'aria e punta del muso gialle, ala dietro scura con piano alto bianco
    base: { 72: '#1e2230', 73: '#1e2230', 68: '#ffc61a' },
    rules: [{ s: [72], h: [0.72, 1], c: WH }, { s: [67], v: [0, 0.12], c: '#e8262b' }, { s: [62], u: [0.82, 1], c: '#ffc61a' }, { s: [66], h: [0, 0.3], c: '#1b2a6b' }, { s: [68], u: [0, 0.27], c: WH }, { s: [68], u: [0.56, 1], c: WH },
      { s: [62], v: [0.2, 0.27], u: [0.7, 0.82], c: '#e8262b' }, { s: [60], u: [0.95, 1], v: [0.12, 0.7], c: '#e8262b' }, { s: [66], u: [0.5, 0.64], v: [0.27, 0.4], c: '#1b2a6b' }] },
  vortex:   { tc: ['#82868c', '#d8312d', '#1d1f23'], num: '#d8312d',   // Audi: grigio titanio, pance rosse dietro, ala dietro scura, sospensioni bianche
    base: { 72: '#1d1f23', 73: '#1d1f23', 74: WH, 75: WH }, fin: { 74: GL, 75: GL },
    rules: [{ s: [66], u: [0.17, 0.46], c: '#d8312d' }, { s: [66], u: [0.46, 0.56], g: ['u', 0.56, 0.46], c: '#d8312d' }, { s: [67], u: [0.16, 0.3], v: [0, 0.1], c: '#d8312d' }, { s: [60], u: [0.98, 1], v: [0, 0.4], c: '#d8312d' }] },
  orion:    { tc: ['#1f2126', WH, '#1f2126'], num: WH,   // Cadillac: bianco e nero, muso bianco, ala davanti a strisce oblique, fianchi delle pance bianchi, cofano nero a strisce
    base: { 62: WH, 60: WH, 64: WH, 65: WH, 72: '#1f2126', 73: '#1f2126', 66: '#1f2126', 67: '#1f2126', 68: '#1f2126' }, fin: { 64: GL },
    rules: [{ s: [60], st: [10, 3, 0.4, 0], c: '#1f2126' }, { s: [66], v: [0.42, 0.8], c: WH }, { s: [66], u: [0.52, 0.7], c: WH }, { s: [67], u: [0.16, 0.4], st: [12, 0, 0.4, 0], c: WH }, { s: [72], h: [0.72, 1], c: WH },
      { s: [62], u: [0.66, 0.72], st: [6, 4, 0.5, 0], c: '#1f2126' }, { s: [61], c: '#1f2126' }, { s: [68], u: [0.27, 0.4], st: [10, 0, 0.35, 0], c: WH }] },
  mistral:  { tc: ['#d8332b', '#ebebee', '#1d1f26'], num: WH,   // Ferrari: rosso, cofano e presa d'aria bianchi, coda rossa, ali scure
    base: { 60: '#1d1f26', 61: '#1d1f26', 72: '#1d1f26', 73: '#1d1f26', 67: '#ebebee', 68: '#ebebee' },
    rules: [{ s: [66], u: [0.3, 0.64], v: [0.27, 0.42], c: '#ebebee' }, { s: [67], u: [0.16, 0.3], c: '#d8332b' }, { s: [68], u: [0, 0.27], c: '#d8332b' }, { s: [68], u: [0.56, 1], c: '#d8332b' }, { s: [60], u: [0.97, 1], v: [0.1, 0.6], c: '#d8332b' },
      { s: [66], u: [0.5, 0.64], h: [0.15, 0.3], c: '#1d1f26' }, { s: [62], u: [0.97, 1], v: [0, 0.06], c: '#ebebee' }] }
};
const TEAM_TPL = { aurora: 'spine', vortex: 'sweep', solaris: 'racing', titan: 'sides', cobalt: 'tips', ember: 'spear', zephyr: 'chevron', mistral: 'tips', obsidian: 'racing', falcon: 'sweep', orion: 'spear' };
const PAT_TPL = { chevron: 'chevron', chevron2: 'chevron', split: 'half', stripe: 'racing', stripe2: 'twin', sides: 'sides', bands: 'twin', nose: 'tips', checker: 'checker', dots: 'sweep', wing: 'tips' };
const luma = hex => { const c = V.hex2rgb(hex); return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; };
CA.teamDesign = function (t) {
  const L = LIVERY[t.key];
  if (L) { const d = Object.assign({ tpl: null, tscope: 0, segs: {}, paint: '', base: {}, fin: {}, rules: [] }, JSON.parse(JSON.stringify(L))); d.num = t.num != null ? { n: String(t.num), c: L.num || '#ffffff' } : null; return d; }
  const b = t.body || '#d6241f', a = t.accent || '#ffffff';                 // scuderie aggiunte a mano in teams.js: disegno semplice coi loro colori
  return { tpl: TEAM_TPL[t.key] || PAT_TPL[t.pattern] || 'solid', tc: [b, a, luma(b) < 70 ? a : '#1b1d22'], tscope: 0, segs: {}, paint: '' };
};
const TV = {};
// cubetti di superficie colorati (con le finiture), nell'ordine di CarGen.build(): { n, data RGBA } come team.cVox; usato dalla giostra per le scuderie senza auto personalizzata
CA.teamVox = function (t) {
  const sig = [t.body, t.accent, t.helmet, t.num].join(); if (TV[t.key] && TV[t.key].sig === sig) return TV[t.key];
  const m = CA.build(); if (!m) return null; const s = m.s, n = s.n, d = CA.teamDesign(t), col = CA.colors(m, d, V.hex2rgb(t.helmet || t.accent || t.body)), data = new Uint8ClampedArray(n * 4), o = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    o[0] = col[i * 3]; o[1] = col[i * 3 + 1]; o[2] = col[i * 3 + 2]; const q = V.finishRGB(CA.finOf(d, s.P[i]), o, s.X[i], s.Y[i], s.Z[i]);
    data[i * 4] = q[0]; data[i * 4 + 1] = q[1]; data[i * 4 + 2] = q[2]; data[i * 4 + 3] = 255;
  }
  return TV[t.key] = { n, data, sig };
};

/* ------------------------------ immagini per la giostra e per la gara ------------------------------ */
// colorOf(i, out) → colore del cubetto i già con la finitura
// vox: RGBA per cubetto di superficie, nell'ordine di s (la giostra ricostruisce l'auto da qui). Immagine 256 x ceil(n/256), un pixel per cubetto.
CA.renderVox = function (m, colorOf) {
  const n = m.s.n, w = 256, h = Math.ceil(n / w), d = new Uint8ClampedArray(w * h * 4), out = [0, 0, 0];
  for (let i = 0; i < n; i++) { colorOf(i, out); d[i * 4] = out[0]; d[i * 4 + 1] = out[1]; d[i * 4 + 2] = out[2]; d[i * 4 + 3] = 255; }
  return { data: d, w, h };
};
// cubetto più alto di ogni colonna (x, y) → indice di superficie
CA.topMap = function (m) {
  const { s, W, D } = m, best = new Int32Array(W * D).fill(-1), bz = new Int16Array(W * D).fill(-1);
  for (let i = 0; i < s.n; i++) { const c = s.X[i] * D + s.Y[i]; if (s.Z[i] > bz[c]) { bz[c] = s.Z[i]; best[c] = i; } }
  return { best, bz };
};
// sprite della gara 221 x 84, muso a destra, visto dall'alto: ogni cubetto è un quadrato 2 x 2 (ombreggiato in base all'altezza), poi ridotto con filtro
CA.renderSprite = function (m, colorOf) {
  const { best, bz } = CA.topMap(m), { W, D } = m, S = 3, c = document.createElement('canvas'); c.width = D * S; c.height = W * S;
  const g = c.getContext('2d'), im = g.createImageData(D * S, W * S), d = im.data, out = [0, 0, 0];
  for (let x = 0; x < W; x++) for (let y = 0; y < D; y++) {
    const k = best[x * D + y]; if (k < 0) continue; colorOf(k, out); const sh = 0.8 + 0.2 * Math.min(1, bz[x * D + y] / 17);
    for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) { const q = ((x * S + dy) * D * S + y * S + dx) * 4; d[q] = out[0] * sh; d[q + 1] = out[1] * sh; d[q + 2] = out[2] * sh; d[q + 3] = 255; }
  }
  g.putImageData(im, 0, 0);
  const r = document.createElement('canvas'); r.width = 221; r.height = 84; const rg = r.getContext('2d'); rg.imageSmoothingEnabled = true; rg.imageSmoothingQuality = 'high'; rg.drawImage(c, 0, 0, 221, 84);
  return r;
};
})();
