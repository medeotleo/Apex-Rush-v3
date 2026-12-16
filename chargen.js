/* =====================================================================
   chargen.js — generatori a cubetti di PILOTA, TUTA e CASCO (sezione CUSTOM). Usa vox.js.
   Il pilota è un modello unico (corpo + testa + capelli + peli del viso); la tuta è la parte "corpo" dello stesso modello, con zone di colore e il suo atlante di pittura.
   Il casco è un modello a parte (guscio + visiera) con zone e atlante propri.
   Tutto è procedurale: nessun file esterno. Proporzioni da fumetto (testa grande) perché i tratti del viso devono leggersi a cubetti.
   ===================================================================== */
(function () {
'use strict';
const V = window.Vox, CG = window.CharGen = {};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;

/* ------------------------------ parti ------------------------------ */
const P = CG.P = { SKIN: 0, EYEW: 1, IRIS: 2, PUPIL: 3, BROW: 4, LIP: 5, NOSE: 6, EAR: 7, HAIR: 8, BEARD: 9, NECK: 10,
  TORSO: 20, SHOULDER: 21, SLEEVE: 22, SIDE: 23, LEG: 24, COLLAR: 25, CUFF: 26, GLOVE: 27, BOOT: 28,
  H_TOP: 40, H_SIDE: 41, H_FRONT: 42, H_CHIN: 43, H_BACK: 44, H_TRIM: 45, H_IN: 46, H_PLATE: 47, H_SPOILER: 48, H_POD: 49, H_VENT: 50, H_BOLT: 51 };
CG.SUIT_PARTS = [P.TORSO, P.SHOULDER, P.SLEEVE, P.SIDE, P.LEG, P.COLLAR, P.CUFF, P.GLOVE, P.BOOT];
CG.SUIT_ZONE_NAMES = { 20: 'Torso', 21: 'Shoulders', 22: 'Sleeves', 23: 'Sides', 24: 'Legs', 25: 'Collar', 26: 'Cuffs', 27: 'Gloves', 28: 'Boots' };
CG.isSuit = p => p >= 20 && p <= 28;
CG.HELMET_PARTS = [P.H_TOP, P.H_SIDE, P.H_FRONT, P.H_CHIN, P.H_BACK, P.H_TRIM, P.H_PLATE, P.H_SPOILER, P.H_POD, P.H_VENT, P.H_BOLT];
CG.HELMET_ZONES = [P.H_TOP, P.H_SIDE, P.H_FRONT, P.H_CHIN, P.H_BACK, P.H_TRIM, P.H_PLATE, P.H_SPOILER, P.H_POD];   // zone con il colore scelto dal giocatore (vent e bulloni hanno colori fissi)
CG.HELMET_ZONE_NAMES = { 40: 'Top', 41: 'Sides', 42: 'Brow', 43: 'Chin', 44: 'Back', 45: 'Trim', 46: 'Lining', 47: 'Plates', 48: 'Spoiler', 49: 'Ear plugs', 50: 'Vents', 51: 'Bolts' };

/* ------------------------------ palette ------------------------------ */
// 18 tonalità: 6 profondità × 3 sottotoni (freddo, caldo, olivastro)
CG.SKIN = [
  ['#F5E1DA', '#F6E0C2', '#EBDCB6'], ['#ECC9BC', '#F0C9A0', '#E2C9A0'], ['#D9A38F', '#E0AE7F', '#CFAE82'],
  ['#B8795F', '#C48A56', '#AF8A5B'], ['#8D5540', '#9A6235', '#85613A'], ['#5B3226', '#63391F', '#503822']];
CG.SKIN_UNDER = ['cool', 'warm', 'olive'];
CG.HAIR_COL = ['#16130f', '#2e2018', '#4a3122', '#6e4a2c', '#8a3d22', '#b5532a', '#a8884a', '#d2b469', '#e8dfc4', '#8d8d8d', '#e9e9e9'];
CG.EYE_COL = ['#3a2415', '#5b3a1e', '#8a6a2c', '#4d7a43', '#3f78b8', '#7c8c99', '#b07a2a'];

/* ------------------------------ tratti del viso (preset per origine) ------------------------------ */
// slider da -1 a +1 (w larghezza viso, h lunghezza, eye dimensione occhi, sp distanza occhi, tilt inclinazione, nw larghezza naso, nl lunghezza naso, lip labbra, brow sopracciglia, chin mento)
// Differenze lievi, strutturali e indipendenti dal colore della pelle (che si sceglie a parte): nessuna caricatura.
CG.FACE_KEYS = ['w', 'h', 'eye', 'sp', 'tilt', 'nw', 'nl', 'lip', 'brow', 'chin'];
CG.FACE_NAMES = { w: 'Face width', h: 'Face length', eye: 'Eye size', sp: 'Eye distance', tilt: 'Eye tilt', nw: 'Nose width', nl: 'Nose length', lip: 'Lips', brow: 'Brows', chin: 'Chin' };
CG.FACE_PRESETS = [
  { id: 'eu',  name: 'European',          w: 0,    h: 0.15,  eye: 0,    sp: 0,    tilt: 0,    nw: -0.2, nl: 0.35, lip: -0.2, brow: 0.1,  chin: 0.15 },
  { id: 'af',  name: 'African',         w: 0.1,  h: 0,     eye: 0.2,  sp: 0.1,  tilt: 0,    nw: 0.45, nl: 0,    lip: 0.5,  brow: 0,    chin: 0 },
  { id: 'ea',  name: 'East Asian',     w: 0.3,  h: -0.1,  eye: -0.2, sp: 0.1,  tilt: 0.5,  nw: -0.1, nl: -0.2, lip: 0,    brow: -0.2, chin: -0.1 },
  { id: 'sa',  name: 'South Asian',     w: -0.1, h: 0.05,  eye: 0.3,  sp: 0,    tilt: 0.1,  nw: 0.1,  nl: 0.1,  lip: 0.2,  brow: 0.4,  chin: 0 },
  { id: 'me',  name: 'Middle Eastern',    w: -0.05, h: 0.2,  eye: 0.25, sp: 0,    tilt: 0,    nw: 0.1,  nl: 0.5,  lip: 0.1,  brow: 0.5,  chin: 0.1 },
  { id: 'la',  name: 'Latin American',  w: 0.05, h: 0,     eye: 0.1,  sp: 0,    tilt: 0,    nw: 0.1,  nl: 0.1,  lip: 0.2,  brow: 0.25, chin: 0 },
  { id: 'se',  name: 'Southeast Asian', w: 0.15, h: -0.1,  eye: 0,    sp: 0.1,  tilt: 0.3,  nw: 0.2,  nl: -0.2, lip: 0.2,  brow: -0.1, chin: -0.1 },
  { id: 'po',  name: 'Polynesian',      w: 0.35, h: 0.05,  eye: 0.1,  sp: 0,    tilt: 0,    nw: 0.35, nl: 0,    lip: 0.3,  brow: 0.2,  chin: 0.2 },
  { id: 'na',  name: 'Native American', w: 0.2,  h: 0.1,   eye: 0,    sp: 0,    tilt: 0.15, nw: 0,    nl: 0.25, lip: 0,    brow: 0.1,  chin: 0.05 },
  { id: 'mx',  name: 'Neutral / mixed',   w: 0,    h: 0,     eye: 0,    sp: 0,    tilt: 0,    nw: 0,    nl: 0,    lip: 0,    brow: 0,    chin: 0 }
];

/* ------------------------------ capelli ------------------------------ */
CG.HAIR_STYLES = [
  { id: 'shaved',  name: 'Shaved',          f: 1, m: 1 }, { id: 'fade',    name: 'Short fade',   f: 1, m: 1 }, { id: 'neat',    name: 'Neat parting', f: 1, m: 1 },
  { id: 'quiff',   name: 'Quiff',          f: 1, m: 1 }, { id: 'slick',   name: 'Slicked back', f: 1, m: 1 }, { id: 'mwave',   name: 'Medium wavy',      f: 1, m: 1 },
  { id: 'longs',   name: 'Long straight',    f: 1, m: 1 }, { id: 'longw',   name: 'Long wavy',     f: 1, m: 1 }, { id: 'pony',    name: 'Ponytail',  f: 1, m: 1 },
  { id: 'bun',     name: 'Bun',         f: 1, m: 1 }, { id: 'bob',     name: 'Bob',             f: 1, m: 0 }, { id: 'pixie',   name: 'Pixie',            f: 1, m: 0 },
  { id: 'braid',   name: 'Braid',         f: 1, m: 1 }, { id: 'curls',   name: 'Curls',           f: 1, m: 1 }, { id: 'afro',    name: 'Afro',             f: 1, m: 1 },
  { id: 'braids',  name: 'Braids',          f: 1, m: 1 }
];
CG.HAIR_TEX = [{ id: 0, name: 'Straight' }, { id: 1, name: 'Wavy' }, { id: 2, name: 'Curly' }, { id: 3, name: 'Afro' }];
CG.BEARDS = [{ id: 'none', name: 'None' }, { id: 'stubble', name: 'Short beard' }, { id: 'beard', name: 'Beard' }, { id: 'mus', name: 'Moustache' }, { id: 'goatee', name: 'Goatee' }];

/* ------------------------------ default ------------------------------ */
CG.defPilot = () => ({ gender: 'm', skin: '#E0AE7F', skinAdj: 0, face: { preset: 'mx', w: 0, h: 0, eye: 0, sp: 0, tilt: 0, nw: 0, nl: 0, lip: 0, brow: 0, chin: 0 }, eye: '#5b3a1e', hair: { style: 'neat', tex: 0, color: '#2e2018' }, beard: { style: 'none', color: '#2e2018' } });

/* ------------------------------ utilità ------------------------------ */
const hash3 = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise3 = (x, y, z) => { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), fx = x - xi, fy = y - yi, fz = z - zi, s = t => t * t * (3 - 2 * t); let r = 0;
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) r += hash3(xi + a, yi + b, zi + c) * (a ? s(fx) : 1 - s(fx)) * (b ? s(fy) : 1 - s(fy)) * (c ? s(fz) : 1 - s(fz)); return r; };
const interp = (arr, z) => { if (z <= arr[0][0]) return arr[0]; for (let i = 1; i < arr.length; i++) if (z <= arr[i][0]) { const t = (z - arr[i - 1][0]) / (arr[i][0] - arr[i - 1][0]); return [z, lerp(arr[i - 1][1], arr[i][1], t), lerp(arr[i - 1][2], arr[i][2], t)]; } return arr[arr.length - 1]; };
CG.skinRGB = p => { const c = V.hex2rgb(p.skin), k = p.skinAdj || 0; return k >= 0 ? V.mix(c, [255, 245, 235], k * 0.28) : V.mix(c, [40, 22, 14], -k * 0.35); };
const lum = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

