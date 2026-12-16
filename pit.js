/* =====================================================================
   pit.js — geometria della corsia box e traiettoria di guida automatica
   ---------------------------------------------------------------------
   La corsia box corre PARALLELA al rettilineo del traguardo, dietro il muro
   (muretto box = barriera esistente), come nei circuiti veri:

        pista  |  muro box  |  corsia veloce  |  corsia di lavoro (box)  |  garage
                            ^ la percorrono le auto in transito   ^ ci si ferma per le gomme

   • ingresso: una rampa che si stacca dal bordo pista PRIMA del traguardo
   • 11 box (uno per scuderia) centrati sul traguardo, distanza boxSpacing
   • uscita: una rampa che rientra in pista DOPO l'ultimo box
   Tutte le misure e il lato (destra/sinistra) stanno in tyres.js → CFG.pit.

   La traiettoria è funzione dell'ascissa u (unità lungo la pista, 0 = linea del
   traguardo): latAt(u, box, servito) restituisce la distanza laterale dalla linea
   centrale. Nessuna sagoma si interseca con altri tratti: build() verifica ogni
   candidato (lato e passo) contro il resto del tracciato.
   ===================================================================== */
(function () {
'use strict';
const Pit = window.Pit = {};
const sm = f => { f = f < 0 ? 0 : f > 1 ? 1 : f; return f * f * (3 - 2 * f); };
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/* build: o = { id, C, ANG, KAP, N, ds, HALF, KERB, D_BAR, nBox, nearOther(x,y,r) } → oggetto corsia, oppure null */
Pit.build = function (o) {
  const CFG = window.APEX_TYRES.pit, N = o.N, ds = o.ds;
  const user = CFG.tracks[o.id] || {}, base = CFG.default;
  const pref = user.side || base.side, shift = user.shift != null ? user.shift : base.shift;
  const order = pref === 'L' ? [-1, 1] : [1, -1];     // lato preferito per primo; l'altro solo se il primo non è valido
  // candidati: prima il lato preferito (con passo dei box e centro via via modificati), poi l'altro lato
  const tries = [];
  for (const sd of order) for (const sp of [CFG.boxSpacing, CFG.boxSpacing * 0.9, CFG.boxSpacing * 0.8])
    for (const dsh of [0, 80, -80, 160, -160, 240, -240, 320, -320, 420, -420]) tries.push([sd, sp, shift + dsh]);
  // 22 vetture = 22 box: dove la corsia non entra nemmeno col passo più stretto si prova con box ancora più vicini (le auto sono lunghe 72)
  for (const sp of [CFG.boxSpacing * 0.72, CFG.boxSpacing * 0.64]) for (const sd of order)
    for (const dsh of [0, 80, -80, 160, -160, 240, -240, 320, -320, 420, -420]) tries.push([sd, sp, shift + dsh]);

  const idxOf = u => (((u / ds) % N) + N) % N;
  const F = o.D_BAR + 6 + CFG.laneWidth / 2 + 2, W = F + CFG.laneWidth + 8;      // 8 u di margine tra la corsia veloce e quella di lavoro (auto larghe 13)
  const GARAGE0 = W + CFG.laneWidth / 2 + 5, GARAGE1 = GARAGE0 + 26;

  for (const [side, spacing, shiftU] of tries) {
    const nB = o.nBox, ub = [];
    for (let k = 0; k < nB; k++) ub.push(shiftU + (k - (nB - 1) / 2) * spacing);
    const ramp = CFG.ramp, sw = Math.min(CFG.swing, spacing - 22);     // con box più vicini il cambio di corsia parte più tardi (lascia passare l'auto ferma di fianco)
    const u0 = ub[0] - sw - ramp, uX0 = ub[nB - 1] + 16 + sw + 10, uE = uX0 + ramp;
    const latEdge = side * (o.HALF - 6), Fs = side * F, Ws = side * W;
    const P = { id: o.id, side, spacing, shift: shiftU, nBox: nB, ub, u0, uX0, uE, ramp, swing: sw, latEdge, F: Fs, W: Ws, Fabs: F, Wabs: W,
      garage0: GARAGE0, garage1: GARAGE1, N, ds, C: o.C, ANG: o.ANG, HALF: o.HALF, D_BAR: o.D_BAR, laneW: CFG.laneWidth };
    // traiettoria
    P.latAt = (u, k, served) => {
      const b = ub[k];
      if (u < u0) return latEdge;
      if (u < u0 + ramp) return latEdge + (Fs - latEdge) * sm((u - u0) / ramp);
      if (u < b - sw) return Fs;
      if (u < b - 12) return Fs + (Ws - Fs) * sm((u - (b - sw)) / (sw - 12));      // il cambio di corsia finisce 24 u prima della piazzola: l'auto arriva già in asse
      if (u < b) return Ws;
      if (!served || u < b + 16) return Ws;
      if (u < b + 16 + sw) return Ws + (Fs - Ws) * sm((u - (b + 16)) / sw);
      if (u < uX0) return Fs;
      if (u < uE) return Fs + (latEdge - Fs) * sm((u - uX0) / ramp);
      return latEdge;
    };
    // validazione: le corsie (veloce e di lavoro) non devono avvolgersi su curve interne strette né toccare altri tratti
    const clear = (d, kmax) => {
      for (let u = u0; u <= uE; u += 20) {
        const i = Math.floor(idxOf(u)), kap = o.KAP[i] * side;
        if (kap > 0 && kap * d > kmax) return false;
        const a = o.ANG[i], x = o.C[i].x - Math.sin(a) * d * side, y = o.C[i].y + Math.cos(a) * d * side;
        if (o.nearOther(x, y, Math.min(d - 12, o.D_BAR + 30))) return false;   // fuori dal muro dell'altro tratto + mezza corsia
      }
      return true;
    };
    if (!clear(F, 0.86) || !clear(W, 0.86)) continue;
    // profondità dei garage: la maggiore (fino a 50) che non invade altri tratti di pista; se non c'è spazio non si disegnano
    let depth = 0;
    for (const dp of [26, 18, 12]) if (clear(GARAGE0 + dp, 0.95)) { depth = dp; break; }
    P.garage1 = GARAGE0 + depth; P.garageDepth = depth;
    // varchi nel muro box (barriera) dove le rampe lo attraversano: ingresso e uscita
    P.gapEntry = new Uint8Array(N); P.gapExit = new Uint8Array(N);
    for (let u = u0 - 20; u <= u0 + ramp + 40; u += 6) {
      const d = Math.abs(P.latAt(u, 0, false));
      if (d >= o.HALF - 8 && d <= o.D_BAR + 10) { const i = Math.floor(idxOf(u)); for (let k = -3; k <= 3; k++) P.gapEntry[(i + k + N) % N] = 1; }
    }
    for (let u = uX0 - 20; u <= uE + 40; u += 6) {
      const d = Math.abs(P.latAt(u, 0, true));
      if (d >= o.HALF - 8 && d <= o.D_BAR + 10) { const i = Math.floor(idxOf(u)); for (let k = -3; k <= 3; k++) P.gapExit[(i + k + N) % N] = 1; }
    }
    P.gap = new Uint8Array(N); for (let i = 0; i < N; i++) P.gap[i] = P.gapEntry[i] | P.gapExit[i];
    P.idxOf = idxOf;
    // u di un'auto dal suo indice (centrato sul traguardo)
    P.uOfIdx = idx => (idx < N / 2 ? idx : idx - N) * ds;
    // punto e direzione alla distanza u con scostamento laterale lat
    P.pt = (u, lat) => {
      const f = idxOf(u), i0 = Math.floor(f), t = f - i0, i1 = (i0 + 1) % N;
      const a0 = o.ANG[i0], a1 = a0 + wrap(o.ANG[i1] - a0) * t;
      const x = o.C[i0].x + (o.C[i1].x - o.C[i0].x) * t, y = o.C[i0].y + (o.C[i1].y - o.C[i0].y) * t;
      return { x: x - Math.sin(a1) * lat, y: y + Math.cos(a1) * lat, a: a1 };
    };
    // limiti per l'esclusione di scenografia: scatola di campioni lungo la corsia
    P.samples = [];
    for (let u = u0; u <= uE; u += 40) { const p = P.pt(u, side * (W + 12)); P.samples.push(p.x, p.y); }
    P.near = (x, y, m) => {
      const s = P.samples; for (let i = 0; i < s.length; i += 2) { const dx = s[i] - x, dy = s[i + 1] - y; if (dx * dx + dy * dy < m * m) return true; } return false;
    };
    // la zona in cui un'auto che entra viene catturata: dall'inizio della rampa in poi
    P.captureU = [u0 - 25, u0 + 35];
    return P;
  }
  return null;
};

/* percorsi di disegno (solo browser) */
Pit.paths = function (P) {
  if (!P || typeof Path2D === 'undefined') return;
  const side = P.side, step = 14;
  const stroke = (uA, uB, latFn) => { const p = new Path2D(); let first = true; for (let u = uA; u <= uB + 0.1; u += step) { const q = P.pt(u, latFn(u)); if (first) { p.moveTo(q.x, q.y); first = false; } else p.lineTo(q.x, q.y); } return p; };
  const mid = (P.F + P.W) / 2;
  // fascia: ramp d'ingresso, corsia doppia, ramp d'uscita (tre tracciati con larghezze diverse)
  P.pRampIn = stroke(P.u0, P.u0 + P.ramp, u => P.latAt(u, 0, false));
  P.pRampOut = stroke(P.uX0, P.uE, u => P.latAt(u, 0, true));
  P.pLane = stroke(P.u0 + P.ramp, P.uX0, () => mid);
  P.pFastLine = stroke(P.u0 + P.ramp, P.uX0, () => (P.F + P.W) / 2);
  // garage: rettangoli orientati
  P.garages = P.ub.map((b, k) => {
    const hw = P.spacing / 2 - 4, c = P.pt(b, side * (P.garage0 + (P.garage1 - P.garage0) / 2));
    return { k, x: c.x, y: c.y, a: c.a, w: hw * 2, h: P.garage1 - P.garage0 };
  });
  P.boxMarks = P.ub.map((b, k) => { const c = P.pt(b, P.W); return { k, x: c.x, y: c.y, a: c.a }; });
  // linee di ingresso e uscita (limite di velocità)
  P.lineIn = P.pt(P.u0, P.latEdge); P.lineOut = P.pt(P.uE, P.latEdge);
};
})();
