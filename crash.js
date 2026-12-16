/* =====================================================================
   crash.js — danni da urto per zone, auto "rotta" nel disegno, soglia di distruzione
   ---------------------------------------------------------------------
   Cosa fa
   • Ogni urto (muro o altra auto) viene assegnato a una di 8 zone dell'auto in base al punto toccato:
       F muso e ala · FR/FL angolo anteriore destro/sinistro (ruota, sospensione, estremità dell'ala) · R/L fiancata destra/sinistra ·
       RR/RL angolo posteriore · B coda (ala posteriore, cambio). "Sinistra" e "destra" sono quelle del pilota (y < 0 = sinistra).
   • Ogni zona accumula danno da 0 a 100: a 100 la zona è distrutta. Il danno di un urto è proporzionale all'ENERGIA,
     cioè al quadrato della velocità con cui l'auto va CONTRO l'ostacolo (la componente perpendicolare al muro, non la velocità
     totale: una strisciata a 300 km/h lungo il muro è molto meno grave di una testata a 100).
   • Sopra la soglia l'auto è distrutta e fuori gara: il ritiro e l'uscita dalla pista li gestisce game.js (startWreck).
   • Sotto la soglia i danni restano e si vedono: pezzi mancanti, carbonio strappato, strisciate, ruote saltate (solo se distrutta);
     le zone rovinate tolgono un po' di velocità massima e di sterzo e fanno tirare l'auto dal lato danneggiato (Crash.mult).
     L'ala anteriore usa il sistema già presente (sys.js, aero): si ripara ai box.

   Da dove vengono i numeri (ricerca sugli incidenti di F1)
   • Prove d'urto FIA sulla scocca di sopravvivenza (la parte più resistente): frontale 15 m/s = 54 km/h, posteriore 11 m/s = 40 km/h,
     laterale 10 m/s = 36 km/h. Le strutture deformabili devono assorbire proprio questi urti: oltre, si rompono e vanno sostituite.
   • Grosjean, Bahrain 2020: 192 km/h con un angolo di circa 22° → componente contro il muro ≈ 192 · sin 22° ≈ 72 km/h; picco di 67 g,
     l'auto si è spezzata in due (la scocca ha tenuto). È la soglia usata qui: vDestroy = 72 km/h di velocità NORMALE.
   • Kubica, Canada 2007: ~290 km/h quasi di testa contro il muro, 75 g: auto distrutta (anche qui ben oltre i 72 km/h normali).
   • Un urto a 54 km/h (la prova frontale) fa quindi ≈ 56 di danno nella zona: pesante ma l'auto, se non è già rovinata, può ancora correre.
   Tutte le soglie sono in CFG (qui sotto): si cambiano lì.

   Sistema di riferimento delle auto: x = verso il muso, y = destra del pilota (come in game.js).
   ===================================================================== */
