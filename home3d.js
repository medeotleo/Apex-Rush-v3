/* =====================================================================
   Home3D — selezione dell'auto a GIOSTRA 3D, fatta di blocchetti (voxel).

   Le auto sono disposte su una pista circolare immaginaria. Ne vedi al massimo
   tre: quella scelta al centro, in primo piano e un po' più vicina alla camera
   (gira a 360 gradi su sé stessa e fluttua), una a sinistra e una a destra,
   leggermente più indietro. Con uno swipe (o toccando le zone a sinistra, le
   frecce, la croce del joypad) la giostra ruota: le auto percorrono l'arco del
   cerchio, cambiano scala e profondità, e quella che arriva davanti diventa la
   scelta. Non serve toccare le auto laterali.

   Come nasce ogni auto: tutte le scuderie condividono la STESSA FORMA 3D, ricavata dalle viste della SF-26 (sagoma dall'alto in assets/cars/mistral_sf26.png,
   ridotta a una griglia di 110 x 41 celle; ogni cella diventa una colonna di cubetti con altezze per ruote, ali, muso, halo, cofano...). I colori NON sono
   quelli della sagoma: ogni scuderia ha la sua livrea in due immagini, assets/cars/<key>_3d.png (vista dall'alto) e <key>_side.png (i due fianchi).
   Vale anche per la Ferrari (mistral_3d.png e mistral_side.png). Senza queste immagini la livrea è generata da codice con i colori di teams.js (body, accent, helmet, pattern).
   Usa three.js (three.min.js). Se il 3D non parte, mostra l'immagine piatta.
   Campi facoltativi di una scuderia (teams.js): show = livrea vista dall'alto sulla forma SF-26 (è anche l'immagine del ripiego senza 3D); side3d = fianchi; prof = 'classic' per usare la vecchia forma generica
   ricavata dalla sua immagine dall'alto (assets/cars/<key>.png) invece della forma SF-26;
   spin = 'always' per farla girare sempre a 360 gradi (anche quando non è la scelta).

   API (usata da game.js):
     Home3D.init({canvas, flat, surface, onTarget, onNear, onSettled})
     Home3D.show(teams, index)   mostra la giostra con l'auto 'index' al centro
     Home3D.step(+1 | -1)        sposta la scelta di una posizione (animato)
     Home3D.hide()               ferma l'animazione (conferma una scelta a metà)
     Home3D.dragged              true se l'ultimo tocco era uno swipe (non un tap)
   ===================================================================== */
