/* ======================================================================================
   PHYS — fisica reale dell'auto, condivisa da game.js (stepCar / IA / box) e setup.js (stima del giro)
   --------------------------------------------------------------------------------------
   Tutte le tabelle sono in km/h e in g, come nelle specifiche della vettura; i fattori di conversione col gioco
   (1 unità/s = 0,58 km/h → 0,161 m per unità) servono solo a portare il risultato in unità di gioco.

   • accelerazione NETTA a gas pieno (resistenza dell'aria già dentro): 0-100 ≈ 2,6 s · 0-200 ≈ 4,5 s · 0-300 ≈ 8,4 s · punta ≈ 350 km/h.
     Forte fino a 200 km/h (trazione + ERS), poi cala ripida verso la velocità massima.
   • frenata TOTALE a pedale pieno (freni + aria + freno motore): ≈ 5 g a 350-300 km/h, ≈ 3 g in media, ≈ 2,2 g sotto i 100 km/h.
     300→100 km/h in ≈ 2,2 s, 318→140 in ≈ 1,8 s.
   • angolo massimo delle ruote anteriori in funzione della velocità: 17° sotto i 40 km/h, 14° a 60, 9° a 100, 5° a 150, 3° a 200, 1,4° a 300.
     Con il passo di 3,4 m è esattamente il limite di aderenza laterale: ≈ 2 g a 60 km/h, 3,6 a 100, 4,6 a 150, 4,9 a 200, 5,1 a 300+.
     Ad alta velocità poco angolo basta (e di più farebbe sbandare): per questo lo slider è sempre "tutta corsa = angolo massimo di quella velocità". ================================ */