/* ------------------------------ corpo ------------------------------ */
const NX = 44, NY = 30, NZ = 104, CX = 22, CY = 14;
CG.GRID = { NX, NY, NZ, CX, CY };
const TORSO = {
  m: [[46, 10.8, 6.8], [52, 10.2, 6.4], [58, 9.6, 6.0], [64, 11.0, 6.8], [70, 12.6, 7.2], [75, 14.0, 6.6], [78, 11.5, 5.2], [80, 6.0, 4.0]],
  f: [[46, 12.6, 7.6], [50, 11.6, 7.2], [55, 8.8, 6.0], [60, 7.8, 5.6], [66, 9.4, 6.2], [72, 11.2, 6.0], [75, 12.2, 5.6], [78, 10.0, 4.6], [80, 5.6, 3.8]]
};

// costruisce la griglia del pilota (corpo + testa + capelli + peli) e la sua superficie. Restituisce { g, s, info }
CG.buildPilot = function (p) {
  const g = new V.Grid(NX, NY, NZ), F = p.face, fm = p.gender === 'f', T = fm ? TORSO.f : TORSO.m;
  // ---- gambe e stivali
  const lx = fm ? 6.0 : 5.4;
  for (const sg of [-1, 1]) {
    const x = CX + sg * lx;
    g.tube([x, CY, 48], [x, CY, 27], fm ? 5.8 : 5.4, 4.5, 0, (a, b, c) => c < 12 ? P.BOOT : P.LEG);
    g.tube([x, CY, 27], [x, CY + 0.5, 9], 4.5, 3.4, 0, (a, b, c) => c < 12 ? P.BOOT : P.LEG);
    g.ell(x, CY + 3, 3.4, 4.3, 8.4, 3.4, P.BOOT);                                                   // piede
    g.tube([x, CY + 0.5, 3], [x, CY + 0.5, 13], 3.9, 3.7, P.BOOT);                                  // gambale dello stivale
  }
  // ---- busto: sezioni ellittiche dal bacino alle spalle
  for (let z = 46; z <= 80; z++) {
    const [, a, b] = interp(T, z + 0.5);
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const dx = (x + 0.5 - CX) / a, dy = (y + 0.5 - CY) / b; if (dx * dx + dy * dy > 1) continue;
      const dxr = Math.abs(x + 0.5 - CX);
      let part = P.TORSO;
      if (z >= 77 && dxr < 7) part = P.COLLAR; else if (z >= 72 && dxr > a - 3.4) part = P.SHOULDER; else if (z <= 71 && dxr > a - 2.5) part = P.SIDE;
      g.put(x, y, z, part);
    }
  }
  if (fm) for (const sg of [-1, 1]) g.ell(CX + sg * 4.4, CY + 4.7, 67, 4.3, 4.1, 3.9, P.TORSO);        // seno
  // ---- braccia (cadono lungo i fianchi)
  const sh = interp(T, 74)[1];
  for (const sg of [-1, 1]) {
    const x0 = CX + sg * (sh + 0.3), x1 = CX + sg * (sh + 1.8), x2 = CX + sg * (sh + 2.3);
    g.tube([x0, CY, 73], [x1, CY + 0.5, 54], fm ? 3.3 : 3.7, 3.0, 0, (a, b, c) => c >= 69 ? P.SHOULDER : P.SLEEVE);
    g.tube([x1, CY + 0.5, 54], [x2, CY + 2.2, 38.5], 3.0, 2.5, 0, (a, b, c) => c < 42 && c >= 37 ? P.CUFF : c < 37 ? P.GLOVE : P.SLEEVE);
    g.ell(x2, CY + 2.8, 34, 2.7, 2.4, 3.9, P.GLOVE);                                                // mano guantata
  }
  // ---- collo e testa
  g.tube([CX, CY, 77], [CX, CY + 0.6, 86], fm ? 2.8 : 3.2, fm ? 2.7 : 3.1, P.NECK);
  const rx = 7.2 + 0.9 * F.w, ry = 8.2, rz = 9 + 0.9 * F.h, cz = 92, hy = CY + 0.6;
  g.ell(CX, hy, cz, rx, ry, rz, P.SKIN);
  if (F.chin !== 0) g.ell(CX, hy + ry * 0.5, cz - rz * 0.62, 2.7 + 0.5 * Math.abs(F.chin), 2.6 + 0.8 * F.chin + 0.4, 2.3 + 0.5 * Math.max(0, F.chin), P.SKIN);
  for (const sg of [-1, 1]) g.ell(CX + sg * (rx + 0.2), hy, cz - 0.5, 1.3, 1.8, 2.5, P.EAR);       // orecchie
  const front = (x, z) => { for (let y = NY - 1; y >= 0; y--) if (g.has(x, y, z) && g.part[g.i(x, y, z)] !== P.NECK) return y; return -1; };
  const setP = (x, y, z, part) => { if (g.has(x, y, z)) g.part[g.i(x, y, z)] = part; };
  // ---- viso: occhi, sopracciglia, naso, labbra
  const ez = Math.round(cz + 0.6), ew = F.eye < -0.35 ? 2 : 3, eh = F.eye < -0.35 ? 1 : 2, esp = 3.3 + 0.8 * F.sp;
  for (const sg of [-1, 1]) {
    const ecx = CX + sg * esp;
    for (let k = 0; k < ew; k++) {
      const off = sg * (k - (ew - 1) / 2), x = Math.round(ecx - 0.5 + off);
      const isOuter = sg > 0 ? k === ew - 1 : k === 0, dz = F.tilt > 0.35 && isOuter ? 1 : F.tilt < -0.35 && isOuter ? -1 : 0;
      for (let r = 0; r < eh; r++) { const z = ez + r + dz, yf = front(x, z); if (yf < 0) continue; setP(x, yf, z, (ew === 3 ? k === 1 : isOuter) ? (r === 0 && eh === 2 ? P.PUPIL : P.IRIS) : P.EYEW); }
      // sopracciglio
      const bz = ez + eh + 1 + (F.brow > 0.5 ? 0 : 0) + (isOuter && F.brow < -0.3 ? -1 : 0), yb = front(x, bz);
      for (let r = 0; r < (F.brow > 0.35 ? 2 : 1); r++) { const y2 = front(x, bz + r); if (y2 >= 0) setP(x, y2, bz + r, P.BROW); }
      if (yb < 0) continue;
    }
  }
  const nw = clamp(2 + Math.round(F.nw * 1.1), 1, 4), nL = clamp(Math.round(1.7 + F.nl * 1.2), 1, 3), tipZ = ez - 4;
  for (let z = ez; z >= tipZ; z--) for (let k = 0; k < nw; k++) {
    const x = Math.round(CX - nw / 2 + k), top = z > tipZ + 1, edge = k === 0 || k === nw - 1;
    if (top && nw > 2 && edge) continue;                                                              // il dorso del naso è più stretto della punta
    const yf = front(x, z); if (yf < 0) continue; const L = z <= tipZ + 1 ? nL : Math.max(0, nL - 1 - (ez - z > 2 ? 0 : 1));
    for (let q = 1; q <= L; q++) g.put(x, yf + q, z, P.NOSE);
  }
  const lz = ez - 7 + (F.chin < -0.4 ? 0 : 0), lw = 6 + Math.round(F.lip * 0.8), lt = F.lip > 0.3 ? 2 : 1;
  for (let k = 0; k < lw; k++) {
    const x = Math.round(CX - lw / 2 + k);
    for (let r = -lt + 1; r <= 1; r++) { const z = lz + r, yf = front(x, z); if (yf < 0) continue; if (r < 0 && F.lip > 0.55 && k > 0 && k < lw - 1) g.put(x, yf + 1, z, P.LIP); else setP(x, yf, z, P.LIP); }
  }
  // ---- peli del viso (uomo)
  if (!fm && p.beard.style !== 'none') {
    const st = p.beard.style, mouthZ = [lz - lt + 1, lz + 1];
    for (let z = 80; z < 100; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const u = (x + 0.5 - CX) / rx, v = (y + 0.5 - hy) / ry, w = (z + 0.5 - cz) / rz;
      const r0 = Math.sqrt(u * u + v * v + w * w); if (r0 <= 0.97 && !g.has(x, y, z)) continue;
      let want = false, t = 0;
      if (st === 'beard' || st === 'stubble') { t = st === 'beard' ? 1.8 : 0.8; want = w < -0.1 - 0.15 * Math.max(0, v) && v > -0.25 && z < ez + 1; if (v > 0.3 && Math.abs(u) < 0.5 && z > lz + 2 && z < ez - 3) want = false; }
      if (st === 'mus') { t = 1.0; want = z >= lz + 2 && z <= lz + 3 && Math.abs(u) < 0.5 && v > 0.2; }
      if (st === 'goatee') { t = 1.3; want = (w < -0.55 && v > 0.15 && Math.abs(u) < 0.4) || (z >= lz + 2 && z <= lz + 3 && Math.abs(u) < 0.42 && v > 0.2); }
      if (!want) continue;
      const rr = Math.sqrt(Math.pow((x + 0.5 - CX) / (rx + t), 2) + Math.pow((y + 0.5 - hy) / (ry + t), 2) + Math.pow((z + 0.5 - cz) / (rz + t), 2)); if (rr > 1 && !g.has(x, y, z)) continue;
      if (g.has(x, y, z)) { if (g.part[g.i(x, y, z)] === P.SKIN) setP(x, y, z, P.BEARD); } else g.put(x, y, z, P.BEARD);
    }
    for (let k = 0; k < lw; k++) { const x = Math.round(CX - lw / 2 + k); for (let z = mouthZ[0]; z <= mouthZ[1]; z++) { for (let y = NY - 1; y >= 0; y--) if (g.has(x, y, z) && g.part[g.i(x, y, z)] === P.BEARD) { g.del(x, y, z); } const yf = front(x, z); if (yf >= 0 && (z >= lz - lt + 1 && z <= lz + 1)) setP(x, yf, z, P.LIP); } }
  }
  // ---- capelli
  CG.hair(g, p, { rx, ry, rz, cx: CX, cy: hy, cz, ez, lz });
  const s = V.surface(g);
  return { g, s, info: { rx, ry, rz, cz, hy, ez, lz, fm } };
};