(() => {
'use strict';

const GW = 110, GH = 41, CY = 20;          // griglia: 110 celle di lunghezza, 41 di larghezza

/* geometria della giostra (unità del modello: l'auto è lunga ~110) */
const RING = 205;                          // raggio del cerchio su cui girano le auto
const DELTA = 0.69;                        // angolo tra due auto vicine (rad, ~31°)
const ZF = 30;                             // tutta la giostra è spostata verso la camera (l'auto scelta sta sul punto più vicino del cerchio)
const S_MID = 1.12, S_SIDE = 0.86;         // scala dell'auto scelta e delle laterali (oltre alla prospettiva): la scelta è il punto focale
const FADE0 = 1.0, FADE1 = 1.42;           // oltre 1 posto di distanza l'auto sfuma e rimpicciolisce; a 1,42 sparisce (così sono al massimo 3)
const SPIN = 0.85;                         // giri dell'auto scelta: un giro completo ogni ~7,4 secondi
const SMOOTH = 0.26;                       // tempo di assestamento della giostra (s)

let canvas = null, flat = null, surface = null, cb = {};
let renderer = null, scene = null, camera = null, ro = null;
let running = false, raf = 0, last = 0, T = 0, mode = 'none';   // none | gl | flat
let teams = [], N = 0, slots = [], token = 0;
let pos = 0, vel = 0, target = 0, dragging = false, nearIdx = -1, tgtIdx = -1, settled = true, dragged = false, fade = 0;
let queue = [], building = false;

/* ----------------- forma 3D: altezze delle colonne (celle della griglia) ----------------- */
// Restituisce [z0, z1): da che altezza a che altezza (in cubetti) è piena la colonna in (x, y).
function colRange(x, y) {
  const w = Math.abs(y - CY), cx = x + 0.5;
  const ball = (c, R, dx) => Math.sqrt(Math.max(0, R * R - dx * dx));

  // ruote: cilindri visti di lato (tonde), diametro ~ 15 cubetti
  const wheel = (c, R) => { const s = ball(c, R, cx - c); return [Math.floor(R - s), Math.ceil(R + s)]; };
  if (x >= 11 && x < 27 && (y < 8 || y > 32)) return wheel(19, 7.8);          // posteriori
  if (x >= 78 && x < 93 && (y < 11 || y > 29)) return wheel(85.5, 7.4);       // anteriori

  // ala posteriore: piani alti, montanti centrali e paratie laterali
  if (x < 11) {
    if (w > 10.5) return [0, 18];
    if (w < 2.6) return [3, 17];
    return [14, 17];
  }
  // zona tra le ruote posteriori: cambio e sospensioni
  if (x < 27) return w < 5 ? [2, 11] : [2, 8];

  // ala anteriore: bassa, con le paratie
  if (x >= 94) return w > 15 ? [0, 8] : [0, 3];

  // muso e sospensioni anteriori
  if (x >= 69) {
    if (w < 4.5) return [2, Math.round(7 - 2.5 * (x - 69) / 25)];
    return [4, 7];                                                            // braccetti verso le ruote
  }

  // scocca: pance laterali che si abbassano verso i bordi
  const sidepod = 9 - Math.round(3 * Math.pow(Math.min(w, 14) / 14, 2));
  if (w < 2.7 && x >= 44.5 && x < 51.5) {                                     // casco del pilota (tondo)
    const t = Math.sqrt(Math.max(0, 1 - Math.pow((cx - 48) / 3.5, 2)));
    return [1, 10 + Math.round(6 * t)];
  }
  if (w < 3.6 && x >= 52 && x < 66) return [1, 15];                           // presa d'aria sopra il pilota
  if (w < 4.2 && x >= 27 && x < 69) return [1, 12];                           // dorsale
  if (w < 5.2 && x >= 30 && x < 56) return [1, 9];                            // abitacolo
  return [1, sidepod];
}

/* ----------------- profilo "sf26": la Ferrari, ricavata dalle viste di riferimento ----------------- */
// Forma e colori vengono dalla vista dall'alto (assets/cars/mistral_sf26.png, 220 x 82 px: nessun dettaglio leggibile, solo colori); le altezze (cofano motore alto
// e stretto, muso basso e lungo, halo, ala posteriore piccola e alta) dalla vista laterale. Le posizioni sono in celle della griglia 110 x 41; 'dark' = pixel scuro
// (halo, braccetti delle sospensioni), che si distingue dal rosso e dal bianco della scocca.
const lerp = (a, b, t) => a + (b - a) * t;
const ramp = (x, x0, x1, v0, v1) => x <= x0 ? v0 : x >= x1 ? v1 : lerp(v0, v1, (x - x0) / (x1 - x0));
const wheelSF = (x, y) => { const c = x + 0.5; return (c >= 7.9 && c < 22.9 && (y < 9.7 || y > 31.3)) || (c >= 79 && c < 93.6 && (y < 8.3 || y > 32.7)); };
function colRangeSF(x, y, dark) {
  const w = Math.abs(y - CY), cx = x + 0.5;
  const wheel = (c, R) => { const s = Math.sqrt(Math.max(0, R * R - (cx - c) * (cx - c))); return [Math.floor(R - s), Math.ceil(R + s)]; };
  if (cx >= 7.9 && cx < 22.9 && (y < 9.7 || y > 31.3)) return wheel(15.4, 7.5);        // ruote posteriori
  if (cx >= 79 && cx < 93.6 && (y < 8.3 || y > 32.7)) return wheel(86.3, 7.3);         // ruote anteriori (più strette)
  if (x < 11) {                                                                          // ala posteriore: piccola e alta
    if (w > 11.5) return [7, 20];
    if (w < 2.3) return [4, 17];
    return [14, 20];
  }
  if (x < 27) {                                                                          // dietro le pance: cambio che sale verso il cofano motore, canali bassi
    if (w < 2.8) return [3, Math.round(ramp(cx, 11, 26, 14, 19))];
    return [2, Math.round(ramp(cx, 11, 27, 6, 11.5))];
  }
  if (x >= 94) {                                                                         // ala anteriore bassa e punta del muso
    if (w < 2.4) return [1, Math.round(ramp(cx, 94, 109, 11, 5))];
    return w > 16.2 ? [0, 8] : [0, 3];
  }
  if (x >= 66) {                                                                         // muso lungo e basso, braccetti delle sospensioni
    const nw = 2.4 + (94 - x) * 0.11;
    if (w < nw && !dark) return [2, Math.round(ramp(cx, 66, 94, 16, 11))];
    return [4, 7];
  }
  if (x >= 47) {                                                                         // abitacolo, casco e halo
    if (w < 2.6 && x >= 52 && x < 62) return [1, 15];
    if (dark && w > 4.2 && w < 9.5) return [9, 18];                                      // halo: anello scuro sopra le spalle dell'abitacolo
    if (w < 5.6) return [1, Math.round(ramp(cx, 62, 66, 10, 16))];
    return [1, Math.round(13 - 4 * Math.pow(Math.min(w, 16) / 16, 2))];
  }
  if (w < 2.8 && x >= 43) return [1, 22];                                                // telecamera sul cofano (giallo-verde)
  const ridge = x >= 36 ? 4.6 : 2.8;                                                     // cofano motore: spina alta, più larga dietro l'abitacolo
  if (w < ridge) return [1, Math.round(ramp(cx, 27, 33, 18.5, 21.5)) - (w > 2.8 ? 2 : 0)];
  return [1, Math.round(ramp(cx, 27, 47, 9.5, 13) - 5 * Math.pow(Math.min(w, 16) / 16, 2))];   // pance: più alte verso l'abitacolo, basse ai bordi
}

/* ----------------- livrea generata: stessa forma per tutte, colori di ogni scuderia ----------------- */
// Tutte le auto della giostra usano la forma (sagoma + altezze) ricavata dalle viste della SF-26, ma NON i suoi colori: la livrea di ogni scuderia è
// disegnata qui per zone (muso, pance, cofano, ali) con i colori di teams.js: body = colore principale, accent = secondario, helmet = casco, pattern = disegno.
const FORM_URL = 'assets/cars/mistral_sf26.png';          // la sagoma di riferimento (qui conta solo la forma: anche la Ferrari ora ha la sua livrea in mistral_3d.png)
const TYRE = [0.1, 0.1, 0.11];
const hex = c => { c = String(c || '#888888').replace('#', ''); if (c.length === 3) c = c.replace(/./g, '$&$&'); const n = parseInt(c, 16) || 0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
function paletteOf(t) {
  const m = hex(t.body), a = hex(t.accent || t.body), lm = 0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2];
  return { m, a, h: hex(t.helmet || t.accent), d: lm < 0.28 ? [0.035, 0.037, 0.045] : [0.09, 0.095, 0.11], pat: t.pattern || '' };
}
function paint(x, y, dark, P) {
  const w = Math.abs(y - CY), pt = P.pat;
  if (x < 11) return w > 11.5 ? P.a : w < 2.3 ? P.d : pt === 'wing' ? P.a : P.m;                       // ala posteriore: paratie in accent
  if (x >= 94) return w < 2.4 ? P.m : w > 16.2 ? P.a : (pt === 'nose' || pt === 'wing') ? P.a : P.d;    // ala anteriore: punta nel colore, flap in carbonio
  if (x >= 66) return dark ? P.d : pt === 'nose' && x >= 82 ? P.a : P.m;                                  // muso (i braccetti delle sospensioni sono scuri)
  if (x < 27) return dark || w < 2.8 ? P.d : P.m;                                                          // cambio e canali dietro le pance: carbonio
  if ((dark && x >= 47 && w > 4.2 && w < 9.5) || w >= 17) return P.d;                                      // halo e bordo del fondo: carbonio
  if (x >= 52 && x < 62 && w < 2.6) return P.h;                                                            // casco
  if (x >= 43 && x < 47 && w < 2.8) return P.a;                                                            // presa d'aria sopra il pilota
  // cofano motore e pance: disegni
  if (pt === 'stripe' && w < 1.7) return P.a;
  if (pt === 'stripe2' && w >= 2 && w < 3.6) return P.a;
  if (pt === 'sides' && w >= 10) return P.a;
  if (pt === 'bands' && ((x >= 33 && x < 38) || (x >= 55 && x < 60))) return P.a;
  if (pt === 'split' && x < 47 && w >= 4.6) return P.a;
  if (pt === 'checker' && w < 4.6 && x < 47 && (((x >> 1) + (y >> 1)) & 1)) return P.a;
  if (pt === 'chevron' && Math.abs(w - 0.45 * (62 - x)) < 1.7) return P.a;
  if (pt === 'chevron2' && (Math.abs(w - 0.45 * (62 - x)) < 1.3 || Math.abs(w - 0.45 * (50 - x)) < 1.3)) return P.a;
  return P.m;
}

/* ----------------- pixel dell'auto ----------------- */
function toPixels(src) {
  const c = document.createElement('canvas'); c.width = GW; c.height = GH;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, GW, GH);
  return g.getImageData(0, 0, GW, GH).data;
}
let formP = null;                                          // la sagoma di riferimento si carica una volta sola
function formPixels() {
  if (!formP) formP = (async () => {
    try { const r = await fetch(FORM_URL); if (!r.ok) return null; return toPixels(await createImageBitmap(await r.blob())); } catch (e) { return null; }
  })();
  return formP.then(p => { if (!p) formP = null; return p; });
}
// livrea vista dall'alto (ridotta alla griglia) e fianchi (110 x 48 pixel esatti: 24 righe fianco destro, 24 sinistro, la riga in alto è la più alta)
async function loadSkin(url) {
  try { const r = await fetch(url); if (!r.ok) return null; return toPixels(await createImageBitmap(await r.blob())); } catch (e) { return null; }
}
async function loadSides(url) {
  try {
    const r = await fetch(url); if (!r.ok) return null;
    const bmp = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    if (bmp.width !== GW || bmp.height !== 48) return null;
    const c = document.createElement('canvas'); c.width = GW; c.height = 48;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(bmp, 0, 0);
    return g.getImageData(0, 0, GW, 48).data;
  } catch (e) { return null; }
}
async function pixelsFor(team) {
  const urls = team.show ? [team.show] : team.img ? [team.img] : ['png', 'jpg', 'jpeg', 'webp'].map(e => 'assets/cars/' + team.key + '.' + e);
  for (const u of urls) {                                  // fetch + bitmap: il canvas non risulta "contaminato"
    try {
      const r = await fetch(u); if (!r.ok) continue;
      return toPixels(await createImageBitmap(await r.blob()));
    } catch (e) { /* prova il prossimo formato */ }
  }
  try { if (team.sprImg && team.sprImg.naturalWidth) return toPixels(team.sprImg); } catch (e) { /* ripiego */ }
  return null;
}

/* ----------------- costruzione del modello ----------------- */
// px = immagine dall'alto dell'auto (colori), form = sagoma di riferimento (forma), pal = livrea generata (null = colori presi da px),
// sides = fianchi della livrea (facoltativi). Nei fianchi: alfa pieno = colora il cubetto più esterno; alfa a metà = solo se non è anche la cima della colonna.
function buildModel(px, form, pal, sides) {
  const H = 24, occ = new Uint8Array(GW * GH * H), col = new Float32Array(GW * GH * 3), top = new Int16Array(GW * GH);
  const at = (x, y, z) => (z * GH + y) * GW + x;
  const src = form || px;                                                    // la forma viene dalla sagoma (se c'è), altrimenti dall'immagine dell'auto
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const o = (y * GW + x) * 4;
    if (src[o + 3] < 110) continue;
    const lum = 0.299 * src[o] + 0.587 * src[o + 1] + 0.114 * src[o + 2];     // 'dark' = pixel scuro della sagoma: halo, braccetti, fondo
    const [z0, z1] = form ? colRangeSF(x, y, lum < 70) : colRange(x, y);
    const i = y * GW + x;
    if (pal) {                                                               // livrea generata con i colori della scuderia
      const c = wheelSF(x, y) ? TYRE : paint(x, y, lum < 70, pal);
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    } else { const s = px || src; col[i * 3] = s[o] / 255; col[i * 3 + 1] = s[o + 1] / 255; col[i * 3 + 2] = s[o + 2] / 255; }
    top[i] = z1;
    if (form && !pal && wheelSF(x, y)) {                                     // gomme: gomma scura (le righe gialle della spalla, mediate sui cubetti, la farebbero sembrare oliva)
      const k = 0.62; col[i * 3] = col[i * 3] * (1 - k) + 0.1 * k; col[i * 3 + 1] = col[i * 3 + 1] * (1 - k) + 0.1 * k; col[i * 3 + 2] = col[i * 3 + 2] * (1 - k) + 0.11 * k;
    }
    for (let z = Math.max(0, z0); z < Math.min(H, z1); z++) occ[at(x, y, z)] = 1;
  }
  const filled = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < GW && y < GH && z < H && occ[at(x, y, z)] === 1;
  const items = [];
  for (let z = 0; z < H; z++) for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (!occ[at(x, y, z)]) continue;
    // tieni solo i cubetti che si vedono da fuori
    if (filled(x - 1, y, z) && filled(x + 1, y, z) && filled(x, y - 1, z) && filled(x, y + 1, z) && filled(x, y, z - 1) && filled(x, y, z + 1)) continue;
    items.push(x, y, z);
  }
  const n = items.length / 3;
  // colore del fianco per il cubetto più esterno a destra (y massima) o a sinistra (y minima); null = vale il colore visto dall'alto
  const flank = (x, y, z, isTop) => {
    let right = true, left = true;
    for (let k = y + 1; k < GH && right; k++) if (occ[at(x, k, z)]) right = false;
    for (let k = y - 1; k >= 0 && left; k--) if (occ[at(x, k, z)]) left = false;
    if (!right && !left) return null;
    const o = (((right ? 0 : H) + H - 1 - z) * GW + x) * 4, a = sides[o + 3];
    return a >= 250 || (a >= 100 && !isTop) ? o : null;
  };
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const m = new THREE.InstancedMesh(geo, mat, n);
  const dummy = new THREE.Object3D(), c = new THREE.Color();
  for (let k = 0; k < n; k++) {
    const x = items[k * 3], y = items[k * 3 + 1], z = items[k * 3 + 2], i = y * GW + x;
    dummy.position.set(x - GW / 2 + 0.5, z + 0.5, y - GH / 2 + 0.5);
    dummy.updateMatrix(); m.setMatrixAt(k, dummy.matrix);
    // più scuro in basso, colore pieno in alto: dà volume ai fianchi dei blocchi
    const f = 0.74 + 0.26 * Math.min(1, (z + 1) / Math.max(1, top[i]));
    const o = sides ? flank(x, y, z, z === top[i] - 1) : null;
    if (o === null) c.setRGB(Math.min(1, col[i * 3] * f), Math.min(1, col[i * 3 + 1] * f), Math.min(1, col[i * 3 + 2] * f));
    else c.setRGB(sides[o] / 255 * f, sides[o + 1] / 255 * f, sides[o + 2] / 255 * f);
    m.setColorAt(k, c);
  }
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  return m;
}

