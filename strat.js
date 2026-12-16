/* strat.js — strategia di gara: distacchi cronometrati, ritmo, degrado e analisi di undercut / overcut.
   Tutto parte da dati veri della simulazione, nessun consiglio è casuale:
   · distacchi = tempi di passaggio in 32 settori per giro (come il cronometraggio ufficiale), non stime a vista;
   · ritmo   = mediana degli ultimi giri puliti di OGNI auto (niente SC, gialle, soste, giro 1), depurata dal grip delle gomme di quel giro;
   · degrado = lo stesso modello gomme del gioco (tyres.js: mescola, usura, ritmo di consumo osservato dell'auto);
   · perdita di una sosta = misurata sulle soste vere della gara (tempo settore-ingresso → settore-uscita meno lo stesso tratto del giro prima).
   Le funzioni sono pure rispetto al gioco: game.js passa un contesto X con le poche cose che servono. */
(() => {
'use strict';
const T = window.Tyres;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const med = a => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y), n = b.length; return n % 2 ? b[(n - 1) >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2; };

const CFG = window.APEX_STRAT = {
  S: 32,                 // settori di cronometraggio per giro
  kLap: 0.60, kExp: 1.15, // perdita di giro = kLap × (1 − aderenza)^kExp × tempo sul giro (misurato in gioco con gomme forzate: errore < 0,05 s)
  lossFrac: 0.345,       // prima della prima sosta vera: perdita stimata = frazione del giro (misurata sulle piste di gioco: 0,33-0,37)
  scKeep: 0.5, vscKeep: 0.68,   // sotto SC/VSC il gruppo è lento: della perdita di una sosta resta solo questa parte
  stopWear: 75,          // % di usura media a cui si stima che un rivale si fermi
  minGain: 0.8,          // margine minimo (s) per parlare di undercut/overcut «conveniente»: nei test (51 soste) con margine ≥ 0,8 s l'auto è davvero davanti nel 73% dei casi, con ≥ 2,5 s nell'83%
  maxStay: 3,            // quanti giri al massimo si ipotizza che l'altro resti fuori dopo la nostra sosta
  trafficGap: 1.6, trafficPen: 0.6,    // rientro a meno di 1,6 s da una macchina più lenta: ~0,6 s persi nel traffico
  windowSlack: 0.7,      // finestra di sosta = giri in cui il tempo totale è entro 0,7 s dall'ottimo
  maxSelf: 4,            // sosta anticipata: oltre questi secondi persi sul totale della gara non si consiglia
  threatGap: 3.4,        // sotto questo distacco (s) un rivale dietro può essere una minaccia strategica
  closeRate: 0.30,       // s/giro di ritmo in più per parlare di «rimonta»
  fallbackSpeed: 490     // u/s medi sul giro (prima di avere giri veri)
};

const S = window.Strat = { cfg: CFG, pitLoss: null, obs: 0, log: [], X: null, ev: [], tf: { S: null, M: null, H: null } };

const newSt = () => ({ ts: {}, s: -999, gS: 0, gT: 0, dirty: true, pitLap: false, clean: [], base: null, rateMul: null, pend: null, pitIn: null, aiT: 0, an: null, anT: -9, stopAt: -1, covered: -1, lastLap: 0, stops: 0, thr: -9, seen: [] });

S.reset = (cars, X) => {
  S.X = X; S.tf = { S: null, M: null, H: null }; S.pitLoss = null; S.obs = 0; S.log.length = 0; S.ev.length = 0; S.rep = { car: null, gap: 0, t: -99 }; S.lastMsg = {};
  for (const c of cars) { c.st = newSt(); }
};

/* ---------------------------------------------------------------- cronometraggio */
S.tick = (c, dt, X) => {
  const st = c.st; if (!st || c.retired) return;
  const s = Math.floor(X.progress(c) * CFG.S / X.N);
  if (s > st.s) { st.ts[s] = X.t; st.s = s; }
  st.gS += (c.grip || 1) * dt; st.gT += dt;
  if (X.rc !== 'green' || X.yellow(c) || c.pit) st.dirty = true;
};
// secondi di vantaggio di o su c (>0: o davanti), dai tempi di passaggio nell'ultimo settore comune
S.rel = (c, o) => {
  const a = c.st, b = o.st; if (!a || !b) return 0;
  const s = Math.min(a.s, b.s), ta = a.ts[s], tb = b.ts[s];
  return ta != null && tb != null ? ta - tb : 0;
};

/* ---------------------------------------------------------------- ritmo */
const lossF = g => CFG.kLap * Math.pow(Math.max(0, 1 - g), CFG.kExp);
const lapTime = (base, g) => base * (1 + lossF(g));
// aderenza prevista: modello gomme × fattore termico osservato (le mescole dure in pista fredda non stanno mai in finestra: lo si impara dai giri veri)
const gripAt = (cmp, w, sev, tf) => clamp(T.baseGrip(cmp) * T.wearGrip(cmp, sev, w) * (tf == null ? 1 : tf), T.cfg.grip.min, 1.02);
const nomRate = (cmp, sev) => T.race.noWear ? 0 : 100 / (T.cfg.compounds[cmp].life[sev] * T.race.scale);   // % di usura media a giro di una gomma «media»
const wMean = Sy => (Sy.wear[0] + Sy.wear[1] + Sy.wear[2] + Sy.wear[3]) / 4;

S.lap = (c, lt, bad, X) => {                // al traguardo (giro completo)
  const st = c.st; if (!st) return;
  const g = st.gT > 0 ? st.gS / st.gT : (c.grip || 1);
  if (!st.dirty && !bad && !st.pitLap && c.crossings >= 3 && lt > 5) {
    st.clean.push(lt / (1 + lossF(g)));                      // ritmo «a gomme perfette» di quel giro
    if (st.clean.length > 3) st.clean.shift();
    st.base = med(st.clean);
  }
  if (c.ty && c.ty.laps >= 0.8 && c.ty.rate > 0.02) { const nr = nomRate(c.ty.cmp, X.sev); if (nr > 0) st.rateMul = clamp(c.ty.rate / nr, 0.5, 3); }
  if (c.ty && c.ty.laps >= 1.6 && !st.dirty && !bad && !st.pitLap && g > 0.3) {              // fattore termico = aderenza vera / aderenza da usura, su giri puliti
    const Sy = c.ty, nr = nomRate(Sy.cmp, X.sev), wm = Math.max(0, wMean(Sy) - nr * (st.rateMul || 1) * 0.5), model = T.baseGrip(Sy.cmp) * T.wearGrip(Sy.cmp, X.sev, wm);
    if (model > 0.3) { const f = clamp(g / model, 0.8, 1.05); st.tf = st.tf == null ? f : st.tf * 0.6 + f * 0.4; const o = S.tf[Sy.cmp]; S.tf[Sy.cmp] = o == null ? f : o * 0.85 + f * 0.15; }
  }
  st.gS = st.gT = 0; st.dirty = false; st.pitLap = false; st.lastLap = lt;
};
const baseOf = (c, X) => {
  if (c.st && c.st.base) return c.st.base;
  const bs = []; for (const o of X.cars) if (o.st && o.st.base && !o.retired) bs.push(o.st.base);
  return med(bs) || X.len / CFG.fallbackSpeed;
};
S.refLap = X => { const b = []; for (const o of X.cars) if (o.st && o.st.base && !o.retired) b.push(o.st.base); return med(b) || X.len / CFG.fallbackSpeed; };
S.lossBase = X => S.pitLoss != null ? S.pitLoss : CFG.lossFrac * S.refLap(X);
S.lossNow = X => {                                   // sotto SC/VSC il gruppo è lento: il risparmio è quello geometrico di direzione gara (rcPitSaving), un solo conto per tutti
  const L = S.lossBase(X); if (X.rc === 'green') return L;
  const sv = X.saving ? X.saving() : L * (1 - (X.rc === 'sc' ? CFG.scKeep : CFG.vscKeep));
  return Math.max(L * 0.25, L - sv);
};

/* ---------------------------------------------------------------- soste vere: misura della perdita */
S.pit = (c, what, X) => {
  const st = c.st; if (!st) return;
  if (what === 'in') {
    st.pitIn = { s0: st.s, t: X.t, ok: X.rc === 'green' }; st.pitLap = true;
    for (const o of X.cars) if (o !== c && o.st && !o.retired) {
      o.st.thr = -9; const r = S.rel(o, c);
      if (Math.abs(r) < 30) { o.st.seen = (o.st.seen || []).filter(e => X.t - e.t < 400); o.st.seen.push({ car: c, rel0: r, t: X.t }); }   // dove stava quel rivale rispetto a me quando è entrato ai box
    }
    S.ev.push({ k: 'in', c, t: X.t, lap: c.crossings, rc: X.rc });
  } else if (what === 'out' && st.pitIn) {
    st.pend = st.pitIn; st.pend.sOut = st.s; st.pitIn = null; st.stops++; st.stopAt = X.t; st.pitLap = true;
    S.ev.push({ k: 'out', c, t: X.t, lap: c.crossings });
  }
};
const settlePit = (c, X) => {                // chiude la misura quando l'auto ha passato il primo settore dopo l'uscita
  const st = c.st, p = st && st.pend; if (!p || st.s <= p.sOut) return;
  st.pend = null;
  if (!p.ok || X.rc !== 'green') return;
  const S0 = p.s0, S1 = st.s, n = CFG.S;
  const a = st.ts[S1], b = st.ts[S0], a0 = st.ts[S1 - n], b0 = st.ts[S0 - n];
  if (a == null || b == null || a0 == null || b0 == null) return;
  const loss = (a - b) - (a0 - b0);
  if (loss < 4 || loss > 60) return;
  S.pitLoss = S.pitLoss == null ? loss : S.pitLoss * 0.7 + loss * 0.3; S.obs++;
};

/* ---------------------------------------------------------------- previsione di giro */
// stato gomme di un'auto: { cmp, w (usura media %), mul (consumo rispetto al nominale), g (aderenza attuale) }
const tyreOf = (c, X) => {
  const Sy = c.ty; if (!Sy) return null;
  const nr = nomRate(Sy.cmp, X.sev);
  const mul = Sy.laps >= 0.8 && Sy.rate > 0.02 && nr > 0 ? clamp(Sy.rate / nr, 0.5, 3) : (c.st && c.st.rateMul) || 1;
  return { cmp: Sy.cmp, w: wMean(Sy), mul, g: c.grip || 1, laps: Sy.laps, tf: c.st && c.st.tf != null ? c.st.tf : S.tf[Sy.cmp] };
};
const lapOn = (base, t, j, X) => lapTime(base, gripAt(t.cmp, Math.min(140, t.w + nomRate(t.cmp, X.sev) * t.mul * j), X.sev, t.tf));
const needOther = (c, X) => X.rule && !(c.used && c.used.length >= 2);

// giri attesi prima che un rivale si fermi (stima dall'usura osservata)
const stopIn = (o, X) => {
  const t = tyreOf(o, X); if (!t) return CFG.maxStay;
  const r = Math.max(0.05, nomRate(t.cmp, X.sev) * t.mul);
  return Math.max(0, (CFG.stopWear - t.w) / r);
};

// finestra di sosta ottimale da un confronto di tempi totali (n = giri ancora da fare con queste gomme prima di fermarsi)
S.window = (c, X) => {
  const t = tyreOf(c, X); if (!t || T.race.noWear) return null;
  const base = baseOf(c, X), nL = Math.floor(X.lapsLeft(c) - 0.35), L = S.lossBase(X);
  if (nL < 2) return null;
  const nCap = Math.min(nL, 40), costs = [];
  const needDiff = needOther(c, X);
  let cum = 0;
  for (let n = 0; n <= nCap; n++) {
    if (n > 0) cum += lapOn(base, t, n, X);
    const w = t.w + nomRate(t.cmp, X.sev) * t.mul * n;
    let cost;
    if (n === nL) cost = needDiff || w > 100 ? Infinity : cum;
    else {
      const left = nL - n, nc = T.recommend(t.cmp, left, X.sev, needDiff), nr = nomRate(nc, X.sev) * t.mul;
      let s = cum + L; for (let j = 1; j <= left; j++) s += lapTime(base, gripAt(nc, Math.min(140, nr * j), X.sev, S.tf[nc]));
      cost = w > 100 ? Infinity : s;
    }
    costs.push(cost);
  }
  let best = Infinity, bn = -1; costs.forEach((v, n) => { if (v < best) { best = v; bn = n; } });
  if (!isFinite(best)) return null;
  let from = bn, to = bn; costs.forEach((v, n) => { if (v <= best + CFG.windowSlack) { if (n < from) from = n; if (n > to) to = n; } });
  const stay = costs[nL] != null && isFinite(costs[nL]) ? costs[nL] : Infinity;
  return { from, best: bn, to, nL, noStop: bn === nL, cost0: costs[0], costBest: best, self: costs[0] - best, stay: stay - best };
};

/* ---------------------------------------------------------------- analisi completa per un'auto */
S.rank = X => X.cars.filter(o => o.st && !o.retired).sort((a, b) => X.progress(b) - X.progress(a));

S.analyze = (c, X, force) => {
  const st = c.st; if (!st || !c.ty || c.retired) return null;
  if (!force && st.an && X.t - st.anT < 0.45) return st.an;
  if (!X._rlT || X.t - X._rlT > 2 || X.t < X._rlT) { X.refLapT = S.refLap(X); X._rlT = X.t; }
  const rl = X.refLapT, t = tyreOf(c, X), base = baseOf(c, X), L = S.lossNow(X);
  const out = { t: X.t, L, Lbase: S.lossBase(X), win: S.window(c, X), under: null, over: null, threat: null, cover: null, rejoin: null, closing: null, chasing: null, wait: 0, newCmp: null };
  const nL = Math.floor(X.lapsLeft(c) - 0.35), noWear = T.race.noWear;
  const order = S.rank(X), me = order.indexOf(c);
  const A = me > 0 ? order[me - 1] : null, B = me >= 0 && me < order.length - 1 ? order[me + 1] : null;
  const gA = A ? Math.max(0.05, S.rel(c, A)) : null, gB = B ? Math.max(0.05, -S.rel(c, B)) : null;
  out.A = A; out.B = B; out.gA = gA; out.gB = gB; out.pos = me + 1; out.n = order.length;
  const newCmp = t ? T.recommend(t.cmp, Math.max(1, nL), X.sev, needOther(c, X)) : null;
  out.newCmp = newCmp;
  const newRate = t ? nomRate(newCmp, X.sev) * t.mul : 0;
  const mine = j => lapTime(base, gripAt(newCmp, Math.min(140, newRate * j), X.sev, S.tf[newCmp]));         // il mio giro j con gomme nuove
  const myOld = j => lapOn(base, t, j, X);                                   // il mio giro j restando fuori
  const lapNow = o => lapTime(baseOf(o, X), o.grip || 1);

  // dove si rientrerebbe fermandosi adesso
  { let ahead = 0, nextA = null, dA = 1e9, nextB = null, dB = 1e9;
    for (const o of order) { if (o === c) continue; const r = S.rel(c, o) + L;      // r>0: o resterebbe davanti
      if (r > 0) { ahead++; if (r < dA) { dA = r; nextA = o; } } else if (-r < dB) { dB = -r; nextB = o; } }
    const tr = !!(t && nextA && dA < CFG.trafficGap && lapNow(nextA) > mine(1) - 0.05);   // dietro a una macchina non più veloce di me con gomme nuove
    out.rejoin = { pos: ahead + 1, carA: nextA, dA: nextA ? dA : null, carB: nextB, dB: nextB ? dB : null, traffic: tr };
  }
  if (noWear || !t || nL < 2) { st.an = out; st.anT = X.t; return out; }
  if (out.win) out.wait = myOld(1) - mine(1);                                                // quanto costa un giro in più (gomme attuali contro nuove)
  const trafficPen = out.rejoin.traffic ? CFG.trafficPen : 0;

  // UNDERCUT sull'auto davanti: io fermo, lei resta fuori k giri
  if (A && !A.pit && A.ty && gA < 25 && !st.pitIn) {
    const ta = tyreOf(A, X), baseA = baseOf(A, X), k = clamp(Math.round(stopIn(A, X)), 1, CFG.maxStay);
    const freshA = !!(A.st && A.st.stopAt > 0 && X.t - A.st.stopAt < 1.6 * rl);             // ha appena cambiato: niente da attaccare
    let sum = 0; const per = []; for (let j = 1; j <= 4; j++) { const d = lapOn(baseA, ta, j, X) - mine(j); per.push(d); if (j <= k) sum += d; }
    const margin = sum - trafficPen - gA, self = out.win ? out.win.self : 0;
    out.under = { car: A, gap: gA, k, gain: sum - trafficPen, margin, self, fresh: freshA, per,
      ok: !freshA && margin >= CFG.minGain && self <= CFG.maxSelf && nL >= 3 && t.w >= 18 };
  }
  // OVERCUT: un rivale che stava davanti ha fermato e io resto fuori k giri con gomme che reggono, contro le sue nuove
  if (st.seen && st.seen.length) {
    let bestO = null;
    for (const e of st.seen) {
      const R = e.car; if (!R.ty || R.retired || R.pit || e.rel0 <= 0 || !R.st || !(R.st.stopAt > 0) || X.t - R.st.stopAt > 3.2 * rl) continue;
      const tr = tyreOf(R, X), baseR = baseOf(R, X); let sum = 0, best = null;
      for (let k = 1; k <= 4; k++) {
        if (t.w + nomRate(t.cmp, X.sev) * t.mul * k > 92 || k > nL - 2) break;
        sum += lapOn(baseR, tr, k, X) - myOld(k);
        const m = sum - e.rel0;                                       // dopo le due soste sono davanti se il guadagno di ritmo supera il distacco di prima
        if (!best || m > best.margin) best = { k, margin: m, gain: sum };
      }
      if (best && (!bestO || best.margin > bestO.margin)) bestO = { car: R, gap: e.rel0, k: best.k, gain: best.gain, margin: best.margin, ok: best.margin >= CFG.minGain };
    }
    out.over = bestO;
  }
  // MINACCIA da dietro: B ferma subito, io resto fuori un giro con gomme vecchie contro le sue nuove (poi copro)
  if (B && !B.pit && B.ty && gB < CFG.threatGap + 2 && !(B.st.stopAt > 0 && X.t - B.st.stopAt < 3 * rl)) {
    const tb = tyreOf(B, X), baseB = baseOf(B, X), nb = T.recommend(tb.cmp, Math.max(1, Math.floor(X.lapsLeft(B) - 0.35)), X.sev, needOther(B, X));
    const rB = nomRate(nb, X.sev) * tb.mul, sum = myOld(1) - lapTime(baseB, gripAt(nb, Math.min(140, rB), X.sev, S.tf[nb]));
    out.threat = { car: B, gap: gB, gain: sum, margin: sum - gB, ok: gB < CFG.threatGap && sum >= 0.5 && sum - gB > -0.15 && tb.w >= 20 && nL >= 3 };
  }
  // COPERTURA: un rivale che stava dietro di noi ha appena fermato e si avvicina con gomme nuove: conviene rientrare finché si esce ancora davanti a lui
  if (st.seen && st.seen.length) {
    let bc = null;
    for (const e of st.seen) {
      const R = e.car; if (!R.ty || R.retired || R.pit || e.rel0 >= 0 || e.rel0 < -(CFG.threatGap + 1.5) || !R.st || !(R.st.stopAt > 0) || X.t - R.st.stopAt > 3 * rl) continue;
      const dB = -S.rel(c, R) - L;                                   // distacco da R se fermassimo adesso (>0: restiamo davanti)
      if (dB <= 0.2) continue;
      const tr = tyreOf(R, X), d1 = Math.max(0, myOld(1) - lapOn(baseOf(R, X), tr, 1, X)), slack = dB - d1;
      if (!bc || slack < bc.slack) bc = { car: R, dB, d1, slack, ok: nL >= 3 && t.w >= 18 && slack <= 1.4 };
    }
    out.cover = bc;
  }
  // RITMO relativo: chi sta recuperando
  { const mineNow = lapOn(base, t, 0.5, X);
    if (B && gB >= 0.7 && gB < 7) { const tb = tyreOf(B, X); const dp = mineNow - lapOn(baseOf(B, X), tb, 0.5, X); if (dp >= CFG.closeRate) out.closing = { car: B, gap: gB, rate: dp, eta: Math.max(0, (gB - 0.9) / dp) }; }
    if (A && gA >= 0.7 && gA < 8) { const ta = tyreOf(A, X); const dp = lapOn(baseOf(A, X), ta, 0.5, X) - mineNow; if (dp >= CFG.closeRate) out.chasing = { car: A, gap: gA, rate: dp, eta: Math.max(0, (gA - 0.9) / dp) }; }
  }
  st.an = out; st.anT = X.t; return out;
};

/* ---------------------------------------------------------------- IA: decide con la stessa analisi */
S.aiWant = (c, X, dt) => {
  const st = c.st; if (!st || !c.ty || T.race.noWear || X.rc !== 'green') return null;
  st.aiT -= dt; if (st.aiT > 0) return null; st.aiT = 0.8 + (c.i % 5) * 0.07;
  if (X.lapsLeft(c) < 3.2 || c.crossings < 2 || c.pit) return null;
  const an = S.analyze(c, X); if (!an) return null;
  const w0 = an.win; if (!w0 || w0.noStop || w0.from > 1 || w0.self > 1.2) return null;      // l'IA anticipa solo una sosta che farebbe comunque: dentro (o a 2 giri) dalla finestra ottimale
  const trait = c.plan && c.plan.strat != null ? c.plan.strat : 0.5;
  const t = c.ty;
  const wear = wMean(t);
  if (wear < 35 || X.t - (st.stratT || -999) < 4 * (X.refLapT || 50)) return null;   // gomme già usate e non più di una mossa strategica ogni 4 giri
  // undercut: la sosta ora batte l'auto davanti e non butta via troppe gomme
  if (an.under && an.under.ok && an.under.margin >= 0.8 + (1 - trait) * 0.6) { st.stratT = X.t; return 'under'; }
  // copertura: un rivale dietro ha già fermato (o sta per farlo) e resto fuori mi costa la posizione
  if (an.cover && an.cover.ok) { st.stratT = X.t; return 'cover'; }
  return null;
};
/* ---------------------------------------------------------------- radio del giocatore: contestuale e senza ripetizioni */
// say(key, vars, opt) -> boolean (Comms.push); calm() -> bool ; se un messaggio parte si aspetta prima del prossimo
const fmt = (v, d) => (+v).toFixed(d == null ? 1 : d).replace('.', X0.lang === 'it' ? ',' : '.');
let X0 = { lang: 'it' };
const tag = o => (o && o.tag) || '';
const SPOK = { 'ASTON M.': 'Aston Martin', 'RB RACING': 'RB Racing', 'RED BULL': 'Red Bull' };
const nm = o => { const t = (o && o.tag) || ''; return SPOK[t] || t.toLowerCase().replace(/(^|\s)\S/g, m => m.toUpperCase()); };   // nome parlato: «Ferrari», non «Scuderia Ferrari HP»
const cname = (k, X) => T.cfg.compounds[k][X.lang === 'it' ? 'nameIt' : 'name'].toLowerCase();
S.playerTick = (P, dt, X, io) => {
  X0 = X;
  const st = P.st; if (!st || !P.ty || P.pit || X.state !== 'racing' || P.retired || P.finished) return;
  S._tk = (S._tk || 0) + dt; if (S._tk < 0.5) return; S._tk = 0;
  const lastLap = X.lapsLeft(P) < 1.05;
  if (X.rc !== 'green') { return; }                       // sotto SC/VSC parlano già i messaggi di direzione gara
  const an = S.analyze(P, X, true); if (!an) return;
  const M = S.lastMsg, now = X.t, lap = P.crossings;
  const ok = (k, cool) => M[k] == null || now - M[k] >= cool;
  const nlap = n => X.lang === 'it' ? (n === 1 ? '1 giro' : n + ' giri') : (n === 1 ? '1 lap' : n + ' laps');
  const say = (k, vars, cool, opt, who) => {
    if (!io.calm()) return false; if (!ok(k, cool)) return false;
    const key = who ? k + '#' + who.i : null; if (key && st.said && st.said[key] != null && lap - st.said[key] < 4) return false;       // stesso rivale, stesso messaggio: non prima di 4 giri
    if (vars) { if (vars.n != null) vars.nl = nlap(vars.n); if (vars.k != null) vars.kl = nlap(vars.k); }
    if (io.say(k, vars, opt)) { M[k] = now; if (key) (st.said = st.said || {})[key] = lap; S.log.push({ t: now, k, vars }); return true; } return false; };
  if (P.pitIntent) return;                                // ha già deciso: niente consigli
  if (lap < 2 || lastLap) return;
  const w = an.win;
  // 1) un rivale è appena entrato ai box (evento vero, una volta per sosta): cosa succederebbe se rientrassimo adesso
  if (S.ev.length > 60) S.ev.splice(0, 30);
  for (const e of S.ev) {
    if (e.k !== 'in' || e.c === P || e.done) continue;
    e.done = true; if (now - e.t > 4 || st.stopAt >= e.t - 0.5) continue;           // niente «se rientri adesso» a chi ha già fermato
    const o = e.c, rel = S.rel(P, o); if (Math.abs(rel) > 14 || !an.rejoin) continue;
    if (say('rivalPit', { r: tag(o), rn: nm(o), c: cname(o.pitWant || (o.ty && o.ty.cmp) || 'M', X), p: an.rejoin.pos }, 10, { force: true }, o)) return;
  }
  // 2) copertura: il rivale dietro ha fermato e ancora adesso si esce davanti a lui
  if (an.cover && an.cover.ok && say('coverNow', { r: tag(an.cover.car), rn: nm(an.cover.car), g: fmt(an.cover.dB) }, 30, { force: true }, an.cover.car)) return;
  // 3) undercut conveniente sull'auto davanti
  if (an.under && an.under.ok && st.thr !== an.under.car.i) {
    if (say('underOk', { r: tag(an.under.car), rn: nm(an.under.car), g: fmt(an.under.gap), m: fmt(an.under.margin), p: an.rejoin.pos, k: an.under.k }, 35, null, an.under.car)) { st.thr = an.under.car.i; return; }
  }
  // 4) overcut possibile / minaccia strategica da dietro
  if (an.over && an.over.ok) { if (say('overOk', { r: tag(an.over.car), rn: nm(an.over.car), k: an.over.k, m: fmt(an.over.margin) }, 40, null, an.over.car)) return; }
  if (an.threat && an.threat.ok) { if (say('threatU', { r: tag(an.threat.car), rn: nm(an.threat.car), g: fmt(an.threat.gap), x: fmt(Math.max(0, an.threat.gain)) }, 45, null, an.threat.car)) return; }
  // 5) finestra di sosta (dal calcolo dei tempi totali)
  if (w && !w.noStop && w.from <= 1 && st.winLap !== (P.ty.born || 0)) {
    if (say('winOpen', { a: Math.max(0, w.from), b: Math.max(1, w.to), n: Math.max(1, w.best), x: fmt(Math.max(0.1, w.wait != null ? an.wait : 0.3)) }, 60)) { st.winLap = P.ty.born || 0; return; }
  }
  // 6) rimonta degli avversari / recupero sull'auto davanti
  if (an.closing && an.closing.eta <= 7 && an.closing.gap < 4.2) {
    const cl = an.closing; if (say('closing', { r: tag(cl.car), rn: nm(cl.car), x: fmt(cl.rate), g: fmt(cl.gap), n: Math.max(1, Math.round(cl.eta)) }, 55, null, cl.car)) return;
  }
  if (an.chasing && an.chasing.eta <= 8 && an.chasing.gap < 5) {
    const ch = an.chasing; if (say('chasing', { r: tag(ch.car), rn: nm(ch.car), x: fmt(ch.rate), g: fmt(ch.gap) }, 70, null, ch.car)) return;
  }
  // 7) distacchi: una volta per giro al massimo, solo se qualcosa è cambiato davvero
  if (lap !== st.repLap && (an.gA != null || an.gB != null)) {
    st.repLap = lap;
    const rp = S.rep, candA = an.A && an.gA != null && an.gA >= 0.5 && an.gA < 9 ? an.gA : null, candB = an.B && an.gB != null && an.gB >= 0.5 && an.gB < 9 ? an.gB : null;
    let pickB = candB != null && (candA == null || candB < candA - 0.6) && candB < 2.4;
    const car = pickB ? an.B : an.A, gap = pickB ? candB : candA;
    if (car && gap != null && (car !== rp.car || Math.abs(gap - rp.gap) >= 0.7) && now - rp.t >= 50) {
      if (say(pickB ? 'gapBehind' : 'gapAhead', { r: tag(car), rn: nm(car), g: fmt(gap) }, 40)) { rp.car = car; rp.gap = gap; rp.t = now; }
    }
  }
};

S.tickAll = (cars, X) => { for (const c of cars) if (c.st && c.st.pend) settlePit(c, X); };

/* testo breve per la scheda HUD */
S.hud = (P, X) => {
  const an = P && P.st && P.st.an; if (!an || P.pit || X.state !== 'racing') return null;
  if (an.under && an.under.ok) return { k: 'under', r: an.under.car.tag, v: an.under.margin };
  if (an.over && an.over.ok) return { k: 'over', r: an.over.car.tag, v: an.over.margin };
  if (an.threat && an.threat.ok) return { k: 'threat', r: an.threat.car.tag, v: an.threat.gap };
  if (an.win && !an.win.noStop && an.win.from <= 0) return { k: 'win', v: an.win.best };
  return null;
};
})();