/* ------------------------------ capelli: guscio sulla testa + forme per taglio ------------------------------ */
CG.hair = function (g, p, H) {
  const { rx, ry, rz, cx, cy, cz } = H, st = p.hair.style, tex = p.hair.tex | 0, fm = p.gender === 'f';
  if (st === 'none') return;
  const A = [0, 0.7, 1.3, 2.0][tex], EX = [0, 0.2, 0.7, 1.2][tex];
  const spec = {
    shaved: { t: 0, top: 0.35, side: 0.0, back: -0.1, front: 0.55 },
    fade:   { t: 0.7, top: 0.25, side: 0.15, back: -0.05, front: 0.5 },
    neat:   { t: 1.7, top: 0.15, side: 0.05, back: -0.2, front: 0.5 },
    quiff:  { t: 1.5, top: 0.15, side: 0.05, back: -0.25, front: 0.5 },
    slick:  { t: 1.5, top: 0.15, side: -0.1, back: -0.4, front: 0.5 },
    mwave:  { t: 2.5, top: 0.1, side: -0.35, back: -0.55, front: 0.35 },
    longs:  { t: 1.8, top: 0.1, side: -0.1, back: -0.2, front: 0.45 },
    longw:  { t: 2.2, top: 0.1, side: -0.1, back: -0.2, front: 0.4 },
    pony:   { t: 1.4, top: 0.1, side: 0.0, back: -0.25, front: 0.5 },
    bun:    { t: 1.4, top: 0.1, side: 0.0, back: -0.2, front: 0.5 },
    bob:    { t: 2.2, top: 0.05, side: -0.6, back: -0.6, front: 0.35 },
    pixie:  { t: 1.4, top: 0.1, side: 0.0, back: -0.15, front: 0.35 },
    braid:  { t: 1.5, top: 0.1, side: 0.0, back: -0.25, front: 0.5 },
    curls:  { t: 3.0, top: 0.0, side: -0.2, back: -0.35, front: 0.35 },
    afro:   { t: 5.5, top: -0.1, side: -0.3, back: -0.45, front: 0.25 },
    braids: { t: 1.2, top: 0.1, side: -0.1, back: -0.3, front: 0.5 }
  }[st]; if (!spec) return;
  const thick = st === 'shaved' || st === 'fade' ? spec.t : spec.t + (st === 'afro' ? 0 : EX), amp = st === 'afro' ? 0.8 : (st === 'shaved' || st === 'fade' || st === 'neat' || st === 'slick' ? 0 : A);
  const hy = cy;
  for (let z = Math.max(0, Math.floor(cz - rz - 3)); z < Math.min(NZ, Math.ceil(cz + rz + thick + 5)); z++) for (let y = Math.max(0, Math.floor(hy - ry - thick - 4)); y < Math.min(NY, Math.ceil(hy + ry + thick + 3)); y++) for (let x = Math.max(0, Math.floor(cx - rx - thick - 4)); x < Math.min(NX, Math.ceil(cx + rx + thick + 4)); x++) {
    const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - hy) / ry, w = (z + 0.5 - cz) / rz, au = Math.abs(u);
    const r0 = Math.sqrt(u * u + v * v + w * w), inside = r0 <= 1.0;
    // linea di attaccatura: davanti la fronte resta scoperta, ai lati si sta sopra le orecchie, dietro si scende
    const line = v > 0.3 ? spec.front - 0.25 * au : (au > 0.85 && v > -0.3 ? spec.side + 0.2 : v < -0.3 ? spec.back : spec.side);
    if (w < line) continue;
    const nz = amp ? (noise3(x * 0.55, y * 0.55, z * 0.55) - 0.5) * 2 * amp + (tex === 1 ? Math.sin(z * 0.9 + u * 3) * 0.5 : 0) : 0;
    const tt = Math.max(0, thick + nz); if (tt <= 0 && !inside) continue;
    const rr = Math.sqrt(Math.pow((x + 0.5 - cx) / (rx + tt), 2) + Math.pow((y + 0.5 - hy) / (ry + tt), 2) + Math.pow((z + 0.5 - cz) / (rz + tt), 2));
    if (inside) { if ((st === 'shaved' || st === 'fade') && g.has(x, y, z) && g.part[g.i(x, y, z)] === P.SKIN && r0 > 0.8) g.part[g.i(x, y, z)] = P.HAIR; continue; }
    if (rr <= 1 && thick > 0) g.put(x, y, z, P.HAIR);
  }
  const put = (a, b, r0, r1) => g.tube(a, b, r0, r1, P.HAIR);
  if (st === 'neat') for (let z = Math.round(cz + rz * 0.5); z < cz + rz + 3; z++) for (let y = 0; y < NY; y++) { const x = Math.round(cx - 3); if (g.has(x, y, z) && g.part[g.i(x, y, z)] === P.HAIR && z > cz + rz * 0.62) g.del(x, y, z); }   // la riga
  if (st === 'quiff') g.ell(cx, hy + ry * 0.55, cz + rz * 0.9, rx * 0.62, 4.3, 3.6, P.HAIR);
  if (st === 'pixie') g.ell(cx + 1.5, hy + ry * 0.62, cz + rz * 0.55, rx * 0.8, 2.5, 3.2, P.HAIR);
  const curtain = (zb, width, fr) => {
    for (let z = zb; z < cz - 2; z++) { const k = (z - zb) / Math.max(1, cz - 2 - zb); g.ell(cx, hy - 1.8, z + 0.5, rx + 1.8 + (tex >= 2 ? 1 : 0) - 0.6 * (1 - k), ry * 0.74, 0.8, P.HAIR, (a, b, c) => b < hy + (fr ? 3 : 0) ? P.HAIR : -1); }
    if (fr) for (const sg of [-1, 1]) g.box(cx + sg * (rx + 0.2) - 1.6, hy - 2, zb, cx + sg * (rx + 0.2) + 1.6, hy + 3.2, cz - 3, P.HAIR);          // ciocche ai lati del viso
  };
  if (st === 'longs' || st === 'longw') curtain(fm ? 70 : 76, 1, fm);
  if (st === 'mwave') curtain(cz - rz * 0.65 | 0, 1, false);
  if (st === 'bob') { curtain((cz - rz * 0.5) | 0, 1, true); g.box(cx - rx * 0.8, hy + ry * 0.72, cz + rz * 0.15, cx + rx * 0.8, hy + ry * 0.72 + 1.8, cz + rz * 0.5, P.HAIR); }
  if (st === 'pony') put([cx, hy - ry - 0.5, cz + 4], [cx, hy - ry - 3.5, cz - 13], 2.4, 1.6);
  if (st === 'bun') g.ell(cx, hy - ry * 0.55, cz + rz + 2.2, 3.9, 3.9, 3.4, P.HAIR);
  if (st === 'braid') { put([cx, hy - ry, cz + 1], [cx, hy - ry - 2.5, cz - 8], 2.0, 1.9); put([cx, hy - ry - 2.5, cz - 8], [cx, hy - ry - 3, 68], 1.9, 1.4); }
  if (st === 'braids') for (let k = 0; k < 15; k++) {
    const a = -2.5 + k * (5 / 14), x = cx + Math.sin(a) * (rx + 0.2), y = hy + Math.cos(a) * (ry + 0.2) - 1.0, len = 14 + hash3(k, 3, 7) * 10;
    if (Math.cos(a) > 0.55) continue; put([x, y, cz + 3], [x + Math.sin(a) * 1.2, y - Math.cos(a) * 0.4 - 1, cz - len], 1.2, 0.9);
  }
  if (st === 'afro') g.ell(cx, hy - 0.5, cz + 1, rx + 4.8, ry + 4.2, rz + 4.2, P.HAIR, (a, b, c) => (c + 0.5 - cz) / (rz + 4.2) > -0.5 && !(b > hy + ry * 0.4 && c < cz + rz * 0.55) ? P.HAIR : -1);
};