// auto a cubetti (CarGen): una sola mesh con le sole FACCE ESPOSTE di ogni cubetto di superficie (ordine fisso, un colore ciascuno: cv.data RGBA). L'auto resta lunga ~110 unità.
// Molto più leggera di un cubo per cubetto: il modello ha ~100 mila cubetti e ne servono 3-5 auto contemporaneamente.
const FACE = [[1, 0, 0, [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], [-1, 0, 0, [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]], [0, 1, 0, [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]]],
  [0, -1, 0, [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]], [0, 0, 1, [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [0, 0, -1, [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]]]];
function buildVox(cv) {
  const m = CarGen.build(), s = m.s, n = s.n, sc = GW / m.D; let nf = 0;
  for (let i = 0; i < n; i++) { let e = s.E[i]; while (e) { nf += e & 1; e >>= 1; } }
  const pos = new Float32Array(nf * 12), nor = new Float32Array(nf * 12), col = new Float32Array(nf * 12), idx = new Uint32Array(nf * 6); let f = 0;
  for (let i = 0; i < n; i++) {
    const e = s.E[i]; if (!e) continue;
    // cubetto (X lato, Y lunghezza, Z altezza) → mondo (x = lunghezza, y = altezza, z = lato): come nel vecchio buildVox
    const cx = (s.Y[i] - m.D / 2) * sc, cy = s.Z[i] * sc, cz = (s.X[i] - m.W / 2) * sc, r = cv.data[i * 4] / 255, g = cv.data[i * 4 + 1] / 255, b = cv.data[i * 4 + 2] / 255;
    for (let k = 0; k < 6; k++) {
      if (!(e & (1 << k))) continue;
      const F = FACE[k]; // F: normale (in x, y, z della griglia) e i 4 vertici
      for (let q = 0; q < 4; q++) {
        const v = F[3][q], o = f * 12 + q * 3;
        pos[o] = cx + v[1] * sc; pos[o + 1] = cy + v[2] * sc; pos[o + 2] = cz + v[0] * sc;     // (griglia x,y,z) = (lato, lunghezza, altezza)
        nor[o] = F[1]; nor[o + 1] = F[2]; nor[o + 2] = F[0];
        col[o] = r; col[o + 1] = g; col[o + 2] = b;
      }
      const t = f * 4; idx.set([t, t + 1, t + 2, t, t + 2, t + 3], f * 6); f++;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide }));
}

