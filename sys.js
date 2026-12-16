/* sys.js — sistemi della vettura: carburante e peso, batteria + Overtake Mode, modalità motore, freni, ala anteriore.
   Modulo "puro" come tyres.js: non disegna niente e non conosce la pista. game.js gli passa auto e ambiente e usa i moltiplicatori
   in c.mod (accelerazione, velocità massima, frenata, aderenza laterale, anteriore, usura gomme) dentro la fisica e dentro l'IA,
   così ogni sistema cambia davvero come va la macchina (e non è solo un numero sullo schermo). */
(function () {
'use strict';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const S = (window.Sys = {});

const CFG = S.cfg = {
  fuel: { cap: 115, kgPerKm: 0.355, margin: 1.05, reserve: 1.0,        // ~110 kg per ~310 km: come i regolamenti; niente rifornimento ai box
          base: 0.50, avg: 0.93,                                       // quota di consumo a gas chiuso; fattore medio di un giro (calibrato in simulazione)
          kAcc: 0.0011, kBrk: 0.0007, kLat: 0.0004, kVmax: 0.00012, kWear: 0.0012,   // effetto di ogni kg rispetto al peso medio di gara
          emptyAcc: 0.25, emptyVmax: 0.45 },
  modes: {
    push: { acc: 1.06, vmax: 1.02,  fuel: 1.14, wear: 1.05, dep: 1.5, harv: 0.85, tmp: 2 },
    std:  { acc: 1,    vmax: 1,     fuel: 1,    wear: 1,    dep: 1,   harv: 1,    tmp: 0 },
    save: { acc: 0.93, vmax: 0.975, fuel: 0.80, wear: 0.95, dep: 0.45, harv: 1.5, tmp: -2 }
  },
  order: ['save', 'std', 'push'],
  // batteria (0..1): si ricarica con l'energia cinetica smaltita in frenata (e un po' a gas sollevato), si scarica col gas. In STANDARD un giro di guida
  // normale chiude a +0,10; SPINGI a circa -0,15, RISPARMIA a circa +0,5 (valori tarati sul giro di un'IA: ~1,0 di energia frenata e ~36 s di gas pieno)
  bat: { harvE: 0.30, harvCoast: 0.07, dep: 0.0101, clip: 0.05, clipAcc: 0.94, clipV: 0.985, start: 0.70 },
  ot: { acc: 0.36, vmax: 0.05, drain: 0.085, minBat: 0.25, maxT: 9, cool: 6, gapT: 1.5, minKmh: 110, ramp: 5 },
  brk: { amb: 90, heatE: 765, cool: 0.016, front: 0.58, rear: 0.42, start: 360, hot: 880, cold: 250, wear: 0.010, wearK: 0.30 },
  aero: { front: 0.22, lat: 0.10, vmax: 0.015, wearF: 0.30, fixT: 4.2, minRepair: 0.08, adviseAt: 0.25 }
};

// energia frenata per giro di un'IA su ogni pista (misurata in simulazione): serve a dimensionare il raffreddamento dei freni come fanno i team (prese d'aria
// più grandi dove si frena tanto), così le IA stanno nella finestra giusta su ogni circuito e i freni "caldi" dipendono solo da come guida il giocatore
S.batScale = { 5: 0.6, 6: 0.78, 11: 0.78, 14: 0.8, 15: 0.78, 22: 0.9 };            // piste con poche frenate recuperano meno energia per giro (misurato: recupero/spesa 0,5-0,9 contro ~1,1 delle altre): lì la spesa per giro è proporzionata
S.trackLoad = { 1: 1.56, 2: 1.56, 3: 1.63, 4: 1.5, 5: 1.5, 6: 1.28, 7: 1.32, 8: 1.68, 9: 1.37, 10: 1.28, 11: 1.24, 12: 1.23, 13: 1.88, 14: 1.23, 15: 1.26, 16: 1.69,
  17: 3.3, 18: 2.64, 19: 1.75, 20: 2.02, 21: 1.2, 22: 1.11, 23: 1.63, 24: 1.06 };
const DEF_MOD = () => ({ acc: 1, vmax: 1, brk: 1, lat: 1, gF: 1, wearF: 1, wearR: 1, tmp: 0 });
S.newMod = DEF_MOD;

/* ---------------- inizializzazione (una volta per auto, a ogni partenza) ---------------- */
S.init = (c, race) => {          // race = { laps, km, len }
  const F = CFG.fuel, kgLap = F.kgPerKm * race.km;
  const need = race.laps * kgLap * F.margin + F.reserve;
  const fstd = Math.min(F.cap, need);
  const f0 = race.fuel0 != null ? clamp(race.fuel0, 1, F.cap) : fstd;           // garage: carburante scelto dal giocatore (il peso medio di riferimento resta quello standard)
  c.sy = {
    cm: clamp((S.trackLoad[race.id] || 1.4) / 1.35, 0.9, 2.4), fuel: f0, fuel0: f0, mid: fstd / 2, pu: 80, puHot: 0, kgLap, kgU: kgLap / race.len, burned: 0, empty: false,
    mode: 'std', bat: CFG.bat.start, clipS: 0, eSum: 0,
    ot: { on: false, t: 0, s: 0, cool: 0, uses: 0 },
    bF: CFG.brk.start, bR: CFG.brk.start, bw: 0, brkEff: 1,
    aero: 0, hE: 0, dE: 0, bsc: S.batScale[race.id] || 1, wingRepairs: 0, cd: {}, aiT: 0, lapStartFuel: f0, lastLapBurn: 0, mfSum: 0, mfN: 0, hotT: 0, coldT: 0
  };
  c.mod = DEF_MOD();
  S.step(c, 0, { vmax: 640, rc: 'green', inPit: false, dirty: 0, otOk: false });
};

S.margin = (c, lapsLeft) => { const y = c.sy; return y ? y.fuel / y.kgLap - lapsLeft : 9; };     // giri di margine rispetto a un consumo "STANDARD"
S.fuelNeedMul = (c, lapsLeft) => { const y = c.sy; return (y && lapsLeft > 0.05) ? y.fuel / (lapsLeft * y.kgLap) : 9; };   // consumo massimo sostenibile (1 = standard)

const say = (y, env, key, vars, cd) => {
  if (!env.emit) return;
  if ((y.cd[key] || 0) > 0) return;
  y.cd[key] = cd || 30;
  env.emit(key, vars);
};

/* ---------------- passo del modello ---------------- */
S.step = (c, dt, env) => {
  const y = c.sy; if (!y) return;
  const F = CFG.fuel, M = CFG.modes[y.mode], B = CFG.bat, O = CFG.ot, K = CFG.brk, A = CFG.aero, ot = y.ot;
  const su = c.su || S.SU0 || (S.SU0 = window.Setup ? window.Setup.ID() : { acc: 1, vmax: 1, brk: 1, lat: 1, gF: 1, depK: 1, harvK: 1, id: true });   // setup (setup.js): identità per l'IA
  const rw = su.raw;
  const inp = c.input, v = c.speed || 0, vn = clamp(v / env.vmax, 0, 1), thr = inp.throttle || 0, brk = inp.brake || 0;
  for (const k in y.cd) if (y.cd[k] > 0) y.cd[k] -= dt;

  // ---- carburante: si consuma per distanza percorsa e per quanto gas si dà (e per la modalità motore)
  if (dt > 0 && y.fuel > 0 && !c.retired) {
    const dk = v * dt * y.kgU * (F.base + (1 - F.base) * thr) / F.avg * M.fuel;
    y.fuel = Math.max(0, y.fuel - dk); y.burned += dk; y.mfSum += M.fuel * dt; y.mfN += dt;
  }
  const wasEmpty = y.empty; y.empty = y.fuel <= 0.001;
  if (y.empty && !wasEmpty) say(y, env, 'fuelEmpty', null, 999);

  // ---- batteria: si ricarica frenando (e un po' a gas sollevato), si scarica spingendo e con l'Overtake
  if (dt > 0) {
    const q = c.bq || 0; y.eSum += q;
    let dB = 0, gain = q > 0 ? B.harvE * q * M.harv * su.harvK : 0, hc = 0, dd = 0;
    if (!(q > 0) && thr < 0.05 && brk < 0.05 && v > 150) { hc = B.harvCoast * (0.3 + 0.7 * vn) * M.harv * su.harvK; dB += hc; }
    if (thr > 0.05) { dd = B.dep * (y.bsc || 1) * thr * (0.35 + 0.65 * vn) * M.dep * su.depK; dB -= dd; }
    y.hE += gain + hc * dt; y.dE += dd * dt;               // energia recuperata e spesa (per tarare la batteria di ogni pista)
    if (ot.on) {
      dB -= O.drain; ot.t += dt;
      if (y.bat <= 0.015) S.otStop(c, 'bat', env);
      else if (ot.t > O.maxT) S.otStop(c, 'time', env);
      else if (!env.otOk) S.otStop(c, 'cond', env);
    } else if (ot.cool > 0) ot.cool -= dt;
    const was = y.bat; y.bat = clamp(y.bat + dB * dt + gain, 0, 1);
    ot.s += clamp((ot.on ? 1 : 0) - ot.s, -O.ramp * dt, O.ramp * dt);
    y.clipS += ((y.bat < B.clip ? 1 : 0) - y.clipS) * Math.min(1, dt * 2);
    if (y.bat < 0.12 && was >= 0.12) say(y, env, 'batLow', { p: Math.round(y.bat * 100) }, 60);
  }

  // ---- freni: il calore sale con la frenata (e con la velocità da cui si frena), scende con l'aria
  if (dt > 0) {
    const e = K.heatE * (c.bq || 0), air = (0.25 + 1.6 * vn) * (1 - 0.45 * (env.dirty || 0)) * K.cool * y.cm * (rw ? rw.coolB : 1);      // calore = energia cinetica smaltita dai freni
    y.bF += e * K.front - air * (y.bF - K.amb) * dt;
    y.bR += e * K.rear - air * (y.bR - K.amb) * dt;
    const hotT = Math.max(y.bF, y.bR);
    if (hotT > K.hot + 70) y.bw = Math.min(1, y.bw + dt * K.wear * clamp((hotT - K.hot - 70) / 150, 0, 3));
    if (hotT > K.hot) { y.hotT += dt; if (y.hotT > 0.6) say(y, env, 'brakeHot', { t: Math.round(hotT / 10) * 10 }, 50); }
    else y.hotT = Math.max(0, y.hotT - dt);
    if (Math.max(y.bF, y.bR) < K.cold && v > 330 && !env.inPit) { y.coldT += dt; if (y.coldT > 3) say(y, env, 'brakeCold', null, 90); }
    else y.coldT = Math.max(0, y.coldT - dt);
  }
  const effF = S.brakeEff(y.bF), effR = S.brakeEff(y.bR);
  y.brkEff = (K.front * effF + K.rear * effR) * (1 - K.wearK * y.bw);

  // ---- moltiplicatori per la fisica e per l'IA
  // ---- power unit: temperatura (solo con un setup del garage). Più carico (gas, modalità SPINGI, Overtake) e meno aria (bassa velocità, fiancate chiuse, caldo) = più calda;
  //      oltre ~112 °C la potenza viene ridotta (accelerazione e velocità massima), come i limiti di temperatura di una PU vera
  let puD = 0;
  if (dt > 0 && !su.id && rw) {
    const load = (0.40 + 0.60 * thr) * (y.mode === 'push' ? 1.15 : y.mode === 'save' ? 0.85 : 1) * (1 + 0.35 * ot.s);
    const eq = 78 + 22 * load / (rw.coolPU * (0.45 + 0.55 * vn));
    y.pu += (eq - y.pu) * (1 - Math.exp(-dt / 14));
    if (y.pu > 108) { y.puHot += dt; if (y.puHot > 1.5) say(y, env, 'puHot', { t: Math.round(y.pu) }, 70); } else y.puHot = Math.max(0, y.puHot - dt);
  }
  if (!su.id) puD = clamp((y.pu - 112) / 30, 0, 1);
  const df = y.fuel - y.mid, m = c.mod, ae = y.aero;
  m.acc = (1 - F.kAcc * df) * M.acc * (1 + O.acc * ot.s) * (1 - (1 - B.clipAcc) * y.clipS) * (y.empty ? F.emptyAcc : 1) * su.acc * (1 - 0.14 * puD);
  m.vmax = (1 - F.kVmax * df) * M.vmax * (1 + O.vmax * ot.s) * (1 - (1 - B.clipV) * y.clipS) * (1 + A.vmax * ae) * (y.empty ? F.emptyVmax : 1) * su.vmax * (1 - 0.035 * puD);
  m.brk = (1 - F.kBrk * df) * y.brkEff * su.brk;
  m.lat = (1 - F.kLat * df) * (1 - A.lat * ae) * su.lat;
  m.gF = (1 - A.front * ae) * su.gF;
  m.wearF = (1 + F.kWear * df) * (1 + A.wearF * ae);
  m.wearR = (1 + F.kWear * df) * M.wear;
  m.tmp = M.tmp;
};

/* efficienza dei freni in funzione della temperatura: freddi mordono poco, nella finestra rendono, surriscaldati vanno in fading */
S.brakeEff = T => {
  const K = CFG.brk;
  if (T < K.cold) return 0.80 + 0.20 * clamp((T - 100) / (K.cold - 100), 0, 1);
  if (T <= 850) return 1;
  if (T <= 1000) return 1 - 0.20 * (T - 850) / 150;
  return Math.max(0.35, 0.80 - 0.45 * (T - 1000) / 250);                        // fading: oltre i 1000 °C si frena quasi il doppio più lungo
};
S.brakeBand = c => {                            // 0 freddi, 1 ok, 2 caldi, 3 fading
  const y = c.sy, T = Math.max(y.bF, y.bR);
  return T < CFG.brk.cold ? 0 : T <= 800 ? 1 : T <= 950 ? 2 : 3;
};

/* ---------------- modalità motore ---------------- */
S.setMode = (c, key) => { const y = c.sy; if (!y || !CFG.modes[key] || y.mode === key) return false; y.mode = key; return true; };
S.cycleMode = (c, dir) => {
  const y = c.sy; if (!y) return null;
  const o = CFG.order, i = o.indexOf(y.mode), n = o[(i + (dir || 1) + o.length) % o.length];
  y.mode = n; return n;
};

/* ---------------- Overtake Mode ---------------- */
// disponibile solo se: batteria sufficiente, auto davanti entro O.gapT secondi, bandiera verde, in pista e abbastanza veloci
S.otCheck = (c, env) => {
  const y = c.sy, O = CFG.ot, ot = y.ot;
  if (ot.on) return { ok: true, on: true };
  if (c.pit || c.retired || c.blow) return { ok: false, why: 'pit' };
  if (!env.otOk) return { ok: false, why: 'flag' };
  if (y.empty) return { ok: false, why: 'fuel' };
  if (y.bat < O.minBat) return { ok: false, why: 'bat' };
  if (ot.cool > 0) return { ok: false, why: 'cool' };
  if ((c.speed || 0) * env.kmh < O.minKmh || c.surf >= 2) return { ok: false, why: 'speed' };
  if (!(env.gapT <= O.gapT)) return { ok: false, why: env.gapT == null || !isFinite(env.gapT) ? 'lead' : 'gap' };
  return { ok: true };
};
S.otToggle = (c, env) => {
  const y = c.sy, ot = y.ot;
  if (ot.on) { S.otStop(c, 'manual', env); return { ok: true, on: false }; }
  const r = S.otCheck(c, env); if (!r.ok) return r;
  ot.on = true; ot.t = 0; ot.uses++;
  return { ok: true, on: true };
};
S.otStop = (c, why, env) => {
  const y = c.sy, ot = y.ot; if (!ot.on) return;
  ot.on = false; ot.cool = CFG.ot.cool;
  if (why !== 'manual' && env && env.emit) env.emit('otEnd', { why, p: Math.round(y.bat * 100) });
};

/* ---------------- ala anteriore ---------------- */
// n = versore dal nostro baricentro verso ciò che abbiamo colpito; vn = velocità di avvicinamento (u/s)
S.hit = (c, nx, ny, vn, env) => {
  const y = c.sy; if (!y) return 0;
  const fd = Math.cos(c.a) * nx + Math.sin(c.a) * ny;         // >0: abbiamo colpito col muso
  if (fd < 0.3 || vn < 150 || (y.cd.hit || 0) > 0) return 0;
  y.cd.hit = 0.3;                                              // un urto vale una volta sola anche se i punti di contatto sono più d'uno
  const add = clamp((vn - 150) / 450, 0, 0.45) * clamp((fd - 0.2) / 0.6, 0.35, 1);
  y.aero = Math.min(1, y.aero + add);
  if (env && env.emit) { env.emit(y.aero > CFG.aero.adviseAt ? 'wingBig' : 'wingHit', { p: Math.round(y.aero * 100) }); }
  return add;
};
// danno all'ala anteriore da un urto (crash.js): stesso valore `aero` dell'urto di prima, quindi stesso avviso radio e stessa riparazione ai box
S.wingDamage = (c, add, env) => {
  const y = c.sy; if (!y || !(add > 0)) return 0;
  y.aero = Math.min(1, y.aero + add);
  if (env && env.emit) env.emit(y.aero > CFG.aero.adviseAt ? 'wingBig' : 'wingHit', { p: Math.round(y.aero * 100) });
  return add;
};
S.wingNeeded = c => !!(c.sy && c.sy.aero >= CFG.aero.minRepair);
/* costo reale dell'ala rovinata: secondi persi per giro (misurati: 40% ≈ 0,4 s, 100% ≈ 2 s) contro i secondi fermi del cambio */
S.wingLapLoss = a => 2.0 * a * a + 0.2 * a;
S.wingWorth = (c, lapsLeft, extra) => {          // extra = secondi in più se la sosta si fa solo per l'ala (traversata della pit lane)
  const y = c.sy; if (!y || y.aero < CFG.aero.minRepair) return false;
  return S.wingLapLoss(y.aero) * Math.max(0, lapsLeft) > CFG.aero.fixT * 0.85 + (extra || 0);
};
S.repairWing = c => { const y = c.sy; if (!y) return; y.aero = 0; y.wingRepairs++; };

/* ---------------- IA: sceglie modalità motore e Overtake con le stesse regole del giocatore ---------------- */
S.aiTick = (c, dt, getX) => {           // getX(c) -> { lapsLeft, gapT (auto davanti), behindT (auto dietro), rc, env }: si calcola solo quando scatta il timer
  const y = c.sy; if (!y) return;
  y.aiT -= dt; if (y.aiT > 0) return; y.aiT = 0.45 + Math.random() * 0.2;
  const X = getX(c);
  const m = S.fuelNeedMul(c, X.lapsLeft), ot = y.ot;
  let want = 'std';
  if (m < (y.mode === 'save' ? 1.02 : 0.97)) want = 'save';                       // isteresi: non rimbalza tra le modalità
  else if (X.rc !== 'green') want = 'save';
  else if (m > 1.12 && (X.gapT < 1.0 || X.behindT < 0.6) && y.bat > 0.25) want = 'push';
  S.setMode(c, want);
  if (ot.on) { if (ot.t > 4 + (c.i % 3) || y.bat < 0.15) S.otStop(c, 'manual', X.env); }
  else if (X.rc === 'green' && X.gapT < 1.2 && y.bat > 0.45 && !y.empty && Math.random() < 0.55) S.otToggle(c, X.env);
};

S.lapDone = (c, lapsLeft, env) => {      // al traguardo: radio sul carburante
  const y = c.sy; if (!y) return;
  y.lastLapBurn = y.lapStartFuel - y.fuel; y.lapStartFuel = y.fuel;
  if (!env.emit || lapsLeft < 0.6) return;
  const mg = S.margin(c, lapsLeft), need = S.fuelNeedMul(c, lapsLeft);
  if (mg < 0) say(y, env, 'fuelCrit', { p: Math.max(1, Math.round((1 - need) * 100)), l: Math.max(0, Math.floor(y.fuel / y.kgLap)) }, 50);
  else if (mg < 0.6) say(y, env, 'fuelLow', { m: mg.toFixed(1) }, 120);
  if (y.aero >= CFG.aero.adviseAt && S.wingWorth(c, lapsLeft - 0.5, 0)) say(y, env, 'wingBox', { p: Math.round(y.aero * 100) }, 90);
};

S.info = (c, lapsLeft) => {
  const y = c.sy; if (!y) return null;
  return { fuel: y.fuel, margin: S.margin(c, lapsLeft), need: S.fuelNeedMul(c, lapsLeft), bat: y.bat, pu: y.pu, mode: y.mode, ot: y.ot, bF: y.bF, bR: y.bR, band: S.brakeBand(c),
           eff: y.brkEff, aero: y.aero, empty: y.empty };
};
})();