/* ------------------------------ colori delle parti non tuta ------------------------------ */
CG.partRGB = function (part, p, out) {
  const sk = CG.skinRGB(p), L = lum(sk); let c;
  switch (part) {
    case P.SKIN: case P.NECK: case P.EAR: c = sk; break;
    case P.NOSE: c = V.mix(sk, [120, 60, 40], 0.06); break;
    case P.EYEW: c = [241, 238, 230]; break;
    case P.IRIS: c = V.hex2rgb(p.eye); break;
    case P.PUPIL: c = [18, 16, 16]; break;
    case P.BROW: c = V.mix(V.hex2rgb(p.hair.color), [14, 10, 8], 0.4); break;
    case P.LIP: c = L > 170 ? V.mix(sk, [190, 90, 100], 0.38) : L > 110 ? V.mix(sk, [150, 70, 70], 0.4) : V.mix(sk, [100, 45, 50], 0.42); break;
    case P.HAIR: c = V.hex2rgb(p.hair.color); break;
    case P.BEARD: c = V.hex2rgb(p.beard.color); break;
    default: c = [128, 128, 128];
  }
  out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; return out;
};

/* ------------------------------ tuta: template (zone → colore) ------------------------------ */
// colori della tuta: c = [primario, secondario, accento, bordo/ finiture]; ogni template decide per ogni cubetto quale colore (indice 0-3, o un miscuglio) usare
const zoneDefault = z => ({ 20: 0, 21: 1, 22: 0, 23: 1, 24: 0, 25: 3, 26: 3, 27: 2, 28: 2 }[z]);
CG.SUIT_TEMPLATES = [
  { id: 'classic',  name: 'Classic',        f: (z, x, y, zz, a) => zoneDefault(z) },
  { id: 'solid',    name: 'Solid',     f: (z) => ({ 25: 3, 26: 3, 27: 2, 28: 2 }[z] ?? 0) },
  { id: 'twotone',  name: 'Two-tone',        f: (z, x, y, zz) => z === 24 || z === 28 ? (z === 28 ? 2 : 1) : z === 27 ? 2 : (z === 25 || z === 26) ? 3 : 0 },
  { id: 'shstripe', name: 'Shoulders & stripes',  f: (z, x, y, zz) => z === 21 ? 1 : z === 22 && (zz % 8 < 2) ? 2 : zoneDefault(z) === 1 ? 0 : zoneDefault(z) },
  { id: 'sides',    name: 'Side panels', f: (z, x, y, zz, a) => z === 23 || (z === 24 && Math.abs(x + 0.5 - 22) > 7.0 && Math.abs(x + 0.5 - 22) < 11) ? 1 : zoneDefault(z) === 1 ? 0 : zoneDefault(z) },
  { id: 'center',   name: 'Center band',  f: (z, x, y, zz) => (z === 20 || z === 24) && Math.abs(x + 0.5 - 22) < 1.8 && (z === 20 || zz < 46) ? 1 : zoneDefault(z) === 1 ? 0 : zoneDefault(z) },
  { id: 'chevron',  name: 'Chevron',         f: (z, x, y, zz) => z === 20 && Math.abs(Math.abs(x + 0.5 - 22) * 0.9 + (zz - 62)) % 7 < 2 && zz > 54 ? 1 : zoneDefault(z) === 1 ? 0 : zoneDefault(z) },
  { id: 'hoops',    name: 'Hoops',          f: (z, x, y, zz) => (z === 22 || z === 24) && zz % 9 < 2 ? 1 : zoneDefault(z) === 1 ? 0 : zoneDefault(z) },
  { id: 'sash',     name: 'Diagonal sash', f: (z, x, y, zz) => z === 20 && Math.abs((x + 0.5 - 22) * 1.1 + (zz - 64) * 0.9) < 2.4 ? 1 : zoneDefault(z) === 1 ? 0 : zoneDefault(z) },
  { id: 'block',    name: 'Half & half',     f: (z, x, y, zz) => (z === 20 || z === 21 || z === 22 || z === 23) ? 0 : (z === 24 ? 1 : zoneDefault(z)) },
  { id: 'racing',   name: 'Leg stripes', f: (z, x, y, zz) => z === 24 && (Math.abs(x + 0.5 - 22) > 9.8 || Math.abs(x + 0.5 - 22) < 1.4) ? 1 : zoneDefault(z) === 1 ? 0 : zoneDefault(z) },
  { id: 'fade',     name: 'Fade',         f: (z, x, y, zz) => (z === 25 || z === 26) ? 3 : z === 27 || z === 28 ? 2 : -(zz / 90) }
];
// colore del template per il cubetto (zona z, coordinate x,y,zz): rgb 0..255
CG.suitBase = function (tpl, cols, z, x, y, zz, out) {
  const T = CG.SUIT_TEMPLATES.find(t => t.id === tpl) || CG.SUIT_TEMPLATES[0], r = T.f(z, x, y, zz), C = cols.map(V.hex2rgb);
  let c; if (r < 0) c = V.mix(C[0], C[1], clamp(-r * 1.15, 0, 1)); else c = C[r] || C[0];
  out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; return out;
};