/* ----------------- scena ----------------- */
function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  r.addColorStop(0, 'rgba(0,0,0,0.85)'); r.addColorStop(0.55, 'rgba(0,0,0,0.38)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/* ----------------- scena ----------------- */
function initGL() {
  if (typeof THREE === 'undefined') return false;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (e) { return false; }
  renderer.setClearColor(0x000000, 0);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(28, 2, 10, 3000);
  scene.add(new THREE.AmbientLight(0xffffff, 0.62));
  const key = new THREE.DirectionalLight(0xffffff, 0.78); key.position.set(-70, 150, 110); scene.add(key);
  const rim = new THREE.DirectionalLight(0xff8a8a, 0.28); rim.position.set(90, 40, -120); scene.add(rim);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); useFlat(); });
  ro = new ResizeObserver(fit); ro.observe(canvas);
  return true;
}
function fit() {
  if (mode !== 'gl' || !renderer) return;
  const w = Math.max(2, canvas.clientWidth), h = Math.max(2, canvas.clientHeight), dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // la camera deve inquadrare le tre auto: ampiezza = posto laterale + mezza auto (anche mentre gira), altezza = profondità della giostra
  const fov = camera.fov * Math.PI / 180, elev = 24 * Math.PI / 180;
  const side = RING * Math.sin(DELTA), halfW = side + 52;
  const zBack = ZF + RING * (Math.cos(DELTA) - 1) - 50, zFront = ZF + 64;               // dove arrivano gli ingombri dietro e davanti
  const needW = 2 * halfW, needH = (zFront - zBack) * Math.sin(elev) + 34 + 22;
  const dH = (needH / 0.92) / (2 * Math.tan(fov / 2)), dW = (needW / 0.96) / (2 * Math.tan(fov / 2) * camera.aspect);
  const d = Math.max(dH, dW), zc = (zFront + zBack) / 2;
  camera.position.set(0, Math.sin(elev) * d + 6, zc + Math.cos(elev) * d);
  camera.lookAt(0, 6, zc);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}

