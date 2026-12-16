/* =====================================================================
   incident.js — scoppio di una gomma, ritiro e finale della gara
   ---------------------------------------------------------------------
   La FISICA dello scoppio (instabilità, deriva laterale, perdita progressiva di velocità, arresto) sta in game.js
   (stepCar), perché agisce sul modello dinamico dell'auto. Qui ci sono:
   • il disegno della gomma scoppiata (cerchione scoperto e brandelli di battistrada) e le luci di emergenza,
   • la regia del ritiro: camera che ruota e si avvicina, commissari che entrano da un varco nel muro, camion di
     recupero, auto spinta fuori pista (spostamento continuo con posizione e angolo reali: niente teletrasporti),
     progressiva oscurità, dissolvenza a nero e scritta finale "YOUR RACE IS OVER".

   Sistema di riferimento delle auto: x = verso il muso, y = destra del pilota (come in game.js e pitfx.js).
   ===================================================================== */
(function () {
'use strict';
const Incident = window.Incident = {};
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

// tempi della regia (secondi dall'arresto completo dell'auto)
const TL = Incident.TL = {
  radio: 0.7,           // la radio annuncia il ritiro
  cam: [0.3, 3.2],      // la camera ruota e si avvicina
  truck: [0.8, 4.4],    // il camion di recupero arriva al varco
  run: 1.3,             // i commissari entrano in pista
  push: [4.6, 9.4],     // l'auto viene spinta fuori
  dark: [2.6, 9.8],     // oscurità progressiva fino al nero pieno
  title: [9.2, 11.0],   // "YOUR RACE IS OVER"
  sub: [10.3, 12.0],    // sottotitolo
  btn: 12.4             // compaiono i pulsanti
};

const WH = [
  { x: 19.9, y: -10.0, w: 8.8, h: 5.6 }, { x: 19.9, y: 10.0, w: 8.8, h: 5.6 },
  { x: -23.5, y: -10.5, w: 9.6, h: 6.2 }, { x: -23.5, y: 10.5, w: 9.6, h: 6.2 }
];
const wheels = () => (window.PitFx && PitFx.WHEELS) || WH;

/* ------------------------------ gomma scoppiata ------------------------------ */
// ruota i (0 FL, 1 FR, 2 RL, 3 RR) dell'auto, nel riferimento dell'auto. o = { t: secondi dallo scoppio, k: 0..1 velocità relativa }
Incident.drawBlown = (ctx, i, o) => {
  const w = wheels()[i], sg = w.y < 0 ? -1 : 1, amp = 0.45 + 0.55 * clamp(o.k, 0, 1);
  ctx.save(); ctx.translate(w.x, w.y);
  ctx.fillStyle = '#121317'; ctx.fillRect(-w.w / 2 - 0.5, -w.h / 2 - 0.5, w.w + 1, w.h + 1);          // copre la gomma intera dello sprite
  ctx.fillStyle = '#b8bec7'; ctx.fillRect(-w.w * 0.27, -w.h * 0.34, w.w * 0.54, w.h * 0.68);           // cerchione scoperto
  ctx.fillStyle = '#7b828d'; ctx.fillRect(-w.w * 0.27, -w.h * 0.34, w.w * 0.54, 0.9);
  ctx.fillStyle = '#4b505a'; ctx.fillRect(-1, -0.9, 2, 1.8);
  // brandelli di battistrada che sventolano: più lunghi e rapidi se l'auto va forte
  ctx.fillStyle = '#08090b';
  for (let q = 0; q < 7; q++) {
    const ph = o.t * (13 + q * 2.3) + q * 1.9, fl = Math.abs(Math.sin(ph));
    const ang = (q < 4 ? sg * (0.9 + q * 0.55) : Math.PI + sg * (0.4 + (q - 4) * 0.5)) + Math.sin(ph * 0.7) * 0.5 * amp;
    const len = (2.4 + 3.4 * fl) * amp + 1.4;
    ctx.save(); ctx.translate(Math.cos(q * 1.3) * w.w * 0.34, sg * w.h * 0.32); ctx.rotate(ang);
    ctx.fillRect(0, -0.6, len, 1.2); ctx.restore();
  }
  ctx.restore();
};
// luci di emergenza (auto ferma): quattro lampeggianti ambra
Incident.drawHazard = (ctx, t) => {
  if (Math.floor(t * 2.6) % 2) return;
  for (const [x, y] of [[36, -11], [36, 11], [-37, -11], [-37, 11]]) {
    ctx.fillStyle = 'rgba(255,176,40,0.28)'; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffb02a'; ctx.fillRect(x - 1.6, y - 1.6, 3.2, 3.2);
  }
};

/* ------------------------------ regia del ritiro ------------------------------ */
// c = auto ferma; env = { TR, D_BAR, D_GRASS, CAR_L, CAR_W }
let IS = 0.472;   // scala degli attori (commissari, camion) rispetto alle dimensioni del disegno originale: l'auto di gioco è ora a scala reale
Incident.begin = (c, env) => {
  const { TR, D_BAR, CAR_L, CAR_W } = env; IS = env.AS || 0.472;
  const p = TR.C[c.idx], a0 = TR.ANG[c.idx];
  let nx = c.x - p.x, ny = c.y - p.y, d = Math.hypot(nx, ny);
  if (d < 6) { const s = c.lat >= 0 ? 1 : -1; nx = -Math.sin(a0) * s; ny = Math.cos(a0) * s; d = 0; } else { nx /= d; ny /= d; }
  const an = Math.atan2(ny, nx), tg = { x: -ny, y: nx };
  const nose = Math.abs(wrap(c.a - an)) <= Math.PI / 2;                    // il muso guarda già verso l'esterno?
  const targetA = nose ? an : wrap(an + Math.PI);
  const sx = nose ? -1 : 1;                                                  // chi spinge sta dal lato opposto a quello che guarda fuori
  const pushDist = Math.max(70 * IS, D_BAR + 46 * IS - d);
  const rotRaw = wrap(-Math.PI / 2 - an);
  const rotT = (rotRaw >= 0 ? 1 : -1) * clamp(Math.abs(rotRaw), 0.30, 0.5);   // la camera si inclina in modo che l'uscita punti verso l'alto
  const cine = {
    t: 0, n: { x: nx, y: ny }, tg, an, p: { x: p.x, y: p.y }, d0: d, D_BAR, D_GRASS: env.D_GRASS, targetA, pushDist, pushed: 0, pushV: 0,
    vp: clamp(pushDist / 3.7, 40 * IS, 130 * IS), pushing: false, rotT, camRot: 0, camZoom: 1, ox: 0, oy: 0, dark: 0, ready: false, radioDone: false,
    wheel: c.blow ? c.blow.i : (c.wreck ? c.wreck.wheel : 0), sprayT: 0, ev: [], truck: null, marshals: [], done: false
  };
  // camion di recupero: arriva dall'esterno lungo l'asse del varco e si ferma accanto, col muso verso la pista
  const park = { x: p.x + nx * (D_BAR + 112 * IS) + tg.x * 58 * IS, y: p.y + ny * (D_BAR + 112 * IS) + tg.y * 58 * IS }, TLEN = 620 * IS;
  cine.truck = { x: park.x + nx * TLEN, y: park.y + ny * TLEN, a: wrap(an + Math.PI), park, s: 0, len: TLEN, v: 0, on: false };
  // commissari: 4 spingono, 1 con l'estintore sulla ruota, 1 con la bandiera gialla a monte dell'auto
  const L = CAR_L / 2 + 6 * IS, Wd = CAR_W / 2 + 7 * IS, M = [];
  const spawn = k => ({ x: p.x + nx * (D_BAR + 30 * IS) + tg.x * (k - 2.5) * 11 * IS, y: p.y + ny * (D_BAR + 30 * IS) + tg.y * (k - 2.5) * 11 * IS });
  [[sx * L, -7 * IS], [sx * L, 7 * IS], [sx * 8 * IS, -Wd], [sx * 8 * IS, Wd]].forEach((o, k) => M.push({ role: 'push', lx: o[0], ly: o[1], t0: TL.run + k * 0.17, ...spawn(k), arrived: false, run: 0 }));
  { const w = wheels()[cine.wheel], sg = w.y < 0 ? -1 : 1; M.push({ role: 'ext', lx: w.x * IS, ly: sg * (Math.abs(w.y) + w.h / 2 + 11) * IS, t0: TL.run + 0.7, ...spawn(4), arrived: false, run: 0 }); }
  { const iu = ((c.idx - 15) % TR.N + TR.N) % TR.N, pu = TR.C[iu], au = TR.ANG[iu], lat = clamp(c.lat, -70 * IS, 70 * IS);
    M.push({ role: 'flag', tx: pu.x - Math.sin(au) * lat, ty: pu.y + Math.cos(au) * lat, t0: TL.run + 0.4, ...spawn(5), arrived: false, run: 0 }); }
  cine.marshals = M;
  return cine;
};

// avanzamento della regia. Restituisce gli eventi scattati in questo passo: 'radio', 'ready'
Incident.step = (cine, c, dt, env) => {
  cine.t += dt; const t = cine.t, ev = cine.ev; ev.length = 0;
  // camera, oscurità
  const ec = ease(seg(t, TL.cam[0], TL.cam[1]));
  cine.camRot = cine.rotT * ec; cine.camZoom = lerp(1, 2.0, ec); cine.ox = cine.n.x * 46 * IS * ec; cine.oy = cine.n.y * 46 * IS * ec;
  cine.dark = ease(seg(t, TL.dark[0], TL.dark[1]));
  if (!cine.radioDone && t >= TL.radio) { cine.radioDone = true; ev.push('radio'); }
  if (!cine.ready && t >= TL.btn) { cine.ready = true; ev.push('ready'); }
  // camion
  const T = cine.truck;
  if (t >= TL.truck[0] && T.s < T.len) {
    T.on = true;
    const rem = T.len - T.s;
    T.v = clamp(Math.sqrt(2 * 150 * IS * rem), 14 * IS, 240 * IS);
    T.s = Math.min(T.len, T.s + T.v * dt);
    T.x = T.park.x + cine.n.x * (T.len - T.s); T.y = T.park.y + cine.n.y * (T.len - T.s);
    if (T.s >= T.len) T.v = 0;
  }
  // commissari
  const cs = Math.cos(c.a), sn = Math.sin(c.a);
  for (const m of cine.marshals) {
    if (t < m.t0) continue;
    let tx, ty;
    if (m.role === 'flag') { tx = m.tx; ty = m.ty; } else { tx = c.x + cs * m.lx - sn * m.ly; ty = c.y + sn * m.lx + cs * m.ly; }
    const dx = tx - m.x, dy = ty - m.y, dist = Math.hypot(dx, dy);
    if (dist > 0.6 * IS) {
      const sp = 205 * IS, st = Math.min(dist, sp * dt);
      m.x += dx / dist * st; m.y += dy / dist * st; m.a = Math.atan2(dy, dx); m.run += st; m.arrived = false;
    } else { m.x = tx; m.y = ty; m.arrived = true; m.a = m.role === 'flag' ? Math.atan2(c.y - m.y, c.x - m.x) : Math.atan2(c.y - m.y, c.x - m.x); }
    if (m.role === 'ext' && m.arrived && cine.sprayT < 2.6) {                 // l'estintore spruzza la ruota
      cine.sprayT += dt;
      if (env && env.puff && Math.random() < dt * 40) env.puff(m.x + (c.x - m.x) * 0.35, m.y + (c.y - m.y) * 0.35, 'foam');
    }
  }
  return ev;
};

// spostamento continuo dell'auto durante il recupero (posizione e angolo reali, mai un salto)
Incident.moveCar = (cine, c, dt) => {
  c.input.throttle = 0; c.input.brake = 1; c.input.steer = 0;
  if (cine.t < TL.push[0] || cine.pushed >= cine.pushDist) {
    c.vx *= Math.exp(-9 * dt); c.vy *= Math.exp(-9 * dt);
    if (cine.pushed >= cine.pushDist) { c.vx = c.vy = 0; cine.done = true; }
  } else {
    cine.pushing = true;
    const err = wrap(cine.targetA - c.a);
    c.a += clamp(err, -1.5 * dt, 1.5 * dt);                                   // i commissari prima raddrizzano l'auto
    const al = clamp(1 - Math.abs(err) / 0.45, 0, 1);
    cine.pushV += (cine.vp * al - cine.pushV) * Math.min(1, dt * 1.8);
    const v = Math.min(cine.pushV, (cine.pushDist - cine.pushed) / Math.max(dt, 1e-3));
    c.vx = cine.n.x * v; c.vy = cine.n.y * v; cine.pushed += v * dt;
  }
  c.x += c.vx * dt; c.y += c.vy * dt; c.speed = Math.hypot(c.vx, c.vy); c.omega = 0; c.slip = 0;
};

/* ------------------------------ disegno nel mondo ------------------------------ */
// varco nel muro + strada di servizio. Prima delle auto, dopo il muro. ground = pattern dell'erba del gioco
Incident.drawGate = (ctx, cine, ground) => {
  if (!cine) return;
  const { n, tg, p, D_BAR, D_GRASS } = cine, X = (r, l) => ({ x: p.x + n.x * r + tg.x * l, y: p.y + n.y * r + tg.y * l });
  const quad = (r0, r1, l) => { const a = X(r0, -l), b = X(r1, -l), c2 = X(r1, l), d = X(r0, l); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(d.x, d.y); ctx.closePath(); };
  ctx.save();
  ctx.fillStyle = ground; quad(D_BAR - 12 * IS, D_BAR + 12 * IS, 30 * IS); ctx.fill();                  // il muro si apre
  ctx.fillStyle = 'rgba(160,138,100,0.92)'; quad(D_GRASS - 4 * IS, D_BAR + 190 * IS, 17 * IS); ctx.fill();   // strada di servizio sterrata
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; quad(D_GRASS - 4 * IS, D_BAR + 190 * IS, 17 * IS); ctx.fill();
  for (const s of [-1, 1]) {                                                              // montanti del varco
    const q = X(D_BAR, s * 31 * IS), h = 4 * IS; ctx.fillStyle = '#f4f4f4'; ctx.fillRect(q.x - h, q.y - h, 2 * h, 2 * h);
    ctx.fillStyle = '#ff7a1a'; ctx.fillRect(q.x - h * 0.6, q.y - h * 0.6, h * 1.2, h * 1.2);
  }
  ctx.restore();
};

function man(ctx, m, t, col) {
  const run = m.arrived ? 0 : Math.sin(m.run * 0.22 / IS) * 1.6;
  ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.a || 0); ctx.scale(IS, IS);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(1.4, 1.7, 3.5, 5.6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(-0.3, 0, 3.4, 5.6, 0, 0, TAU); ctx.fill();            // giacca arancione
  ctx.fillStyle = '#e8ecef'; ctx.fillRect(-1.2, -5.2, 1.3, 10.4);                                         // banda riflettente
  ctx.fillStyle = '#ff9a3c';                                                                              // braccia (tese in avanti se spinge)
  const arm = m.role === 'push' && m.arrived ? 4.2 : 2.2 + Math.abs(run);
  ctx.fillRect(0.5, -5.3, arm, 1.5); ctx.fillRect(0.5, 3.8, arm, 1.5);
  ctx.fillStyle = '#f6f6f6'; ctx.beginPath(); ctx.arc(1, 0, 2.7, 0, TAU); ctx.fill();                      // casco
  ctx.fillStyle = '#14181f'; ctx.beginPath(); ctx.moveTo(1, 0); ctx.arc(1, 0, 2.7, -0.8, 0.8); ctx.closePath(); ctx.fill();
  if (m.role === 'ext') { ctx.fillStyle = '#d0252b'; ctx.fillRect(3.4, -1.1, 4.4, 2.2); }
  ctx.restore();
  if (m.role === 'flag') {                                                                                // bandiera gialla che sventola
    ctx.save(); ctx.translate(m.x, m.y); ctx.scale(IS, IS);
    const sw = Math.sin(t * 7) * 0.5; ctx.rotate(sw);
    ctx.strokeStyle = '#444b55'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -15); ctx.stroke();
    ctx.fillStyle = '#ffd531'; ctx.fillRect(0, -15, 12 + Math.sin(t * 11) * 1.6, 8); ctx.restore();
  }
}
function truck(ctx, T, t) {
  ctx.save(); ctx.translate(T.x, T.y); ctx.rotate(T.a); ctx.scale(IS, IS);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-29, -12, 64, 28);
  ctx.fillStyle = '#2d3138'; ctx.fillRect(-32, -13, 40, 26);                         // pianale posteriore (con rampa)
  ctx.fillStyle = '#444b55'; for (let i = -29; i < 6; i += 6) ctx.fillRect(i, -11.5, 1.6, 23);
  ctx.fillStyle = '#ff7a1a'; ctx.fillRect(-32, -13, 3, 26);
  ctx.fillStyle = '#f2f4f6'; ctx.fillRect(8, -13, 24, 26);                           // cabina
  ctx.fillStyle = '#ff7a1a'; ctx.fillRect(8, -13, 24, 3.2); ctx.fillRect(8, 9.8, 24, 3.2);
  ctx.fillStyle = '#1e2a36'; ctx.fillRect(22, -10, 8, 20);                           // parabrezza
  ctx.fillStyle = '#4a5560'; ctx.fillRect(10, -9, 10, 18);                           // tetto
  const f = Math.floor(t * 6) % 2;                                                   // lampeggianti ambra e rossi
  ctx.fillStyle = f ? '#ffb02a' : '#ff3b30'; ctx.fillRect(13, -8, 3.4, 3.4); ctx.fillStyle = f ? '#ff3b30' : '#ffb02a'; ctx.fillRect(13, 4.6, 3.4, 3.4);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = f ? 'rgba(255,170,40,0.28)' : 'rgba(255,50,40,0.28)'; ctx.beginPath(); ctx.arc(14.7, -6.3, 9, 0, TAU); ctx.fill();
  ctx.fillStyle = f ? 'rgba(255,50,40,0.28)' : 'rgba(255,170,40,0.28)'; ctx.beginPath(); ctx.arc(14.7, 6.3, 9, 0, TAU); ctx.fill();
  ctx.restore();
}
// camion e commissari: dopo le auto
Incident.drawActors = (ctx, cine, t) => {
  if (!cine) return;
  if (cine.truck.on) truck(ctx, cine.truck, t);
  for (const m of cine.marshals) if (cine.t >= m.t0) man(ctx, m, t, '#ff7a1a');
};

