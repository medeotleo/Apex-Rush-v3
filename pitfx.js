/* =====================================================================
   pitfx.js — cambio gomme ai box: squadra di meccanici, cric, gomme vecchie e nuove
   ---------------------------------------------------------------------
   Solo disegno (nessuna fisica): game.js gli passa la fase del pit stop (p.svc / p.dur) e lui disegna
   • le 4 gomme vecchie che escono dalle ruote (cerchio nudo + asse) e vengono portate via,
   • le 4 gomme nuove che arrivano dalla pila e si montano sui perni,
   • 14 addetti (3 per ruota + 2 ai cric), pistole con scintille, cric che solleva l'auto.
   Il momento dello scambio vero (game.js: fitNew → usura, mescola e temperature nuove) è PitFx.SWAP_AT:
   in quell'istante le ruote sono scoperte e le gomme vecchie sono già fuori, quelle nuove non ancora montate.

   Sistema di riferimento: x = verso il muso dell'auto, y = destra del pilota. Misure in unità di mondo,
   prese dagli sprite delle auto (assets/cars, 221 px di lunghezza = CAR_L).
   ===================================================================== */
(function () {
'use strict';
const PitFx = window.PitFx = {};
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const seg = (f, a, b) => clamp((f - a) / (b - a), 0, 1);
const ease = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

PitFx.SWAP_AT = 0.5;                              // frazione della sosta in cui avviene lo scambio reale
const TL = {
  jackUp: [0.02, 0.12],                           // l'auto si alza
  loosen: [0.10, 0.32],                           // pistole: si allentano i dadi
  off: [0.32, 0.55],                              // le gomme vecchie escono
  away: [0.55, 0.66],                             // vengono portate via e spariscono
  on: [0.50, 0.70],                               // le nuove arrivano e si montano
  tighten: [0.70, 0.90],                          // pistole: si serrano i dadi
  jackDn: [0.90, 0.98]                            // l'auto torna giù
};
PitFx.TL = TL;
// centro e misura delle quattro ruote (FL, FR, RL, RR) come negli sprite
const WHEELS = PitFx.WHEELS = [
  { x: 19.9, y: -10.0, w: 8.8, h: 5.6, front: true }, { x: 19.9, y: 10.0, w: 8.8, h: 5.6, front: true },
  { x: -23.5, y: -10.5, w: 9.6, h: 6.2, front: false }, { x: -23.5, y: 10.5, w: 9.6, h: 6.2, front: false }
];

/* progresso della sosta: 0 = fermi, 0..1 = in corso, 1 = finita */
PitFx.progress = p => (p.st === 'serve' ? ((p.dur0 || p.dur) > 0 ? clamp(p.svc / (p.dur0 || p.dur), 0, 1) : 0) : (p.swapped || p.st === 'wait' || p.st === 'out') ? 1 : 0);   // con il cambio ala la parte gomme dura dur0
PitFx.lift = p => { if (p.st !== 'serve') return 0; const f = PitFx.progress(p); return ease(seg(f, TL.jackUp[0], TL.jackUp[1])) * (1 - ease(seg(f, TL.jackDn[0], TL.jackDn[1]))); };
PitFx.phase = p => {
  if (p.st === 'in') return 'arrive'; if (p.st !== 'serve') return p.st === 'wait' ? 'done' : 'out';
  const f = PitFx.progress(p);
  return f < TL.loosen[0] ? 'jack' : f < TL.off[0] ? 'loosen' : f < PitFx.SWAP_AT ? 'remove' : f < TL.on[1] ? 'fit' : f < TL.tighten[1] ? 'tighten' : 'release';
};

/* fascia del compound sulle ruote di tutte le auto (disegnare nel sistema di riferimento dell'auto) */
PitFx.drawBands = (ctx, color, lost, skipFront) => {         // lost: ruote saltate dopo un urto (crash.js), senza fascia · skipFront: le anteriori hanno già la loro (game.js: drawFrontWheels)
  ctx.fillStyle = color; ctx.globalAlpha = 0.92;
  for (let i = 0; i < WHEELS.length; i++) { if (lost && lost[i]) continue; if (skipFront && WHEELS[i].front) continue; const w = WHEELS[i], sg = w.y < 0 ? -1 : 1; ctx.fillRect(w.x - w.w / 2 + 1.1, w.y + sg * (w.h / 2 - 1.25), w.w - 2.2, 1.05); }
  ctx.globalAlpha = 1;
};

function tyre(ctx, x, y, w, h, color, alpha, sg) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-w / 2 + 1.4, -h / 2 + 1.8, w, h);
  ctx.fillStyle = '#101216'; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = '#272a31'; for (let i = -w / 2 + 1.6; i < w / 2 - 0.8; i += 2.4) ctx.fillRect(i, -h / 2 + 0.6, 0.7, h - 1.2);
  ctx.fillStyle = color; ctx.fillRect(-w / 2 + 0.7, sg > 0 ? h / 2 - 1.65 : -h / 2 + 0.5, w - 1.4, 1.15);   // fascia del compound, sul lato esterno come quella delle ruote
  ctx.restore();
}
function man(ctx, x, y, face, col, alpha) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(face);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(1.3, 1.7, 3.5, 5.6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(-0.4, 0, 3.3, 5.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f1f1f1'; ctx.beginPath(); ctx.arc(0.7, 0, 2.8, 0, TAU); ctx.fill();
  ctx.fillStyle = '#12151b'; ctx.beginPath(); ctx.moveTo(0.7, 0); ctx.arc(0.7, 0, 2.8, -0.85, 0.85); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function sparks(ctx, x, y, t, k) {
  ctx.fillStyle = '#ffe9a0';
  for (let i = 0; i < 4; i++) { const a = t * 37 + k * 2.1 + i * 1.7, r = 1.4 + ((t * 53 + i * 0.37 + k) % 1) * 3.4; ctx.fillRect(x + Math.cos(a) * r - 0.5, y + Math.sin(a) * r - 0.5, 1.1, 1.1); }
}

/* ruote scoperte, gomme in movimento e cric. Disegnare nel sistema di riferimento dell'auto, dopo lo sprite.
   o = { p (c.pit), oldCol, newCol, t (secondi di gioco), asphalt } */
PitFx.drawCar = (ctx, o) => {
  const p = o.p, f = PitFx.progress(p), st = p.st;
  if (st === 'in') return;
  const lift = PitFx.lift(p);
  // cric: sotto muso e coda mentre l'auto è alzata
  if (lift > 0.02) {
    ctx.fillStyle = '#2a2d33'; ctx.fillRect(28.5, -4.2, 4, 8.4); ctx.fillRect(-35.5, -4.2, 4, 8.4);
    ctx.fillStyle = '#f2c230'; ctx.fillRect(29.4, -2.4 - lift * 0.5, 2.2, 4.8 + lift); ctx.fillRect(-34.6, -2.4 - lift * 0.5, 2.2, 4.8 + lift);
  }
  WHEELS.forEach((w, k) => {
    const sg = w.y < 0 ? -1 : 1, ay = Math.abs(w.y);
    const bare = f >= TL.off[0] && f < TL.on[1] + 0.001 && st === 'serve';
    if (bare) {                                   // ruota scoperta: asfalto sopra la gomma dello sprite + mozzo con i dadi e il braccio
      ctx.fillStyle = o.asphalt; ctx.fillRect(w.x - w.w / 2 - 0.9, w.y - w.h / 2 - 0.9, w.w + 1.8, w.h + 1.8);
      ctx.fillStyle = '#3a3e46'; ctx.fillRect(w.x - 1.3, w.y - sg * (w.h / 2 + 0.3), 2.6, sg * (w.h / 2 - 3.2));
      ctx.fillStyle = '#9aa1ab'; ctx.fillRect(w.x - 2.2, w.y - 1.5, 4.4, 3); ctx.fillStyle = '#31353d'; ctx.fillRect(w.x - 0.7, w.y - 0.7, 1.4, 1.4);
    }
    // vecchia gomma: esce lateralmente, poi viene portata via e sparisce
    if (f >= TL.off[0] && f < TL.away[1] && st === 'serve') {
      const q = ease(seg(f, TL.off[0], TL.off[1])), r = ease(seg(f, TL.away[0], TL.away[1]));
      const lat = ay + (q * 26 + r * 22) * (sg === o.garage ? 1 : 0.55), a = 1 - seg(f, TL.away[1] - 0.04, TL.away[1]);
      tyre(ctx, w.x, sg * lat, w.w, w.h, o.oldCol, a, sg);
    }
    // nuova gomma: arriva dalla pila e si monta sul mozzo
    if (f >= TL.on[0] && st === 'serve' && f < TL.on[1] + 0.001) {
      const q = 1 - ease(seg(f, TL.on[0], TL.on[1]));
      tyre(ctx, w.x, sg * (ay + q * 30 * (sg === o.garage ? 1 : 0.55)), w.w, w.h, o.newCol, 1, sg);
    } else if (f >= TL.on[1] && st === 'serve') tyre(ctx, w.x, w.y, w.w, w.h, o.newCol, 1, sg);
    // dopo la sosta la gomma nuova resta sulla ruota (fascia colorata); la disegna già drawBands
  });
  // pistole: scintille durante allentamento e serraggio
  const g1 = f >= TL.loosen[0] && f < TL.loosen[1], g2 = f >= TL.on[1] && f < TL.tighten[1];
  if (st === 'serve' && (g1 || g2) && Math.floor(o.t * 14) % 2 === 0) WHEELS.forEach((w, k) => {
    const sg = w.y < 0 ? -1 : 1; if (!(f >= TL.off[0] && f < TL.on[1])) sparks(ctx, w.x, w.y + sg * (w.h / 2 + 1), o.t, k);
  });
};

/* squadra: 3 addetti per ruota + 2 ai cric. Disegnare nel sistema di riferimento del box (centro della piazzola),
   o = { p, eng (0 in attesa → 1 all'opera), t, color, garage (+1 destra / -1 sinistra), carDx, carDy (scarto auto-box) } */
PitFx.drawCrew = (ctx, o) => {
  const p = o.p, f = PitFx.progress(p), st = p.st, eng = o.eng;
  const lift = PitFx.lift(p);
  const away = st === 'out' ? 1 : st === 'wait' ? ease(seg(p.waitT || 0, 0, 0.5)) : 0;       // a sosta finita gli addetti arretrano
  WHEELS.forEach((w, k) => {
    const sg = w.y < 0 ? -1 : 1, ay = Math.abs(w.y), rs = sg === o.garage ? 1 : 0.55, face = -sg * Math.PI / 2;
    const xo = w.x + o.carDx, yo = o.carDy;
    // posizioni di attesa e di lavoro (lat = distanza dall'asse dell'auto)
    const rdy = 40 * rs + 6, stand = e => lerp(rdy, e, eng);
    // pistola
    let gunLat = stand(ay + 10.5), gx = xo + (w.front ? 2.5 : -2.5);
    if (f >= TL.loosen[0] && f < TL.off[0] || f >= TL.on[1] && f < TL.tighten[1]) gunLat -= 1.2;
    gunLat = lerp(gunLat, rdy, away);
    man(ctx, gx, yo + sg * gunLat, face, o.color, 1);
    if (eng > 0.5 && st === 'serve') { ctx.fillStyle = '#6b717b'; ctx.fillRect(gx - 1.1, yo + sg * (gunLat - 3.6) - (sg > 0 ? 3.2 : 0.2), 2.2, 3.2); }
    // addetto che toglie la vecchia gomma (la segue verso l'esterno e la porta via)
    const qo = ease(seg(f, TL.off[0], TL.off[1])), ro = ease(seg(f, TL.away[0], TL.away[1]));
    let remLat = stand(ay + 19);
    if (st === 'serve' && f >= TL.off[0]) remLat = ay + 8.5 + (qo * 26 + ro * 22) * rs;
    if (st === 'serve' && f >= TL.away[1]) remLat = lerp(ay + 8.5 + 48 * rs, rdy, ease(seg(f, TL.away[1], TL.away[1] + 0.12)));
    if (st !== 'serve' && f >= 1) remLat = lerp(rdy, rdy, 1);
    man(ctx, xo + (w.front ? 8 : -8), yo + sg * remLat, face, o.color, 1);
    // addetto che porta la nuova gomma: parte dalla pila, la spinge sul mozzo, poi torna indietro
    const qn = ease(seg(f, TL.on[0], TL.on[1]));
    let newLat = rdy + 4;
    if (f > 0 || st === 'serve') newLat = lerp(rdy + 4, ay + 8.5 * 1, qn);
    if (f >= TL.on[1]) newLat = lerp(ay + 8.5, rdy + 4, ease(seg(f, TL.on[1] + 0.02, TL.on[1] + 0.16)));
    if (st === 'in' || eng < 1) newLat = rdy + 4;
    man(ctx, xo + (w.front ? -8 : 8), yo + sg * newLat, face, o.color, 1);
    // pila di gomme nuove in attesa (finché non vengono prese)
    if (eng > 0.15 && (st === 'in' || (st === 'serve' && f < TL.on[0]))) tyre(ctx, xo + (w.front ? -8 : 8) + 0, yo + sg * (rdy - 1.5), w.w, w.h, o.newCol, 0.95 * Math.min(1, eng * 1.5), sg);
  });
  // cambio ala anteriore (solo se richiesto): un addetto porta il pezzo nuovo, toglie quello rovinato e lo monta
  if (p.wing && (st === 'serve' || st === 'wait' || st === 'out')) {
    const tw = st === 'serve' ? Math.max(0, p.svc - p.dur0 * 0.3) / Math.max(0.1, p.dur - p.dur0 * 0.3) : 1, out = st === 'out' ? 1 : st === 'wait' ? ease(seg(p.waitT || 0, 0, 0.5)) : 0;
    const noseX = o.carDx + 36, reach = ease(seg(tw, 0.0, 0.3)), swapp = ease(seg(tw, 0.45, 0.7)), back = ease(seg(tw, 0.8, 1));
    const mx = noseX + 14 - 16 * reach * (1 - back) + 10 * out, my = o.carDy - 15 * (1 - reach * 0.8) * (1 - back) - 12 * out;
    man(ctx, mx, my, Math.PI * 0.75, o.color, 1);
    // il pezzo nuovo prima in mano all'addetto, poi sul muso; quello vecchio scivola di lato e sparisce
    ctx.fillStyle = o.color; ctx.globalAlpha = 1; ctx.fillRect(noseX - 7 + 8 * swapp, o.carDy - 11, 3.2, 22);
    if (tw > 0.35 && tw < 0.85) { ctx.fillStyle = '#3a3e45'; ctx.globalAlpha = 1 - ease(seg(tw, 0.5, 0.85)); ctx.fillRect(noseX - 4 + 2 * swapp, o.carDy - 11 + 26 * swapp, 3, 20); ctx.globalAlpha = 1; }
  }
  // cric anteriore e posteriore: addetti con la leva
  for (const s of [1, -1]) {
    const x = o.carDx + s * (38 + 4 - lift * 1.2), y = o.carDy;
    man(ctx, x + (s > 0 ? 5 : -5) * (1 - eng) * 2, y, s > 0 ? Math.PI : 0, o.color, 1);
    if (eng > 0.5 && st === 'serve') { ctx.strokeStyle = '#d9dde3'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - s * 1.5, y); ctx.lineTo(o.carDx + s * (31 + lift * 0.6), y); ctx.stroke(); }
  }
};
})();