/* ----------------- le auto della giostra ----------------- */
const flatSrc = team => team ? (team.show || team.img || ('assets/cars/' + team.key + '.png')) : '';
function useFlat() {
  mode = 'flat';
  if (canvas) canvas.style.display = 'none';
  if (flat) { flat.style.display = 'block'; const u = flatSrc(teams[mod(Math.round(target))]); if (u && flat.getAttribute('src') !== u) flat.src = u; }
}
const mod = i => ((i % N) + N) % N;
const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const wrapPi = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

function makeSlots() {
  disposeSlots();
  slots = teams.map(t => ({ team: t, mesh: null, shadow: null, own: 0, state: 0 }));   // state: 0 da fare · 1 in costruzione · 2 pronta · 3 senza modello
}
function disposeSlots() {
  token++; queue = [];
  slots.forEach(s => {
    if (s.mesh) { scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); s.mesh.dispose && s.mesh.dispose(); }
    if (s.shadow) { scene.remove(s.shadow); s.shadow.material.dispose(); }
  });
  slots = [];
}
let shadowMap = null;
function makeShadow() {
  shadowMap = shadowMap || shadowTexture();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }));
  m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; m.position.y = 0.2; m.visible = false;
  return m;
}
// costruisce le auto vicine alla scelta, una alla volta (la scelta per prima), per non bloccare lo schermo
function want() {
  if (!N || mode !== 'gl') return;
  const c = Math.round(target);
  [0, 1, -1, 2, -2].forEach(d => { const s = slots[mod(c + d)]; if (s && s.state === 0 && !queue.includes(s)) queue.push(s); });
  pump();
}
async function pump() {
  if (building) return; building = true;
  const my = token;
  while (queue.length && my === token) {
    const s = queue.shift(); if (s.state !== 0) continue;
    s.state = 1;
    const cvx = window.CarGen && CarGen.build() ? (s.team.cVox || CarGen.teamVox(s.team)) : null;   // personalizzata (CUSTOM) oppure livrea di serie coi colori della scuderia
    if (cvx) {                                                                // modello 3D F1 2026 a cubetti (carmodel.js): stessa forma per tutte le scuderie
      s.mesh = buildVox(cvx); s.mesh.visible = false; s.mesh.frustumCulled = false; s.mesh.material.transparent = true; scene.add(s.mesh);
      s.shadow = makeShadow(); scene.add(s.shadow);
      s.state = 2; if (s.dirty) { s.dirty = false; refresh(s.team); }
      await new Promise(r => setTimeout(r, 0)); continue;
    }
    // forma: la sagoma della SF-26 per tutte le scuderie (prof: 'classic' = forma generica dell'immagine dell'auto)
    // colori: le immagini della livrea (show + side3d); se mancano, livrea generata coi colori di teams.js
    let px = null, form = null, pal = null, skin = null, sides = null;
    try { if (s.team.prof !== 'classic') form = await formPixels(); } catch (e) { /* sagoma non disponibile */ }
    if (my !== token) break;
    if (form && s.team.cTop) { skin = s.team.cTop; sides = s.team.cSides; }
    else if (form) {
      if (s.team.show) skin = s.team.show === FORM_URL ? form : await loadSkin(s.team.show);
      if (skin && s.team.side3d) sides = await loadSides(s.team.side3d);
      if (my !== token) break;
      if (!skin) pal = paletteOf(s.team);
    }
    else {
      try { px = await pixelsFor(s.team); } catch (e) { /* senza immagine */ }
      if (my !== token) break;
      if (!px) { s.state = 3; continue; }
    }
    s.mesh = buildModel(form ? skin : px, form, pal, sides); s.mesh.visible = false; s.mesh.frustumCulled = false; s.mesh.material.transparent = true; scene.add(s.mesh);
    s.shadow = makeShadow(); scene.add(s.shadow);
    s.state = 2; if (s.dirty) { s.dirty = false; refresh(s.team); }
    await new Promise(r => setTimeout(r, 0));                // respira tra un modello e l'altro
  }
  building = false;
  if (queue.length && my === token) pump();
}