(function () {
  'use strict';
  const KMH = 0.58, G = 9.81, VMAX = 640;
  const G_U = G * 3.6 / KMH;                       // 1 g in unità/s²
  const M_PER_U = KMH / 3.6;                       // metri per unità di gioco
  const WB = 3.4;                                  // passo (m)
  const L_U = WB / M_PER_U;                        // passo in unità di gioco (≈ 21)

  // interpolazione lineare su una tabella [[x, y], …] (fuori dai bordi: valore del bordo)
  function lut(T, x) {
    if (x <= T[0][0]) return T[0][1];
    for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
    return T[T.length - 1][1];
  }

  // accelerazione netta a gas pieno (g) in funzione della velocità (km/h) — oltre 350 la curva scende sotto zero: tetto di velocità
  const ACC = [[0, 1.02], [40, 1.02], [70, 1.17], [100, 1.35], [130, 1.54], [160, 1.54], [200, 1.18], [250, 0.73], [300, 0.455], [330, 0.2], [350, 0], [400, -1.2], [500, -3.0], [900, -3.5]];
  // frenata totale a pedale pieno (g)
  const BRK = [[0, 2.2], [100, 2.2], [140, 2.3], [200, 2.4], [250, 2.8], [300, 4.2], [350, 5.0], [420, 5.2]];
  // angolo massimo delle ruote anteriori (gradi)
  // (sotto i 25 km/h la sterzata arriva a 22°: raggio minimo ≈ 8,4 m, come il tornante di Monaco che le F1 percorrono con la cremagliera speciale)
  const ANG = [[25, 22], [40, 17], [60, 14], [100, 9], [150, 5], [200, 3], [300, 1.4]];
  const ANGMAX = ANG[0][1] * Math.PI / 180;
  // aderenza laterale (m/s²) ricavata dagli angoli: a = v² tanδ / passo; tra un punto e l'altro si interpola l'accelerazione, non l'angolo
  const AY = ANG.map(([v, d]) => [v, Math.pow(v / 3.6, 2) * Math.tan(d * Math.PI / 180) / WB]);
  // le piste (tracks.js) sono disegnate alla stessa scala della fisica (0,161 m per unità): nessuna correzione geometrica.
  // (Prima le piste avevano 0,223 m per unità e a bassa velocità l'angolo utile veniva moltiplicato per 1,385 per far stare i tornanti.)
  const geo = v => 1;

  const accG = x => lut(ACC, x);                    // g
  const brkG = v => lut(BRK, v);                    // g
  function tanBase(v) {                             // tan(angolo massimo) dalle tabelle, per v in km/h
    if (v <= ANG[0][0]) return Math.tan(ANGMAX);
    return Math.min(Math.tan(ANGMAX), lut(AY, v) * WB / Math.pow(v / 3.6, 2));
  }
  const tanMax = v => tanBase(v) * geo(v);          // tan(angolo ruote) a tutta corsa dello slider
  const dMax = v => Math.atan(tanMax(v));           // angolo massimo ruote (rad) a v km/h
  const aLatMs2 = v => Math.pow(v / 3.6, 2) * tanMax(v) / WB;   // m/s² al limite delle gomme alla velocità v (km/h)
  const aLatG = v => aLatMs2(v) / G;
  const aLatU = vu => aLatMs2(Math.abs(vu) * KMH) * 3.6 / KMH;         // unità/s² al limite, con v in unità/s
  const dMaxU = vu => dMax(Math.abs(vu) * KMH);
  const tanMaxU = vu => Math.tan(dMaxU(vu));

  /* carico aerodinamico del setup: le tabelle valgono per l'ala di riferimento. Dell'aderenza laterale una parte è meccanica (gomme, ≈ 1,85 g) e il resto è aerodinamico
     (cresce con v²): cambiando il carico (rapporto − 1 = dfK) si sposta solo la parte aerodinamica. Lo stesso vale per la frenata (la parte sopra i ≈ 2,2 g delle gomme). */
  const MECH_G = 1.85;
  const aeroShare = v => Math.min(0.66, Math.max(0, 1 - MECH_G * G / lut(AY, v)));                 // v in km/h
  const aeroLat = (dfK, v) => 1 + (dfK || 0) * aeroShare(v);                                          // moltiplicatore di aderenza laterale
  const brkAeroShare = v => { const b = lut(BRK, v); return Math.min(0.5, Math.max(0, 0.75 * (b - 2.2) / b)); };
  const brkAero = (dfB, v) => 1 + (dfB || 0) * brkAeroShare(v);                                      // moltiplicatore di frenata

  // sterzo-slider: la manopola va da un lato all'altro in 0,3 s; da sola torna al centro in 0,4 s da fermo e 0,15 s ad alta velocità
  const SLEW_T = 0.3;
  const retT = v => lut([[0, 0.4], [250, 0.15]], v);                    // v in km/h

  /* velocità massima in curva (unità/s) per curvatura kap (1/unità): v²·kap = f · aderenza(v) · aeroLat(dfK, v).
     aderenza(v)/v² decresce sempre con v, quindi la radice è una sola e si trova per bisezione. */
  function vCorner(kap, f, dfK, vcap) {
    kap = Math.max(kap, 1e-5); f = Math.max(f, 0.05); dfK = dfK || 0;
    let lo = 45, hi = vcap || 800;
    const over = v => v * v * kap > f * aLatU(v) * aeroLat(dfK, v * KMH);
    if (!over(hi)) return hi;
    if (over(lo)) return lo;
    for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (over(m)) hi = m; else lo = m; }
    return (lo + hi) / 2;
  }
  // curva veloce: con dfK = 0 la radice dipende solo da kap/f, quindi basta una tabella V0(kap) sul logaritmo della curvatura (serve a IA, SC e stima del giro)
  const KL0 = Math.log(2e-5), KL1 = Math.log(0.06), NK = 320, V0T = new Float32Array(NK + 1);
  for (let i = 0; i <= NK; i++) V0T[i] = vCorner(Math.exp(KL0 + (KL1 - KL0) * i / NK), 1, 0, 900);
  function vCornerF(kap, f) {
    const x = Math.log(Math.max(kap, 1e-6) / Math.max(f, 0.05));
    if (x <= KL0) return V0T[0]; if (x >= KL1) return V0T[NK];
    const t = (x - KL0) / (KL1 - KL0) * NK, i = t | 0, fr = t - i;
    return V0T[i] + (V0T[i + 1] - V0T[i]) * fr;
  }
  // come vCornerF ma col carico aerodinamico del setup (dfK ≠ 0): due passaggi di punto fisso, la velocità trovata decide quanta parte aerodinamica conta
  function vCornerA(kap, f, dfK) {
    let v = vCornerF(kap, f);
    if (!dfK) return v;
    v = vCornerF(kap, f * aeroLat(dfK, v * KMH));
    return vCornerF(kap, f * aeroLat(dfK, v * KMH));
  }
  // velocità prima di una frenata: v_prima² = v² + 2·b·s con b = frenata disponibile alla velocità media (unità/s²)
  function vBack(vn, ds, bmul, dfB, aeroK) {
    let v = vn;
    for (let k = 0; k < 2; k++) {
      const vm = (v + vn) / 2, b = brkG(vm * KMH) * G_U * bmul * brkAero(dfB, vm * KMH);
      v = Math.sqrt(vn * vn + 2 * b * ds);
    }
    return v;
  }

  window.Phys = { KMH, G, G_U, M_PER_U, WB, L_U, VMAX, ACC, BRK, ANG, accG, brkG, aLatG, aLatMs2, aLatU, dMax, dMaxU, tanMaxU, SLEW_T, retT, vCorner, vCornerF, vCornerA, vBack, aeroShare, aeroLat, brkAero, lut };
})();