(function () {
'use strict';
const Crash = window.Crash = {};
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

Crash.L = 72; Crash.W = 27;               // lunghezza e larghezza dell'auto nelle coordinate degli sprite (ART_L)
Crash.S = 1;                              // rapporto tra unità di mondo e coordinate degli sprite (game.js: AS); serve per portare in mondo il punto d'urto

const CFG = Crash.CFG = {
  vDestroy: 72,        // km/h, velocità NORMALE d'urto che distrugge del tutto la zona colpita (≈ Grosjean 2020: 192 km/h a 22°)
  vMin: 12,            // km/h: sotto questa velocità contro l'ostacolo è solo una strisciata, nessun danno
  spill: 0.4,          // quota del danno che passa alle due zone vicine
  totalMax: 170,       // somma dei danni oltre la quale l'auto è inservibile anche se nessuna zona è arrivata a 100
  carCar: 0.5,         // urto tra due auto: ognuna assorbe metà della velocità relativa (a pari massa)
  carFixed: 0.8,       // urto contro un'auto ferma e ritirata (quasi un muro)
  winT: 0.25,          // s: lo stesso urto visto in più passi o da più punti di contatto conta una volta sola
  vmaxRear: 0.08, vmaxAll: 0.04, steerFront: 0.16, pull: 0.10   // effetti sulla guida con la zona al 100%
};

// zone in ordine "a giro" (vicine = indice ± 1). X,Y = posizione sul profilo (−1…1: x verso il muso, y verso destra)
const ZONES = Crash.ZONES = [
  { id: 'F', X: 1, Y: 0 }, { id: 'FR', X: 1, Y: 1 }, { id: 'R', X: 0, Y: 1 }, { id: 'RR', X: -1, Y: 1 },
  { id: 'B', X: -1, Y: 0 }, { id: 'RL', X: -1, Y: -1 }, { id: 'L', X: 0, Y: -1 }, { id: 'FL', X: 1, Y: -1 }
];
const CORNER_WHEEL = { 7: 0, 1: 1, 5: 2, 3: 3 };         // zona d'angolo → ruota (0 FL, 1 FR, 2 RL, 3 RR, come in pitfx.js)
const WHEEL_ZONE = [7, 1, 5, 3];
const WH_DEF = [{ x: 19.9, y: -10, w: 8.8, h: 5.6 }, { x: 19.9, y: 10, w: 8.8, h: 5.6 }, { x: -23.5, y: -10.5, w: 9.6, h: 6.2 }, { x: -23.5, y: 10.5, w: 9.6, h: 6.2 }];
const wheels = () => (window.PitFx && PitFx.WHEELS) || WH_DEF;

const fresh = () => ({ z: [0, 0, 0, 0, 0, 0, 0, 0], blobs: [], lost: [false, false, false, false], tot: 0, sev: 0, dead: false, deadAt: 0, m: null, cv: null, sh: null, dirty: false, win: {} });

function recompute(d) {
  const z = d.z; let mx = 0, tot = 0;
  for (let i = 0; i < 8; i++) { tot += z[i]; if (z[i] > mx) mx = z[i]; }
  d.tot = tot; d.sev = Math.max(mx / 100, tot / CFG.totalMax);
  if (mx >= 100 || tot >= CFG.totalMax) d.dead = true;                  // distrutta: una zona al 100 o troppi danni sommati (non si torna indietro)
  const f = Math.min(1, Math.max(z[0], z[1], z[7]) / 100), r = Math.min(1, Math.max(z[4], z[3], z[5]) / 100);
  const left = Math.min(1, (z[6] + 0.5 * (z[7] + z[5])) / 100), right = Math.min(1, (z[2] + 0.5 * (z[1] + z[3])) / 100);
  d.m = {
    vmax: 1 - CFG.vmaxRear * r - CFG.vmaxAll * Math.min(1, tot / CFG.totalMax),   // coda e cambio rovinati: meno punta
    steer: 1 - CFG.steerFront * f,                                                // muso e anteriori rovinati: meno sterzo
    pull: CFG.pull * (right - left)                                               // rad/s a piena velocità: l'auto tira dal lato rovinato (+ = a destra)
  };
}

/* Registra un urto. n = versore (mondo) dall'auto verso ciò che ha colpito; vn = velocità d'avvicinamento lungo n, in km/h;
   o = { kind: 'wall' | 'car', t: orologio di gioco in s }. Restituisce null se è solo una strisciata, altrimenti
   { zone, zi, e (danno aggiunto), wx, wy (punto d'urto nel mondo), destroyed (appena distrutta), lost (ruote saltate ora), wing (danno all'ala), spin, wheel } */
Crash.hit = (c, nx, ny, vn, o) => {
  o = o || {};
  if (!(vn >= CFG.vMin)) return null;
  const d = c.dmg || (c.dmg = fresh());
  let e = 100 * (vn / CFG.vDestroy) * (vn / CFG.vDestroy);
  const kind = o.kind || 'wall', t = o.t || 0, w = d.win[kind];
  if (w && t >= w.t && t - w.t < CFG.winT) { const add = e - w.e; w.e = Math.max(w.e, e); if (add < 1) return null; e = add; } else d.win[kind] = { t, e };
  const L = Crash.L, Wd = Crash.W, cs = Math.cos(c.a), sn = Math.sin(c.a);
  const lx = nx * cs + ny * sn, ly = -nx * sn + ny * cs;                   // direzione dell'urto nel riferimento dell'auto
  const X = clamp(lx * 2.6, -1, 1), Y = clamp(ly * 2.6, -1, 1);
  let zi = 0, best = 9;
  for (let i = 0; i < 8; i++) { const q = ZONES[i], dd = (q.X - X) * (q.X - X) + (q.Y - Y) * (q.Y - Y); if (dd < best) { best = dd; zi = i; } }
  const px = X * L * 0.5 * 0.9, py = Y * Wd * 0.5 * 0.96;
  const was = d.dead;
  d.z[zi] += e; d.z[(zi + 1) % 8] += e * CFG.spill; d.z[(zi + 7) % 8] += e * CFG.spill;
  d.blobs.push({ x: px, y: py, r: 3.6 + 8.2 * Math.sqrt(Math.min(1.3, e / 100)), s: clamp(e / 100, 0.05, 1.4), nx: lx, ny: ly, seed: (Math.random() * 4e9) >>> 0 });
  if (d.blobs.length > 16) { let k = 0; d.blobs.forEach((b, i) => { if (b.r < d.blobs[k].r) k = i; }); d.blobs.splice(k, 1); }
  recompute(d);
  const tq = py * lx - px * ly;                                             // momento dell'urto attorno al baricentro (+ = auto che gira a destra)
  const info = {
    zone: ZONES[zi].id, zi, e, wx: c.x + (cs * px - sn * py) * Crash.S, wy: c.y + (sn * px + cs * py) * Crash.S, lx, ly, px, py, destroyed: false, lost: [], wing: 0,
    spin: (Math.abs(tq) > 1.5 ? Math.sign(tq) : (Math.random() < 0.5 ? -0.5 : 0.5)) * clamp(vn / 50, 0.8, 4.5),
    wheel: zi in CORNER_WHEEL ? CORNER_WHEEL[zi] : (zi === 2 || zi === 6) ? (zi === 6 ? (px >= 0 ? 0 : 2) : (px >= 0 ? 1 : 3)) : (zi === 0 ? (Y >= 0 ? 1 : 0) : (Y >= 0 ? 3 : 2))
  };
  if (zi === 0) info.wing = clamp(e / 100, 0, 1) * 0.6; else if (zi === 1 || zi === 7) info.wing = clamp(e / 100, 0, 1) * 0.4;
  if (d.dead && !was) {                                                     // appena distrutta: ruote che saltano e pezzi in più
    d.deadAt = t; info.destroyed = true;
    const lose = i => { if (!d.lost[i]) { d.lost[i] = true; info.lost.push(i); } };
    if (zi in CORNER_WHEEL) lose(CORNER_WHEEL[zi]);
    else if (zi === 2 || zi === 6) lose(info.wheel);
    for (let i = 0; i < 4; i++) if (d.z[WHEEL_ZONE[i]] >= 85) lose(i);       // un angolo molto rovinato perde la ruota anche se non è quello colpito
    if (zi === 0 && d.z[0] >= 160) { lose(0); lose(1); } else if (zi === 4 && d.z[4] >= 160) { lose(2); lose(3); }
    for (let q = 0; q < 3; q++) {                                           // la zona colpita si sbriciola: altri morsi attorno al punto d'urto
      const a = Math.random() * TAU, rr = 4 + Math.random() * 6;
      d.blobs.push({ x: clamp(px + Math.cos(a) * rr, -L * 0.48, L * 0.48), y: clamp(py + Math.sin(a) * rr * 0.6, -Wd * 0.5, Wd * 0.5), r: 6 + Math.random() * 6, s: 1, nx: lx, ny: ly, seed: (Math.random() * 4e9) >>> 0 });
    }
    if (d.blobs.length > 20) d.blobs.splice(0, d.blobs.length - 20);
  }
  d.dirty = true;
  return info;
};

// moltiplicatori di guida per i danni: { vmax, steer, pull } oppure null se l'auto è intatta
Crash.mult = c => (c.dmg && c.dmg.m && c.dmg.tot > 0 ? c.dmg.m : null);

// ala anteriore nuova ai box: via i danni al muso e agli angoli anteriori (il resto della carrozzeria resta com'è)
Crash.repairFront = c => {
  const d = c.dmg; if (!d) return;
  d.z[0] = 0; d.z[1] *= 0.4; d.z[7] *= 0.4;
  d.blobs = d.blobs.filter(b => b.x < Crash.L * 0.5 * 0.55);
  recompute(d); d.dirty = true;
};

/* ------------------------------ disegno dell'auto rotta ------------------------------ */
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// un "morso" nella carrozzeria: bordo irregolare tagliato via, carbonio strappato, strisciate lungo il muro, pezzi che pendono
function bite(g, b, k, P, col) {
  const R = rng(b.seed), [cx0, cy0] = P(b.x, b.y), r = b.r * k, u = k / 6.14;     // u: spessore dei tratti, in proporzione alla risoluzione
  const cx = cx0 + b.nx * r * 0.18, cy = cy0 + b.ny * r * 0.18;                   // il centro è un po' fuori dal profilo: si mangia il bordo
  const n = 12 + ((R() * 4) | 0), pts = [];
  for (let i = 0; i < n; i++) { const a = (i + R() * 0.5) / n * TAU, rho = r * (0.62 + 0.5 * R()) * (i & 1 ? 0.74 : 1.12); pts.push([cx + Math.cos(a) * rho, cy + Math.sin(a) * rho]); }
  const path = () => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
  g.globalCompositeOperation = 'source-atop';
  const gr = g.createRadialGradient(cx0, cy0, r * 0.4, cx0, cy0, r * (1.5 + 0.5 * b.s));        // alone annerito attorno al danno
  gr.addColorStop(0, 'rgba(12,12,15,0.8)'); gr.addColorStop(1, 'rgba(12,12,15,0)');
  g.fillStyle = gr; g.fillRect(cx0 - 3 * r, cy0 - 3 * r, 6 * r, 6 * r);
  const tx = -b.ny, ty = b.nx;                                                                  // tangente al muro: lungo di lì l'auto ha strisciato
  g.lineCap = 'round';
  for (let q = 0; q < 5; q++) {
    const off = (q - 2) * r * 0.26 + (R() - 0.5) * r * 0.1, len = r * (1.1 + R() * 1.4);
    const mx = cx0 - b.nx * (r * 0.35 + off), my = cy0 - b.ny * (r * 0.35 + off);              // righe parallele alla tangente, un po' all'interno del bordo
    g.strokeStyle = q & 1 ? 'rgba(215,220,228,0.32)' : 'rgba(18,18,22,0.55)'; g.lineWidth = (1 + R() * 1.1) * u;
    g.beginPath(); g.moveTo(mx - tx * len, my - ty * len); g.lineTo(mx + tx * len, my + ty * len); g.stroke();
  }
  g.globalCompositeOperation = 'destination-out'; path(); g.fillStyle = '#000'; g.fill();          // il pezzo che manca
  g.globalCompositeOperation = 'source-atop';
  path(); g.lineWidth = 1.5 * u; g.lineJoin = 'round'; g.strokeStyle = 'rgba(8,8,10,0.92)'; g.stroke();     // bordo di carbonio strappato
  for (let q = 0; q < 4 + Math.round(b.s * 4); q++) {                                           // crepe verso l'interno
    const p0 = pts[(R() * n) | 0], len = r * (0.5 + R() * 0.9), ang = Math.atan2(-b.ny, -b.nx) + (R() - 0.5) * 1.6;
    g.strokeStyle = q & 1 ? 'rgba(6,6,8,0.85)' : 'rgba(190,195,205,0.5)'; g.lineWidth = (0.8 + R() * 0.7) * u;
    g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p0[0] + Math.cos(ang) * len * 0.5 + (R() - 0.5) * r * 0.25, p0[1] + Math.sin(ang) * len * 0.5 + (R() - 0.5) * r * 0.25);
    g.lineTo(p0[0] + Math.cos(ang) * len, p0[1] + Math.sin(ang) * len); g.stroke();
  }
  const cols = [col, '#15161a', '#9aa0aa'];
  for (let q = 0; q < 2 + Math.round(b.s * 2); q++) {                                           // lembi di carbonio piegati lungo il bordo strappato (solo sopra la carrozzeria che resta)
    const p0 = pts[(R() * n) | 0]; if ((p0[0] - cx) * b.nx + (p0[1] - cy) * b.ny < 0) continue;
    const s = r * (0.14 + R() * 0.16), a = R() * TAU;
    g.fillStyle = cols[q % 3]; g.beginPath(); g.moveTo(p0[0], p0[1]);
    g.lineTo(p0[0] + Math.cos(a) * s * 1.6, p0[1] + Math.sin(a) * s * 1.6); g.lineTo(p0[0] + Math.cos(a + 1.9) * s, p0[1] + Math.sin(a + 1.9) * s); g.closePath(); g.fill();
  }  g.globalCompositeOperation = 'source-over';
}

// ridisegna l'auto danneggiata in c.dmg.cv (a doppia risoluzione, pixel nitidi) e la sagoma per l'ombra in c.dmg.sh. im = immagine dell'auto intatta
Crash.render = (c, im) => {
  const d = c.dmg; if (!d || !im) return;
  const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height; if (!iw || !ih) return;
  const S = 2, Wp = iw * S, Hp = ih * S;
  const cv = d.cv || (d.cv = document.createElement('canvas'));
  if (cv.width !== Wp || cv.height !== Hp) { cv.width = Wp; cv.height = Hp; }
  const g = cv.getContext('2d');
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, Wp, Hp);
  g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, Wp, Hp);
  const k = Wp / Crash.L, hu = Crash.L * ih / iw, P = (x, y) => [(x + Crash.L / 2) * k, (y + hu / 2) * k], u = k / 6.14;
  const col = c.color || '#cc2222', WH = wheels();
  d.lost.forEach((lo, i) => {                                                                    // ruote saltate: restano due bracci piegati
    if (!lo) return;
    const w = WH[i], sg = w.y < 0 ? -1 : 1, [x0, y0] = P(w.x - w.w / 2 - 0.8, w.y - w.h / 2 - 0.8);
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fillRect(x0, y0, (w.w + 1.6) * k, (w.h + 1.6) * k);
    g.globalCompositeOperation = 'source-over'; g.lineCap = 'round'; g.strokeStyle = '#2b2d33'; g.lineWidth = 1.5 * u;
    const ya = P(0, sg * 7.2)[1], yb = P(0, w.y - sg * (w.h / 2 - 0.2))[1];
    [[-1.8, 0.3], [2.6, -0.9]].forEach(([dx, kink]) => { const [xa] = P(w.x + dx, 0), [xb] = P(w.x + dx + kink * 2, 0); g.beginPath(); g.moveTo(xa, ya); g.lineTo((xa + xb) / 2 + kink * k, (ya + yb) / 2); g.lineTo(xb, yb); g.stroke(); });
    g.fillStyle = '#9aa0aa'; const [hx, hy] = P(w.x + 0.8, w.y - sg * (w.h / 2 - 0.9)); g.fillRect(hx - 0.7 * k, hy - 0.5 * k, 1.4 * k, 1 * k);
  });
  for (const b of d.blobs) bite(g, b, k, P, col);
  if (d.dead) {                                                                                  // fuliggine: l'auto distrutta è annerita attorno ai punti d'urto
    g.globalCompositeOperation = 'source-atop';
    for (const b of d.blobs) { const [cx, cy] = P(b.x, b.y), r = b.r * k * 1.7, gr = g.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, 'rgba(10,10,12,0.3)'); gr.addColorStop(1, 'rgba(10,10,12,0)'); g.fillStyle = gr; g.fillRect(cx - r, cy - r, 2 * r, 2 * r); }
    g.globalCompositeOperation = 'source-over';
  }
  const sh = d.sh || (d.sh = document.createElement('canvas')); sh.width = Wp; sh.height = Hp;
  const gs = sh.getContext('2d'); gs.drawImage(cv, 0, 0); gs.globalCompositeOperation = 'source-in'; gs.fillStyle = '#000'; gs.fillRect(0, 0, Wp, Hp);
};

// nomi delle zone per l'avviso a schermo
Crash.names = {
  it: { F: 'MUSO', FR: 'ANTERIORE DESTRO', R: 'LATO DESTRO', RR: 'POSTERIORE DESTRO', B: 'CODA', RL: 'POSTERIORE SINISTRO', L: 'LATO SINISTRO', FL: 'ANTERIORE SINISTRO' },
  en: { F: 'NOSE', FR: 'FRONT RIGHT', R: 'RIGHT SIDE', RR: 'REAR RIGHT', B: 'REAR', RL: 'REAR LEFT', L: 'LEFT SIDE', FL: 'FRONT LEFT' }
};
})();