/* ----------------- ciclo ----------------- */
function loop(ts) {
  if (!running) return;
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; T += dt;
  if (mode !== 'gl') return;

  if (!dragging) {                                             // molla smorzata: la giostra si assesta senza rimbalzi
    const w = 2 / SMOOTH, x = w * dt, ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const ch = pos - target, tmp = (vel + w * ch) * dt;
    vel = (vel - w * tmp) * ex; pos = target + (ch + tmp) * ex;
    if (Math.abs(pos - target) < 0.0015 && Math.abs(vel) < 0.02) { pos = target; vel = 0; }
  }
  notify();

  const spinning = settled && !dragging;
  for (let k = 0; k < N; k++) {
    const s = slots[k]; if (!s.mesh) continue;
    let o = mod(k - pos); if (o > N / 2) o -= N;               // posto rispetto al centro: 0 = davanti, ±1 = a lato
    const ao = Math.abs(o);
    if (ao >= FADE1) { s.mesh.visible = false; s.shadow.visible = false; s.own = 0; continue; }
    const always = s.team.spin === 'always';                   // la Ferrari non smette mai di girare, anche di lato e durante gli swipe
    if (ao >= 1 && !always) s.own = 0;                         // arriva dal retro con l'orientamento "di marcia"
    const phi = o * DELTA;
    const x = RING * Math.sin(phi), z = ZF + RING * (Math.cos(phi) - 1);
    const f = smooth((ao - FADE0) / (FADE1 - FADE0));          // 0 = piena, 1 = sparita
    const sc = (S_MID + (S_SIDE - S_MID) * smooth(ao)) * (1 - 0.6 * f);
    if (always || (spinning && ao < 0.02)) s.own += dt * SPIN; // l'auto scelta e ferma gira su se stessa (la Ferrari sempre)
    const wSpin = always ? 1 : smooth(1 - ao);                 // la rotazione propria si scioglie mentre l'auto lascia il centro
    const yaw = phi + wSpin * wrapPi(s.own);                   // di base l'auto guarda lungo il cerchio (tangente)
    const bob = Math.sin(T * 2.1 + k * 1.7);
    const m = s.mesh;
    m.visible = true; m.position.set(x, 11 + bob * 2.6, z); m.rotation.y = yaw; m.scale.setScalar(sc);
    const op = (1 - f) * (1 - f), mat = m.material;
    mat.opacity = op; mat.depthWrite = op >= 0.999;
    const sh = s.shadow, bs = (1 - bob * 0.05) * sc;
    sh.visible = true; sh.position.x = x; sh.position.z = z; sh.rotation.y = yaw; sh.scale.set(112 * bs, 50 * bs, 1);
    sh.material.opacity = (0.9 - bob * 0.08) * op;
  }
  if (fade < 1) { fade = Math.min(1, fade + dt * 3); canvas.style.opacity = fade; }
  renderer.render(scene, camera);
}