/* ------------------------------ casco ------------------------------ */
// Casco da F1 modellato sulle foto di riferimento (calotta a uovo, visiera ampia che gira attorno al viso fino alle placche laterali con il perno,
// presa d'aria sul mento con due fessure, tappini tondi dietro, battuta inferiore, prese in cima e spoiler posteriore sottile che sporge dalla nuca).
// Griglia: x = laterale (centro 17), y = avanti (YO celle di margine dietro: lo spoiler sporge oltre il guscio), z = alto. 34 x 50 x 38 cubetti.
const HX = 34, HY = 50, HZ = 38, YO = 5, HCX = 17;
CG.HGRID = { HX, HY, HZ, HCX, YO };
const ELL = [                                   // [cx, cy, cz, rx, ry, rz, esponente z]: calotta, mento+mascella, nuca (le ultime due "squadrate" in basso)
  [17, 20.5 + YO, 21.2, 16.4, 18.4, 16.8, 2],
  [17, 26 + YO, 10.5, 13.6, 18.2, 10.5, 3.4],
  [17, 17.5 + YO, 11.5, 15.2, 15.5, 11.5, 3.4]
];
const inEll = (e, x, y, z, ins) => { const dx = Math.abs(x - e[0]) / (e[3] - ins), dy = Math.abs(y - e[1]) / (e[4] - ins), dz = Math.abs(z - e[2]) / (e[5] - ins * 0.9); return dx * dx + dy * dy + Math.pow(dz, e[6]) <= 1; };
const inShell = (x, y, z, ins) => z >= 0 && (inEll(ELL[0], x, y, z, ins) || inEll(ELL[1], x, y, z, ins) || inEll(ELL[2], x, y, z, ins));
CG.helmetOuter = (x, y, z) => inShell(x, y, z, 0);
// apertura della visiera: settore frontale (±70°) attorno all'asse verticale del viso, tra due altezze che salgono verso i lati
const PORT = { cy: 24 + YO, th: 1.22, zlo: 16.2, zhi: 25.4 };
CG.PORT = PORT;
CG.portZ = th => { const t = Math.min(1.1, Math.abs(th) / PORT.th); return [PORT.zlo + 1.3 * t * t, PORT.zhi + 1.9 * t]; };
const inPort = (x, y, z, m) => {
  const dx = x - HCX, dy = y - PORT.cy; if (dy < -m) return false;
  const th = Math.abs(Math.atan2(dx, Math.max(dy, 0.001))), r = Math.max(8, Math.hypot(dx, dy)), [lo, hi] = CG.portZ(th);
  return th <= PORT.th + m / r && z >= lo - m && z <= hi + m;
};
CG.buildHelmet = function () {
  const g = new V.Grid(HX, HY, HZ), P_ = P;
  const cavity = (x, y, z) => inShell(x, y, z, 2.2) || (z < 5 && Math.pow((x - HCX) / 11.8, 2) + Math.pow((y - (19 + YO)) / 12.8, 2) <= 1);
  for (let z = 0; z < HZ; z++) for (let y = 0; y < HY; y++) for (let x = 0; x < HX; x++) {
    const X = x + 0.5, Y = y + 0.5, Z = z + 0.5;
    if (!inShell(X, Y, Z, 0) || cavity(X, Y, Z) || inPort(X, Y, Z, 0)) continue;
    const dx = Math.abs(X - HCX);
    let p;
    if (inShell(X, Y, Z, 1.3) || (Z < 5 && cavity(X, Y, Z + 1.3))) p = P_.H_IN;
    else if (Z < 2.6 || inPort(X, Y, Z, 1.5)) p = P_.H_TRIM;
    else if (Z >= 29) p = P_.H_TOP;
    else if (Z >= 25 && dx < 12 && Y > 12 + YO) p = P_.H_FRONT;
    else if (Z < 15.8 && Y > 24 + YO) p = P_.H_CHIN;
    else if (Y < 12 + YO) p = P_.H_BACK;
    else p = P_.H_SIDE;
    g.put(x, y, z, p);
  }
  const top = (x, y) => { for (let z = HZ - 1; z >= 0; z--) if (g.has(x, y, z)) return z; return -1; };
  const front = (x, z) => { for (let y = HY - 1; y >= 0; y--) if (g.has(x, y, z)) return y; return -1; };
  const side = (y, z, right) => { if (right) { for (let x = HX - 1; x >= 0; x--) if (g.has(x, y, z)) return x; } else { for (let x = 0; x < HX; x++) if (g.has(x, y, z)) return x; } return -1; };
  const putIfFree = (x, y, z, p) => { if (!g.has(x, y, z)) g.put(x, y, z, p); };
  // bottom ridge: a one-cell collar that sticks out at z = 2
  const ring = []; for (let y = 0; y < HY; y++) for (let x = 0; x < HX; x++) if (g.has(x, y, 2) && g.part[g.i(x, y, 2)] !== P_.H_IN) for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!g.has(x + ax, y + ay, 2)) ring.push([x + ax, y + ay]);
  ring.forEach(([x, y]) => g.put(x, y, 2, P_.H_TRIM));
  // pivot plates on both sides (raised), with bolt and slot, plus the small visor button under the plate
  for (const right of [true, false]) {
    const sg = right ? 1 : -1;
    for (let y = 0; y < HY; y++) for (let z = 0; z < HZ; z++) {
      const Y = y + 0.5 - YO, Z = z + 0.5;
      if (Y < 21.7 || Y > 29.6 || Z < 15.8 || Z > 26.9) continue;
      if (Y > 27.2 && Z < 18.6) continue;                                 // front-lower corner is cut
      if (Y < 23 && Z > 25) continue;                                      // rear-upper corner is cut
      const x = side(y, z, right); if (x < 0) continue;
      g.part[g.i(x, y, z)] = P_.H_PLATE; putIfFree(x + sg, y, z, P_.H_PLATE);
      const bolt = (Math.abs(Y - 24) < 1.1 && Math.abs(Z - 22.5) < 1.1), slot = (Math.abs(Z - 19) < 0.6 && Y > 23.4 && Y < 27.6);
      if (bolt) g.part[g.i(x + sg, y, z)] = P_.H_BOLT; if (slot) g.part[g.i(x + sg, y, z)] = P_.H_VENT;
    }
    for (let y = 0; y < HY; y++) for (let z = 0; z < HZ; z++) {                // small button + round ear plug
      const Y = y + 0.5 - YO, Z = z + 0.5, x = side(y, z, right); if (x < 0) continue;
      if ((Y - 26.4) * (Y - 26.4) + (Z - 12.3) * (Z - 12.3) <= 1.5 * 1.5) { g.part[g.i(x, y, z)] = P_.H_BOLT; putIfFree(x + sg, y, z, P_.H_BOLT); }
      const d = (Y - 10.7) * (Y - 10.7) + (Z - 6.9) * (Z - 6.9);
      if (d <= 2.7 * 2.7) { g.part[g.i(x, y, z)] = P_.H_POD; putIfFree(x + sg, y, z, d <= 1.1 * 1.1 ? P_.H_BOLT : P_.H_POD); }
    }
  }
  // chin intake: two dark slots on the front of the chin bar
  for (let x = 0; x < HX; x++) { const dx = x + 0.5 - HCX, a = Math.abs(dx); if (a < 4 || a > 10.8) continue; for (let z = 0; z < HZ; z++) { const Z = z + 0.5; if (Z < 9.4 || Z > 12.6) continue; const y = front(x, z); if (y >= 0) { g.part[g.i(x, y, z)] = P_.H_VENT; if (a > 4.6 && a < 10.2 && Z > 10 && Z < 12) { const y2 = y - 1; if (y2 >= 0 && g.has(x, y2, z) && g.part[g.i(x, y2, z)] !== P_.H_IN) g.part[g.i(x, y2, z)] = P_.H_VENT; } } } }
  // two slim top vents (raised ridges at the front of the crown)
  for (const sx of [-4.5, 4.5]) for (let y = 27 + YO; y <= 33 + YO; y++) { const x = Math.round(HCX + sx - 0.5), z = top(x, y); if (z >= 0) putIfFree(x, y, z + 1, P_.H_VENT); }
  // rear spoiler: thin curved plate that leaves the crown and sticks out beyond the back of the shell
  for (let y = 0; y <= 14 + YO; y++) { const yy = y - YO; if (yy > 14) break; for (let x = 0; x < HX; x++) { const dx = (x + 0.5 - HCX) / 11; if (Math.abs(dx) > 1) continue; const z = Math.floor(37.1 - 0.21 * (14 - yy) - 2.2 * dx * dx); if (z >= 0 && z < HZ) putIfFree(x, y, z, P_.H_SPOILER); } }
  const s = V.surface(g); return { g, s };
};
// template di serie: f(zona, x, y, z) → indice colore (0,1,2) oppure numero negativo (sfumatura fra colore 0 e 1). Le zone speciali seguono sempre lo stesso schema:
// battuta/cornice = colore 2, placche = 2, spoiler = 1, tappini = 2. x laterale (centro 17), y avanti (guscio da 5 a 49), z alto (0..38).
const SP = z => z === 45 || z === 47 || z === 49 ? 2 : z === 48 ? 1 : -1, cxl = x => Math.abs(x + 0.5 - HCX);
CG.HELMET_TEMPLATES = [
  { id: 'solid',   name: 'Solid',        f: z => SP(z) >= 0 ? SP(z) : 0 },
  { id: 'center',  name: 'Center stripe', f: (z, x) => SP(z) >= 0 ? SP(z) : cxl(x) < 2.1 ? 1 : 0 },
  { id: 'twin',    name: 'Twin stripes', f: (z, x) => SP(z) >= 0 ? SP(z) : (cxl(x) > 1.5 && cxl(x) < 3.6) ? 1 : 0 },
  { id: 'wave',    name: 'Side wave',    f: (z, x, y, zz) => SP(z) >= 0 ? SP(z) : (cxl(x) > 6 && Math.abs(zz - (13 + 0.42 * (y - 25 - YO) + 2 * Math.sin((y - YO) * 0.22))) < 2.6) ? 1 : 0 },
  { id: 'half',    name: 'Half & half',  f: (z, x) => SP(z) >= 0 ? SP(z) : x + 0.5 < HCX ? 1 : 0 },
  { id: 'cap',     name: 'Top cap',      f: (z, x, y, zz) => SP(z) >= 0 ? SP(z) : zz > 26.5 ? 1 : 0 },
  { id: 'chevron', name: 'Chevron',      f: (z, x, y, zz) => SP(z) >= 0 ? SP(z) : Math.abs(cxl(x) * 0.9 - (y - YO - 22) * 0.8 - (zz - 20) * 0.25 + 6) < 2.0 ? 1 : 0 },
  { id: 'arrow',   name: 'Arrow',        f: (z, x, y, zz) => SP(z) >= 0 ? SP(z) : (zz > 20 && zz < 31 && Math.abs(zz - 25.5) < 5.2 - Math.max(0, (22 - (y - YO))) * 0.42 && (y - YO) > 5 && cxl(x) > 1.6) ? 1 : 0 },
  { id: 'checker', name: 'Checker band', f: (z, x, y, zz) => SP(z) >= 0 ? SP(z) : (zz > 11 && zz < 17.6 && (((x >> 1) + (y >> 1)) & 1)) ? 1 : 0 },
  { id: 'diag',    name: 'Diagonal',     f: (z, x, y, zz) => SP(z) >= 0 ? SP(z) : (zz - 20) + (y - YO - 25) * 0.7 > 0 ? 1 : 0 },
  { id: 'dots',    name: 'Dots',         f: (z, x, y, zz) => SP(z) >= 0 ? SP(z) : ((x % 5 === 2 && zz % 5 === 2) || (y % 5 === 2 && zz % 5 === 0 && x % 2 === 0)) ? 1 : 0 },
  { id: 'hoops',   name: 'Hoops',        f: (z, x, y, zz) => SP(z) >= 0 ? SP(z) : (zz > 4 && (zz % 8 < 3)) ? 1 : 0 },
  { id: 'wing',    name: 'Wing sweep',   f: (z, x, y, zz) => SP(z) >= 0 ? SP(z) : (cxl(x) > 7 && zz > 9 + (y - YO) * 0.3 && zz < 14 + (y - YO) * 0.45) ? 1 : 0 },
  { id: 'fade',    name: 'Fade',         f: (z, x, y, zz) => SP(z) >= 0 ? SP(z) : -clamp((zz - 4) / 30, 0, 1) }
];
CG.helmetBase = function (tpl, cols, z, x, y, zz, out) {
  if (z === P.H_VENT) { out[0] = 22; out[1] = 24; out[2] = 28; return out; }                     // fessure e prese: nere
  if (z === P.H_BOLT) { out[0] = 168; out[1] = 174; out[2] = 184; return out; }                  // bulloni e perni: metallo
  const T = CG.HELMET_TEMPLATES.find(t => t.id === tpl) || CG.HELMET_TEMPLATES[0], r = T.f(z, x, y, zz), C = cols.map(V.hex2rgb);
  let c; if (r < 0) c = V.mix(C[0], C[1], clamp(-r, 0, 1)); else c = C[r] || C[0];
  out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; return out;
};