/* ------------------------------ disegno a schermo ------------------------------ */
// bande da film, vignettatura, oscurità progressiva e scritta finale. u = unità dell'interfaccia
Incident.drawOverlay = (ctx, cine, W, H, u, txt) => {
  if (!cine) return;
  const t = cine.t, bar = H * 0.085 * ease(seg(t, 0, 1.1));
  const vig = Math.min(1, 0.5 * ease(seg(t, 0.3, 3)) + cine.dark * 1.3);
  ctx.save();
  if (vig > 0.01) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.18, W / 2, H / 2, Math.hypot(W, H) * 0.56);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + vig + ')');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (cine.dark > 0.004) { ctx.fillStyle = 'rgba(0,0,0,' + cine.dark + ')'; ctx.fillRect(0, 0, W, H); }
  if (bar > 0.5) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar); }
  // scritta centrale: appare piano e resta
  const a1 = ease(seg(t, TL.title[0], TL.title[1])), a2 = ease(seg(t, TL.sub[0], TL.sub[1]));
  if (a1 > 0.004) {
    let size = clamp(Math.min(W * 0.085, H * 0.15), 26, 78);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.font = '900 ' + size + 'px "Formula1 Display", sans-serif';
    const w0 = ctx.measureText(txt.title).width; if (w0 > W * 0.9) { size *= W * 0.9 / w0; ctx.font = '900 ' + size + 'px "Formula1 Display", sans-serif'; }
    const y = H * 0.46 + (1 - a1) * 16 * u, sc = 0.94 + 0.06 * a1;
    ctx.save(); ctx.translate(W / 2, y); ctx.scale(sc, sc);
    ctx.globalAlpha = a1; ctx.shadowColor = 'rgba(255,40,50,0.55)'; ctx.shadowBlur = 22 * u;
    ctx.fillStyle = '#ffffff'; ctx.fillText(txt.title, 0, 0); ctx.shadowBlur = 0;
    const lw = ctx.measureText(txt.title).width * 0.5 * a1;                                                    // filetto rosso che si apre
    ctx.fillStyle = '#e6212c'; ctx.fillRect(-lw, size * 0.62, lw * 2, Math.max(2, size * 0.055));
    ctx.restore();
    if (a2 > 0.004) {
      const s2 = clamp(size * 0.34, 12, 26);
      ctx.globalAlpha = a2; ctx.font = '500 ' + s2 + 'px "Formula1 Display", sans-serif'; ctx.fillStyle = '#c9d6df';
      ctx.fillText(txt.sub, W / 2, H * 0.46 + size * 1.08 + (1 - a2) * 8 * u);
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
};
})();