/* ----------------- stato e notifiche verso game.js ----------------- */
function notify() {
  if (!N) return;
  const near = mod(Math.round(pos));
  if (near !== nearIdx) { nearIdx = near; cb.onNear && cb.onNear(near); }
  const st = !dragging && pos === target;
  if (st !== settled) { settled = st; cb.onSettled && cb.onSettled(st); }
  if (st) want();
}
function setTarget(t) {
  target = t; const i = mod(Math.round(t));
  if (i !== tgtIdx) { tgtIdx = i; cb.onTarget && cb.onTarget(i); }
  want();
}

/* ----------------- swipe ----------------- */
let down = false, sx = 0, sy = 0, spos = 0, pid = -1, samples = [];
const pxPerSlot = () => Math.max(80, canvas.clientWidth * 0.3);
function onDown(e) {
  if (!running || mode !== 'gl' || (e.pointerType === 'mouse' && e.button !== 0)) return;
  down = true; dragged = false; pid = e.pointerId; sx = e.clientX; sy = e.clientY; spos = pos; samples = [];
}
function onMove(e) {
  if (!down || e.pointerId !== pid) return;
  const dx = e.clientX - sx, dy = e.clientY - sy;
  if (!dragging) {
    if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 0.8) return;       // un tap o uno scorrimento verticale non muove la giostra
    dragging = true; dragged = true; vel = 0; spos = pos; sx = e.clientX;
    try { surface.setPointerCapture(pid); } catch (_) { /* ok */ }
    notify();
    return;
  }
  pos = spos - (e.clientX - sx) / pxPerSlot();                                  // trascinando a destra le auto vanno a destra
  samples.push({ t: e.timeStamp, p: pos });
  while (samples.length > 2 && e.timeStamp - samples[0].t > 120) samples.shift();
}
function onUp(e) {
  if (!down || e.pointerId !== pid) return;
  down = false;
  if (!dragging) return;
  dragging = false;
  let v = 0;                                                                     // velocità del gesto (posti al secondo) per i colpi di polso
  if (samples.length > 1) { const a = samples[0], b = samples[samples.length - 1]; if (b.t > a.t) v = (b.p - a.p) / ((b.t - a.t) / 1000); }
  const base = Math.round(pos);
  setTarget(Math.max(base - 2, Math.min(base + 2, Math.round(pos + v * 0.18))));
  vel = Math.max(-6, Math.min(6, v)) * 0.25;                                     // la molla parte con la velocità del dito, senza strappi
}
function bindPointer() {
  if (!surface) return;
  surface.addEventListener('pointerdown', onDown);
  surface.addEventListener('pointermove', onMove);
  surface.addEventListener('pointerup', onUp);
  surface.addEventListener('pointercancel', onUp);
}