/* ------------------------------ atlanti: configurazioni della rete 2D ------------------------------ */
CG.helmetAtlasCfg = function (s) {
  const b = s.box, W = b.x1 - b.x0, D = b.y1 - b.y0, H = b.z1 - b.z0;
  return { prio: [2, 3, 0, 1, 4, 5], layout: { 0: [0, D], 2: [D, D], 1: [D + W, D], 3: [D + W + D, D], 4: [D, 0], 5: [D, D + H] }, mirror: 'x', include: i => CG.HELMET_PARTS.includes(s.P[i]) };
};
CG.suitAtlasCfg = function (s) {
  let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, z0 = 1e9, z1 = -1;
  for (let i = 0; i < s.n; i++) if (CG.isSuit(s.P[i])) { x0 = Math.min(x0, s.X[i]); x1 = Math.max(x1, s.X[i]); y0 = Math.min(y0, s.Y[i]); y1 = Math.max(y1, s.Y[i]); z0 = Math.min(z0, s.Z[i]); z1 = Math.max(z1, s.Z[i]); }
  const box = { x0, y0, z0, x1: x1 + 1, y1: y1 + 1, z1: z1 + 1 }, W = box.x1 - box.x0, D = box.y1 - box.y0;
  return { prio: [2, 3, 0, 1, 4, 5], box, layout: { 2: [0, 0], 3: [W, 0], 0: [2 * W, 0], 1: [2 * W + D, 0], 4: [2 * W + 2 * D, 0], 5: [2 * W + 2 * D, D] }, dims: { 4: [W, D], 5: [W, D] }, mirror: 'x', include: i => CG.isSuit(s.P[i]), labels: { 2: 'FRONT', 3: 'BACK', 0: 'RIGHT', 1: 'LEFT', 4: 'TOP', 5: 'BOTTOM' } };
};
CG.helmetLabels = { 2: 'FRONT', 3: 'BACK', 0: 'RIGHT', 1: 'LEFT', 4: 'TOP', 5: 'CHIN' };
})();