/* ----------------- API per game.js ----------------- */
function init(opts) {
  canvas = opts.canvas; flat = opts.flat || null; surface = opts.surface || null;
  cb = { onTarget: opts.onTarget, onNear: opts.onNear, onSettled: opts.onSettled };
  mode = initGL() ? 'gl' : 'flat';
  bindPointer();
  if (mode === 'flat') useFlat();
}
function show(list, index) {
  if (!canvas || !list || !list.length) return;
  const same = teams === list || (teams.length === list.length && teams.every((t, i) => t.key === list[i].key));
  if (!same) { teams = list.slice(); N = teams.length; if (mode === 'gl') makeSlots(); }
  const i = Math.max(0, Math.min(N - 1, index | 0));
  if (mod(Math.round(target)) !== i || !running) {            // all'apertura: l'auto scelta è già al centro, senza animazione
    pos = target = i; vel = 0; tgtIdx = i; nearIdx = -1; settled = false;
    cb.onTarget && cb.onTarget(i);
    slots.forEach(s => { s.own = 0; });
  }
  if (mode === 'flat') { useFlat(); cb.onNear && cb.onNear(i); cb.onSettled && cb.onSettled(true); return; }
  want();
  if (running) return;
  running = true; last = performance.now(); fit(); raf = requestAnimationFrame(loop);
}
function step(d) {
  if (!N) return;
  if (mode !== 'gl') {                                         // senza 3D: cambio immediato
    const i = mod(Math.round(target) + d); pos = target = i; setTarget(i); useFlat(); cb.onNear && cb.onNear(i); return;
  }
  setTarget(Math.round(target) + d);
}
function hide() {
  if (dragging) { dragging = false; down = false; setTarget(Math.round(pos)); }   // se esci a metà swipe, vale l'auto più vicina
  running = false; cancelAnimationFrame(raf);
}

// personalizzazione (sezione CUSTOM): l'auto di una scuderia può essere quella disegnata dal giocatore (team.cVox = { n, data RGBA per cubetto di superficie di CarGen.build() })
function refresh(team) {
  const s = slots.find(q => q.team === team); if (!s) return;
  if (s.state === 1) { s.dirty = true; return; }
  if (s.mesh) { scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); s.mesh.dispose && s.mesh.dispose(); }
  if (s.shadow) { scene.remove(s.shadow); s.shadow.material.dispose(); }
  s.mesh = s.shadow = null; s.state = 0; if (mode === 'gl') want();
}
const _lib = { GW, GH, colRangeSF, wheelSF, formPixels, loadSkin, loadSides, paletteOf, paint, FORM_URL, hex };
window.Home3D = { init, show, step, hide, refresh, _lib, get dragged() { return dragged; }, get mode() { return mode; },
  get debug() { return { slots, pos, target, settled, N, dragging }; } };
})();
