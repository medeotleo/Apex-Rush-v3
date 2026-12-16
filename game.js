/* =====================================================================
   APEX RUSH — mini F1 visto dall'alto
   Gioco 2D in HTML5 Canvas, nessuna dipendenza, nessun asset esterno.
   Tutto (pista, auto, alberi, suoni) è generato da codice.
   Licenza: MIT
   ===================================================================== */
(() => {
'use strict';

/* ------------------------------ utilità ------------------------------ */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const wrapAng = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function fmtTime(t) {
  if (t == null || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3);
}
const $ = id => document.getElementById(id);
function store(k, v) { try { if (v === undefined) return localStorage.getItem('apex.' + k); localStorage.setItem('apex.' + k, v); } catch (e) { return null; } }

/* ------------------------------ lingua ------------------------------- */
const I18N = {
  it: { cpPickT: 'SCEGLI LA TUA SCUDERIA', cpPickS: 'Guiderai la sua macchina per tutta la stagione', cpStart: 'INIZIA STAGIONE', frRace: 'GARA DI PROVA', frLap: 'GIRO LIBERO',
        resetInfo: 'Azzera i record e il campionato: si ricomincia da capo. Gli slot di salvataggio e i setup salvati restano.', resetText: 'Perderai i record di tutte le piste e la stagione di campionato in corso (scuderia, punti e classifiche). I 10 slot carriera e i setup salvati non vengono toccati. Non si può annullare.', resetDone: 'Progressi azzerati',
        laps: 'Durata', len5: '5 giri', lenHalf: 'Mezza gara', lenFull: 'Gara completa', lapsU: 'giri', noWearLbl: 'senza usura', warn5T: 'ATTENZIONE – MODALITÀ GARA 5 GIRI', warn5X: 'In questa modalità il consumo degli pneumatici è disattivato. Le gomme non subiranno degrado durante la gara.', warn5Ok: 'Conferma e parti', diff: 'Difficoltà', normal: 'Normale', bro: 'BRO?', dNormal: 'NORMAL', dExtreme: 'EXTREME', dF1: 'F1 PILOTS',
        autogas: 'Gas automatico', yes: 'Sì', no: 'No', go: 'CORRI', bestlap: 'Miglior giro',
        controls: 'Frecce / WASD · P pausa · M suono · Q E cambia scheda · Home: scorri o tocca a sinistra, oppure ← →, per cambiare auto · Invio scegli · Esc indietro', pause: 'PAUSA', resume: 'Riprendi', menu: 'Menu',
        over: 'LA TUA GARA È FINITA', overSub: 'Ritirato per cedimento di uno pneumatico.', overCrash: 'Ritirato: la macchina è distrutta dopo lo schianto.',
        result: 'RISULTATI', again: 'Rigioca', gas: 'GAS', brake: 'FRENO', lap: 'GIRO', fastest: 'GIRO VELOCE',
        wrong: 'CONTROMANO!', you: 'TU', newbest: 'Nuovo record personale!', racing: 'in gara', 
        finish: 'ARRIVO!', podium: 'Sul podio!', win: 'HAI VINTO!',
        cancel: 'Annulla', spd: 'Velocità', acc: 'Accelerazione', grip: 'Tenuta',

        pick: 'Scorri e tocca una pista per partire', round: 'ROUND', cancelled: 'GARA CANCELLATA', length: 'Lunghezza', firstgp: 'Primo GP', race: 'RACE', choose: 'SCEGLI', settings: 'Impostazioni', closeSt: 'Chiudi', resetBtn: 'Azzera tutti i progressi',
        resetTitle: 'Azzerare tutto?',
        resetOk: 'Azzera',

        numShort: 'N°', gear: 'MARCIA',
        tyres: 'GOMME', gripLbl: 'GRIP', boxNow: 'BOX!', boxThis: 'BOX QUESTO GIRO', pitLane: 'PIT LANE', limiter: 'LIMITATORE', pitStop: 'SOSTA', startTyres: 'GOMME DI PARTENZA', pickTyres: 'GOMME PER LA SOSTA',
        recTag: 'CONSIGLIATA', lifeLaps: '~{n} giri', assistLbl: 'Assistenza SC / VSC / gialle', assistInfo: 'Attiva: il limitatore porta l\'auto alla velocità imposta da Safety Car, VSC e bandiere gialle (come il limitatore box). Disattiva: guidi tu e il sistema controlla davvero velocità, delta e sorpassi, con penalità.', radioInfo: 'Messaggi vocali dell\'ingegnere di pista per gomme e box.', penTyres: 'pen. gomme', stopLbl: 'sosta', stopsLbl: 'soste', boxBtn: 'BOX', boxOff: 'BOX non disponibile nell\'ultimo giro', pitNoLane: 'Questa pista non ha una corsia box' },
  en: { cpPickT: 'CHOOSE YOUR TEAM', cpPickS: 'You will drive its car for the whole season', cpStart: 'START SEASON', frRace: 'PRACTICE RACE', frLap: 'FREE LAP',
        resetInfo: 'Resets the records and the current championship: start again from scratch. Your save slots and saved setups are kept.', resetText: 'You will lose the records on every track and the current championship season (team, points and standings). Your 10 career save slots and saved setups are NOT touched. This cannot be undone.', resetDone: 'Progress reset',
        laps: 'Length', len5: '5 laps', lenHalf: 'Half race', lenFull: 'Full race', lapsU: 'laps', noWearLbl: 'no wear', warn5T: 'ATTENTION – 5-LAP RACE MODE', warn5X: 'In this mode tyre wear is disabled. Tyres will not degrade during the race.', warn5Ok: 'Confirm and start', diff: 'Difficulty', normal: 'Normal', bro: 'BRO?', dNormal: 'NORMAL', dExtreme: 'EXTREME', dF1: 'F1 PILOTS',
        autogas: 'Auto throttle', yes: 'On', no: 'Off', go: 'RACE', bestlap: 'Best lap',
        controls: 'Arrows / WASD · P pause · M mute · Q E switch tab · Home: swipe, tap the left side or ← → to change car · Enter select · Esc back', pause: 'PAUSED', resume: 'Resume', menu: 'Menu',
        over: 'YOUR RACE IS OVER', overSub: 'Retired due to tire failure.', overCrash: 'Retired: the car was destroyed in the crash.',
        result: 'RESULTS', again: 'Race again', gas: 'GAS', brake: 'BRAKE', lap: 'LAP', fastest: 'FASTEST LAP',
        wrong: 'WRONG WAY!', you: 'YOU', newbest: 'New personal best!', racing: 'racing', 
        finish: 'FINISH!', podium: 'Podium!', win: 'YOU WON!',
        cancel: 'Cancel', spd: 'Top speed', acc: 'Acceleration', grip: 'Handling',

        pick: 'Swipe and tap a track to race', round: 'ROUND', cancelled: 'CANCELLED', length: 'Length', firstgp: 'First GP', race: 'RACE', choose: 'CHOOSE', settings: 'Settings', closeSt: 'Close', resetBtn: 'Reset all progress',
        resetTitle: 'Reset everything?',
        resetOk: 'Reset',

        numShort: 'No.', gear: 'GEAR',
        tyres: 'TYRES', gripLbl: 'GRIP', boxNow: 'BOX!', boxThis: 'BOX THIS LAP', pitLane: 'PIT LANE', limiter: 'LIMITER', pitStop: 'STOP', startTyres: 'STARTING TYRES', pickTyres: 'PIT STOP TYRES',
        recTag: 'RECOMMENDED', lifeLaps: '~{n} laps', assistLbl: 'SC / VSC / yellow assist', assistInfo: 'On: a limiter holds the car at the speed imposed by Safety Car, VSC and yellow flags (like the pit limiter). Off: you drive and the system really checks speed, delta and overtaking, with penalties.', radioInfo: 'Race engineer voice messages about tyres and pit stops.', penTyres: 'tyre pen.', stopLbl: 'stop', stopsLbl: 'stops', boxBtn: 'BOX', boxOff: 'BOX not available on the final lap', pitNoLane: 'This track has no pit lane' }
};
const LANG = 'en';                                  // il gioco è tutto in inglese (le stringhe italiane restano nel codice, ma non si usano)
const tr = k => (I18N[LANG][k] != null ? I18N[LANG][k] : k);
const L2 = (it, en) => (LANG === 'it' ? it : en);
document.documentElement.lang = LANG;
document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = tr(el.dataset.i18n); });

/* ------------------------------ costanti ----------------------------- */
// SCALA DEL MONDO: la fisica (phys.js) legge 1 unità/s = 0,58 km/h, cioè 1 unità = 0,161 m → U_M = 6,207 unità per metro.
// Auto, asfalto, cordoli, vie di fuga e piste (tracks.js) stanno tutti a questa scala, così le proporzioni sono quelle vere:
// una F1 2026 è lunga ~5,5 m (passo 3,4 m = 21 u) e larga ~2 m su una pista larga 12-15 m.
// ART_L è la lunghezza a cui sono disegnati gli sprite (assets/cars, 221 px) e le coordinate di PitFx: disegnando si scala di AS.
const U_M = 3.6 / 0.58;
const ART_L = 72;
const CAR_L = Math.round(5.5 * U_M), CAR_W = Math.round(CAR_L / 2.66);   // 34 × 13 u (2,66 = rapporto lunghezza/larghezza delle immagini in assets/cars)
const AS = CAR_L / ART_L;                             // fattore di disegno rispetto agli sprite
const CS = CAR_L / 38;                                // fattore rispetto alle auto disegnate da codice (lunghe 38)
if (window.Crash) { Crash.S = AS; }   // crash.js lavora nelle coordinate degli sprite (72 × 27); AS le porta alle unità di mondo
const COL_O = CAR_L * 0.25, COL_R = CAR_W * 0.92, COL_FAR = CAR_L * 1.22;   // cerchi di collisione: distanza dal centro, raggio, soglia di vicinanza
// geometria della pista: larghezza vera di ogni circuito (def.w in metri) e due stili di via di fuga: "wide" (autodromo) e "tight" (muri vicini, stile cittadino)
let TRACK_W = 87, HALF = 43.5, KERB = 9, RUNOFF = 36, D_GRASS = 88, D_BAR = 110;
let GEOM = 'wide';
const BAR_W = 8;                             // spessore disegnato delle barriere (u)
function applyGeom(def) {
  const g = typeof def === 'string' ? def : def.geom;
  GEOM = g;
  TRACK_W = Math.round(((def && def.w) || 13.5) * U_M); TRACK_W += TRACK_W & 1;
  if (g === 'tight') { KERB = 6; RUNOFF = 7; } else { KERB = 9; RUNOFF = 36; }
  HALF = TRACK_W / 2; D_GRASS = HALF + KERB + RUNOFF; D_BAR = D_GRASS + (g === 'tight' ? 6 : 22);
}
const DS = 10;                              // passo di campionamento della pista
const VMAX = 640;                           // velocità massima (unità/s)
// Fisica: tabelle reali in phys.js (accelerazione, frenata, angolo di sterzo, aderenza laterale). Qui restano le conversioni e i valori di riferimento per la corsia box.
const PH = window.Phys;
const ACC_PIT = PH.accG(40) * PH.G_U, BRAKE_PIT = PH.brkG(60) * PH.G_U;   // accelerazione e frenata a bassa velocità (u/s²): normalizzano i comandi della guida automatica in corsia box
// --- velocità in km/h, resistenza dell'aria, freno motore e cambio. Dati F1 reali: a gas sollevato a 300 km/h l'auto rallenta di 0,9-1,1 g
//     (Mercedes F1 / formula1-dictionary.net), cambio a 8 marce (regolamento FIA), 8ª ≈ 288-319 km/h a 10.500 giri (2026) ---
// Impostazioni → Game physics: 0..150 % (100 = valore di sempre). Tutte salvate in apex.fx.* (la vecchia scelta apex.shake=0 diventa kerb 0 %)
const pctSet = (k, d, mx) => { const v = store(k), n = v == null ? NaN : +v; return isFinite(n) ? Math.max(0, Math.min(mx, n)) : d; };
// IMPOSTAZIONI → CONTROLS: risposta dello sterzo a slider/stick. PROGRESSIVE (default) = curva esponenziale come il volante di una F1: poco movimento = ruote quasi dritte,
// tutto a fondo = sterzo massimo. LINEAR = la risposta di prima (posizione del dito = angolo). Il vigore della curva è un cursore 0–100 (default 60 → k = 3,0).
const CTL = { prog: store('ctl.type') !== 'lin', str: pctSet('ctl.str', 60, 100) };
const ctlK = () => 0.3 + 0.045 * CTL.str;
const steerCurve = u => { if (!CTL.prog || !u) return u; const k = ctlK(), a = Math.min(1, Math.abs(u)); return Math.sign(u) * (Math.exp(k * a) - 1) / (Math.exp(k) - 1); };
const steerCurveInv = y => { if (!CTL.prog || !y) return y; const k = ctlK(), a = Math.min(1, Math.abs(y)); return Math.sign(y) * Math.log(1 + a * (Math.exp(k) - 1)) / k; };
const FXS = { on: store('fx.on') !== '0', cam: pctSet('fx.cam', 100, 150), kerb: pctSet('fx.kerb', store('shake') === '0' ? 0 : 100, 150), hit: pctSet('fx.hit', 100, 150), temp: pctSet('fx.temp', 100, 100) };
const KMH = 0.58;                           // 1 unità/s del gioco = 0,58 km/h: le auto più veloci toccano 320-340 km/h come una F1 vera
const G_U = 9.81 * 3.6 / KMH;               // 1 g espresso in unità/s²
const AERO = 0.8 * G_U / Math.pow(300 / KMH, 2);   // l'aria frena di 0,8 g a 300 km/h (e meno col quadrato della velocità); col freno motore il totale fa ~1 g
const ENG0 = 0.08, ENG1 = 0.12;             // freno motore + attrito, in g: 0,08 sempre + fino a 0,12 in più a giri alti
const GEAR_K = [0, 6.9, 9.4, 12.4, 16.0, 19.0, 22.7, 25.4, 28.5];   // km/h ogni 1000 giri/min in 1ª...8ª (da onboard F1 reali)
const RPM_IDLE = 4500, RPM_MAX = 12000, RPM_UP = 11600;
const L_WHEEL = PH.L_U;                     // passo (3,4 m) in unità di gioco
const SURF_V = [1, 1, 0.84, 0.42];          // vmax per superficie: asfalto, cordolo, via di fuga, erba
const SURF_GRIP = [14, 12, 7, 4];            // smorzamento della velocità laterale (aderenza delle gomme) per superficie
const SURF_STR = [1, 0.96, 0.8, 0.6];       // angolo di sterzo utile per superficie (aderenza anteriore)
const LAT_T = 560;                           // carico laterale che vedono le gomme quando l'auto sta al limite (tyres.js è tarato su 450 = ~90° percentile del passo IA)
const SLIP_K = 1400;                        // scala per le gomme: scivolamento = 100 quando l'auto sta al limite di aderenza
const TEAMS = (window.APEX_TEAMS || []).map((t, i) => Object.assign({ i }, t));   // scuderie: vedi teams.js
// griglia a 22 vetture: le 11 del menu (indice = scuderia) + 11 seconde vetture con il numero num2 (indice 11..21), solo per gara, qualifica e classifica.
// La seconda vettura eredita da quella del menu (colori, immagine, statistiche, sprite) tramite il prototipo.
TEAMS.forEach(t => { t.num0 = t.num; t.num20 = t.num2; });                   // numeri di base della scuderia (il giocatore può sostituirne uno: vedi applyNums)
const ENTRIES = TEAMS.concat(TEAMS.map((t, k) => Object.assign(Object.create(t), { i: TEAMS.length + k, base: k, num: t.num2, mate: true })));
const TOTAL_CARS = ENTRIES.length;
const boxOf = c => ((c.mate ? c.i - TEAMS.length : c.i) << 1) + (c.mate ? 1 : 0);           // box ai box: i due compagni di squadra sono affiancati
const boxTeam = k => TEAMS[k >> 1] || TEAMS[0];
const GRID_BACK0 = 4, GRID_STEP = 5;       // campioni dietro la linea per la prima fila e passo tra una vettura e l'altra (50 u = 8 m: come nella realtà, a due a due)
const ZOOM_K = 1.9;                         // l'auto (34 u) è ora a scala vera: lo zoom base la porta a ~40 px sullo schermo di un telefono
const LM = () => HALF - CAR_W / 2 - 3;       // limite laterale della traiettoria (centro dell'auto) per la guida dell'IA
const gridLat = () => Math.min(20, HALF * 0.46);   // distanza dalla mezzeria delle due colonne della griglia
// Garage/setup (setup.js): le stesse costanti fisiche servono al simulatore di giro. Gli effetti del setup sono sempre RELATIVI al setup consigliato:
// con il consigliato (e per tutte le altre auto) c.su è l'identità e la fisica è quella di prima.
if (window.Setup) { Object.assign(Setup.K, { AERO, VMAX, KMH, DS, ALAT: 825, ABRAKE: 800 }); Setup.lang = LANG; }
const SU_ID = window.Setup ? Setup.ID() : { acc: 1, vmax: 1, drag: 1, brk: 1, lat: 1, gF: 1, dfK: 0, dfB: 0, accLo: 0, accHi: 0, xDrag: 0, bal: 0, balH: 0, resp: 1, stab: 0, kerb: 1, spin: 1, lockF: 0, lockR: 0, bot: 0, coolB: 1, coolPU: 1, depK: 1, harvK: 1, coast: 1, ebK: 1, tyre: null, id: true };

/* ------------------------------ pista -------------------------------- */
const TRACKS = window.APEX_TRACKS || [];
let CUR = null;   // pista corrente

function crPoint(p0, p1, p2, p3, t) {
  const d = (a, b) => Math.pow(Math.hypot(b.x - a.x, b.y - a.y), 0.5) || 1e-4;
  const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
  const tt = lerp(t1, t2, t);
  const mix = (a, b, ta, tb) => ({ x: (tb - tt) / (tb - ta) * a.x + (tt - ta) / (tb - ta) * b.x,
                                    y: (tb - tt) / (tb - ta) * a.y + (tt - ta) / (tb - ta) * b.y });
  const A1 = mix(p0, p1, t0, t1), A2 = mix(p1, p2, t1, t2), A3 = mix(p2, p3, t2, t3);
  const B1 = mix(A1, A2, t0, t2), B2 = mix(A2, A3, t1, t3);
  return mix(B1, B2, t1, t2);
}

const TR = {}; // dati della pista corrente
let PIT = null;   // corsia box della pista corrente (pit.js); null se la pista non ne ha una valida
function buildTrack(def) {
  for (const k in TR) delete TR[k];
  applyGeom(def);
  const raw = def.pts, n = raw.length / 2, pts = [];
  let mnx = 1e9, mny = 1e9;
  for (let i = 0; i < n; i++) { pts.push({ x: raw[2 * i], y: raw[2 * i + 1] }); mnx = Math.min(mnx, raw[2 * i]); mny = Math.min(mny, raw[2 * i + 1]); }
  for (const p of pts) { p.x += 900 - mnx; p.y += 900 - mny; }
  const dense = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let s = 0; s < 8; s++) dense.push(crPoint(p0, p1, p2, p3, s / 8));
  }
  // lunghezza cumulata
  const cum = [0];
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1], b = dense[i % dense.length];
    cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const len = cum[cum.length - 1];
  const N = Math.round(len / DS), ds = len / N;
  const C = [];
  let j = 0;
  for (let i = 0; i < N; i++) {
    const target = i * ds;
    while (cum[j + 1] < target) j++;
    const f = (target - cum[j]) / (cum[j + 1] - cum[j] || 1);
    const a = dense[j], b = dense[(j + 1) % dense.length];
    C.push({ x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) });
  }
  // tangenti, normali destre (schermo con y verso il basso), curvatura
  const ANG = new Float32Array(N), KAP = new Float32Array(N), KAPm = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = C[i], b = C[(i + 1) % N];
    ANG[i] = Math.atan2(b.y - a.y, b.x - a.x);
  }
  for (let i = 0; i < N; i++) KAP[i] = wrapAng(ANG[(i + 1) % N] - ANG[(i - 1 + N) % N]) / (2 * ds);
  const sm = new Float32Array(N);
  for (let i = 0; i < N; i++) { let s = 0; for (let k = -3; k <= 3; k++) s += KAP[(i + k + N) % N]; sm[i] = s / 7; }
  for (let i = 0; i < N; i++) { let m = 0; for (let k = -4; k <= 4; k++) m = Math.max(m, Math.abs(sm[(i + k + N) % N])); KAPm[i] = m; }
  Object.assign(TR, { C, N, ds, len, ANG, KAP: sm, KAPm });
  let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
  for (const p of C) { minx = Math.min(minx, p.x); miny = Math.min(miny, p.y); maxx = Math.max(maxx, p.x); maxy = Math.max(maxy, p.y); }
  TR.bounds = { minx, miny, maxx, maxy };
  TR.maxCurv = Math.max(...Array.from(sm).map(Math.abs));

  // Tratti lontani lungo la pista ma vicini nello spazio. Alla scala vera non si sovrappongono più (tracks.js li tiene ad almeno w+3 m), quindi:
  //  • dove corrono vicini (muretto in comune) il muro sta a metà strada: wallD[i] = min(D_BAR, distanza dall'altro tratto / 2)
  //  • dove si incrociano davvero (Suzuka) si costruisce un cavalcavia: il passaggio più avanti nel giro è il ponte (br = 2), l'altro il sottopasso (br = 1)
  const wallD = new Float32Array(N).fill(D_BAR), br = new Uint8Array(N), farS = Math.ceil(250 * U_M / ds), dmin = new Float32Array(N).fill(1e9);
  {
    const GQ = 120, gq = new Map(), kq = (x, y) => x * 73856093 ^ y * 19349663;
    for (let i = 0; i < N; i++) { const k = kq(Math.floor(C[i].x / GQ), Math.floor(C[i].y / GQ)); let a = gq.get(k); if (!a) gq.set(k, a = []); a.push(i); }
    const rr = Math.ceil(2.2 * D_BAR / GQ), segX = (a, b, c, d) => {
      const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y, den = rx * sy - ry * sx; if (Math.abs(den) < 1e-9) return false;
      const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den, u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1;
    };
    const ev = [];
    for (let i = 0; i < N; i++) {
      const cx = Math.floor(C[i].x / GQ), cy = Math.floor(C[i].y / GQ);
      for (let gx = cx - rr; gx <= cx + rr; gx++) for (let gy = cy - rr; gy <= cy + rr; gy++) {
        const arr = gq.get(kq(gx, gy)); if (!arr) continue;
        for (const j of arr) {
          const di = Math.abs(j - i), dd = Math.min(di, N - di); if (dd < farS) continue;
          const d = Math.hypot(C[i].x - C[j].x, C[i].y - C[j].y); if (d < dmin[i]) dmin[i] = d;
          if (j > i && d < 3 * ds && segX(C[i], C[(i + 1) % N], C[j], C[(j + 1) % N])) ev.push([i, j]);
        }
      }
    }
    for (let i = 0; i < N; i++) if (dmin[i] < 2 * D_BAR) wallD[i] = clamp(dmin[i] / 2 - 1.5, HALF + 7, D_BAR);
    // incroci: un evento per cavalcavia (si fondono le coppie vicine)
    const bridges = [];
    for (const [i, j] of ev) {
      if (bridges.some(B => Math.abs(B.lo - i) < 12 && Math.abs(B.up - j) < 12)) continue;
      const sn = Math.max(0.35, Math.abs(Math.sin(wrapAng(ANG[i] - ANG[j]))));
      bridges.push({ lo: i, up: j, kL: Math.ceil((HALF + 12) / (ds * sn)) + 2, kU: Math.ceil((HALF + 18) / (ds * sn)) + 3, sn });
    }
    for (const B of bridges) {
      for (let k = -B.kU; k <= B.kU; k++) br[(B.up + k + N) % N] = 2;
      for (let k = -B.kL; k <= B.kL; k++) { const q = (B.lo + k + N) % N; if (!br[q]) br[q] = 1; }
    }
    // il ponte ha il parapetto a ridosso dell'asfalto; il sottopasso passa tra due pareti, con una breve rampa per non avere gradini nel muro
    for (let i = 0; i < N; i++) if (br[i] === 2) wallD[i] = HALF + 4;
    for (const B of bridges) for (let k = -B.kL - 10; k <= B.kL + 10; k++) {
      const q = (B.lo + k + N) % N, f = clamp((Math.abs(k) - B.kL) / 10, 0, 1);
      wallD[q] = Math.min(wallD[q], HALF + 7 + (D_BAR - HALF - 7) * f);
    }
    TR.bridges = bridges;
  }
  const noBar = new Uint8Array(N); for (let i = 0; i < N; i++) if (br[i] === 2) noBar[i] = 1;      // sul ponte niente cordoli né barriere: ci pensa il parapetto del ponte
  TR.noBar = noBar; TR.wallD = wallD; TR.br = br; TR.dmin = dmin;

  // offset laterali (positivo = destra)
  const off = d => C.map((p, i) => ({ x: p.x - Math.sin(ANG[i]) * d, y: p.y + Math.cos(ANG[i]) * d }));
  TR.off = off;

  // griglia spaziale della linea centrale (per capire se una riga parallela finisce dentro un altro tratto)
  const GC = 96, gridC = new Map();
  for (let i = 0; i < N; i++) { const k = Math.floor(C[i].x / GC) * 73856093 ^ Math.floor(C[i].y / GC) * 19349663; let a = gridC.get(k); if (!a) gridC.set(k, a = []); a.push(i); }
  const nearOther = (x, y, r) => {
    const cx = Math.floor(x / GC), cy = Math.floor(y / GC), r2 = r * r;
    for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
      const a = gridC.get(gx * 73856093 ^ gy * 19349663); if (!a) continue;
      for (const j of a) { const dx = C[j].x - x, dy = C[j].y - y; if (dx * dx + dy * dy < r2) return true; }
    }
    return false;
  };
  // righe parallele da non disegnare: lato interno di curve più strette dell'offset (formerebbe cappi)
  // oppure punto che cade più vicino a un altro pezzo di pista che alla propria linea centrale (incroci, tratti che si toccano)
  const badFor = d => {
    const out = new Uint8Array(N), ad = Math.abs(d), sg = Math.sign(d);
    for (let i = 0; i < N; i++) {
      const k = TR.KAP[i];
      if (k * sg > 0 && Math.abs(k) * ad > 0.78) { out[i] = 1; continue; }
      const qx = C[i].x - Math.sin(ANG[i]) * d, qy = C[i].y + Math.cos(ANG[i]) * d;
      if (nearOther(qx, qy, ad - 7)) out[i] = 1;
    }
    const o2 = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (out[i]) for (let j = -6; j <= 6; j++) o2[(i + j + N) % N] = 1;
    return o2;
  };
  // spezzoni di Path2D per il culling
  const CH = 36;
  const chunks = (pts, width, skip, bad) => {
    const out = [];
    for (let s = 0; s < N; s += CH) {
      const p = new Path2D();
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, pen = false;
      for (let k = 0; k <= CH; k++) {
        const ix = (s + k) % N, q = pts[ix];
        if ((skip && noBar[ix]) || (bad && bad[ix])) { pen = false; continue; }
        if (!pen) { p.moveTo(q.x, q.y); pen = true; } else p.lineTo(q.x, q.y);
        x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y);
      }
      if (x0 > 1e8) { x0 = y0 = x1 = y1 = -1e9; }
      const m = width / 2 + 4;
      out.push({ p, x0: x0 - m, y0: y0 - m, x1: x1 + m, y1: y1 + m });
    }
    return out;
  };
  const deckBad = new Uint8Array(N); for (let i = 0; i < N; i++) if (br[i] === 2) deckBad[i] = 1;
  TR.L_run_o = chunks(C, TRACK_W + 2 * (KERB + RUNOFF) + 10, false, deckBad);
  TR.L_run = chunks(C, TRACK_W + 2 * (KERB + RUNOFF), false, deckBad);
  TR.L_asp = chunks(C, TRACK_W);
  TR.L_mid = chunks(C, TRACK_W);  // stessa bbox, usata per la linea di gomma
  const offL = off(-(HALF - 1.5)), offR = off(HALF - 1.5);
  TR.L_edgeL = chunks(offL, 3, true, badFor(-(HALF - 1.5))); TR.L_edgeR = chunks(offR, 3, true, badFor(HALF - 1.5));
  // corsia box: parallela al rettilineo del traguardo, dietro il muro (varchi nel muro dove passano le rampe)
  const nearOtherR = (x, y, r) => {
    const R = Math.ceil(r / GC), cx = Math.floor(x / GC), cy = Math.floor(y / GC), r2 = r * r;
    for (let gx = cx - R; gx <= cx + R; gx++) for (let gy = cy - R; gy <= cy + R; gy++) {
      const a = gridC.get(gx * 73856093 ^ gy * 19349663); if (!a) continue;
      for (const j of a) { const dx = C[j].x - x, dy = C[j].y - y; if (dx * dx + dy * dy < r2) return true; }
    }
    return false;
  };
  PIT = null;
  if (window.Pit && window.Tyres) {
    PIT = Pit.build({ id: def.id, C, ANG, KAP: TR.KAP, N, ds, HALF, KERB, D_BAR, nBox: TOTAL_CARS, nearOther: nearOtherR });
    if (PIT) Pit.paths(PIT);
  }
  TR.sev = window.Tyres ? Tyres.severity(def.id) : 'media';
  // barriere: a distanza wallD[i] (variabile: muretto in comune dove due tratti corrono vicini), non sul ponte né dove passano le rampe dei box
  const barBadV = sg => {
    const out = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (PIT && sg === PIT.side && PIT.gap[i]) { out[i] = 1; continue; }
      const k = TR.KAP[i]; if (k * sg > 0 && Math.abs(k) * wallD[i] > 0.78) out[i] = 1;
    }
    const o2 = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (out[i]) for (let j = -6; j <= 6; j++) o2[(i + j + N) % N] = 1;
    for (let i = 0; i < N; i++) if (br[i] === 2) o2[i] = 1;
    return o2;
  };
  const offV = sg => C.map((p, i) => ({ x: p.x - Math.sin(ANG[i]) * sg * wallD[i], y: p.y + Math.cos(ANG[i]) * sg * wallD[i] }));
  TR.L_barL = chunks(offV(-1), BAR_W, false, barBadV(-1)); TR.L_barR = chunks(offV(1), BAR_W, false, barBadV(1));
  // ponti: tracciati dell'impalcato (asfalto, parapetti) e ombra sul tratto sottostante
  TR.decks = [];
  for (const B of TR.bridges) {
    const from = B.up - B.kU, to = B.up + B.kU, mk = d => { const p = new Path2D(); for (let q = from; q <= to; q++) { const i = (q % N + N) % N, x = C[i].x - Math.sin(ANG[i]) * d, y = C[i].y + Math.cos(ANG[i]) * d; if (q === from) p.moveTo(x, y); else p.lineTo(x, y); } return p; };
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let q = from; q <= to; q++) { const p = C[(q % N + N) % N]; x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const m = HALF + 30;
    TR.decks.push({ c: mk(0), l: mk(-(HALF + 4)), r: mk(HALF + 4), x0: x0 - m, y0: y0 - m, x1: x1 + m, y1: y1 + m, lo: B.lo, up: B.up });
  }

  // cordoli: segmenti di curva stretta, lato interno
  TR.kerbs = [];
  const thr = 1 / 900;
  const sgn = i => Math.sign(TR.KAP[i]);
  const isCorner = i => Math.abs(TR.KAP[i]) > thr && !noBar[i];
  // trova inizio in un punto non-curva per evitare di spezzare il giro
  let start = 0;
  for (let i = 0; i < N; i++) if (!isCorner(i)) { start = i; break; }
  let cur = null;
  for (let q = 1; q <= N; q++) {
    const i = (start + q) % N;
    if (isCorner(i)) {
      if (!cur || cur.sign !== sgn(i)) {
        if (cur) TR.kerbs.push(cur);
        cur = { from: i, to: i, sign: sgn(i) };
      } else cur.to = i;
    } else if (cur) { TR.kerbs.push(cur); cur = null; }
  }
  if (cur) TR.kerbs.push(cur);
  for (const k of TR.kerbs) {
    // kappa>0: curva a destra => lato interno = destra
    const side = k.sign > 0 ? 1 : -1;
    const from = k.from - 2, to = k.to + 2;
    const kd = side * (HALF + KERB / 2 - 1), kbad = badFor(kd);
    const p = new Path2D();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, pen = false;
    for (let i = from; i <= to; i++) {
      const ii = (i + N * 4) % N;
      if (kbad[ii] || noBar[ii]) { pen = false; continue; }
      const qx = C[ii].x - Math.sin(ANG[ii]) * kd, qy = C[ii].y + Math.cos(ANG[ii]) * kd;
      if (!pen) { p.moveTo(qx, qy); pen = true; } else p.lineTo(qx, qy);
      x0 = Math.min(x0, qx); y0 = Math.min(y0, qy); x1 = Math.max(x1, qx); y1 = Math.max(y1, qy);
    }
    k.path = p; k.x0 = x0 - 12; k.y0 = y0 - 12; k.x1 = x1 + 12; k.y1 = y1 + 12;
    // curve molto strette: cordolo anche all'esterno
    k.len = (to - from) * ds;
  }

  // griglia spaziale per posizionare alberi e tribune
  const CELL = 260, grid = new Map();
  const key = (cx, cy) => cx * 100003 + cy;
  for (let i = 0; i < N; i += 2) {
    const cx = Math.floor(C[i].x / CELL), cy = Math.floor(C[i].y / CELL);
    const kk = key(cx, cy);
    if (!grid.has(kk)) grid.set(kk, []);
    grid.get(kk).push(i);
  }
  TR.distToTrack = (x, y, maxD) => {
    let best = 1e9;
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), r = Math.ceil(maxD / CELL);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      const arr = grid.get(key(cx + a, cy + b));
      if (!arr) continue;
      for (const i of arr) { const d = Math.hypot(x - C[i].x, y - C[i].y); if (d < best) best = d; }
    }
    return best;
  };
}

/* ------------------------- scenografia (alberi, palazzi...) ------------- */
const DECOR = { trees: [], stands: [], ponds: [], blocks: [] };
const PATS = {};
let GROUND = 'grass';
const SPRITES = [];
function makeSprites() {
  const R = mulberry(7);
  // pattern del terreno: erba, sabbia, cemento
  const mkPat = (base, dark, light, n, maxS) => {
    const g = document.createElement('canvas'); g.width = g.height = 256;
    const gc = g.getContext('2d');
    gc.fillStyle = base; gc.fillRect(0, 0, 256, 256);
    for (let i = 0; i < n; i++) {
      gc.fillStyle = R() < 0.5 ? dark : light;
      const s = 1 + R() * maxS;
      gc.fillRect(R() * 256, R() * 256, s, s);
    }
    return gc.createPattern(g, 'repeat');
  };
  PATS.grass = mkPat('#4c8a2c', 'rgba(30,80,20,0.22)', 'rgba(150,200,80,0.16)', 2600, 3);
  PATS.sand = mkPat('#d6c08a', 'rgba(150,120,60,0.20)', 'rgba(255,240,200,0.20)', 2200, 3);
  PATS.dunes = mkPat('#d9c795', 'rgba(110,130,50,0.30)', 'rgba(255,245,210,0.22)', 3000, 4);
  PATS.city = mkPat('#8a8f96', 'rgba(40,45,55,0.18)', 'rgba(255,255,255,0.10)', 2600, 2);
  // palme + alberi tondi + cespugli
  const mk = fn => { const c = document.createElement('canvas'); c.width = c.height = 128; fn(c.getContext('2d')); SPRITES.push(c); };
  for (let v = 0; v < 3; v++) mk(c => {          // palme
    const cx = 56, cy = 56, n = 9 + v * 2, len = 38 + v * 4;
    c.fillStyle = 'rgba(0,0,0,0.26)';
    for (let i = 0; i < n; i++) { const a = i / n * TAU; c.save(); c.translate(cx + 20, cy + 24); c.rotate(a); c.beginPath(); c.ellipse(len * 0.5, 0, len * 0.5, 5, 0, 0, TAU); c.fill(); c.restore(); }
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + v;
      c.save(); c.translate(cx, cy); c.rotate(a);
      c.fillStyle = i % 2 ? '#2f7d32' : '#3f9a3a';
      c.beginPath(); c.ellipse(len * 0.5, 0, len * 0.5, 5.5, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(210,240,170,0.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(2, 0); c.lineTo(len - 4, 0); c.stroke();
      c.restore();
    }
    c.fillStyle = '#6b4b2a'; c.beginPath(); c.arc(cx, cy, 5, 0, TAU); c.fill();
  });
  for (let v = 0; v < 2; v++) mk(c => {          // alberi tondi
    c.fillStyle = 'rgba(0,0,0,0.26)'; c.beginPath(); c.ellipse(78, 82, 30, 26, 0, 0, TAU); c.fill();
    const grd = c.createRadialGradient(48, 48, 4, 56, 56, 34);
    grd.addColorStop(0, v ? '#5fae45' : '#4ea03c'); grd.addColorStop(1, v ? '#2b6a28' : '#235f26');
    c.fillStyle = grd; c.beginPath(); c.arc(56, 56, 32, 0, TAU); c.fill();
    for (let i = 0; i < 40; i++) { c.fillStyle = R() < 0.5 ? 'rgba(20,70,25,0.35)' : 'rgba(170,230,110,0.3)'; c.beginPath(); c.arc(56 + (R() - 0.5) * 52, 56 + (R() - 0.5) * 52, 2 + R() * 4, 0, TAU); c.fill(); }
  });
  mk(c => {                                        // cespuglio
    c.fillStyle = 'rgba(0,0,0,0.24)'; c.beginPath(); c.ellipse(70, 72, 20, 16, 0, 0, TAU); c.fill();
    c.fillStyle = '#2f7a35'; c.beginPath(); c.arc(56, 56, 18, 0, TAU); c.fill();
    c.fillStyle = '#58b04a'; c.beginPath(); c.arc(51, 51, 9, 0, TAU); c.fill();
  });
}

function buildDecor(def) {
  const { C, N, bounds: B } = TR;
  GROUND = def.ground;
  DECOR.trees = []; DECOR.stands = []; DECOR.ponds = []; DECOR.blocks = [];
  const R = mulberry(2026 + def.id * 7919);
  const pondOK = (x, y, m) => !DECOR.ponds.some(p => Math.hypot((x - p.x) / (p.rx + m), (y - p.y) / (p.ry + m)) < 1);
  // laghetti (solo dove c'è erba)
  if (GROUND === 'grass') {
    for (let tries = 0; tries < 400 && DECOR.ponds.length < 3; tries++) {
      const x = lerp(B.minx - 300, B.maxx + 300, R()), y = lerp(B.miny - 300, B.maxy + 300, R());
      const rx = 140 + R() * 120, ry = 90 + R() * 80;
      if (TR.distToTrack(x, y, 900) > D_BAR + 150 + Math.max(rx, ry) && !(PIT && PIT.near(x, y, 260 + Math.max(rx, ry)))) DECOR.ponds.push({ x, y, rx, ry, rot: R() * Math.PI });
    }
  }
  const area = (B.maxx - B.minx + 1400) * (B.maxy - B.miny + 1400);
  if (GROUND === 'city') {
    // palazzi: rettangoli allineati, con ombra, tetti e impianti
    const pal = ['#c9ced4', '#b7bdc4', '#d8d2c4', '#a8b0b8', '#cbbba5', '#9fa8b3', '#e2dccf', '#b9a99a'];
    const target = Math.min(1500, Math.round(area / 42000)), cell = 300, hash = new Map();
    const hk = (a, b) => a * 7919 + b;
    for (let tries = 0; tries < target * 10 && DECOR.blocks.length < target; tries++) {
      const w = 70 + R() * 150, h = 60 + R() * 120;
      const x = lerp(B.minx - 700, B.maxx + 700, R()), y = lerp(B.miny - 700, B.maxy + 700, R());
      const m = D_BAR + 18;
      if (PIT && (PIT.near(x, y, w / 2 + h / 2 + 150))) continue;
      if (TR.distToTrack(x - w / 2, y - h / 2, 400) < m || TR.distToTrack(x + w / 2, y - h / 2, 400) < m ||
          TR.distToTrack(x - w / 2, y + h / 2, 400) < m || TR.distToTrack(x + w / 2, y + h / 2, 400) < m || TR.distToTrack(x, y, 400) < m) continue;
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
      let clash = false;
      for (let a = -1; a <= 1 && !clash; a++) for (let b = -1; b <= 1 && !clash; b++) {
        const arr = hash.get(hk(cx + a, cy + b)); if (!arr) continue;
        for (const o of arr) if (Math.abs(o.x - x) < (o.w + w) / 2 + 16 && Math.abs(o.y - y) < (o.h + h) / 2 + 16) { clash = true; break; }
      }
      if (clash) continue;
      const bl = { x, y, w, h, col: pal[Math.floor(R() * pal.length)], tall: 0.5 + R() * 1.3, units: Math.floor(R() * 4) };
      DECOR.blocks.push(bl);
      const kk = hk(cx, cy); if (!hash.has(kk)) hash.set(kk, []); hash.get(kk).push(bl);
    }
  }
  // alberi
  const dens = { grass: 52000, sand: 220000, dunes: 60000, city: 180000 }[GROUND];
  const target = Math.min(900, Math.round(area / dens));
  for (let tries = 0; tries < target * 8 && DECOR.trees.length < target; tries++) {
    const x = lerp(B.minx - 700, B.maxx + 700, R()), y = lerp(B.miny - 700, B.maxy + 700, R());
    if (TR.distToTrack(x, y, 400) < D_BAR + 45) continue;
    if (PIT && PIT.near(x, y, 170)) continue;
    if (!pondOK(x, y, 40)) continue;
    if (GROUND === 'city' && DECOR.blocks.some(b => Math.abs(b.x - x) < b.w / 2 + 30 && Math.abs(b.y - y) < b.h / 2 + 30)) continue;
    const r = R();
    let kind;
    if (GROUND === 'sand') kind = r < 0.7 ? Math.floor(R() * 3) : 5;                // palme e cespugli
    else if (GROUND === 'dunes') kind = r < 0.15 ? Math.floor(R() * 3) : r < 0.55 ? 5 : 3 + Math.floor(R() * 2);   // cespugli e pini
    else if (GROUND === 'city') kind = r < 0.6 ? 3 + Math.floor(R() * 2) : Math.floor(R() * 3);
    else kind = r < 0.55 ? Math.floor(R() * 3) : r < 0.85 ? 3 + Math.floor(R() * 2) : 5;
    DECOR.trees.push({ x, y, k: kind, sc: 0.75 + R() * 0.7, rot: R() * TAU });
  }
  DECOR.trees.sort((a, b) => a.y - b.y);
  // tribune bianche a "tenda" lungo la pista (non nei circuiti cittadini, tranne al traguardo)
  if (GROUND !== 'city') {
    for (let i = 40; i < N; i += 85) {
      const side = (Math.floor(i / 85) % 2) ? 1 : -1;
      const d = D_BAR + 70 + 25;
      const px = C[i].x - Math.sin(TR.ANG[i]) * d * side, py = C[i].y + Math.cos(TR.ANG[i]) * d * side;
      if (TR.distToTrack(px, py, 400) < D_BAR + 85) continue;
      if (PIT && PIT.near(px, py, 230)) continue;
      if (!pondOK(px, py, 60)) continue;
      DECOR.stands.push({ x: px, y: py, a: TR.ANG[i], w: 230 + (i % 3) * 40, h: 64 });
    }
  }
  // rettilineo del traguardo: tribune su entrambi i lati
  for (const side of [-1, 1]) for (const off of [-8, 18]) {
    const i = (off + N) % N, d = D_BAR + 95;
    const px = TR.C[i].x - Math.sin(TR.ANG[i]) * d * side, py = TR.C[i].y + Math.cos(TR.ANG[i]) * d * side;
    if (TR.distToTrack(px, py, 400) < D_BAR + 70) continue;
    if (PIT && PIT.near(px, py, 230)) continue;
    if (GROUND === 'city' && DECOR.blocks.some(b => Math.abs(b.x - px) < b.w / 2 + 160 && Math.abs(b.y - py) < b.h / 2 + 160)) continue;
    DECOR.stands.push({ x: px, y: py, a: TR.ANG[i], w: 280, h: 70 });
  }
}

/* ------------------------------ audio -------------------------------- */
const Snd = {
  ctx: null, on: store('mute') !== '1', eng: null, noiseBuf: null, duck: 1, mg: null,
  vol: { master: pctSet('vol.master', 100, 100) / 100, eng: pctSet('vol.eng', 100, 100) / 100, music: pctSet('vol.music', 100, 100) / 100, voice: pctSet('vol.voice', 100, 100) / 100 },   // Impostazioni → Audio (apex.vol.*)
  init() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      // volume generale: tutto il suono del gioco (motori, musica, radio, effetti) usa c.destination; lo sostituiamo con un GainNode collegato all'uscita vera
      try { const out = c.destination, mg = c.createGain(); mg.gain.value = this.vol.master; mg.connect(out); this.mg = mg; Object.defineProperty(c, 'destination', { get() { return mg; }, configurable: true }); } catch (e) { this.mg = null; }
      const master = c.createGain(); master.gain.value = 0; master.connect(c.destination);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(master);
      const o1 = c.createOscillator(); o1.type = 'sawtooth';
      const o2 = c.createOscillator(); o2.type = 'square';
      const g1 = c.createGain(); g1.gain.value = 0.5; const g2 = c.createGain(); g2.gain.value = 0.25;
      o1.connect(g1).connect(lp); o2.connect(g2).connect(lp);
      o1.start(); o2.start();
      // rumore per stridio gomme
      const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = nb;
      const ns = c.createBufferSource(); ns.buffer = nb; ns.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 2.5;
      const sq = c.createGain(); sq.gain.value = 0;
      ns.connect(bp).connect(sq).connect(c.destination); ns.start();
      this.eng = { master, lp, o1, o2, sq };
      if (window.EngSnd) EngSnd.init(c);                  // motori a campioni (assets/audio/engines): carica in sottofondo, il sintetico resta finche' non sono pronti
    } catch (e) { this.ctx = null; }
  },
  resume() { if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') { try { this.ctx.resume(); } catch (e) {} } },     // anche 'interrupted' (iOS)
  engine(rn, thr, active, gear) {                       // rn: giri normalizzati 0..1
    if (!this.eng || !this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 0.35 + 0.65 * clamp(rn, 0, 1);
    const freq = 52 + 210 * rpm + Math.max(0, gear || 0) * 4;
    this.eng.o1.frequency.setTargetAtTime(freq, t, 0.04);
    this.eng.o2.frequency.setTargetAtTime(freq * 0.5, t, 0.04);
    this.eng.lp.frequency.setTargetAtTime(500 + 1100 * rpm + 500 * thr, t, 0.05);
    this.eng.master.gain.setTargetAtTime(active && this.on ? (0.05 + 0.04 * thr) * this.duck * this.vol.eng : 0, t, 0.08);
  },
  squeal(a) { if (this.eng) this.eng.sq.gain.setTargetAtTime(this.on ? clamp(a, 0, 1) * 0.07 * this.duck : 0, this.ctx.currentTime, 0.05); },
  tick(f, d) {                                       // click dei menu: breve e morbido
    if (!this.ctx || !this.on) return;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = 'triangle'; o.frequency.setValueAtTime(f || 740, t); o.frequency.exponentialRampToValueAtTime((f || 740) * 0.72, t + (d || 0.05));
    g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (d || 0.05) + 0.03);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + (d || 0.05) + 0.06);
  },
  beep(f, d) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'square'; o.frequency.value = f; g.gain.value = 0.06;
    g.gain.setTargetAtTime(0, c.currentTime + d * 0.7, 0.03);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + d + 0.1);
  },
  thud(v) {
    if (!this.ctx || !this.on || !this.noiseBuf) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
    s.buffer = this.noiseBuf; f.type = 'lowpass'; f.frequency.value = 400;
    g.gain.value = clamp(v, 0, 1) * 0.35; g.gain.setTargetAtTime(0, c.currentTime + 0.05, 0.08);
    s.connect(f).connect(g).connect(c.destination); s.start(); s.stop(c.currentTime + 0.4);
  },
  crash(v) {                                       // schianto: botta grave che decade piano + scricchiolio metallico
    if (!this.ctx || !this.on || !this.noiseBuf) return;
    const c = this.ctx, t = c.currentTime, a = clamp(v, 0, 1);
    const boom = c.createBufferSource(), bg = c.createGain(), bf = c.createBiquadFilter();
    boom.buffer = this.noiseBuf; boom.loop = true; bf.type = 'lowpass'; bf.frequency.setValueAtTime(1100, t); bf.frequency.exponentialRampToValueAtTime(110, t + 1.1);
    bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(0.8 * a, t + 0.012); bg.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
    boom.connect(bf).connect(bg).connect(c.destination); boom.start(t); boom.stop(t + 1.35);
    const cr = c.createBufferSource(), cg = c.createGain(), cf = c.createBiquadFilter();
    cr.buffer = this.noiseBuf; cr.loop = true; cf.type = 'bandpass'; cf.frequency.value = 2400; cf.Q.value = 0.8;
    cg.gain.setValueAtTime(0.0001, t); cg.gain.exponentialRampToValueAtTime(0.35 * a, t + 0.006); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    cr.connect(cf).connect(cg).connect(c.destination); cr.start(t); cr.stop(t + 0.4);
  },
  silence() { if (this.eng) { this.eng.master.gain.value = 0; this.eng.sq.gain.value = 0; } if (window.EngSnd) EngSnd.silence(); }
};
window.Snd = Snd;                      // anche radio.js (voce del team) usa il contesto audio e il flag muto

/* ------------------------------ stato -------------------------------- */
// stato del garage: scuderia scelta dal giocatore (indice in TEAMS) e statistiche dell'auto
const carStats = t => ({ vmax: 0.95 + 0.012 * (t.spd - 1), acc: 0.88 + 0.03 * (t.acc - 1), h: 0.92 + 0.02 * (t.grip - 1) });

const G = {
  startCmp: (['S', 'M', 'H'].includes(store('startCmp')) ? store('startCmp') : 'M'), al: null,
  state: 'menu', cars: [], player: null, t: 0, raceT: 0, laps: 5, lenMode: 1, lapsOverride: 0, diff: 3, autoGas: false, rcAssist: true, rc: null, playerTeam: 0,
  countdown: 0, lights: 0, goDelay: 0, finishT: 0, banner: null, wrongT: 0, best: null,
  fastest: null, results: null, shake: 0, rumble: 0, particles: [], autopilot: false, cine: null, debris: [], incident: null,
  suOn: false, su: null, setupVals: null, setupRec: null, wx: null, tele: [], setupOff: !!window.__apexNoSetup      // __apexNoSetup: solo i test automatici (gara senza passare dal garage)
};
// difficoltà dell'IA: v = abilità (velocità massima), lat/brk = quota di aderenza in curva e in frenata che si concede, pace = velocità massima dell'auto,
// cap = tetto assoluto della velocità, rub = elastico (min/max) rispetto al giocatore: nelle prime tre l'IA davanti rallenta un po' e quella dietro recupera;
// "Estrema": nessun rallentamento per aspettarti, auto più veloci, frenate e curve al limite
const diffCfg = [
  { v: 0.86, k: 0.955, lat: 1, brk: 1, pace: 1, cap: 1.04, rub: [0.94, 1.045] },
  { v: 0.94, k: 0.99,  lat: 1, brk: 1, pace: 1, cap: 1.04, rub: [0.94, 1.045] },
  { v: 1.0,  k: 1.03,  lat: 1, brk: 1, pace: 1, cap: 1.04, rub: [0.94, 1.045] },
  { v: 1.0,  k: 1.06,  lat: 1.07, brk: 1.1, pace: 1.03, cap: 1.12, rub: [1.0, 1.07] },
  // "BRO?": oltre l'Estrema. L'IA è più veloce e, soprattutto, chi sta dietro di te non si stacca mai: l'elastico verso l'alto è molto più duro (rk = quanto
  // presto scatta, rg = quanta aderenza in curva/frenata in più concede mentre ti insegue) e non c'è mai un rallentamento per aspettarti
  { v: 1.03, k: 1.09,  lat: 1.11, brk: 1.14, pace: 1.06, cap: 1.25, rub: [1.0, 1.16], rk: 4500, rg: 0.8 },
  // "F1 PILOTS": piloti veri, nessun elastico. Il passo di ogni circuito è tarato (f1pace.js, fattore kf) perché il giro più veloce dell'IA di testa
  // sia quello del record ufficiale (alvolante.it); i piloti sono molto vicini tra loro (sk) e la differenza la fa soprattutto la macchina.
  { v: 1.0, k: 1.06, lat: 1.0, brk: 1.0, pace: 1.02, cap: 1.15, rub: [1, 1], f1: true, sk: [0.975, 1.0] }
];
const DIFF_MIN = 2;                                   // livelli selezionabili: 2 NORMAL, 3 EXTREME, 4 BRO?, 5 F1 PILOTS (0 e 1 della vecchia versione diventano NORMAL)
const normDiff = v => { v = +v; return v >= DIFF_MIN && v < diffCfg.length ? v : (v >= diffCfg.length ? diffCfg.length - 1 : DIFF_MIN); };
const f1k = () => (window.APEX_F1K && CUR && window.APEX_F1K[CUR.id]) || 1;   // fattore di passo tarato sul record del circuito (F1 PILOTS)
const aiSkill = (dc, R) => dc.sk ? dc.sk[0] + R() * (dc.sk[1] - dc.sk[0]) : 0.9 + R() * 0.1;

function newCar(i, slot) {
  const { C, N, ANG } = TR;
  const back = GRID_BACK0 + slot * GRID_STEP;      // campioni dietro la linea
  const idx = (N - back + N) % N;
  const lat = (slot % 2 ? 1 : -1) * gridLat();
  const a = ANG[idx];
  const x = C[idx].x - Math.sin(a) * lat, y = C[idx].y + Math.cos(a) * lat;
  const T = ENTRIES[i], st = carStats(T);
  return {
    i, mate: !!T.mate, team: T, tag: T.short, num: T.num, name: T.name, color: T.body, accent: T.accent, spr: T.spr,
    accMul: st.acc, hMul: st.h, vStat: st.vmax, x, y, a, vx: 0, vy: 0, steer: 0,
    idx, d: Math.abs(lat), lat, surf: 0, crossings: 0, prevIdx: idx, tCross: [0], lapTimes: [], bestLap: null,
    finished: false, finishTime: null, input: { steer: 0, throttle: 0, brake: 0 }, human: i === G.playerTeam,
    vmax: VMAX * st.vmax, slip: 0, stuckT: 0, ai: null, lastHit: 0,
    // gomme e box (tyres.js / pit.js)
    ty: null, used: [], stops: 0, pit: null, pitIntent: false, pitWant: null, pitPick: false, plan: null, pen: 0, penDue: 0, penL: [], uPrev: null,
    gripF: 1, gripR: 1, grip: 1, latAcc: 0, omega: 0, spin: 0, dirty: 0, pitTime: 0,
    mod: window.Sys ? Sys.newMod() : { acc: 1, vmax: 1, brk: 1, lat: 1, gF: 1, wearF: 1, wearR: 1, tmp: 0 }, sy: null,
    su: (i === G.playerTeam && G.suOn && G.su) ? G.su : SU_ID, lockT: 0, locks: 0, lapVmax: 0
  };
}

const SK = { N: 20000, buf: new Float32Array(20000 * 5), n: 0, head: 0 };   // strisce di gomma (vedi skidStep)
function resetRace(isDemo) {
  applyNums();
  G.slow = false; TSV = 1; syncTs();
  G.cars = []; G.particles.length = 0; G.debris.length = 0; skidReset(); G.cine = null; G.incident = null; cam.rot = 0; show('goBtns', false);
  const R = mulberry(Date.now() & 0xffff);
  // griglia: dai tempi della qualifica (G.grid); senza qualifica (schermata iniziale) ordine per valore della vettura con un po' di caso
  const allT = ENTRIES.map(t => t.i), pw = i => carStats(ENTRIES[i]).vmax + (R() - 0.5) * 0.05;
  const order = G.mode === 'lap' && !isDemo ? [G.playerTeam] : !isDemo && G.grid && G.grid.length === allT.length && G.grid.includes(G.playerTeam) ? G.grid.slice() : allT.slice().sort((a, b) => pw(b) - pw(a));
  order.forEach((ci, slot) => {
    const c = newCar(ci, slot);
    if (!c.human || isDemo) {
      const dc = diffCfg[G.diff], pre = !isDemo && G.qai && G.qai[ci];        // stesse qualità del pilota emerse in qualifica
      c.ai = pre ? { skill: pre.skill, lane: c.lat * 0.6, laneBase: pre.laneBase, aLat: pre.aLat, aBrake: pre.aBrake, look: 0 }
                 : { skill: aiSkill(dc, R) * dc.v, lane: c.lat * 0.6, laneBase: (R() - 0.5) * LM() * 1.1, aLat: 780 + R() * 90, aBrake: 800, look: 0 };
      c.vmax = VMAX * c.vStat * (c.human ? 0.97 : dc.pace);
    }
    fitStart(c, c.human && !isDemo ? G.startCmp : (() => { const r = R(); return G.laps <= 3 ? (r < 0.5 ? 'S' : r < 0.85 ? 'M' : 'H') : (r < 0.3 ? 'S' : r < 0.78 ? 'M' : 'H'); })());
    c.plan = { wearLimit: 72 + R() * 16, ruleFrac: 0.35 + R() * 0.25, strat: 0.3 + R() * 0.7 };
    if (window.Sys) Sys.init(c, { laps: G.laps, km: CUR.km, len: TR.len, id: CUR.id, fuel0: c.human && !isDemo && G.suOn && G.setupVals ? G.setupVals.fu : null });
    G.cars.push(c);
  });
  G.player = G.cars.find(c => c.human);
  G.raceT = 0; G.banner = null; G.fastest = null; G.wrongT = 0; G.finishT = 0; G.results = null; if (!isDemo) G.tele = [];
  if (window.Comms) Comms.reset();
  rcNew(isDemo);
  G.al = { hotT: 0, coldT: 0, degT: 0, needPit: false, advice: false, adviceT: 0, lastOverall: 'ok', ruleWarned: false, tick: 0, dirtyT: 0 };
  if (window.Strat) Strat.reset(G.cars, stx());
}

// monta un nuovo set (alla partenza: dopo il giro di formazione, già a inizio finestra; ai box: dalle coperte, 70 °C)
function fitStart(c, cmp) {
  const T = window.Tyres; if (!T) return;
  c.ty = T.make(cmp, T.window(cmp)[0] - T.cfg.startBelowWindow, c.i + 1 + (G.raceT | 0));
  c.used = [cmp]; c.stops = 0; c.pit = null; c.pitIntent = false; c.pitWant = null; c.pitPick = false; c.pen = 0; c.penDue = 0; c.penL = []; c.uPrev = null;
}
function fitNew(c, cmp) {
  const T = window.Tyres;
  c.ty = T.make(cmp, T.cfg.blanketTemp, c.i + 7 + c.stops * 13);
  if (!c.used.includes(cmp)) c.used.push(cmp);
  c.stops++;
}

/* -------------------------- fisica e collisioni ----------------------- */
function locate(c, hard) {
  const { C, N, ANG } = TR;
  let best = c.idx, bd = 1e18;
  const lo = hard ? -(N >> 1) : -8, hi = hard ? (N >> 1) : 18;
  for (let k = lo; k <= hi; k++) {
    const i = ((c.idx + k) % N + N) % N;
    const dx = c.x - C[i].x, dy = c.y - C[i].y, d2 = dx * dx + dy * dy;
    if (d2 < bd) { bd = d2; best = i; }
  }
  const prev = c.idx;
  c.idx = best;
  c.d = Math.sqrt(bd);
  const a = ANG[best];
  c.lat = (c.x - C[best].x) * -Math.sin(a) + (c.y - C[best].y) * Math.cos(a);   // + = destra
  const dI = best - prev;
  if (!hard) {
    if (dI < -N / 2) onCross(c, 1); else if (dI > N / 2) onCross(c, -1);
  }
  c.surf = c.d <= HALF ? 0 : c.d <= HALF + KERB ? 1 : c.d <= D_GRASS ? 2 : 3;
}

function onCross(c, dir) {
  if (G.state === 'quali') { qCross(c, dir); return; }
  if (dir < 0) { c.crossings = Math.max(0, c.crossings - 1); return; }
  c.crossings++;
  const now = G.raceT;
  c.tCross[c.crossings] = now;
  if (c.crossings >= 2) {
    const lt = now - c.tCross[c.crossings - 1], bad = c.lapBad; c.lapBad = false;          // giro cancellato per limiti di pista: non vale per i record
    c.lapTimes.push(lt);
    if (c.human && G.state === 'racing') teleLap(c, lt, bad);
    if (c.st && G.state === 'racing') Strat.lap(c, lt, bad, stx());
    if (!bad && (c.bestLap == null || lt < c.bestLap)) c.bestLap = lt;
    if (!bad && (G.fastest == null || lt < G.fastest.t)) {
      G.fastest = { t: lt, tag: c.tag, human: c.human };
      if (G.state === 'racing') G.banner = { text: tr('fastest') + '  ' + (c.human ? tr('you') : c.tag), time: fmtTime(lt), t: 3.2, human: c.human };
    }
    if (!bad && c.human && !G.autopilot && (G.best == null || lt < G.best)) { G.best = lt; store('best.' + CUR.id, String(lt)); G.newBest = true; }
  }
  c.tSecCur = 0; c.tMarks = [null, null]; c.lapVmax = 0;                      // telemetria: nuovo giro
  if (G.rc && c.crossings >= 1) rcOnCross(c);
  if (c.sy && c.crossings >= 2 && G.state === 'racing') Sys.lapDone(c, lapsLeftOf(c), sysEnv(c, null));
  if (c.crossings >= G.laps + 1 && !c.finished) {
    c.finished = true; c.finishTime = now;
    if (c.human && G.state === 'racing') { G.state = 'finishing'; G.finishT = 0; }
  }
}

/* ---------------------------- telemetria del giocatore ----------------------------
   Un record per giro: tempo, tre settori (terzi del giro), velocità massima, mescola, temperatura e usura di ogni gomma, carburante, batteria,
   temperatura della power unit e bloccaggi. A fine gara il pulsante TELEMETRIA li mostra con il confronto col giro precedente. */
function teleStep(c) {
  if (c.crossings < 1 || c.tSecCur == null) return;
  const N = TR.N, s = c.idx < N / 3 ? 0 : c.idx < 2 * N / 3 ? 1 : 2;
  if (s === c.tSecCur + 1) { c.tMarks[c.tSecCur] = G.raceT; c.tSecCur = s; }          // 0→1 e 1→2; il passaggio 2→0 è la linea del traguardo (onCross)
}
function teleLap(c, lt, bad) {
  const m = c.tMarks || [null, null], t0 = c.tCross[c.crossings - 1], T = c.ty, y = c.sy;
  const s1 = m[0] != null ? m[0] - t0 : null, s2 = m[0] != null && m[1] != null ? m[1] - m[0] : null, s3 = m[1] != null ? G.raceT - m[1] : null;
  G.tele.push({ n: c.crossings - 1, t: lt, bad: !!bad, s: [s1, s2, s3], top: Math.round((c.lapVmax || 0) * KMH), cmp: T ? T.cmp : null,
    ts: T ? T.Ts.map(Math.round) : null, wear: T ? T.wear.map(w => Math.round(w)) : null, grip: T ? T.g.map(g => g) : null,
    fuel: y ? y.fuel : null, bat: y ? y.bat : null, pu: y ? y.pu : null, locks: c.locks || 0, pit: c.stops || 0 });
}
function teleShow() {
  const L = G.tele || [], v = G.setupVals, rec = G.setupRec;
  const dl = (a, b, d, inv) => { if (a == null || b == null) return '<td>–</td>'; const x = a - b; if (Math.abs(x) < 0.0005) return '<td>' + (0).toFixed(d) + '</td>'; return '<td class="' + ((x < 0) !== !!inv ? 'up' : 'dn') + '">' + (x > 0 ? '+' : '−') + Math.abs(x).toFixed(d) + '</td>'; };
  const best = Math.min.apply(null, L.filter(r => !r.bad).map(r => r.t));
  let h = '<table class="tl"><tr><th>' + L2('GIRO', 'LAP') + '</th><th>' + L2('TEMPO', 'TIME') + '</th><th>Δ</th><th>S1</th><th>S2</th><th>S3</th><th>' + L2('V MAX', 'TOP') + '</th><th>Δ km/h</th><th>' + L2('GOMME', 'TYRES') + '</th><th>' + L2('TEMP °C (AS AD PS PD)', 'TEMP °C (FL FR RL RR)') + '</th><th>' + L2('USURA %', 'WEAR %') + '</th><th>' + L2('CARB.', 'FUEL') + '</th><th>BATT</th><th>PU °C</th><th>' + L2('BLOCC.', 'LOCK') + '</th></tr>';
  L.forEach((r, i) => {
    const p = L[i - 1], f = (x, d) => (x == null ? '–' : x.toFixed(d));
    h += '<tr><td>' + r.n + '</td><td class="' + (!r.bad && r.t === best ? 'best' : '') + '">' + fmtTime(r.t) + (r.bad ? ' ✗' : '') + '</td>' + (p ? dl(r.t, p.t, 3) : '<td>–</td>') +
      r.s.map((x, k) => '<td>' + f(x, 2) + '</td>').join('') + '<td>' + r.top + '</td>' + (p ? dl(r.top, p.top, 0, true) : '<td>–</td>') +
      '<td>' + (r.cmp || '–') + '</td><td>' + (r.ts ? r.ts.join(' ') : '–') + '</td><td>' + (r.wear ? r.wear.join(' ') : '–') + '</td><td>' + f(r.fuel, 1) + '</td><td>' + (r.bat != null ? Math.round(r.bat * 100) + '%' : '–') + '</td><td>' + (r.pu != null ? Math.round(r.pu) : '–') + '</td><td>' + (r.locks - (p ? p.locks : 0)) + '</td></tr>';
  });
  h += '</table>';
  if (!L.length) h = '<p class="tnote">' + L2('Nessun giro completato.', 'No completed laps.') + '</p>';
  if (v && rec && window.Setup) {
    const n = Setup.diffList(v, rec).length;
    h += '<p class="tnote">' + L2('Setup usato: ', 'Set-up used: ') + n + ' ' + L2('modifiche rispetto al consigliato', 'changes from the recommended') + ' · ' + L2('mescola di partenza ', 'start compound ') + ['S', 'M', 'H'][v.cmp | 0] + ' · ' + L2('carburante ', 'fuel ') + v.fu.toFixed(1) + ' kg</p>';
  }
  $('tSub').textContent = L2('giro per giro', 'lap by lap');
  $('tTitle').textContent = L2('TELEMETRIA', 'TELEMETRY');
  $('tBody').innerHTML = h; show('tele', true);
}
$('btnTele').addEventListener('click', teleShow);
$('tClose').addEventListener('click', () => show('tele', false));

function progress(c) { return (c.crossings - 1) * TR.N + c.idx; }

/* ---------------------------- scoppio di una gomma e ritiro ---------------------------- */
// Il giocatore che ignora i consigli dell'ingegnere può subire lo scoppio di una gomma (tyres.js: rischio di cedimento
// crescente con danno e usura). Gli effetti stanno tutti nel modello fisico (stepCar):
//  • strattone di imbardata verso il lato della gomma + trascinamento costante (più forte se è un'anteriore): l'auto
//    deriva lateralmente e va controsterzata; con una posteriore scoppiata la coda scappa (grip posteriore ridotto);
//  • aderenza della gomma ridotta (tyres.js, burstMul): meno sterzo con un'anteriore, sovrasterzo con una posteriore;
//  • perdita PROGRESSIVA di velocità: velocità massima che cala fino a zero in stopT secondi + resistenza del cerchione;
//  • arresto completo -> ritiro definitivo (comandi disattivati) -> recupero in pista e schermata finale.
const BLOW = { stopT: 9, kick: 0.9, kickTau: 0.5, pullFront: 0.38, pullRear: 0.27, dragMax: 150, steerFront: 0.7, steerRear: 0.92 };
const blowCap = B => { const f = 1 - B.t / BLOW.stopT; return f <= 0 ? 0 : Math.pow(f, 0.9); };
const blowYaw = (B, kv) => {                          // velocità angolare in più (rad/s): + = a destra
  const kick = BLOW.kick * Math.exp(-B.t / BLOW.kickTau) * B.mag;
  const pull = (B.front ? BLOW.pullFront : BLOW.pullRear) * (0.35 + 0.65 * kv) * (1 + 0.4 * Math.min(1, B.t / 2.5));
  return B.side * (kick + pull);
};

function stepCar(c, dt, active) {
  const inp = c.input, B = c.blow, dm = window.Crash ? Crash.mult(c) : null;        // dm: effetti dei danni da urto (crash.js)
  c.bq = 0;                                                                     // energia cinetica smaltita dai freni in questo passo (sys.js: calore e ricarica)
  if (B) B.t += dt;
  // sterzo = SLIDER: la manopola segue il comando in 0,3 s da un lato all'altro; lasciata libera torna al centro da sola come un volante
  // (0,4 s da fermo, 0,15 s ad alta velocità). L'angolo delle ruote è la posizione della manopola × l'angolo massimo di quella velocità.
  const held = inp.hold || Math.abs(inp.steer) > 0.01;
  const rate = c.ai ? (held ? 11 : 13) : held ? 2 / PH.SLEW_T : 1 / PH.retT(Math.abs(c.vf || 0) * KMH);
  c.steer += clamp(inp.steer - c.steer, -rate * dt, rate * dt);
  c.steerEff = c.steer;
  let cs = Math.cos(c.a), sn = Math.sin(c.a);
  let vf = c.vx * cs + c.vy * sn, vl = -c.vx * sn + c.vy * cs;
  const md = c.mod, su = c.su || SU_ID;                                        // peso, batteria/Overtake, modalità motore, freni, ala (sys.js) · setup (setup.js)
  const vmEff = c.vmax * SURF_V[c.surf] * (B ? blowCap(B) : 1) * (c.pwr != null ? c.pwr : 1) * md.vmax * (dm ? dm.vmax : 1);
  // aderenza delle gomme (tyres.js): anteriori = sterzo e frenata, posteriori = trazione e stabilità
  const gF = c.gripF * md.gF, gR = c.gripR, gM = c.grip, kv = clamp(Math.abs(vf) / VMAX, 0, 1), hM = c.hMul * md.lat * PH.aeroLat(su.dfK, Math.abs(vf) * KMH);   // il carico aerodinamico del setup sposta la parte aerodinamica dell'aderenza laterale
  const kv2 = kv * kv, balS = su.bal + (su.balH - su.bal) * clamp(kv * 1.5, 0, 1);      // sottosterzo (−) / sovrasterzo (+) del setup, più forte ad alta velocità
  const xOn = su.xDrag !== 0 && active && inp.throttle > 0.9 && inp.brake < 0.05 && Math.abs(c.steerEff) < 0.12 && kv > 0.3, dragK = su.drag * (xOn ? 1 - su.xDrag : 1);   // ali aperte (X-mode) sul rettilineo
  c.spin = (active && inp.throttle > 0.5 && inp.brake < 0.05) ? clamp(1 - kv / 0.45, 0, 1) * inp.throttle * (0.3 + 0.7 * Math.abs(c.steerEff)) * clamp(1.6 - gR, 0.6, 1.5) * su.spin : 0;   // pattinamento in accelerazione
  const vK = Math.abs(vf) * KMH, xN = vK * (VMAX / Math.max(vmEff, 5));          // velocità in km/h, e riportata all'auto "di riferimento" (stessa curva con più o meno punta)
  const drag0 = AERO * vf * vf, drag = drag0 * dragK;                           // resistenza dell'aria (u/s²): col quadrato della velocità; drag0 è quella dell'auto di riferimento (già dentro le tabelle), drag include il setup aerodinamico
  if (active) {
    if (inp.throttle > 0 && inp.brake < 0.05) {
      // curva NETTA (aria compresa) da phys.js: la spinta è curva netta + resistenza di riferimento, così a gas pieno con l'aerodinamica di riferimento l'accelerazione è esattamente quella in tabella (ali più cariche = più resistenza = meno punta)
      const tn = PH.accG(xN), ml = c.accMul * md.acc * Math.pow(gR, 1.3) * (1 - 0.2 * c.spin) * (1 + su.accLo * (1 - kv2) + su.accHi * kv2);
      vf += inp.throttle * ((tn > 0 ? tn * ml : tn) * PH.G_U + drag0) * dt;
    }
    if (inp.brake > 0) {
      if (vf > 8) {
        const v0 = vf, bo = Math.max(0, PH.brkG(vK) * PH.G_U - drag0);          // frenata TOTALE in tabella (freni + aria + freno motore): ai freni resta il resto
        vf = Math.max(0, vf - bo * md.brk * inp.brake * dt * (0.55 * gF + 0.45 * gR) * PH.brkAero(su.dfB, vK) * (c.lockT > 0 ? 0.55 : 1)); c.bq = 0.5 * (v0 * v0 - vf * vf) / (VMAX * VMAX);
      }
      else vf = Math.max(-110, vf - 260 * inp.brake * dt);
    }
  }
  if (vf > vmEff && !(inp.throttle > 0 && inp.brake < 0.05)) vf -= (vf - vmEff) * 1.6 * dt;
  if (B) {                                                                      // gomma scoppiata: il tetto di velocità scende e il cerchione frena sull'asfalto
    if (vf > vmEff) vf -= (vf - vmEff) * 2.2 * dt;
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), BLOW.dragMax * Math.min(1, 0.3 + B.t / 2) * dt);
    if (B.t > BLOW.stopT) vf -= vf * 3 * dt;                                    // oltre il tempo massimo l'auto si ferma comunque
  }
  vf -= Math.sign(vf) * Math.min(Math.abs(vf), drag * dt);
  if (!(inp.throttle > 0) && !(inp.brake > 0)) {                               // gas sollevato: freno motore (più forte a giri alti) + attrito
    const eng = (ENG0 + ENG1 * clamp((c.rpm || 0) / RPM_MAX, 0, 1)) * G_U * su.coast * su.ebK + (Math.abs(vf) < 30 ? 90 : 0);
    vf -= Math.sign(vf) * Math.min(Math.abs(vf), eng * dt);
  }
  // ricostruisci velocità col vecchio assetto
  c.vx = cs * vf - sn * vl; c.vy = sn * vf + cs * vl;
  // rotazione: tan(angolo ruote) = slider × tan(angolo massimo a questa velocità) × aderenza; yaw = v · tan(δ) / passo
  const fG = hM * Math.pow(gF, 0.9) * (B ? (B.front ? BLOW.steerFront : BLOW.steerRear) : 1) * su.resp * (dm ? dm.steer : 1) * (balS < 0 ? 1 + 0.35 * balS : 1) * (c.lockT > 0 && c.lockFront ? 0.55 : 1) * SURF_STR[c.surf];   // anteriori consumati: meno sterzo (sottosterzo)
  const auth = Math.tan(PH.dMax(vK)) * fG * (1 + 1.4 * Math.max(0, gF - gR)) * (1 + 0.3 * Math.max(0, balS));                // "autorità" dello sterzo: tan(δ) a tutta corsa (posteriori più scarichi: la coda parte)
  c.auth = auth;
  let omega = (vf / L_WHEEL) * c.steerEff * auth;
  if (B) omega += blowYaw(B, clamp(Math.abs(vf) / VMAX, 0, 1));
  if (dm) omega += dm.pull * kv;                                                  // lato rovinato: l'auto tira da quella parte
  if (active && !c.pit) setupDyn(c, su, dt, kv, inp, vf);                                                   // instabilità, bloccaggi e fondo che tocca (setup.js)
  if (c.lockT > 0 || c.yn) omega += (c.yn || 0) * 0.55 * su.stab * (c.surf === 1 ? 2.2 : 1) * (0.2 + kv) + (c.lockT > 0 && !c.lockFront ? c.lockDir * 1.1 * Math.min(1, c.lockT / 0.9) : 0);
  const ayCap = Math.max(60, PH.aLatU(vf));                                    // aderenza laterale di riferimento a questa velocità (u/s²)
  c.omega = omega; c.ay = Math.abs(vf * omega); c.latAcc = c.ay * LAT_T / ayCap;      // per le gomme (tyres.js): carico laterale in scala "gioco" (LAT_T al limite di aderenza)
  c.a += omega * dt;
  cs = Math.cos(c.a); sn = Math.sin(c.a);
  vf = c.vx * cs + c.vy * sn; vl = -c.vx * sn + c.vy * cs;
  vl *= Math.exp(-SURF_GRIP[c.surf] * hM * (c.surf === 1 ? su.kerb : 1) * (1 - 0.25 * Math.max(0, balS)) * Math.pow(gM, 1.2) * dt);
  c.slip = Math.abs(vl) * SLIP_K / ayCap;                                      // 100 = al limite (come la scala usata da gomme, scie e stridio)
  c.vx = cs * vf - sn * vl; c.vy = sn * vf + cs * vl;
  c.x += c.vx * dt; c.y += c.vy * dt;
  c.speed = Math.hypot(c.vx, c.vy);
  c.vf = vf;
  if (c.speed > c.lapVmax) c.lapVmax = c.speed;
  stepGear(c, dt);
}

/* effetti dinamici del setup sull'auto del giocatore: instabilità (rumore d'imbardata su cordoli e ad alta velocità), bloccaggi in frenata
   (brake bias fuori dal valore ideale), scintille quando il fondo tocca (altezza da terra troppo bassa). Sono eventi veri: tolgono frenata,
   sterzo o aderenza e consumano gomma, non sono solo grafica. */
function setupDyn(c, su, dt, kv, inp, vf) {
  if (c.lockT > 0) c.lockT -= dt;
  if (su.stab > 0.02) c.yn = (c.yn || 0) + ((Math.random() - 0.5) * 2 - (c.yn || 0)) * Math.min(1, dt * 8); else if (c.yn) c.yn = 0;
  const lk = su.lockF + su.lockR;
  if (lk > 0 && inp.brake > 0.4 && vf > 160 && !(c.lockT > 0) && Math.random() < lk * dt * (inp.brake - 0.2) / 0.8) {
    c.lockT = 0.9; c.lockFront = Math.random() < su.lockF / lk; c.lockDir = Math.random() < 0.5 ? -1 : 1; c.locks++;
    if (c.ty) { const w = c.lockFront ? [0, 1] : [2, 3]; for (const i of w) c.ty.wear[i] += 0.8; }   // macchia sulla gomma: usura in più
    const cs = Math.cos(c.a), sn = Math.sin(c.a);
    for (let k = 0; k < 14; k++) G.particles.push({ x: c.x + cs * (c.lockFront ? 22 : -22) + (Math.random() - 0.5) * 12, y: c.y + sn * (c.lockFront ? 22 : -22) + (Math.random() - 0.5) * 12, vx: c.vx * 0.2 + (Math.random() - 0.5) * 50, vy: c.vy * 0.2 + (Math.random() - 0.5) * 50, life: 0.5 + Math.random() * 0.6, max: 1, size: 3 + Math.random() * 3, col: '235,235,235', add: false });
    if (c.human && !c.ai && window.Comms && G.state === 'racing') Comms.push(c.lockFront ? 'lockF' : 'lockR', null, { force: false });
  }
  if (su.bot > 0.15 && kv > 0.5 && c.surf <= 1 && Math.random() < dt * 5 * su.bot) sparks(c.x - Math.cos(c.a) * 20, c.y - Math.sin(c.a) * 20, 2);
  if (su.bot > 0.15 && kv > 0.5 && c.human && !c.ai && G.state === 'racing') c.botT = (c.botT || 0) + dt;
}

/* cambio automatico a 8 marce: sale a ~11.600 giri, scala forte in frenata, tiene la marcia a gas sollevato */
function stepGear(c, dt) {
  const inp = c.input, thr = inp.throttle, brk = inp.brake, vf = c.vf || 0, kmh = Math.abs(vf) * KMH;
  c.gearT = (c.gearT || 0) + dt;
  if (c.shiftT > 0) c.shiftT -= dt;
  let g = c.gear || 0;
  if (vf < -2 && brk > 0) g = -1;                                      // retromarcia
  else if (g < 0) g = 0;
  if (g === 0) { if (kmh > 3 || thr > 0.05) { g = 1; c.shiftT = 0.25; c.gearT = 0; } }
  else if (g > 0 && kmh < 2 && thr < 0.05) g = 0;                      // fermo: folle
  else if (g > 0 && (c.gearT > 0.14 || (g > 1 && kmh / GEAR_K[g] * 1000 < RPM_IDLE && c.gearT > 0.05))) {   // (se i giri crollano sotto il minimo scala subito)
    const raw = kmh / GEAR_K[g] * 1000;
    let ng = g;
    if (brk > 0.25) { if (g > 1 && raw < 8600) ng = g - 1; }                                       // frenata: scala per tenere i giri alti
    else if (thr > 0.35) { if (g < 8 && raw >= RPM_UP) ng = g + 1; else if (g > 1 && raw < 6800) ng = g - 1; }   // accelerazione
    else { if (g < 8 && raw >= 10800) ng = g + 1; else if (g > 1 && raw < 6200) ng = g - 1; }      // gas sollevato / mantenimento
    if (ng !== g) { g = ng; c.gearT = 0; c.shiftT = 0.35; }
  }
  c.gear = g;
  let rpm = g > 0 ? kmh / GEAR_K[g] * 1000 : RPM_IDLE + thr * 7000 + (G.state === 'countdown' ? 4800 * Math.min(1, (G.lights || 0) / 5) : 0);
  if (g > 0 && kmh < 45) rpm = Math.max(rpm, RPM_IDLE + thr * 6200);   // frizione: allo spunto i giri non scendono sotto il minimo
  c.rpm = Math.min(rpm, RPM_MAX + 300);
}

function barrierCollide(c) {
  const maxD = TR.wallD[c.idx] - (BAR_W / 2 + 0.8 + CAR_W / 2);
  if (c.d <= maxD) return;
  const { C } = TR, p = C[c.idx];
  const nx = (c.x - p.x) / c.d, ny = (c.y - p.y) / c.d;     // verso l'esterno
  c.x = p.x + nx * maxD; c.y = p.y + ny * maxD;
  const vOut = c.vx * nx + c.vy * ny;
  if (vOut > 0) {
    c.vx -= 1.25 * vOut * nx; c.vy -= 1.25 * vOut * ny;
    c.vx *= 0.88; c.vy *= 0.88;
    if (vOut > 20) crashHit(c, nx, ny, vOut, 'wall');                  // danni per zona e, oltre la soglia, auto distrutta (crash.js)
    if (vOut > 60) {
      c.hits = (c.hits || 0) + 1;
      if (c.human) { G.shake = Math.min(14, G.shake + vOut / 25); Snd.thud(vOut / 450); }
      sparks(c.x + nx * 14, c.y + ny * 14, Math.min(12, vOut / 25));
    }
  }
  c.d = maxD;
}

/* ---------------------------- urti, danni e auto distrutta (crash.js) ---------------------------- */
// n = versore dall'auto verso ciò che ha colpito (muro o altra auto), vn = velocità d'avvicinamento lungo n in u/s
// PROVA LIBERA (gara di prova e giro libero): la vettura del giocatore è indistruttibile — le gomme non scoppiano e gli urti non causano danni, ala rotta o ritiro
// (l'urto resta fisico: rimbalzo, scintille e scossa). Non vale per il campionato né per le auto dell'IA.
const noBreak = c => (G.mode === 'practice' || G.mode === 'lap') && !!c && c.human && !c.ai;
function crashHit(c, nx, ny, vn, kind) {
  if (!window.Crash || G.state !== 'racing' || c.pit || c.retired || c.towed || c.finished || noBreak(c)) return;
  const r = Crash.hit(c, nx, ny, vn * KMH, { kind, t: G.t });
  if (!r) return;
  const human = c.human && !c.ai;
  crashFx(c, r, human);
  if (c.sy && r.wing > 0) Sys.wingDamage(c, r.wing, r.destroyed ? null : sysEnv(c, null));     // ala anteriore: stesso sistema della sosta per cambiarla
  if (r.destroyed) startWreck(c, r);
}
// urto tra due auto: ognuna assorbe metà della velocità relativa; contro un'auto ferma e ritirata si comporta quasi da muro
function crashCars(A, B, dx, dy, vn) {
  if (!window.Crash || G.state !== 'racing') return;
  const k = (A.retired || B.retired) ? Crash.CFG.carFixed : Crash.CFG.carCar;
  if (!A.retired) crashHit(A, dx, dy, vn * k, 'car');
  if (!B.retired) crashHit(B, -dx, -dy, vn * k, 'car');
}
function crashFx(c, r, human) {
  const e = r.e, big = r.destroyed;
  sparks(r.wx, r.wy, Math.min(36, 6 + Math.round(e / 3) + (big ? 12 : 0)));
  const n = Math.min(28, 4 + Math.round(e / 5) + (big ? 10 : 0));
  for (let q = 0; q < n; q++) {                                                       // pezzi di carrozzeria sull'asfalto: colore dell'auto, carbonio, metallo
    const a = Math.random() * TAU, sp = 30 + Math.random() * (80 + e);
    G.debris.push({ x: r.wx, y: r.wy, a: Math.random() * TAU, va: (Math.random() - 0.5) * 16, vx: c.vx * 0.55 + Math.cos(a) * sp, vy: c.vy * 0.55 + Math.sin(a) * sp, l: 2 + Math.random() * 6, w: 1 + Math.random() * 2, age: 0, col: q % 3 === 0 ? c.color : q % 3 === 1 ? '#0a0a0c' : '#9aa0aa' });
  }
  for (let q = 0; q < (big ? 12 : 3); q++) G.particles.push({ x: r.wx, y: r.wy, vx: c.vx * 0.2 + (Math.random() - 0.5) * 80, vy: c.vy * 0.2 + (Math.random() - 0.5) * 80, life: 0.9 + Math.random() * 0.8, max: 1.7, size: big ? 6 : 4, col: big ? '50,50,54' : '150,150,150' });
  for (const i of r.lost) {                                                           // ruota strappata: vola via ruotando
    const w = wheelPos(c, i), sg = (i & 1) ? 1 : -1, cs = Math.cos(c.a), sn = Math.sin(c.a), ox = -sn * sg, oy = cs * sg, va = (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 8);
    G.debris.push({ x: w.x, y: w.y, a: c.a, va, vx: c.vx * 0.9 + ox * 70, vy: c.vy * 0.9 + oy * 70, l: 9.6 * AS, w: 6.2 * AS, age: 0, col: '#0d0e11' });
    G.debris.push({ x: w.x, y: w.y, a: c.a, va, vx: c.vx * 0.9 + ox * 70, vy: c.vy * 0.9 + oy * 70, l: 3 * AS, w: 3 * AS, age: 0, col: '#9aa0aa' });
    sparks(w.x, w.y, 8);
  }
  if (G.debris.length > 150) G.debris.splice(0, G.debris.length - 150);
  if (!human) return;
  G.shake = Math.max(G.shake, Math.min(16, 3 + e / 9)); Snd.thud(clamp(0.4 + e / 160, 0, 1));
  if (big) { Snd.crash(1); setTimeout(() => Snd.thud(0.7), 110); }
  else if (e >= 8) {
    Snd.crash(clamp(e / 120, 0.15, 0.7));
    const nm = Crash.names[LANG] || Crash.names.en;
    G.banner = { text: L2('DANNI · ', 'DAMAGE · ') + nm[r.zone], time: Math.min(99, Math.round(c.dmg.z[r.zi])) + '%', t: 2.8, warn: true, human: true };
  }
}
// fumo dalle zone rovinate (più fitto e nero se l'auto è distrutta), scintille mentre struscia
function dmgFx(c, dt) {
  const d = c.dmg; if (!d || d.sev < 0.4 || c.pit || !d.blobs.length) return;
  if (d.dead && c.retired && G.t - d.deadAt > 40) return;
  const b = d.blobs[(Math.random() * d.blobs.length) | 0], cs = Math.cos(c.a), sn = Math.sin(c.a), x = c.x + (cs * b.x - sn * b.y) * AS, y = c.y + (sn * b.x + cs * b.y) * AS;
  if (Math.random() < dt * (d.dead ? 24 : 7 * (d.sev - 0.35))) G.particles.push({ x, y, vx: c.vx * 0.15 + (Math.random() - 0.5) * 26, vy: c.vy * 0.15 + (Math.random() - 0.5) * 26, life: d.dead ? 1.6 : 1, max: d.dead ? 1.6 : 1, size: d.dead ? 5.5 : 3.6, col: d.dead ? '48,48,52' : '165,165,165' });
  if (d.dead && c.speed > 30 && Math.random() < dt * 26) sparks(x, y, 2);
}
// auto distrutta: comandi persi, l'auto striscia e gira finché si ferma. L'auto del giocatore poi passa alla stessa regia del ritiro per gomma (wreckCheck → retireHuman);
// le IA escono di pista col solito iter dei ritiri (bandiera gialla, Safety Car)
function startWreck(c, r) {
  if (c.wreck) return;
  c.wreck = { t: 0, zone: r.zone, wheel: r.wheel, spin: r.spin, done: false };
  c.pitIntent = false; c.pitWant = null; c.pitPick = false; pickDirty = true;
  c.input.throttle = 0; c.input.brake = 1; c.input.steer = 0;
  if (c.ai || !c.human) {
    const f = c.fault;
    if (!f || !(f.phase === 'go' && (f.type === 'crash' || f.type === 'mech'))) {
      const had = !!rcHazOf(c);
      c.fault = { type: 'crash', phase: 'go', t: 1.0, out: 1 };
      if (!had) rcFaultBegin(c, c.fault);
    }
  }
}
function wreckStep(c, dt) {
  const W = c.wreck; W.t += dt;
  const k = Math.exp(-2.3 * dt);
  c.vx *= k; c.vy *= k; c.x += c.vx * dt; c.y += c.vy * dt;
  c.a += W.spin * dt; W.spin *= Math.exp(-1.3 * dt); c.omega = W.spin; c.steer *= Math.exp(-6 * dt);
  c.speed = Math.hypot(c.vx, c.vy); c.vf = c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a);
  c.slip = 0; c.ay = 0; c.latAcc = 0; c.bq = 0; c.rpm = RPM_IDLE; c.gear = 0;
}
function wreckCheck(c) {
  const W = c.wreck;
  if (!W || W.done || c.retired || c.ai || G.state !== 'racing') return;
  if ((W.t > 0.9 && c.speed < 6) || W.t > 6) { W.done = true; retireHuman(c, 'crash'); }
}

const wheelPos = (c, i) => { const w = PitFx.WHEELS[i], cs = Math.cos(c.a), sn = Math.sin(c.a), wx = w.x * AS, wy = w.y * AS; return { x: c.x + cs * wx - sn * wy, y: c.y + sn * wx + cs * wy }; };
function onTyreFail(c, i) {                          // chiamata da tyres.js quando una gomma cede
  if (!c.human || G.autopilot || c.pit || c.blow || c.retired || G.state !== 'racing') return;   // IA e altri: foratura "morbida" (grip dimezzato)
  startBlow(c, i);
}
function startBlow(c, i) {
  if (!c.ty || c.blow || c.retired) return;
  const S = c.ty, kv = clamp(c.speed / VMAX, 0, 1);
  S.burst = S.burst || [false, false, false, false]; S.burst[i] = true; S.punct[i] = true;
  c.blow = { i, side: (i & 1) === 0 ? -1 : 1, front: i < 2, t: 0, v0: c.speed, mag: 0.35 + 0.65 * kv, stopped: false };
  c.pitIntent = false; c.pitWant = null; c.pitPick = false; pickDirty = true;
  Tyres.step(c, 0, tyreEnv(c));                      // aderenze subito aggiornate (anche in coda al passo di fisica)
  G.shake = Math.max(G.shake, 6 + 8 * kv); if (window.Snd) { Snd.thud(0.9); setTimeout(() => Snd.thud(0.6), 90); }
  const w = wheelPos(c, i);
  sparks(w.x, w.y, 16);
  for (let q = 0; q < 6; q++) G.particles.push({ x: w.x, y: w.y, vx: c.vx * 0.2 + (Math.random() - 0.5) * 70, vy: c.vy * 0.2 + (Math.random() - 0.5) * 70, life: 1.1, max: 1.1, size: 4.5, col: '170,170,170' });
  for (let q = 0; q < 14; q++) {                     // brandelli di gomma: restano sull'asfalto
    const a = Math.random() * TAU, s = 40 + Math.random() * 190;
    G.debris.push({ x: w.x, y: w.y, a: Math.random() * TAU, va: (Math.random() - 0.5) * 14, vx: c.vx * 0.7 + Math.cos(a) * s, vy: c.vy * 0.7 + Math.sin(a) * s, l: 3 + Math.random() * 7, w: 1.2 + Math.random() * 2, age: 0 });
  }
  if (G.debris.length > 120) G.debris.splice(0, G.debris.length - 120);
  if (window.Comms && c.human) Comms.push('puncture', { wheel: Tyres.wheelName(i, LANG) }, { force: true, urgent: true });
}
// scintille, fumo e brandelli dal cerchione mentre l'auto avanza
function blowFx(c, dt) {
  const B = c.blow, w = wheelPos(c, B.i), k = clamp(c.speed / VMAX, 0, 1);
  if (c.speed > 20) {
    if (Math.random() < dt * (28 + 90 * k)) { const a = Math.random() * TAU, s = 50 + Math.random() * 150 * (0.4 + k); G.particles.push({ x: w.x, y: w.y, vx: -c.vx * 0.3 + Math.cos(a) * s, vy: -c.vy * 0.3 + Math.sin(a) * s, life: 0.2 + Math.random() * 0.25, max: 0.45, size: 1.5, col: '255,200,80', add: true }); }
    if (Math.random() < dt * (16 + 24 * k)) G.particles.push({ x: w.x, y: w.y, vx: -c.vx * 0.05 + (Math.random() - 0.5) * 24, vy: -c.vy * 0.05 + (Math.random() - 0.5) * 24, life: 0.9, max: 0.9, size: 3.6, col: '175,175,175' });
  }
  if (B.t < 1.4 && Math.random() < dt * 40) G.debris.push({ x: w.x, y: w.y, a: Math.random() * TAU, va: (Math.random() - 0.5) * 12, vx: c.vx * 0.6 + (Math.random() - 0.5) * 120, vy: c.vy * 0.6 + (Math.random() - 0.5) * 120, l: 3 + Math.random() * 6, w: 1.2 + Math.random() * 1.8, age: 0 });
}
const FX = { puff(x, y, kind) { if (kind === 'foam') G.particles.push({ x, y, vx: (Math.random() - 0.5) * 36, vy: (Math.random() - 0.5) * 36, life: 0.7, max: 0.7, size: 3.4, col: '245,248,250' }); } };
// arresto completo -> ritiro definitivo: comandi disattivati, parte la regia (camera, recupero, buio, scritta)
function blowCheck(c) {
  const B = c.blow;
  if (!B || c.retired || G.state !== 'racing') return;
  if (B.t > 0.9 && c.speed < 6) { B.stopped = true; B.stopAt = B.t; retireHuman(c, 'tyre'); }
}
// ritiro definitivo del giocatore (gomma o schianto): comandi disattivati, bandiera gialla, parte la regia (camera, recupero, buio, scritta). why = 'tyre' | 'crash'
function retireHuman(c, why) {
  c.retired = true;
  c.input.steer = 0; c.input.throttle = 0; c.input.brake = 1;
  const side = c.lat >= 0 ? 1 : -1;
  G.incident = { idx: c.idx, side };                                   // bandiera gialla: gli altri rallentano e passano dal lato opposto
  G.cineWhy = why; G.state = 'gameover'; champGameOver();
  G.cine = Incident.begin(c, { TR, D_BAR: Math.max(TR.wallD[c.idx], D_GRASS - 2), D_GRASS, CAR_L, CAR_W, AS });
  show('mapBtn', false); show('goBtns', false); updateTouchUI(); Snd.silence();
}
function retiredStep(c, dt) {
  if (G.cine && c.human) { Incident.moveCar(G.cine, c, dt); c.towed = G.cine.pushing; }
  else { c.vx *= Math.exp(-9 * dt); c.vy *= Math.exp(-9 * dt); c.x += c.vx * dt; c.y += c.vy * dt; c.speed = Math.hypot(c.vx, c.vy); }
  c.rpm = RPM_IDLE; c.gear = 0;
}

function carCollisions(dt) {
  const cars = G.cars, n = cars.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    const A = cars[a], B = cars[b];
    if (A.pit && B.pit) continue;                                  // in corsia box le auto viaggiano su binari (distanze gestite dal box)
    if (A.towed || B.towed) continue;                              // auto ritirata trascinata fuori dai commissari
    const wa = A.retired ? 0 : 1, wb = B.retired ? 0 : 1, ws = (wa + wb) || 1;     // un'auto ferma e ritirata è un ostacolo fisso
    if (Math.abs(A.x - B.x) > COL_FAR || Math.abs(A.y - B.y) > COL_FAR) continue;
    { const di = Math.abs(A.idx - B.idx); if (Math.min(di, TR.N - di) > 80) continue; }
    const ca = [Math.cos(A.a), Math.sin(A.a)], cb = [Math.cos(B.a), Math.sin(B.a)];
    let hit = false;
    for (const oa of [-COL_O, 0, COL_O]) for (const ob of [-COL_O, 0, COL_O]) {
      const ax = A.x + ca[0] * oa, ay = A.y + ca[1] * oa, bx = B.x + cb[0] * ob, by = B.y + cb[1] * ob;
      let dx = bx - ax, dy = by - ay; const d = Math.hypot(dx, dy), R = COL_R;
      if (d < R && d > 0.001) {
        dx /= d; dy /= d;
        const push = R - d;
        A.x -= dx * push * wa / ws; A.y -= dy * push * wa / ws; B.x += dx * push * wb / ws; B.y += dy * push * wb / ws;
        const vn = (A.vx - B.vx) * dx + (A.vy - B.vy) * dy;
        if (vn > 0) {
          const j = vn * 0.65;
          A.vx -= j * dx * 2 * wa / ws; A.vy -= j * dy * 2 * wa / ws; B.vx += j * dx * 2 * wb / ws; B.vy += j * dy * 2 * wb / ws;
          if (vn > 70) rcContact(A, B, dx, dy, vn);
          if (vn > 70) crashCars(A, B, dx, dy, vn);                  // danni per zona su entrambe (crash.js)
          if (vn > 50) { hit = true; { const pk = a * 32 + b; G.pairT = G.pairT || {}; if ((G.pairT[pk] == null ? -9 : G.pairT[pk]) < G.t - 1.5) G.carHits = (G.carHits || 0) + 1; G.pairT[pk] = G.t; } if (A.human || B.human) { G.shake = Math.min(10, G.shake + vn / 40); Snd.thud(vn / 500); } sparks((ax + bx) / 2, (ay + by) / 2, 5); }
        }
      }
    }
    if (hit) { const hf = Math.pow(0.985, dt * 120); A.vx *= hf; A.vy *= hf; B.vx *= hf; B.vy *= hf; }
  }
}

/* ------------------------------- AI ----------------------------------- */
const AI_VMIN = 56;                                    // velocità minima in pista dell'IA (u/s ≈ 32 km/h)
const AI_LAT = 0.93, AI_BRK = 0.88, AI_LOOK = 150;   // IA: quota dell'aderenza laterale e della frenata che usa · tratto visibile (in campioni, 1 campione = DS)
// sterzo (−1…1 della manopola) per puntare un bersaglio a distanza `look` con errore d'angolo `err`: curvatura da inseguimento, tan δ = passo × curvatura, diviso l'autorità dello sterzo a questa velocità
function steerFor(c, err, look) {
  if (Math.abs(err) > 1.25) return err > 0 ? 1 : -1;
  const kap = 2 * Math.sin(err) / Math.max(look, 20);
  return clamp(L_WHEEL * kap / Math.max(c.auth || 0.25, 0.004), -1, 1);
}
function aiDrive(c, dt) {
  const { C, N, ANG, KAPm, KAP } = TR, ai = c.ai;
  const i = c.idx, v = c.speed || 0, dc = c.human ? diffCfg[2] : diffCfg[G.diff];      // il giocatore (autopilota, ingegnere in qualifica) guida sempre con i parametri base

  const F = c.fault ? aiFault(c, dt) : null;      // guasto / uscita di pista pianificati dalla direzione gara
  const rc = G.rc, hold = !!rc && (rc.mode !== 'green' || rc.restartT < 2 || secYellow(i) > 0);   // SC/VSC/zona gialla: colonna ordinata, niente sorpassi
  // corsia: evita l'auto davanti
  let want = hold ? ai.laneBase * 0.3 : ai.laneBase;
  if (!hold) {                                   // curve strette: si allarga verso l'esterno (raggio più grande = più velocità e meno sterzo: un tornante non si fa lungo la mezzeria)
    let kk = 0, ks = 0;
    for (let j = -2; j <= 34; j += 2) { const k = ((i + j) % N + N) % N, a = Math.abs(KAP[k]); if (a > kk) { kk = a; ks = KAP[k]; } }
    if (Math.abs(want) < LM() * 0.85) want = clamp(want - Math.sign(ks) * clamp((kk - 0.006) / 0.014, 0, 1) * LM() * 0.7, -LM(), LM());
  }
  if (!hold) for (const o of G.cars) {
    if (o === c) continue;
    let gap = ((o.idx - i) % N + N) % N;
    if (gap > N / 2) gap -= N;
    if (gap > 0 && gap < Math.max(11, v * 0.07)) {                         // a velocità alta serve più spazio per spostarsi (e per frenare)
      const dl = o.lat - c.lat;
      if (Math.abs(dl) < CAR_W * 1.3) { const side = dl > 0 ? -1 : 1; want = clamp(o.lat + side * CAR_W * 1.45, -LM(), LM()); break; }
    }
  }
  let yellow = false;
  const hz = rc ? rcHazAhead(i) : null;
  if (hz) { yellow = true; want = clamp(-(hz.lat >= 0 ? 1 : -1) * LM() * 0.85, -LM(), LM()); }   // pericolo davanti: passa dal lato opposto
  else if (G.incident) {                         // bandiera gialla: rallenta e passa dal lato opposto all'auto ferma
    let gp = ((G.incident.idx - i) % N + N) % N; if (gp > N / 2) gp -= N;
    if (gp > -10 && gp < 95) { yellow = true; want = clamp(-G.incident.side * LM() * 0.85, -LM(), LM()); }
  }
  if (c.blueF && c.blueF.by && !yellow) {        // bandiera blu: si sposta dal lato opposto e alza il piede per far passare il doppiatore
    const X = c.blueF.by; want = clamp((X.lat >= c.lat ? -1 : 1) * LM() * 0.8, -LM(), LM());
  }
  if (F && F.want != null) want = F.want;
  if (c.pitIntent && PIT) {                      // sta per rientrare: si porta sul lato della corsia box prima dell'ingresso
    const u = PIT.uOfIdx(c.idx);
    if (u > PIT.u0 - 650 && u < PIT.u0 + 40) want = PIT.side * LM() * 0.9;
  }
  ai.lane += clamp(want - ai.lane, -30 * dt, 30 * dt);
  const lookS = Math.round((45 + v * 0.22) / DS);
  const li = (i + lookS) % N;
  const tx = C[li].x - Math.sin(ANG[li]) * ai.lane, ty = C[li].y + Math.cos(ANG[li]) * ai.lane;
  const err = wrapAng(Math.atan2(ty - c.y, tx - c.x) - c.a);
  c.input.steer = steerFor(c, err, Math.hypot(tx - c.x, ty - c.y));
  // velocità obiettivo: curve davanti con frenata progressiva
  let rubber = 1;
  const pl = G.player;
  if (pl && !G.autopilot) {
    const gap = (progress(pl) - progress(c)) * DS;
    rubber = clamp(1 + gap / (dc.rk || 25000), dc.rub[0], dc.rub[1]);
  }
  const kf = dc.f1 ? f1k() : 1;                                                 // F1 PILOTS: passo tarato sul record del circuito
  const md = c.mod, su = c.su || SU_ID, vcap = Math.min(c.vmax * md.vmax * ai.skill * rubber * kf * Math.pow(c.grip || 1, 0.6), VMAX * dc.cap * kf);
  // aderenza che l'IA si concede: la stessa dell'auto (angolo di sterzo massimo × gomme anteriori) con un margine, più la sua "abilità" (aLat/825)
  const gFa = Math.max(0.3, c.gripF * md.gF), gRa = Math.max(0.3, c.gripR);
  const rg = dc.rg ? 1 + (rubber - 1) * dc.rg : 1;                              // BRO?: mentre rincorre concede più aderenza anche in curva e in frenata
  const fA = (ai.aLat / 825) * AI_LAT * dc.lat * rg * kf * kf * c.hMul * md.lat * Math.pow(gFa, 0.9) * Math.min(1, md.gF + 0.1);
  const bm = (ai.aBrake / 800) * AI_BRK * dc.brk * rg * kf * md.brk * (0.55 * gFa + 0.45 * gRa), dB = su.dfB;
  // curve davanti (tabella aderenza ↔ velocità) e frenata progressiva: si va all'indietro dal fondo del tratto visibile, così ogni curva limita la velocità ben prima
  let allowed = 1e9;
  for (let j = AI_LOOK; j >= 0; j -= 2) {
    const k = (i + j) % N, o = KAP[k] > 0 ? -ai.lane : ai.lane;                 // o > 0: la traiettoria è all'esterno della curva (raggio più grande)
    const kap = KAPm[k] / clamp(1 + KAPm[k] * o, 0.35, 3);
    let a = Math.min(vcap, su.dfK ? PH.vCornerA(kap, fA, su.dfK) : PH.vCornerF(kap, fA));
    if (allowed < 1e8) a = Math.min(a, PH.vBack(allowed, 2 * DS, bm, dB));
    allowed = a;
  }
  let vt = Math.min(vcap, allowed);
  if (c.surf >= 2) vt = Math.min(vt, 300);
  if (yellow) vt = Math.min(vt, 300);
  if (c.blueF && c.blueF.by && c.blueF.t > 0.6) vt *= 0.9;
  if (rc) { const rv = rcCap(c); if (rv < vt) vt = rv; c.cap = rv; }
  vt *= 1 - clamp(Math.abs(err) - 0.35, 0, 0.6) * 0.8;
  if (c.surf < 2 && !(c.blueF && c.blueF.by) && !F && vt < (yellow ? AI_VMIN * 0.7 : AI_VMIN) && !(rc && c.cap != null && c.cap < AI_VMIN)) vt = yellow ? AI_VMIN * 0.7 : AI_VMIN;   // nei tornanti non si scende sotto il passo d'uomo veloce (e non si resta fermi)
  // distanza di sicurezza: dietro un'auto sulla stessa traiettoria si va al massimo alla velocità da cui si riesce ancora a fermarsi (con metà della frenata) prima di toccarla
  if (!c.pit && G.state !== 'countdown') {
    const bF = 0.5 * PH.brkG(v * KMH) * PH.G_U;
    const gpMax = clamp(Math.ceil(v * v / (2 * bF) / DS) + 6, 40, 140);          // fino a dove serve per fermarsi (con metà della frenata)
    for (const o of G.cars) {
      if (o === c || o.retired) continue;
      const gp = ((o.idx - i) % N + N) % N; if (gp < 1 || gp > gpMax) continue;
      if (Math.abs(o.lat - c.lat) > CAR_W + 2) continue;               // solo chi è davvero sulla mia traiettoria (le auto affiancate non contano)
      const d = gp * DS - CAR_L - 10;
      const vl = Math.sqrt(Math.pow(Math.max(0, o.speed || 0), 2) + 2 * bF * Math.max(0, d));
      if (vl < vt) vt = vl;
    }
  }
  c.input.throttle = clamp((vt - v) / 30 + 0.2, 0, 1);
  c.input.brake = v > vt + 4 ? clamp((v - vt - 4) / 14, 0, 1) : 0;                // oltre il profilo: frenata decisa (il profilo usa già il 88 % di quella possibile)
  if (c.input.brake > 0) c.input.throttle = 0;
  if (F) { if (F.thr != null) c.input.throttle = F.thr; if (F.brk != null) c.input.brake = F.brk; if (F.steer != null) c.input.steer = F.steer; }
  // sblocco se bloccata
  if (v < 16 && G.state !== 'countdown') c.stuckT += dt; else c.stuckT = 0;                  // ferma davvero (sotto i ≈ 9 km/h): nei tornanti lenti in gruppo si striscia a 20-40 u/s senza essere "bloccati"
  if (c.stuckT > 2.6 && !c.blow && !(F && F.noReset) && !c.towed) {
    const a = ANG[c.idx];
    c.x = C[c.idx].x; c.y = C[c.idx].y; c.a = a; c.vx = c.vy = 0; c.stuckT = 0; c.steer = 0; c.resets = (c.resets || 0) + 1; (G.rsLog = G.rsLog || []).push([c.idx, c.i, +G.raceT.toFixed(1), +c.lat.toFixed(1)]);
  }
}

/* ------------------------- gomme, box e comunicazioni ------------------------- */
let pickDirty = true;   // il selettore di mescola va ridisegnato
// Il modello fisico delle gomme è in tyres.js, la geometria della corsia in pit.js, voce e pop-up in radio.js:
// qui c'è solo il collegamento con auto, giro e interfaccia.
const cmpName = k => { const c = Tyres.cfg.compounds[k]; return LANG === 'it' ? c.nameIt.toLowerCase() : c.name.toLowerCase(); };
const ruleOn = () => { const r = Tyres.cfg.rules; return r.twoCompounds && G.laps >= r.twoCompoundsMinLaps && !Tyres.race.noWear; };   // 5 giri senza usura: nessuna sosta obbligatoria
const usedTwo = c => c.used.length >= 2;
const lastLap = c => c.crossings >= G.laps;                      // ultimo giro: niente sosta
const lapsLeftOf = c => Math.max(0, G.laps - (Math.max(1, c.crossings) - 1) - c.idx / TR.N);
const pitLimitU = () => Tyres.limitKmh(CUR.id) / KMH * Tyres.cfg.pit.limitMargin;       // u/s
const ENV = { len: 1, vmax: VMAX, sev: 'media', trackTemp: 35, dirty: 0, inPit: false, rnd: Math.random, onFail: (c, i) => onTyreFail(c, i), ms: KMH / 3.6, gU: G_U, air: null, wind: 0, wet: 0 };
const tyreEnv = c => { ENV.len = TR.len; ENV.sev = TR.sev; ENV.trackTemp = G.wx && CUR && G.wx.trackId === CUR.id ? G.wx.track : Tyres.model === 'west' && window.Setup && CUR ? Setup.climate(CUR.id).track : (Tyres.cfg.trackTempBySev[TR.sev] || Tyres.cfg.trackTemp); ENV.suT = c.su && c.su.tyre ? c.su.tyre : null; ENV.dirty = c.dirty; ENV.inPit = !!c.pit;
  const wx = G.wx && CUR && G.wx.trackId === CUR.id ? G.wx : null;
  ENV.air = wx ? wx.air : window.Setup && CUR ? Setup.climate(CUR.id).air : null; ENV.wet = wx ? wx.wet || 0 : 0;
  ENV.wind = wx && wx.windMs ? -wx.windMs * Math.cos((wx.windDir || 0) - c.a) : 0;                // vento contrario (m/s) sull'auto: positivo se soffia contro la direzione di marcia
  ENV.wearF = c.mod.wearF; ENV.wearR = c.mod.wearR; ENV.tmp = c.mod.tmp; ENV.rnd = noBreak(c) ? null : Math.random; return ENV; };      // senza rnd le gomme non cedono mai (prova libera)
function refreshGrip(c) { if (c.ty) Tyres.step(c, 0, tyreEnv(c)); }

/* ----------------------- sistemi vettura (sys.js) ----------------------- */
// Carburante e peso, batteria + Overtake Mode, modalità motore, freni, ala. Qui c'è solo il collegamento con auto, giro, radio e comandi.
const SYSENV = { vmax: VMAX, kmh: KMH, rc: 'green', inPit: false, dirty: 0, otOk: false, gapT: Infinity, emit: null };
const OT_WHY = () => ({
  pit: L2('OT non disponibile ai box', 'OT unavailable in the pits'), flag: L2('OT non disponibile con SC, VSC o bandiere', 'OT unavailable under SC, VSC or flags'),
  fuel: L2('OT: serbatoio vuoto', 'OT: tank empty'), bat: L2('OT: batteria troppo bassa', 'OT: battery too low'), cool: L2('OT: batteria in ricarica', 'OT: recharging'),
  speed: L2('OT: troppo lento o fuori asfalto', 'OT: too slow or off the tarmac'), lead: L2('OT: nessuna auto davanti', 'OT: nobody ahead'),
  gap: L2('OT: serve un\'auto davanti entro 1,5 s', 'OT: needs a car within 1.5 s ahead') });
const sysEmit = (key, vars) => {
  if (!window.Comms) return;
  vars = vars || {};
  if (key === 'otEnd') vars.r = ({ bat: L2('Energia esaurita.', 'Energy used up.'), time: L2('Tempo massimo.', 'Time limit.'), cond: L2('Bandiera o condizioni: disattivato.', 'Flag or conditions: switched off.') })[vars.why] || '';
  Comms.push(key, vars, { force: key === 'fuelEmpty' || key === 'wingBig', urgent: key === 'fuelEmpty' });
};
function gapsOf(c) {                                                // auto più vicine davanti e dietro in pista, in secondi alla velocità attuale
  const pc = progress(c), sp = Math.max(240, c.speed || 0); let da = 1e9, db = 1e9, oa = null;
  for (const o of G.cars) {
    if (o === c || o.pit || o.retired || o.finished) continue;
    const d = (progress(o) - pc) * DS;
    if (d > 0) { if (d < da) { da = d; oa = o; } } else if (-d < db) db = -d;
  }
  return { ahead: da / sp, behind: db / sp, car: oa };
}
function sysEnv(c, g) {
  const e = SYSENV, rc = G.rc;
  e.rc = rc ? rc.mode : 'green'; e.inPit = !!c.pit; e.dirty = c.dirty || 0;
  e.otOk = G.state === 'racing' && !!rc && rc.mode === 'green' && rc.restartT > RC.ramp && secYellow(c.idx) <= 0 && !c.fault && !c.towed && !c.finished;
  e.emit = isPl(c) && G.state !== 'quali' ? sysEmit : null;
  e.gapT = g && g.car ? g.ahead : Infinity;
  return e;
}
/* ----- strategia (strat.js): contesto condiviso, riempito sul posto per non allocare ad ogni passo ----- */
const STX = { t: 0, N: 0, len: 0, sev: 'media', rc: 'green', state: '', rule: false, lang: 'it', cars: null, progress, lapsLeft: lapsLeftOf, yellow: c => !!G.rc && secYellow(c.idx) > 0, refLapT: 0, _rlT: 0, saving: () => rcPitSaving() };
function stx() {
  STX.t = G.raceT; STX.N = TR.N; STX.len = TR.len; STX.sev = TR.sev || 'media'; STX.rc = G.rc ? G.rc.mode : 'green'; STX.state = G.state;
  STX.rule = ruleOn(); STX.lang = LANG; STX.cars = G.cars; return STX;
}
const STIO = {
  calm: () => !G.al || ((G.al.quiet || 0) <= 0 && Comms.cur.length < 2),
  say: (key, vars, opt) => { if (Comms.push(key, vars, opt)) { if (G.al) G.al.quiet = Math.max(G.al.quiet || 0, 6); return true; } return false; }
};
const sysAiX = c => { const g = gapsOf(c), e = sysEnv(c, g); return { lapsLeft: lapsLeftOf(c), gapT: g.ahead, behindT: g.behind, rc: e.rc, env: e }; };

/* ----- scheda sistemi sul vetro dell'HUD (DOM): carburante, batteria, Overtake, modalità motore, freni, ala ----- */
const SH = { c: {}, show: null, u: 0, db: -1, lang: '' };
const shSet = (id, v) => { if (SH.c[id] !== v) { SH.c[id] = v; $(id).textContent = v; } };
const shCol = (id, col) => { const k = id + '#c'; if (SH.c[k] !== col) { SH.c[k] = col; $(id).style.color = col; } };
const shBar = (id, f, col) => { const e = $(id), w = Math.round(clamp(f, 0, 1) * 100) + '%'; if (SH.c[id] !== w) { SH.c[id] = w; e.style.width = w; } if (SH.c[id + '#b'] !== col) { SH.c[id + '#b'] = col; e.style.background = col; } };
const brkCol = T => T < 250 ? '#6ec6ff' : T <= 800 ? '#38e07b' : T <= 950 ? '#ffb02e' : '#ff4747';
/* ----- colonna in basso: tachimetro (canvas) · barra comandi (DOM) · fascia informazioni (DOM, a filo del bordo inferiore) -----
   Orizzontale: sta tra i pad touch (se ci sono); verticale: sopra i pad. Scala (su) limitata da larghezza e altezza disponibili. */
const BL = { sys: false, su: 1, cx: 0, cw: 244, iw: 380, dashW: 244, dashH: 62, dashY: 0, top: 0, key: '' };
function bottomLayout(u, sys) {
  const port = H > W, pads = touchMode && HB.padT > 0, side = pads && !port;
  const lb = side ? HB.padL + 8 : 8, rb = side ? HB.padR - 8 : W - 8, avail = Math.max(150, rb - lb);
  const su = Math.round(clamp(Math.min(u * 0.90, (H * 0.34) / 92, avail / 440), 0.62, 1.3) * 100) / 100;
  const cw = Math.round(244 * su), iw = Math.round(Math.min(avail, 450 * su)), cx = Math.round(clamp(W / 2, lb + iw / 2, rb - iw / 2));
  const dashH = Math.round(62 * su);
  const botPx = port && pads ? Math.round(H - HB.padT + 6) : 0;                  // in verticale la colonna sta sopra i pad
  const key = [su, cx, cw, iw, botPx, sys ? 1 : 0, H].join(',');
  if (key !== BL.key) {
    BL.key = key;
    const el = $('sysHud');
    el.style.setProperty('--su', su); el.style.setProperty('--scx', cx + 'px'); el.style.setProperty('--cw', cw + 'px'); el.style.setProperty('--iw', iw + 'px');
    el.style.setProperty('--sbot', botPx ? botPx + 'px' : 'calc(3px + var(--safe-b,0px))');
    BL.su = su; BL.cx = cx; BL.cw = cw; BL.iw = iw; BL.dashW = cw; BL.dashH = dashH; BL.sys = sys;
    if (sys) {                                                                  // barra luci giri attaccata sopra i comandi; velocità a sinistra e marcia a destra, centrate sul blocco
      const cr = $('ctl').getBoundingClientRect(), lh = Math.round(20 * su), g2 = Math.round(2 * su);
      BL.lightsH = lh; BL.lightsY = cr.top - g2 - lh; BL.midY = BL.lightsY + (lh + g2 + cr.height) / 2; BL.dashY = BL.lightsY;
      const tb = $('tsBtn'), tw = Math.round(42 * su), th = Math.round(42 * su);     // TS: subito dopo il box della marcia (6su di distanza, come gli altri)
      BL.tsX = BL.cx - BL.cw / 2 + BL.cw + (6 + 46 + 6) * su; BL.tsW = tw;
      tb.style.setProperty('--su', su); tb.style.left = Math.round(BL.tsX) + 'px'; tb.style.top = Math.round(BL.midY - th / 2) + 'px'; tb.style.width = tw + 'px'; tb.style.height = th + 'px';
    } else BL.dashY = (botPx ? H - botPx : H - Math.round(10 * u)) - dashH;
    BL.top = BL.dashY;
  }
}
function sysHudInit() {
  $('tsBtn').addEventListener('pointerdown', e => { e.preventDefault(); toggleSlow(); });
  $('otBtn').addEventListener('pointerdown', e => { e.preventDefault(); playerOT(); });
  $('engSeg').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); playerMode(0, b.dataset.m); });
}
function updateSysHud(P, u) {
  const el = $('sysHud');
  const show = !!(P && P.sy && !G.autopilot && !P.retired && (G.state === 'racing' || G.state === 'finishing' || G.state === 'paused' || G.state === 'countdown'));
  if (show !== SH.show) { SH.show = show; BL.key = ''; el.classList.toggle('hidden', !show); $('tsBtn').classList.toggle('hidden', !show); }
  if (!show) { bottomLayout(u, false); return; }
  bottomLayout(u, true);
  if (SH.lang !== LANG) {
    SH.lang = LANG; SH.c = {};
    $('lblFuel').textContent = L2('CARB', 'FUEL'); $('lblBat').textContent = 'BAT'; $('lblBrk').textContent = L2('FRENI', 'BRAKES'); $('lblWing').textContent = L2('ALA', 'WING');
    const bs = $('engSeg').children, nm = [[L2('RIS', 'SAV'), L2('RISPARMIA', 'SAVE')], ['STD', 'STANDARD'], [L2('SPI', 'PSH'), L2('SPINGI', 'PUSH')]];
    nm.forEach((n, k) => { bs[k].querySelector('i').textContent = n[0]; bs[k].querySelector('u').textContent = n[1]; bs[k].title = n[1]; });
    $('otBtn').title = L2('Overtake (O): energia extra, serve un\'auto davanti entro 1,5 s', 'Overtake (O): extra energy, needs a car within 1.5 s ahead');
  }
  const I = Sys.info(P, lapsLeftOf(P)), y = P.sy, O = Sys.cfg.ot;
  // carburante: barra = quota del pieno di partenza; colore = margine in giri rispetto al consumo standard
  const fc = G.mode === 'lap' ? '#38e07b' : I.empty ? '#ff4747' : I.margin < 0 ? '#ff4747' : I.margin < 0.6 ? '#ffb02e' : '#38e07b';
  shSet('fuelVal', I.empty ? L2('VUOTO', 'EMPTY') : I.fuel.toFixed(1)); shSet('fuelU', I.empty ? '' : 'kg'); shBar('fuelBar', I.fuel / y.fuel0, fc);
  shSet('fuelMar', G.mode === 'lap' ? '∞' : (I.margin >= 0 ? '+' : '') + I.margin.toFixed(1)); shCol('fuelMar', fc);
  const bc = I.bat < 0.12 ? '#ff4747' : I.bat < 0.3 ? '#ffb02e' : '#4cc3ff';
  shSet('batVal', Math.round(I.bat * 100) + '%'); shBar('batBar', I.bat, bc);
  // Overtake: pronto (verde), attivo (giallo, secondi residui), non disponibile (grigio, motivo)
  const chk = Sys.otCheck(P, sysEnv(P, gapsOf(P))), ob = $('otBtn');
  const cls = chk.on ? 'on' : chk.ok ? 'rdy' : 'na';
  if (SH.c.otCls !== cls) { SH.c.otCls = cls; ob.classList.toggle('on', cls === 'on'); ob.classList.toggle('rdy', cls === 'rdy'); }
  const why = { pit: '', flag: L2('BAND', 'FLAG'), fuel: L2('CARB', 'FUEL'), bat: 'BAT', cool: L2('RIC', 'CHG'), speed: '—', lead: '—', gap: '>1,5s' };
  shSet('otSub', chk.on ? Math.max(0, O.maxT - y.ot.t).toFixed(1) : chk.ok ? 'GO' : (why[chk.why] || ''));
  const bs = $('engSeg').children; for (const b of bs) { const on = b.dataset.m === y.mode; if (b.classList.contains('on') !== on) b.classList.toggle('on', on); }
  const bF = Math.round(I.bF / 10) * 10, bR = Math.round(I.bR / 10) * 10;
  shSet('brkF', bF + '°'); shCol('brkF', brkCol(I.bF)); shSet('brkR', bR + '°'); shCol('brkR', brkCol(I.bR));
  shBar('brkFB', I.bF / 1000, brkCol(I.bF)); shBar('brkRB', I.bR / 1000, brkCol(I.bR));
  const ap = Math.round(I.aero * 100), wc2 = ap < 2 ? '#38e07b' : ap < 25 ? '#ffd23f' : '#ff4747';
  shSet('wingVal', ap < 2 ? 'OK' : ap + '%'); shCol('wingVal', ap < 2 ? '#9fe7b6' : ap < 25 ? '#ffd23f' : '#ff5a5a'); shBar('wingBar', 1 - I.aero, wc2);
  // strategia: undercut / overcut / minaccia / finestra box, solo quando l'analisi lo giustifica
  const sh = window.Strat && !P.ai ? Strat.hud(P, STX) : null, f1 = v => v.toFixed(1).replace('.', LANG === 'it' ? ',' : '.'), t4 = s => (s || '').replace(/[^A-Z]/g, '').slice(0, 4);
  shSet('stVal', !sh ? '' : sh.k === 'under' ? 'UC ' + t4(sh.r) + ' +' + f1(sh.v) : sh.k === 'over' ? 'OC ' + t4(sh.r) + ' +' + f1(sh.v) : sh.k === 'threat' ? '! ' + t4(sh.r) + ' ' + f1(sh.v) + 's' : 'BOX +' + sh.v);
  shCol('stVal', !sh ? '#fff' : sh.k === 'under' ? '#38e07b' : sh.k === 'over' ? '#4cc3ff' : sh.k === 'threat' ? '#ffb02e' : '#ffffff');
}
function playerOT() {
  const P = G.player; if (!P || !P.sy || G.state !== 'racing' || G.autopilot || P.retired || P.finished) return;
  const r = Sys.otToggle(P, sysEnv(P, gapsOf(P)));
  if (!r.ok) toast(OT_WHY()[r.why] || 'OT'); else if (r.on && window.Comms) Comms.push('otOn', null, { force: true, replace: true });
}
function playerMode(dir, key) {
  const P = G.player; if (!P || !P.sy || G.state !== 'racing' || G.autopilot || P.retired || P.finished) return;
  let m = null;
  if (key) { if (Sys.setMode(P, key)) m = key; } else m = Sys.cycleMode(P, dir || 1);
  if (m && window.Comms) Comms.push('mode' + m[0].toUpperCase() + m.slice(1), null, { force: true, replace: true });
}
function sysPlayerTick(dt) {                                         // radio "Overtake pronto" quando le condizioni si verificano
  const P = G.player; if (!isPl(P) || !P.sy || G.state !== 'racing') return;
  P.sy.rdyT = (P.sy.rdyT || 0) - dt; if (P.sy.rdyT > 0) return; P.sy.rdyT = 0.25;
  const g = gapsOf(P), r = Sys.otCheck(P, sysEnv(P, g)), ok = r.ok && !r.on && P.sy.bat >= 0.4;
  if (ok && !P.sy.rdy && g.car && window.Comms) Comms.push('otReady', { who: g.car.tag, gap: g.ahead.toFixed(1).replace('.', LANG === 'it' ? ',' : '.'), p: Math.round(P.sy.bat * 100) });
  P.sy.rdy = ok;
}

// aria sporca: auto davanti molto vicina e quasi sulla stessa traiettoria (a 30 Hz)
function updateDirty() {
  const N = TR.N, cars = G.cars, D = 260;
  for (const c of cars) {
    let best = 0;
    if (!c.pit) for (const o of cars) {
      if (o === c || o.pit) continue;
      let gap = ((o.idx - c.idx) % N + N) % N; if (gap > N / 2) gap -= N; gap *= DS;
      if (gap > 20 && gap < D && Math.abs(o.lat - c.lat) < 55) best = Math.max(best, 1 - gap / D);
    }
    c.dirty = best;
  }
}

// decisione di sosta dell'IA: usura oltre la propria soglia, gomma forata/danneggiata, regola delle due mescole
function aiPitDecision(c, dt) {
  if (G.state !== 'racing' || c.finished || lastLap(c) || c.crossings < 1 || !c.ty) return;
  const S = c.ty, left = lapsLeftOf(c), broken = S.punct.some(Boolean) || S.worstDmg > Tyres.cfg.alerts.damageCrit;
  let want = broken;
  if (!want && S.wmax >= c.plan.wearLimit) want = true;
  if (!want && ruleOn() && !usedTwo(c) && c.crossings >= Math.max(1, Math.round(G.laps * c.plan.ruleFrac))) want = true;
  const wing = !!c.sy && c.sy.aero >= 0.35 && Sys.wingWorth(c, left - 0.4, 18);   // sosta solo per l'ala: solo se i secondi persi nei giri rimasti superano fermo + pit lane
  if (!want && wing) want = true;
  let why = null;
  if (!want && window.Strat && c.st && dt) { why = Strat.aiWant(c, stx(), dt); if (why) want = true; }       // undercut / copertura: stessa analisi del giocatore
  if (!broken && !wing && left < 1.3) want = false;                // troppo tardi per conviene
  if (want) { c.pitIntent = true; c.pitWant = Tyres.recommend(S.cmp, Math.max(1, left - 0.3), TR.sev, ruleOn() && !usedTwo(c)); if (why) { c.stratWhy = why; if (G.stratLog) G.stratLog.push({ t: G.raceT, car: c.tag, why, lap: c.crossings }); } }
}

function startPit(c) {
  const want = c.pitWant || Tyres.recommend(c.ty.cmp, Math.max(1, lapsLeftOf(c)), TR.sev, ruleOn() && !usedTwo(c));
  c.pitWant = want;
  c.pit = { st: 'in', k: boxOf(c), served: false, t: 0, svc: 0, dur: 0, swapped: false, u: PIT.uOfIdx(c.idx), waitT: 0, lap: c.crossings, lane: c.lat, oldCmp: c.ty.cmp };
  if (c.ai && c.sy && Sys.wingWorth(c, lapsLeftOf(c) - 0.4, 0)) c.wantWing = true;          // l'IA, già ai box, cambia l'ala se nei giri rimasti conviene
  c.pitIntent = false; c.missedWarn = false;
  if (c.st) Strat.pit(c, 'in', stx());
  pickDirty = true;
}
function endPit(c) {
  const p = c.pit; c.pit = null; c.pitIntent = false; c.pitWant = null; c.pitPick = false; c.uPrev = null; c.stuckT = 0; c.wantWing = false;
  c.lastStop = { lap: p.lap, svc: p.dur, lane: p.t };
  if (c.st) Strat.pit(c, 'out', stx());
  if (c.ai) c.ai.lane = c.lat;
  pickDirty = true;
}

// controllo automatico in corsia box: segue la traiettoria (pit.js), rispetta il limite, si ferma al proprio box, cambia le gomme, riparte e rientra
function pitDrive(c, dt) {
  const p = c.pit, P = PIT, CF = Tyres.cfg.pit, inp = c.input;
  let u = P.uOfIdx(c.idx); const v = c.speed || 0, Lm = pitLimitU(), ub = P.ub[p.k];
  if (!p.rail && u >= P.u0) {                                                    // dalla linea d'ingresso in poi l'auto va "su binari" lungo la traiettoria della corsia
    p.rail = true; p.uf = u; p.lat = c.lat; c.pitPick = false;                      // dalla linea d'ingresso la scelta è definitiva: il menu si chiude
    if (c.human && !G.autopilot) { Comms.push('pitLimiter', { kmh: Tyres.limitKmh(CUR.id), cmp: cmpName(c.pitWant || 'M') }, { force: true }); pickDirty = true; }   // la scelta della mescola è confermata qui
  }
  if (p.rail) u = p.uf;
  p.t += dt; p.u = u;
  rcPitSpeed(c, v, dt);
  // avvicinamento assistito: la "corsia" da seguire si sposta con gradualità dal punto in cui l'auto è stata presa in carico al bordo lato box
  if (!p.rail) p.lane += clamp(P.latEdge - p.lane, -CF.laneRate * dt, CF.laneRate * dt);
  const laneAt = uu => (!p.rail && uu < P.u0) ? p.lane : P.latAt(uu, p.k, p.served);
  const look = 42 + v * 0.30, tu = u + look, tp = P.pt(tu, laneAt(tu));
  const err = wrapAng(Math.atan2(tp.y - c.y, tp.x - c.x) - c.a);
  let steer = steerFor(c, err, Math.hypot(tp.x - c.x, tp.y - c.y)), vt = Lm, thrCap = Math.min(1, CF.accel / ACC_PIT), brkCap = Math.min(1, CF.decel / BRAKE_PIT);
  if (p.st === 'in') {
    const dB = ub - u;
    // prima della linea d'ingresso: profilo di frenata progressivo che arriva alla linea già al limite; poi limite fisso fino alla piazzola
    const vcap = u < P.u0 ? Math.sqrt(0.86 * Lm * Lm + 2 * CF.approachDecel * (P.u0 - u)) : Lm;
    vt = Math.min(vcap, 30 + 0.45 * Math.max(0, dB), Math.sqrt(2 * CF.stopDecel * Math.max(0, dB + 2)));   // rallenta in anticipo: la corsia di lavoro è stretta e il vicino può essere fermo
    brkCap = v > Lm * 1.15 ? Math.min(1, CF.decel / BRAKE_PIT) : Math.min(1, CF.stopDecel * 1.2 / BRAKE_PIT);
    const latErr = Math.abs(c.lat - P.latAt(u, p.k, false));
    if (latErr > 9 && dB > -45 && dB < 60) vt = Math.max(vt, 16);                     // non ancora in asse con la piazzola: continua a strisciare invece di fermarsi di traverso
    if (dB < 2.5 && v < 6 && latErr < 9) {
      p.st = 'serve'; p.svc = 0; p.dur = (CF.stationaryMs[0] + Math.random() * (CF.stationaryMs[1] - CF.stationaryMs[0])) / 1000; if (c.human && !G.autopilot) { pickDirty = true; }
      p.wing = !!(c.wantWing && c.sy && Sys.wingNeeded(c));            // cambio ala: le gomme si fanno come sempre, ma l'auto resta ferma più a lungo
      if (p.wing) { p.dur0 = p.dur; p.dur += Sys.cfg.aero.fixT; }
      if (penServable(c)) { p.penHold = c.penDue; p.svc = -c.penDue; if (isPl(c)) Comms.push('penServe', { s: c.penDue.toFixed(0) }, { force: true, urgent: true }); }   // penalità: prima si sta fermi, poi i meccanici lavorano
    }
  } else if (p.st === 'serve') {
    vt = 0; steer = 0; p.svc += dt;
    if (p.penHold && p.svc >= 0) {                                                // penalità scontata: i meccanici possono iniziare
      let left = p.penHold; for (const x of c.penL) if (!x.served && left >= x.s - 1e-6) { x.served = true; left -= x.s; }
      c.penDue = Math.max(0, c.penDue - p.penHold); c.penServedS = (c.penServedS || 0) + p.penHold; p.penHold = 0;
      if (isPl(c)) Comms.push('penServed', null, { force: true });
    }
    if (p.wing && !p.wingDone && p.svc >= p.dur0 + Sys.cfg.aero.fixT * 0.55) {      // ala nuova: il carico torna intero
      p.wingDone = true; Sys.repairWing(c); if (window.Crash) Crash.repairFront(c);
      if (isPl(c)) Comms.push('wingDone', null, { force: true });
    }
    if (!p.swapped && p.svc >= (p.dur0 || p.dur) * (window.PitFx ? PitFx.SWAP_AT : 0.5)) {                   // le pistole girano: le quattro gomme vecchie escono, le nuove entrano
      p.swapped = true;
      const cmp = c.pitWant || 'M'; fitNew(c, cmp); refreshGrip(c);
      if (c.human && !G.autopilot) Comms.push('pitDone', { cmp: cmpName(cmp), t: p.dur.toFixed(1) }, { force: true });
    }
    if (p.svc >= p.dur) p.st = 'wait';
  } else if (p.st === 'wait') {
    vt = 0; steer = 0; p.waitT += dt;
    let nbBlock = false, winBlock = false, trkBlock = false;     // rilascio sicuro (unsafe release)
    const tUs = (P.uE - ub) / (0.75 * Lm) + 0.8;                // tempo che ci vuole per arrivare all'immissione in pista
    for (const o of G.cars) {                                    // semaforo d'uscita: non ci si immette davanti a un'auto che arriva in pista
      if (o === c || o.pit || o.finished) continue;
      const du = P.uE - P.uOfIdx(o.idx);
      if (du > -120 && du < 4000 && o.lat * P.side > -HALF * 0.4 && Math.abs(du / Math.max(o.speed || 0, 120) - tUs) < 2.2) trkBlock = true;
    }
    for (const o of G.cars) {
      if (o === c || !o.pit) continue;
      const os = o.pit.st;
      if (o.pit.k === p.k + 1 && (os === 'serve' || os === 'wait' || (os === 'in' && o.pit.u > ub - 150))) nbBlock = true;   // il vicino davanti è fermo o sta per fermarsi: la corsia di lavoro è occupata
      if (os === 'serve' || os === 'wait') continue;
      const du = o.pit.u - (ub + 30);
      if (du > -210 && du < 50) winBlock = true;                 // auto in arrivo (o appena ripartita) nel punto d'immissione
    }
    if (!nbBlock && ((!winBlock && !trkBlock) || p.waitT > 14)) { if (p.waitT > 14 && (winBlock || trkBlock)) penalize(c, RC.pen, 'unsafe'); p.st = 'out'; p.served = true; pickDirty = true; }
  } else if (p.st === 'out') {
    vt = Lm;
    if (u >= P.uE - 6 || p.t > 150) { endPit(c); return; }
  }
  // traffico: distanza di sicurezza dall'auto che precede (anche in pista, nel tratto d'avvicinamento) sulla stessa traiettoria
  p.stuckT = (v < 3 && (p.st === 'in' || p.st === 'out')) ? (p.stuckT || 0) + dt : 0;
  if ((p.st === 'in' || p.st === 'out') && p.stuckT < 6) for (const o of G.cars) {
    if (o === c || (o.pit && (o.pit.st === 'serve' || o.pit.st === 'wait'))) continue;
    let du = ((o.idx - c.idx) % TR.N + TR.N) % TR.N; if (du > TR.N / 2) du -= TR.N; du *= DS;
    if (du > 0 && du < 300 && Math.abs(o.lat - c.lat) < 36) {
      const gapD = CAR_L + 26 + 0.3 * v;
      vt = Math.min(vt, Math.max(0, (o.speed || 0) + (du - gapD) * 1.6));
    }
  }
  const e = vt - v;
  inp.steer = p.rail ? 0 : steer; inp.analog = true;
  inp.throttle = e > 0 ? clamp(e / 30 + 0.03, 0, thrCap) : 0;
  inp.brake = (p.st === 'serve' || p.st === 'wait') ? 1 : (e < -2 ? clamp(-e / 18 + 0.12, 0, brkCap) : 0);
  if (v < 10) inp.brake = 0;                                     // sotto i ~10 u/s il freno farebbe partire la retromarcia: ci pensa l'attrito
  if (inp.brake > 0) inp.throttle = 0;
}

// "binari": in corsia box la posizione segue la traiettoria (pit.js); la velocità resta quella della fisica (acceleratore/freno della guida automatica).
// Il passaggio dalla fisica ai binari è continuo: posizione, direzione e velocità laterale di partenza sono quelle vere dell'auto e si raccordano
// alla traiettoria con smorzamento (nessun salto, nessuna rotazione a scatto). Il cambio di corsia verso la piazzola è più stretto di quanto
// lo sterzo permetterebbe: così non ci sono auto "di traverso" accanto ai vicini.
function railStep(c, dt) {
  const p = c.pit, P = PIT, v = Math.max(0, c.vf || 0), N = TR.N;
  if (p.latV == null) {
    const ta = TR.ANG[c.idx], q0 = P.pt(p.uf, p.lat);
    p.latV = c.vx * -Math.sin(ta) + c.vy * Math.cos(ta);               // velocità laterale reale all'inizio dei binari
    p.ha = c.a; p.off = { x: c.x - q0.x, y: c.y - q0.y };               // scarto di posizione da assorbire
  }
  p.uf += v * dt;
  const want = P.latAt(p.uf, p.k, p.served), dw = (P.latAt(p.uf + 6, p.k, p.served) - want) / 6;
  const vTgt = clamp(dw * v + 7 * (want - p.lat), -190, 190);            // anticipo sulla pendenza della traiettoria + correzione
  p.latV += clamp(vTgt - p.latV, -1600 * dt, 1600 * dt);
  p.lat += p.latV * dt;
  const kf = Math.exp(-dt / 0.3); p.off.x *= kf; p.off.y *= kf;
  const q = P.pt(p.uf, p.lat);
  const ta = q.a + (v > 6 ? clamp(Math.atan2(p.latV, v), -0.9, 0.9) : 0);
  p.ha += clamp(wrapAng(ta - p.ha), -5 * dt, 5 * dt);                    // direzione: al massimo 5 rad/s
  const a = p.ha;
  c.x = q.x + p.off.x; c.y = q.y + p.off.y; c.a = a; c.steer = 0; c.vf = v;
  c.vx = Math.cos(a) * v; c.vy = Math.sin(a) * v; c.speed = v;
  // posizione sul tracciato: si ricava dalla distanza percorsa (con corsie così lontane dall'asse il "vertice più vicino" non è affidabile)
  const prev = c.idx, ni = Math.floor(P.idxOf(p.uf));
  c.idx = ni; c.lat = p.lat; c.d = Math.abs(p.lat); c.surf = 0;
  const dI = ni - prev;
  if (dI < -N / 2) onCross(c, 1); else if (dI > N / 2) onCross(c, -1);
}

// ingressi, scelte dell'IA, cattura all'ingresso della corsia
// Presa in carico (guida automatica) quando c'è l'intenzione di rientrare (BOX) e l'auto entra nella zona d'avvicinamento:
//  • già sul lato dei box → da `approach` prima della linea d'ingresso (come prima);
//  • in qualsiasi altro punto della pista → da `approachFar`: la guida assistita porta l'auto sul bordo giusto (sterzo e freno veri, niente salti)
//    e rallenta fino al limite. Se la frenata richiesta supera `brakeMax` si rinuncia per questo giro e il pilota viene avvisato.
// Ingresso a mano senza BOX: se l'auto percorre la rampa d'ingresso fuori dal bordo pista viene presa in carico comunque.
function pitLogic(c) {
  if (!PIT || c.pit || c.finished || !c.ty || c.retired || c.blow || c.wreck) { c.uPrev = null; return; }
  if (c.ai && !c.pitIntent) aiPitDecision(c, STEP);
  const u = PIT.uOfIdx(c.idx), CF = Tyres.cfg.pit;
  if (G.state === 'racing' && c.uPrev != null && u - c.uPrev > 0 && u - c.uPrev < 120 && !lastLap(c)) {
    if (c.pitIntent) {
      const onSide = c.lat * PIT.side > 0.2 * HALF, reach = onSide ? CF.approach : CF.approachFar, Lm = pitLimitU(), v = c.speed || 0;
      const d = PIT.u0 - u;
      if (u >= PIT.u0 - reach && u < PIT.u0 - 60) {
        if (v * v <= Lm * Lm * 0.9 + 2 * CF.brakeMax * d) startPit(c);
        else if (c.human && !c.missedWarn) { c.missedWarn = true; Comms.push('pitMissed', null, { force: true }); }     // troppo veloce / troppo tardi: slitta al giro dopo
      } else if (c.uPrev < PIT.u0 && u >= PIT.u0 && c.lat * PIT.side > -HALF * 0.3 && v * v <= Lm * Lm * 0.9 + 2 * CF.brakeMax * 20) startPit(c);   // ultima occasione: la linea stessa
      if (u > PIT.u0 + PIT.ramp) c.missedWarn = false;
    } else if (c.human && !G.autopilot && CF.manualEntry && u >= PIT.u0 + 10 && u <= PIT.u0 + PIT.ramp * 0.7 && c.lat * PIT.side > HALF + 4) {
      c.pitIntent = true; c.pitWant = Tyres.recommend(c.ty.cmp, Math.max(1, lapsLeftOf(c)), TR.sev, ruleOn() && !usedTwo(c));
      startPit(c); if (c.pit) { c.pit.manual = true; c.pitPick = true; } else c.pitIntent = false;
    }
  }
  c.uPrev = u;
}

// mescola preselezionata alla sosta: quella pianificata nel garage (Carburante e Strategia), se compatibile con la regola delle due mescole
function planPit(P) {
  const v = G.suOn && G.setupVals; if (!v || P.stops >= v.ns) return null;
  const k = ['S', 'M', 'H'][P.stops === 0 ? v.c2 : v.c3];
  if (!k || (ruleOn() && !usedTwo(P) && k === P.ty.cmp)) return null;
  return k;
}
// BOX: il giocatore decide (o annulla) la sosta al prossimo passaggio dell'ingresso box
function toggleBox() {
  const P = G.player;
  if (!P || G.state !== 'racing' || P.finished || !P.ty || P.blow || P.retired || P.wreck) return;
  if (!PIT) { toast(tr('pitNoLane')); return; }
  if (P.pit) { Comms.push('pitBusy'); return; }
  if (P.pitIntent && !P.pitPick) { P.pitPick = true; pickDirty = true; updatePick(0); updateBoxUI(); return; }      // sosta già confermata: BOX riapre il menu per cambiare mescola
  if (P.pitIntent) { cancelBox(); return; }                                                                    // menu aperto e BOX ancora: annulla la sosta
  if (lastLap(P)) { Comms.push('lastLap', null, { force: true }); toast(tr('boxOff')); return; }
  P.pitIntent = true; P.pitPick = true;                                                                          // BOX: si apre il menu delle mescole (consigliata preselezionata)
  P.pitWant = planPit(P) || Tyres.recommend(P.ty.cmp, Math.max(1, lapsLeftOf(P)), TR.sev, ruleOn() && !usedTwo(P));
  P.wantWing = !!P.sy && Sys.wingWorth(P, lapsLeftOf(P) - 0.4, 0);                                                    // ala molto rovinata: preselezionato il cambio (si può togliere)
  pickDirty = true; updatePick(0); updateBoxUI();
}
function cancelBox() {
  const P = G.player; if (!P || !P.pitIntent || P.pit) return;
  P.pitIntent = false; P.pitWant = null; P.pitPick = false; P.wantWing = false; Comms.drop('pitConfirm'); Comms.push('pitCancel', null, { force: true, replace: true }); pickDirty = true; updatePick(0); updateBoxUI();
}

// avvisi (solo giocatore). Principi: parlare solo se serve, una volta per stint (o una volta per giro se resta ignorato), mai a raffica.
// Le temperature si valutano su medie e tempi prolungati (un picco in curva non è un problema), l'usura sulla gomma peggiore.
function tyreAlerts(dt) {
  const P = G.player, al = G.al;
  if (!P || !P.ty || (P.ai && !G.testAlerts) || G.state !== 'racing') return;
  al.tick += dt; if (al.tick < 0.25) return;
  const d = al.tick; al.tick = 0;
  const T = Tyres, A = T.cfg.alerts, S = P.ty, th = T.cfg.thermal, [lo, hi] = T.window(S.cmp);
  if (P.blow) { al.advice = false; al.adviceT = 0; al.needPit = false; return; }      // gomma scoppiata: il racconto lo fa l'evento, non gli avvisi di strategia
  if (al.stint !== S) { al.stint = S; al.wheelT = 0; al.wheelW = [false, false, false, false]; al.warned = false; al.pitWins = 0; al.pitWinLap = -9; al.pitWinFired = false; al.adviceT = 0; al.advice = false; al.quiet = 0; al.hotT = al.critT = al.coldT = al.degT = 0; al.nWarm = false; }
  const wmax = S.wmax || 0, avgTg = (S.Tg[0] + S.Tg[1] + S.Tg[2] + S.Tg[3]) / 4;
  const maxTc = Math.max(...S.Tc), maxBl = Math.max(...S.blist), punct = S.punct.some(Boolean);
  al.quiet = Math.max(0, (al.quiet || 0) - d);
  al.hotT = avgTg > hi ? al.hotT + d : Math.max(0, al.hotT - d * 2);
  al.critT = (maxTc > hi + th.carcassCrit || maxBl > 0.08) ? al.critT + d : Math.max(0, al.critT - d * 2);
  al.degT = S.mTherm >= A.degMult ? al.degT + d : Math.max(0, al.degT - d * 2);
  al.coldT = (avgTg < lo - th.lowMargin && S.laps > 0.2 && wmax < 50) ? al.coldT + d : 0;
  const slidey = P.grip < A.gripBad && wmax >= 62;
  const needPit = wmax >= A.wearPit || slidey || S.worstDmg >= A.damageWarn || punct;
  al.needPit = needPit;
  // consiglio dell'ingegnere (governa il tasto BOX): usura, grip, danni, foratura oppure regola delle due mescole ancora da rispettare.
  // Non si consiglia all'ultimo giro né quando manca troppo poco (come l'IA); sparisce 2,5 s dopo che le condizioni sono rientrate, così non lampeggia.
  { const broken = punct || S.worstDmg > Tyres.cfg.alerts.damageCrit, left = lapsLeftOf(P);
    const ruleNeed = ruleOn() && !usedTwo(P) && P.crossings >= Math.max(2, Math.ceil(G.laps * 0.5));
    const want = (needPit || ruleNeed) && !lastLap(P) && (broken || left >= 1.3);
    al.adviceT = want ? 2.5 : Math.max(0, (al.adviceT || 0) - d); al.advice = al.adviceT > 0; }
  if (P.pit) return;                                                  // in corsia box: niente avvisi di strategia
  if (S.laps < 0.15 && !punct) return;                                // appena montate: nessun avviso
  const lap = P.crossings, calm = al.quiet <= 0;
  const tyVars = () => { const an = window.Strat && P.st ? Strat.analyze(P, stx(), true) : null; const n = Math.max(1, Math.floor((100 - wmax) / Math.max(0.5, wmax / Math.max(0.3, S.laps)))); return { w: Math.round(wmax), n, nl: LANG === 'it' ? (n === 1 ? '1 giro' : n + ' giri') : (n === 1 ? '1 lap' : n + ' laps'), p: an && an.rejoin ? an.rejoin.pos : G.cars.filter(o => !o.retired).length }; };
  const fire = (key, quiet, vars) => { if (Comms.push(key, vars)) { al.quiet = quiet != null ? quiet : 6; return true; } return false; };
  // 1) emergenze (non aspettano la calma)
  if (punct && fire('puncture', 3, { wheel: T.wheelName(Math.max(0, S.punct.indexOf(true)), LANG) })) return;
  if (S.worstDmg >= A.damageCrit && fire('damage', 3)) return;
  if (al.critT >= 2 && !T.race.noWear && fire('tempCrit', 4)) return;
  // temperatura anomala su UNA gomma: la più calda, oltre la finestra e staccata dalle altre, per qualche secondo (una volta per ruota e per stint)
  { let w = 0; for (let k = 1; k < 4; k++) if (S.Ts[k] > S.Ts[w]) w = k;
    const others = (S.Ts[0] + S.Ts[1] + S.Ts[2] + S.Ts[3] - S.Ts[w]) / 3;
    const abn = S.Ts[w] > hi + A.wheelHotAbove && S.Ts[w] - others >= 6 && !al.wheelW[w];
    al.wheelT = abn ? (al.wheelT || 0) + d : Math.max(0, (al.wheelT || 0) - d * 2);
    if (al.wheelT >= A.wheelHotSecs && fire('tempWheel', 4, { wheel: T.wheelName(w, LANG) })) { al.wheelW[w] = true; al.wheelT = 0; return; } }
  // 2) finestra di sosta: una volta, poi al massimo una volta a giro (3 volte) finché non si decide
  if (needPit && !P.pitIntent && !lastLap(P) && al.pitWins < 3 && (lap !== al.pitWinLap || (wmax >= A.wearPit && !al.pitWinFired))) {
    const key = slidey && wmax < A.wearPit ? 'gripBad' : 'pitWindow';
    if (fire(key, 5, tyVars())) { al.pitWins++; al.pitWinLap = lap; if (key === 'pitWindow') al.pitWinFired = true; return; }
  }
  if (!calm) return;
  // 3) avvisi di gestione
  if (al.hotT >= 4 && fire('tempHigh')) return;
  if (al.degT >= 4 && wmax < A.wearPit && fire('degAccel')) return;
  if (wmax >= 45 && P.grip < A.gripWarn && !P.pitIntent && fire('gripLoss')) return;
  if (!al.warned && wmax >= A.wearWarn && wmax < A.wearPit && !P.pitIntent) { al.warned = true; if (fire('wearWarn', null, tyVars())) return; }
  if (al.coldT >= 8 && fire('tempLow')) return;
  if (ruleOn() && !usedTwo(P) && !al.ruleWarned && lap >= Math.ceil(G.laps * 0.5) && lap > 1) { al.ruleWarned = true; fire('rule'); }
}

/* ------------------------------ input --------------------------------- */
const KEYS = {};
const TOUCH = { gas: false, brake: false };
let touchSA = null;                                  // slider di sterzo touch: −1…+1 (posizione del dito sulla barra) mentre il dito è sopra, altrimenti null
let touchMode = matchMedia('(pointer: coarse)').matches;
function pollInput() {
  const L = KEYS.ArrowLeft || KEYS.KeyA, Rr = KEYS.ArrowRight || KEYS.KeyD;
  const U = KEYS.ArrowUp || KEYS.KeyW || TOUCH.gas || (touchMode && G.autoGas), D = KEYS.ArrowDown || KEYS.KeyS || KEYS.Space || TOUCH.brake;
  let steer = (Rr ? 1 : 0) - (L ? 1 : 0), thr = U ? 1 : 0, brk = D ? 1 : 0, hold = !!(L || Rr);
  if (touchSA != null) { steer = touchSA; hold = true; }                              // slider: la manopola insegue il dito
  // gamepad: lo stick muove la manopola dello slider
  try {
    const gp = (navigator.getGamepads && navigator.getGamepads() || [])[0];
    if (gp) {
      const ax = gp.axes[0] || 0; if (Math.abs(ax) > 0.12) { steer = steerCurve(clamp(Math.sign(ax) * (Math.abs(ax) - 0.12) / 0.8, -1, 1)); hold = true; }
      const rt = gp.buttons[7] ? gp.buttons[7].value : 0, lt = gp.buttons[6] ? gp.buttons[6].value : 0;
      if (gp.buttons[0] && gp.buttons[0].pressed) thr = 1;
      if (rt > 0.05) thr = rt; if (lt > 0.05) brk = lt;
    }
  } catch (e) {}
  const inp = G.player.input;
  inp.steer = steer; inp.throttle = thr; inp.brake = brk; inp.hold = hold;
}

addEventListener('keydown', e => {
  if (e.target && /^(TEXTAREA|INPUT)$/.test(e.target.tagName) && e.target.type !== 'range') return;      // si sta scrivendo (Backup): niente scorciatoie
  if (confirmFn) {                                   // finestra di conferma aperta
    if (e.code === 'Enter') { e.preventDefault(); if (!$('confirm').classList.contains('warn')) closeConfirm(true); } else if (e.code === 'Escape') { e.preventDefault(); closeConfirm(false); }
    return;
  }
  const onSlider = e.target && e.target.tagName === 'INPUT';
  if (onSlider && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) return;   // il cursore usa le frecce
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  KEYS[e.code] = true;
  if (touchMode && !['KeyP', 'KeyM'].includes(e.code)) setTouchMode(false);
  if (e.repeat) return;
  if (e.code === 'KeyP' || (e.code === 'Escape' && G.state !== 'menu')) togglePause();
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyB' && !modalOpen()) toggleBox();
  if (e.code === 'KeyO' && !modalOpen()) playerOT();
  if (e.code === 'KeyT' && !modalOpen()) toggleSlow();
  if (e.code === 'KeyE' && !modalOpen() && G.state === 'racing') playerMode(1);
  if (e.code === 'KeyR' && window.Radio && G.state !== 'menu') { Radio.setOn(!Radio.on); syncRadioSeg(); toast((LANG === 'it' ? 'Radio ' : 'Radio ') + (Radio.on ? 'ON' : 'OFF')); }
  { const dm = /^(Digit|Numpad)([1-3])$/.exec(e.code); if (dm && window.Tyres && pickMode()) chooseCmp(Tyres.cfg.order[+dm[2] - 1]); }
  if ((e.code === 'Digit4' || e.code === 'Numpad4') && pickMode() === 'pit') toggleWing();
  if (G.state === 'menu' && modalOpen()) { if (e.code === 'Escape') { e.preventDefault(); closeModal(); } return; }
  if (G.state === 'menu' && DEMO.on) { titleKey(e); return; }
  if (G.state === 'menu') {
    if (e.code === 'KeyS') { Saves.open('career', 'save'); return; }
    if (e.code === 'Enter') { e.preventDefault(); menuSelect(); }
    else if (e.code === 'Escape' || e.code === 'Backspace') { e.preventDefault(); menuBack(); }
    else if (e.code === 'KeyQ' || e.code === 'PageUp') stepTab(-1);
    else if (e.code === 'KeyE' || e.code === 'PageDown') stepTab(1);
    else if (e.code === 'KeyG') setTab('garage');
    else if (e.code === 'KeyH' || e.code === 'F1') { e.preventDefault(); toast(tr('controls')); }
    else if (e.code === 'ArrowRight') stepCards(1);
    else if (e.code === 'ArrowLeft') stepCards(-1);
  }
  if (e.code === 'Enter' && G.state === 'results' && $('standings').classList.contains('hidden') && $('tele').classList.contains('hidden') && $('prerace').classList.contains('hidden')) { e.preventDefault(); again(); }
  if (e.code === 'Enter' && G.state === 'quali' && Q.S && Q.S.phase === 'brief' && $('confirm').classList.contains('hidden')) { e.preventDefault(); qGo(false); }
  if (G.state === 'gameover' && G.cine && G.cine.ready) { if (e.code === 'Enter') { e.preventDefault(); show('goBtns', false); again(); } else if (e.code === 'Escape') { e.preventDefault(); show('goBtns', false); toMenu(); } }
});
addEventListener('keyup', e => { KEYS[e.code] = false; });
addEventListener('blur', () => { touchSA = null; for (const k in KEYS) KEYS[k] = false; for (const k in TOUCH) TOUCH[k] = false; document.querySelectorAll('.touch button.down').forEach(b => b.classList.remove('down')); try { SL.sid = null; } catch (_) {} });

document.querySelectorAll('.touch button[data-k]').forEach(b => {
  const k = b.dataset.k;
  const down = e => { e.preventDefault(); setTouchMode(true); TOUCH[k] = true; b.classList.add('down'); try { b.setPointerCapture(e.pointerId); } catch (_) {} Snd.resume(); };
  const up = e => { e.preventDefault(); TOUCH[k] = false; b.classList.remove('down'); };
  b.addEventListener('pointerdown', down);
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
  b.addEventListener('contextmenu', e => e.preventDefault());
});

// SLIDER DI STERZO (touch): barra orizzontale con la manopola al centro. Il dito dà il comando (centro = ruote dritte, bordo = angolo massimo di quella velocità);
// la manopola disegnata è lo stato vero dello sterzo dell'auto (c.steer): segue il dito in 0,3 s da un lato all'altro e, lasciata libera, torna al centro da sola.
const SL = { pad: $('steerPad'), el: $('steerSlider'), knob: $('slKnob'), sid: null };
{
  const upd = e => {
    const r = SL.el.getBoundingClientRect(), kr = SL.knob.offsetWidth / 2, half = Math.max(1, r.width / 2 - kr), cx = r.left + r.width / 2;
    const u = clamp((e.clientX - cx) / half, -1, 1), a = Math.abs(u), DZ = 0.03;
    touchSA = a < DZ ? 0 : steerCurve(Math.sign(u) * (a - DZ) / (1 - DZ));
  };
  const end = e => { if (e && e.pointerId !== SL.sid) return; SL.sid = null; touchSA = null; SL.pad.classList.remove('on'); };
  SL.pad.addEventListener('pointerdown', e => {
    if (SL.sid !== null) return;
    e.preventDefault(); setTouchMode(true); SL.sid = e.pointerId; try { SL.pad.setPointerCapture(SL.sid); } catch (_) {}
    SL.pad.classList.add('on'); Snd.resume(); upd(e);
  });
  SL.pad.addEventListener('pointermove', e => { if (e.pointerId === SL.sid) { e.preventDefault(); upd(e); } });
  SL.pad.addEventListener('pointerup', end); SL.pad.addEventListener('pointercancel', end); SL.pad.addEventListener('lostpointercapture', end);
  SL.pad.addEventListener('contextmenu', e => e.preventDefault());
}
let slLast = 9;
function drawSlider() {                                   // chiamata a ogni fotogramma: la manopola mostra lo sterzo vero dell'auto (anche con tastiera o joypad)
  const P = G.player; if (!P || !touchMode) return;
  const st = clamp(steerCurveInv(clamp(P.steer || 0, -1, 1)), -1, 1);
  if (Math.abs(st - slLast) < 0.002) return; slLast = st;
  const r = SL.el.clientWidth, kr = SL.knob.offsetWidth / 2, half = Math.max(0, r / 2 - kr);
  SL.knob.style.transform = 'translateX(' + (st * half).toFixed(1) + 'px)';
  SL.el.setAttribute('aria-valuenow', String(Math.round(st * 100)));
}

/* ------------------------- selettore di mescola (DOM) ------------------------- */
const pickEl = $('pitPick'), ppChips = $('ppChips'), ppTitle = $('ppTitle');
let pickMode0 = null, pickSel0 = null, pickT = 0;
function buildPick() {
  if (!window.Tyres) return;
  ppChips.innerHTML = '';
  Tyres.cfg.order.forEach((k, n) => {
    const c = Tyres.cfg.compounds[k], b = document.createElement('button');
    b.type = 'button'; b.dataset.c = k;
    b.innerHTML = '<i class="dot" style="background:' + c.color + ';color:' + c.text + '">' + k + '</i><b>' + (LANG === 'it' ? c.nameIt : c.name) + '</b><small></small><em></em><kbd>' + (n + 1) + '</kbd>';
    b.addEventListener('pointerdown', e => { e.preventDefault(); chooseCmp(k); });
    ppChips.appendChild(b);
  });
}
// 'start' = gomme di partenza (semaforo) · 'pit' = gomme per la sosta (dopo BOX e fino alla fermata) · null = nascosto
function pickMode() {
  if (G.state === 'countdown') return 'start';
  const P = G.player;
  if (G.state === 'racing' && P && !P.ai && P.ty && P.pitPick && (P.pitIntent || (P.pit && P.pit.st === 'in' && !P.pit.rail))) return 'pit';
  return null;
}
function chooseCmp(k) {
  const m = pickMode(), P = G.player; if (!m || !P) return;
  if (m === 'start') { G.startCmp = k; store('startCmp', k); fitStart(P, k); refreshGrip(P); pickDirty = true; Snd.init(); Snd.beep(700, 0.05); return; }
  // sosta: una sola scelta. Conferma → il menu si chiude subito (niente doppi tocchi) e la mescola resta fino al montaggio
  if (!P.pitPick) return;
  P.pitWant = k; P.pitPick = false; P.pitConfirmedAt = G.t;
  Snd.init(); Snd.beep(700, 0.05);
  Comms.push('pitConfirm', { cmp: cmpName(k) }, { force: true, replace: true });
  pickDirty = true; updatePick(0); updateBoxUI();
}
function updatePick(dt) {
  const m = window.Tyres ? pickMode() : null, P = G.player;
  pickT += dt || 0;
  if (!m) { if (pickMode0 !== null) { pickEl.classList.add('hidden'); $('ppCancel').classList.add('hidden'); $('ppInfo').classList.add('hidden'); pickMode0 = null; } return; }
  const sel = m === 'start' ? G.startCmp : (P.pitWant || 'M');
  if (!pickDirty && m === pickMode0 && sel === pickSel0 && pickT < 0.5) return;
  pickDirty = false; pickT = 0; pickMode0 = m; pickSel0 = sel;
  pickEl.classList.remove('hidden');
  ppTitle.textContent = m === 'start' ? tr('startTyres') : tr('pickTyres');
  $('ppCancel').classList.toggle('hidden', !(m === 'pit' && P.pitIntent && !P.pit));
  const wn = m === 'pit' && !!P.sy && Sys.wingNeeded(P), wb = $('ppWing');                      // ala danneggiata: cambio opzionale (+ tempo fermo)
  wb.classList.toggle('hidden', !wn);
  if (wn) { wb.classList.toggle('on', !!P.wantWing); wb.textContent = L2('ALA ', 'WING ') + Math.round(P.sy.aero * 100) + '% · +' + Sys.cfg.aero.fixT.toFixed(1).replace('.', LANG === 'it' ? ',' : '.') + ' s'; }
  { const pi = $('ppInfo'), an = m === 'pit' && window.Strat && P.st ? Strat.analyze(P, stx(), true) : null;       // dove si rientrerebbe, con i tempi cronometrati veri
    if (an && an.rejoin) {
      const f1 = v => v.toFixed(1).replace('.', LANG === 'it' ? ',' : '.'), rj = an.rejoin;
      let tx = L2('Rientro in <b>P' + rj.pos + '</b>', 'Rejoin <b>P' + rj.pos + '</b>');
      if (rj.carA) tx += ' · ' + f1(rj.dA) + ' s ' + L2('dietro ', 'behind ') + rj.carA.tag; if (rj.carB && rj.dB < 4) tx += ' · ' + rj.carB.tag + L2(' a ', ' ') + f1(rj.dB) + ' s ' + L2('dietro', 'back');
      tx += ' · ' + L2('perdita ', 'loss ') + f1(an.L) + ' s';
      if (rj.traffic) tx += ' · <i>' + L2('traffico', 'traffic') + '</i>';
      if (an.under && an.under.ok) tx += ' · <b>' + L2('undercut su ', 'undercut on ') + an.under.car.tag + ' +' + f1(an.under.margin) + ' s</b>';
      pi.innerHTML = tx; pi.classList.remove('hidden');
    } else pi.classList.add('hidden'); }
  const rec = m === 'start' ? Tyres.recommend('M', G.laps, TR.sev, false) : Tyres.recommend(P.ty.cmp, Math.max(1, lapsLeftOf(P)), TR.sev, ruleOn() && !usedTwo(P));
  ppChips.querySelectorAll('button').forEach(b => {
    const k = b.dataset.c;
    b.classList.toggle('sel', k === sel); b.classList.toggle('rec', k === rec);
    b.querySelector('small').textContent = Tyres.race.noWear ? tr('noWearLbl') : fill(tr('lifeLaps'), { n: Tyres.lifeLaps(k, TR.sev).toFixed(1) });
    b.title = k === rec ? tr('recTag') : '';
  });
  // posizione: scelta della sosta (BOX) in alto al centro, insieme a tutti gli avvisi BOX; in verticale e alla partenza sopra la plancia, così non copre mai BOX/OT/motore
  const u = clamp(Math.min(W, H) / 400, 0.8, 1.5), land = W >= H;
  if (m === 'pit' && land) { pickEl.style.top = Math.round(6 * u) + 'px'; pickEl.style.bottom = 'auto'; }
  else {
    pickEl.style.top = 'auto'; pickEl.style.bottom = Math.round(H - BL.top + 6) + 'px';
  }
  const LY = hudLayout(u, G.player), pw = land ? Math.max(180, Math.min(LY.popW + 40, 340, LY.lim1 - LY.lim0)) : W - 24;
  pickEl.style.setProperty('--topW', Math.round(pw) + 'px');
  pickEl.style.left = m === 'pit' && land ? Math.round(clamp(LY.popCx, LY.lim0 + pw / 2, LY.lim1 - pw / 2)) + 'px' : '';
}
buildPick();
$('ppCancel').addEventListener('pointerdown', e => { e.preventDefault(); cancelBox(); });
function toggleWing() {
  const P = G.player; if (!P || !P.pitIntent || P.pit || !P.sy || !Sys.wingNeeded(P)) return;
  P.wantWing = !P.wantWing; pickDirty = true; updatePick(0);
  toast(P.wantWing ? L2('Cambio ala: +' + Sys.cfg.aero.fixT.toFixed(1).replace('.', ',') + ' s fermo', 'Wing change: +' + Sys.cfg.aero.fixT.toFixed(1) + ' s stationary') : L2('Ala: nessun cambio', 'Wing: no change'));
}
$('ppWing').addEventListener('pointerdown', e => { e.preventDefault(); toggleWing(); });
// BOX: tasto in alto, tasto touch e tastiera (B); 1-2-3 scelgono la mescola quando il selettore è aperto
$('btnBox').addEventListener('pointerdown', e => { e.preventDefault(); if (e.pointerType === 'touch') setTouchMode(true); Snd.init(); Snd.resume(); toggleBox(); });
sysHudInit();
// il tasto BOX esiste solo quando serve: l'ingegnere di pista consiglia la sosta (G.al.advice) oppure la sosta è già richiesta (per poterla annullare)
function updateBoxUI() {
  const P = G.player, on = !!(P && P.pitIntent), open = on && !!P.pitPick, conf = on && !open, adv = !!(G.al && G.al.advice) || !!(P && P.sy && P.sy.aero >= Sys.cfg.aero.adviseAt && Sys.wingWorth(P, lapsLeftOf(P) - 0.4, 0));
  const live = G.state === 'racing' || G.state === 'finishing' || G.state === 'paused';
  const vis = !!(P && P.ty && live && !P.pit && !P.finished && !P.blow && !lastLap(P) && (on || adv));
  const el = $('btnBox'); el.classList.toggle('on', open); el.classList.toggle('conf', conf); el.classList.toggle('alert', adv && !on); el.classList.toggle('boxoff', !vis); el.tabIndex = vis ? 0 : -1;
}

function setTouchMode(on) {
  if (touchMode === on && document.body.classList.contains('is-touch') === on) return;
  touchMode = on; document.body.classList.toggle('is-touch', on); updateTouchUI();
}
document.body.classList.toggle('is-touch', touchMode);
addEventListener('touchstart', () => setTouchMode(true), { passive: true });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (!e.target.closest('.panel, .carousel, .garage, .pr, .tm-chips')) e.preventDefault(); }, { passive: false });

/* ------------------------------ migrazione dei salvataggi (v2) ------------------------------
   v2: niente più monete né negozio; campionato con scuderia scelta a inizio stagione; Prova libera separata; nuovi valori predefiniti
   (mezza gara · difficoltà Estrema · gas automatico off). Si esegue una volta sola per browser. */
(function migrate() {
  if (store('ver') === '2') return;
  try {
    const ok = k => TEAMS.some(t => t.key === k), oldCar = store('car'), owned = (store('cars') || '').split(',');
    const had = ok(oldCar) && owned.includes(oldCar);
    if (had && window.Champ && !Champ.data.team && Champ.data.rounds.length) Champ.setTeam(oldCar);     // la stagione in corso continua con la tua vecchia auto
    if (had && !store('free.team')) store('free.team', oldCar);
    ['coins', 'cars', 'car', 'opt.segLen', 'opt.segDiff', 'opt.segAuto'].forEach(k => localStorage.removeItem('apex.' + k));
  } catch (e) { /* ok */ }
  store('ver', '2');
})();

/* ------------------------------ menu / UI ------------------------------ */
const SEGS = {};                                  // id → funzione che rilegge apex.opt.<id> e aggiorna selettore e gioco (usata anche dal caricamento di uno slot carriera)
function seg(id, cb) {
  const el = $(id);
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    el.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); cb(+b.dataset.v);
  });
  SEGS[id] = () => { let saved = store('opt.' + id); if (id === 'segDiff' && saved != null) saved = String(normDiff(saved)); if (saved != null) { const b = el.querySelector('[data-v="' + saved + '"]'); if (b) { el.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); cb(+saved); } } };
  SEGS[id]();
  el.addEventListener('click', () => { const on = el.querySelector('.on'); if (on) store('opt.' + id, on.dataset.v); });
}
// durata gara: 0 = 5 giri (sprint, usura disattivata) · 1 = mezza gara (50 % dei giri del circuito) · 2 = gara completa
const LEN_KEYS = ['sprint', 'half', 'full'];
const trackById = id => TRACKS.find(t => t.id === id) || TRACKS[0];
function lapsFor(t, mode) { const full = (t && t.laps) || 5; return mode === 0 ? 5 : mode === 1 ? Math.max(1, Math.round(full / 2)) : full; }
// applica durata + usura gomme alla pista corrente (o a quella scelta); G.lapsOverride serve solo ai test (numero di giri libero)
function applyRaceLen(t) {
  t = t || CUR || trackById(selectedId);
  G.laps = G.lapsOverride || lapsFor(t, G.lenMode);
  if (window.Tyres) Tyres.setRace(G.lapsOverride ? 'custom' : LEN_KEYS[G.lenMode]);
  if (G.mode === 'lap') { G.laps = 9999; if (window.Tyres) Tyres.setRace('sprint'); }          // giro libero: giri illimitati, gomme senza usura
}
function updateLenLabels() {
  const t = trackById(selectedId), el = $('segLen'); if (!el || !t) return;
  const set = (i, txt) => { const b = el.querySelector('[data-v="' + i + '"] small'); if (b) b.textContent = txt; };
  set(0, ''); set(1, lapsFor(t, 1) + ' ' + tr('lapsU')); set(2, lapsFor(t, 2) + ' ' + tr('lapsU'));
}
seg('segDiff', v => { G.diff = normDiff(v); });
seg('segAuto', v => { G.autoGas = !!v; updateTouchUI(); });
seg('segAssist', v => { G.rcAssist = !!v; });
// radio del team: lo stato vero è in Radio (chiave apex.radio); il selettore delle impostazioni lo rispecchia
function syncRadioSeg() { const el = $('segRadio'); if (!el || !window.Radio) return; el.querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.v === '1') === Radio.on)); }
$('segRadio').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !window.Radio) return; Radio.setOn(b.dataset.v === '1'); syncRadioSeg(); if (Radio.on) { Snd.init(); Snd.resume(); Radio.prepare(); Radio.say(Radio.line('pitEnter', {}) || 'Radio check.', { prio: 1, advice: true }); } });
syncRadioSeg();
// sterzo: cursore 1..10 (1 = molto morbido, 10 = reattivo); sincronizzato tra menu e pausa
function updateTouchUI() {
  const show = touchMode && (G.state === 'racing' || G.state === 'countdown' || G.state === 'finishing' || (G.state === 'quali' && !!Q.S && (Q.S.phase === 'run' || Q.S.phase === 'done')));
  $('touch').classList.toggle('hidden', !show);
  $('touch').classList.toggle('autogas', G.autoGas);
  document.body.classList.toggle('manualgas', !G.autoGas);
}
// audio: l'interruttore è nelle Impostazioni; la scelta resta salvata (chiave apex.mute) e il tasto M continua a funzionare
function syncAudioSeg() { const el = $('segAudio'); if (el) el.querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.v === '1') === Snd.on)); }
function setAudio(on) {
  Snd.on = on; store('mute', on ? '0' : '1'); syncAudioSeg();
  if (on) { Snd.init(); Snd.resume(); Snd.beep(660, 0.06); } else { Snd.silence(); if (window.Radio) Radio.stop(); }
}
function toggleMute() { setAudio(!Snd.on); }
$('segAudio').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setAudio(b.dataset.v === '1'); });
syncAudioSeg();
// volume dei motori delle altre auto: 0..10 (10 = come il proprio motore, 5 = predefinito); salvato in apex.nearVol
function setNearVol(n, save) {
  n = Math.max(0, Math.min(10, Math.round(+n)));
  if (isNaN(n)) n = 5;
  if (window.EngSnd) EngSnd.setNear(n);
  const r = $('rngNear'), o = $('outNear'); if (r) r.value = n; if (o) o.textContent = n;
  if (save) store('nearVol', String(n));
}
function syncMusicSeg() { const el = $('segMusic'); if (el && window.Music) el.querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.v === '1') === Music.on)); }
$('segMusic').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !window.Music) return; Music.setOn(b.dataset.v === '1'); syncMusicSeg(); });
syncMusicSeg();
/* ---- impostazioni a categorie: AUDIO · GAME PHYSICS · GAME & DATA. Ogni cursore applica il valore subito e lo salva (apex.vol.*, apex.fx.*) ---- */
const SETP = { page: 'home' };
const SET_PAGES = { home: ['stHome', 'SETTINGS'], audio: ['stAudio', 'AUDIO'], phys: ['stPhys', 'GAME PHYSICS'], ctl: ['stCtl', 'CONTROLS'], more: ['stMore', 'GAME & DATA'] };
function stPage(p) {
  if (!SET_PAGES[p]) p = 'home'; SETP.page = p;
  for (const k in SET_PAGES) show(SET_PAGES[k][0], k === p);
  $('stTitle').textContent = SET_PAGES[p][1]; show('stBack', p !== 'home');
  $('stClose').textContent = p === 'home' ? 'Close' : 'Back';
}
function openSettings(p) { stPage(p || 'home'); show('settings', true); }
function settingsBack() { if (SETP.page !== 'home') stPage('home'); else show('settings', false); }
$('settings').querySelectorAll('.st-cat').forEach(b => b.addEventListener('click', () => { stPage(b.dataset.p); uiTick(); }));
$('stBack').addEventListener('click', () => { stPage('home'); uiTick(); });
function bindSlider(id, out, key, get, apply) {
  const r = $(id), o = $(out); if (!r) return;
  const show1 = v => { r.value = v; if (o) o.textContent = v; };
  show1(Math.round(get()));
  r.addEventListener('input', e => { const v = +e.target.value; if (o) o.textContent = v; apply(v); store(key, String(v)); });
}
const applyVol = () => { const t = Snd.ctx ? Snd.ctx.currentTime : 0; if (Snd.mg) Snd.mg.gain.setTargetAtTime(Snd.vol.master, t, 0.03); if (window.Music) Music.refresh(); if (window.Radio) Radio.setVol(); };
bindSlider('rngMaster', 'outMaster', 'vol.master', () => Snd.vol.master * 100, v => { Snd.vol.master = v / 100; applyVol(); });
bindSlider('rngEng', 'outEng', 'vol.eng', () => Snd.vol.eng * 100, v => { Snd.vol.eng = v / 100; });
bindSlider('rngMusic', 'outMusic', 'vol.music', () => Snd.vol.music * 100, v => { Snd.vol.music = v / 100; applyVol(); });
bindSlider('rngVoice', 'outVoice', 'vol.voice', () => Snd.vol.voice * 100, v => { Snd.vol.voice = v / 100; applyVol(); });
$('rngVoice').addEventListener('change', () => { if (Snd.on && window.Radio) { Snd.init(); Snd.resume(); Snd.beep(880, 0.05); } });
$('rngMaster').addEventListener('change', () => { if (Snd.on) { Snd.init(); Snd.resume(); Snd.beep(660, 0.08); } });
function syncFx() {
  const el = $('segFx'); if (el) el.querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.v === '1') === FXS.on));
  const box = document.querySelector('#stPhys .fx-sl'); if (box) { box.classList.toggle('off', !FXS.on); box.querySelectorAll('input').forEach(i => { i.disabled = !FXS.on; }); }
}
$('segFx').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; FXS.on = b.dataset.v === '1'; store('fx.on', FXS.on ? '1' : '0'); if (!FXS.on) { G.rumble = 0; G.shake = 0; } syncFx(); uiTick(); });
syncFx();
bindSlider('rngCam', 'outCam', 'fx.cam', () => FXS.cam, v => { FXS.cam = v; });
bindSlider('rngKerb', 'outKerb', 'fx.kerb', () => FXS.kerb, v => { FXS.kerb = v; if (!v) G.rumble = 0; });
bindSlider('rngHit', 'outHit', 'fx.hit', () => FXS.hit, v => { FXS.hit = v; });
bindSlider('rngTemp', 'outTemp', 'fx.temp', () => FXS.temp, v => { FXS.temp = v; Tyres.tempEffect = v / 100; });
Tyres.tempEffect = FXS.temp / 100;
// CONTROLS: tipo di sterzo (progressivo/lineare) e vigore della curva
function syncCtl() {
  const el = $('segSteer'); if (el) el.querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.v === 'prog') === CTL.prog));
  const box = document.querySelector('#stCtl .ct-sl'); if (box) { box.classList.toggle('off', !CTL.prog); box.querySelectorAll('input').forEach(i => { i.disabled = !CTL.prog; }); }
  slLast = 9;
}
$('segSteer').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; CTL.prog = b.dataset.v === 'prog'; store('ctl.type', CTL.prog ? 'prog' : 'lin'); syncCtl(); uiTick(); });
bindSlider('rngSteer', 'outSteer', 'ctl.str', () => CTL.str, v => { CTL.str = v; slLast = 9; });
syncCtl();
// modello termico gomme: NEW = West & Limebeer 2020 (default) · OLD = modello precedente, per confrontare. Cambia anche le finestre di aderenza (tyres.js).
Tyres.setModel(store('tyre') === 'classic' ? 'classic' : 'west');
function syncTyreSeg() { const el = $('segTyre'); if (el) el.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === Tyres.model)); }
$('segTyre').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; Tyres.setModel(b.dataset.v); store('tyre', Tyres.model); syncTyreSeg();
  if (G.cars) G.cars.forEach(c => { if (c.ty) Tyres.step(c, 0, tyreEnv(c)); });
});
syncTyreSeg();
$('rngNear').addEventListener('input', e => setNearVol(e.target.value, true));
setNearVol(store('nearVol') == null ? 5 : store('nearVol'), false);

function show(id, on) { $(id).classList.toggle('hidden', !on); }
function togglePause() {
  if (G.state === 'racing' || G.state === 'countdown' || G.state === 'finishing' || (G.state === 'quali' && Q.S && (Q.S.phase === 'run' || Q.S.phase === 'done'))) { G.prevState = G.state; show('qAbortRow', G.state === 'quali' && Q.S.phase === 'run'); G.state = 'paused'; show('pause', true); Snd.silence(); if (window.Radio) Radio.stop(); }
  else if (G.state === 'paused') { G.state = G.prevState; show('pause', false); show('qAbortRow', false); }
  updateTouchUI();
}
$('mapBtn').addEventListener('click', togglePause);
$('btnResume').addEventListener('click', togglePause);
$('btnQuit').addEventListener('click', () => { show('pause', false); toMenu(); });
$('btnQAbort').addEventListener('click', () => { if (G.state === 'paused' && G.prevState === 'quali') { show('pause', false); show('qAbortRow', false); G.state = 'quali'; qAbort(); updateTouchUI(); } });
$('btnGoAgain').addEventListener('click', () => { show('goBtns', false); again(); });
$('btnGoMenu').addEventListener('click', () => { show('goBtns', false); toMenu(); });
$('btnAgain').addEventListener('click', () => again());
$('btnMenu').addEventListener('click', () => toMenu());

/* ------------------------- scelta della pista (carosello) ---------------- */
let selectedId = parseInt(store('free.track'), 10) || parseInt(store('track'), 10) || 1;
if (!TRACKS.some(t => t.id === selectedId)) selectedId = 1;
seg('segLen', v => { G.lenMode = v; updateLenLabels(); });
const pad2 = n => (n < 10 ? '0' : '') + n;

function loadTrack(id) {
  const def = TRACKS.find(t => t.id === id) || TRACKS[0];
  CUR = def;
  buildTrack(def); buildDecor(def); buildMini();
  if (window.Tyres && Tyres.setDir) { let kn = 0; for (let i = 0; i < TR.N; i++) kn += TR.KAP[i]; Tyres.setDir(kn < 0 ? -1 : 1); }     // circuito orario o antiorario: decide quali gomme fanno da esterne (vedi tyres.js, W_P)
  const b = parseFloat(store('best.' + def.id));
  G.best = isFinite(b) ? b : null;
}

// sagoma della pista in SVG: linea scura con alone, nord in alto, con traguardo e freccia di marcia
function trackSVG(def) {
  const p = def.pts, n = p.length / 2;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) { x0 = Math.min(x0, p[2 * i]); x1 = Math.max(x1, p[2 * i]); y0 = Math.min(y0, p[2 * i + 1]); y1 = Math.max(y1, p[2 * i + 1]); }
  const S = 200, pad = 14, sc = (S - 2 * pad) / Math.max(x1 - x0, y1 - y0);
  const ox = pad + ((S - 2 * pad) - (x1 - x0) * sc) / 2, oy = pad + ((S - 2 * pad) - (y1 - y0) * sc) / 2;
  const X = i => ((p[2 * (i % n)] - x0) * sc + ox), Y = i => ((p[2 * (i % n) + 1] - y0) * sc + oy);
  let d = '';
  for (let i = 0; i < n; i++) d += (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(i).toFixed(1);
  d += 'Z';
  const sx = X(0), sy = Y(0), dx = X(3) - sx, dy = Y(3) - sy, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  const tipx = sx + ux * 15, tipy = sy + uy * 15;
  const arrow = 'M' + (sx - uy * 5).toFixed(1) + ' ' + (sy + ux * 5).toFixed(1) + 'L' + (sx + uy * 5).toFixed(1) + ' ' + (sy - ux * 5).toFixed(1);
  const head = [tipx + ux * 6, tipy + uy * 6, tipx - uy * 4.5, tipy + ux * 4.5, tipx + uy * 4.5, tipy - ux * 4.5].map(v => v.toFixed(1));
  return '<svg class="shape" viewBox="0 0 ' + S + ' ' + S + '" aria-hidden="true">' +
    '<path d="' + d + '" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="9" stroke-linejoin="round"/>' +
    '<path d="' + d + '" fill="none" stroke="#ffffff" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<path d="' + arrow + '" stroke="#ffd23f" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M' + sx.toFixed(1) + ' ' + sy.toFixed(1) + 'L' + tipx.toFixed(1) + ' ' + tipy.toFixed(1) + '" stroke="#ffd23f" stroke-width="2.4"/>' +
    '<polygon points="' + head[0] + ',' + head[1] + ' ' + head[2] + ',' + head[3] + ' ' + head[4] + ',' + head[5] + '" fill="#ffd23f"/></svg>';
}

/* Un carosello di circuiti. F1 CHAMPIONSHIP lo usa per il calendario (si corre solo il round in programma), PROVA LIBERA per tutti i circuiti.
   o = { car, prev, next, active(), list(), cur(), set(id), go(id), info(t, k) → { cls, left, right, rcls, go } } */
function makePicker(o) {
  const P = {};
  const cards = () => o.car.querySelectorAll('.card');
  P.build = () => {
    o.car.innerHTML = '';
    o.list().forEach((t, k) => {
      const f = o.info(t, k), b = document.createElement('button');
      b.className = 'card' + (f.cls ? ' ' + f.cls : ''); b.type = 'button'; b.dataset.id = t.id;
      b.innerHTML = '<div class="band"><span>' + f.left + '</span><span class="' + (f.rcls || '') + '">' + f.right + '</span></div>' +
        trackSVG(t) +
        '<div class="lab"><h3>' + t.gp + '</h3><p>' + t.circuit + ' · ' + t.city + '</p>' +
        '<p class="meta">' + tr('length') + ' ' + t.km.toFixed(3) + ' km · ' + t.laps + ' ' + tr('lapsU') + '<span class="bl"></span></p></div>' +
        '<div class="go">' + f.go + '</div>';
      // primo tocco: sceglie la pista (la porta al centro); tocco sulla pista già al centro: parte (se può)
      b.addEventListener('click', () => { if (o.cur() === t.id) o.go(t.id); else { o.set(t.id); P.center(t.id, true); } });
      o.car.appendChild(b);
    });
    P.bests(); P.mark(o.cur());
  };
  P.bests = () => cards().forEach(c => {
    const v = parseFloat(store('best.' + c.dataset.id));
    c.querySelector('.bl').textContent = isFinite(v) ? ' · ' + tr('bestlap') + ' ' + fmtTime(v) : '';
  });
  P.mark = id => { cards().forEach(c => c.classList.toggle('sel', +c.dataset.id === id)); updateLenLabels(); };
  P.center = (id, smooth) => {
    const c = o.car.querySelector('.card[data-id="' + id + '"]'); if (!c) return;
    const left = c.offsetLeft - (o.car.clientWidth - c.clientWidth) / 2;
    if (smooth) o.car.scrollTo({ left, behavior: 'smooth' }); else o.car.scrollLeft = left;
    P.mark(id);
  };
  P.step = dir => {
    const ids = [...cards()].map(c => +c.dataset.id); if (!ids.length) return;
    const i = ids.indexOf(o.cur()), j = clamp((i < 0 ? 0 : i) + dir, 0, ids.length - 1);
    o.set(ids[j]); P.center(ids[j], true);
  };
  let settleT = 0;
  o.car.addEventListener('scroll', () => {
    clearTimeout(settleT);
    settleT = setTimeout(() => {                      // a scorrimento finito la pista più vicina al centro diventa quella scelta
      if (G.state !== 'menu' || !o.active()) return;
      const mid = o.car.scrollLeft + o.car.clientWidth / 2;
      let best = null, bd = 1e9;
      cards().forEach(c => { const d = Math.abs(c.offsetLeft + c.clientWidth / 2 - mid); if (d < bd) { bd = d; best = c; } });
      if (!best) return;
      o.set(+best.dataset.id); P.mark(+best.dataset.id);
    }, 160);
  }, { passive: true });
  o.car.addEventListener('wheel', e => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { o.car.scrollLeft += e.deltaY; e.preventDefault(); }
  }, { passive: false });
  o.prev.addEventListener('click', () => P.step(-1));
  o.next.addEventListener('click', () => P.step(1));
  return P;
}

/* ------------------------------ avvisi e conferme (nessuna moneta, nessun acquisto: tutte le auto sono sempre disponibili) ------------------------------ */
let confirmFn = null;
const fill = (txt, o) => txt.replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));
let toastT = 0;
const inRaceUI = () => G.state === 'racing' || G.state === 'countdown' || G.state === 'finishing' || G.state === 'paused' || G.state === 'quali';
function toast(msg) { const el = $('toast'); el.textContent = msg; el.classList.toggle('top', inRaceUI()); el.style.top = inRaceUI() && H > W ? Math.round(46 * clamp(Math.min(W, H) / 400, 0.8, 1.5)) + 'px' : ''; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600); }
const CF_NO = $('cfNo').textContent;
// o.no = testo del pulsante di annullamento · o.warn = avviso di sovrascrittura (stile giallo, Invio non conferma)
function askConfirm(title, text, okLabel, fn, o) {
  o = o || {};
  $('cfTitle').textContent = title; $('cfText').textContent = text; $('cfOk').textContent = okLabel; $('cfNo').textContent = o.no || CF_NO;
  $('confirm').classList.toggle('warn', !!o.warn); confirmFn = fn; show('confirm', true);
}
function closeConfirm(ok) { const f = confirmFn; confirmFn = null; show('confirm', false); $('confirm').classList.remove('warn'); $('cfNo').textContent = CF_NO; if (ok && f) f(); }
$('cfOk').addEventListener('click', () => closeConfirm(true));
$('cfNo').addEventListener('click', () => closeConfirm(false));

/* numero di gara: scegliendo la scuderia scegli anche il tuo numero (0-99), purché non sia di un'altra scuderia. Il tuo numero prende il posto, a caso, di uno
   dei due numeri della scuderia e il compagno tiene l'altro. Il risultato (p = tuo, m = compagno) si salva con la stagione o, in prova libera, per scuderia. */
const NP = { ti: -1, fn: null, keep: null };
const numOwner = (ti, n) => TEAMS.find((t, j) => j !== ti && (t.num0 === n || t.num20 === n)) || null;
function pickNums(ti, n, keep) {
  const t = TEAMS[ti], a = t.num0, b = t.num20;
  if (keep && keep.p === n) return keep;                                         // stesso numero di prima: stessa coppia, niente nuovo sorteggio
  if (n === a) return { p: n, m: b };
  if (n === b) return { p: n, m: a };
  return Math.random() < 0.5 ? { p: n, m: b } : { p: n, m: a };                  // il tuo numero sostituisce uno dei due a caso
}
function askNumber(ti, o, fn) {
  NP.ti = ti; NP.fn = fn; NP.keep = o.keep || null;
  $('npTitle').textContent = o.title; $('npText').textContent = o.text; $('npOk').textContent = o.ok; $('npErr').textContent = '';
  const inp = $('npInput'); inp.value = String(o.def); show('numpick', true);
  setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) { /* ignora */ } }, 80);
}
function npClose() { NP.fn = null; show('numpick', false); }
function npSubmit() {
  const raw = $('npInput').value.trim(), err = $('npErr');
  if (!/^\d{1,2}$/.test(raw)) { err.textContent = L2('Scrivi un numero da 0 a 99.', 'Enter a number from 0 to 99.'); return; }
  const n = parseInt(raw, 10), own = numOwner(NP.ti, n);
  if (own) { err.textContent = fill(L2('Il {n} è di {team}: scegline un altro.', '{n} belongs to {team}: pick another number.'), { n, team: own.short }); return; }
  const f = NP.fn, res = pickNums(NP.ti, n, NP.keep); npClose(); if (f) f(res);
}
$('npOk').addEventListener('click', npSubmit);
$('npNo').addEventListener('click', npClose);
$('npInput').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 2); $('npErr').textContent = ''; });
$('npInput').addEventListener('focus', e => { const el = e.target; setTimeout(() => { try { el.select(); } catch (x) { /* ignora */ } }, 30); });
$('npInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); npSubmit(); } else if (e.key === 'Escape') { e.preventDefault(); npClose(); } e.stopPropagation(); });
// applica i numeri della sessione: quelli di base per tutte le scuderie, tranne la tua (stagione o prova libera), che usa il numero scelto
function applyNums(forceChamp) {
  TEAMS.forEach((t, k) => { t.num = t.num0; ENTRIES[TEAMS.length + k].num = t.num20; });
  let ti = -1, nm = null;
  if (forceChamp || G.mode === 'champ') { ti = Champ.teamIdx(); nm = Champ.data.num; }
  else if (G.mode === 'practice' || G.mode === 'lap') { ti = FREE.team; nm = FREE.nums[TEAMS[ti].key]; }
  if (ti >= 0 && nm && Number.isInteger(nm.p) && Number.isInteger(nm.m)) { TEAMS[ti].num = nm.p; ENTRIES[TEAMS.length + ti].num = nm.m; }
}

/* ------------------------------ menu a schede: HOME · F1 CHAMPIONSHIP · PROVA LIBERA · BOX ------------------------------
   Due modalità separate:
   • F1 CHAMPIONSHIP: stagione con calendario (champ.js). La scuderia si sceglie a inizio stagione e resta quella fino alla nuova stagione; si corre il round
     in programma e i risultati vanno nelle classifiche.
   • PROVA LIBERA: «gara di prova» (una gara su un circuito a scelta) e «giro libero» (da soli in pista, giri illimitati). Scuderia e circuito sono quelli di FREE
     (salvati a parte): non assegnano punti, non toccano le classifiche e non cambiano la scuderia del campionato.
   Niente monete né acquisti: tutte le auto sono sempre disponibili. */
const TABS = ['home', 'champ', 'free', 'garage', 'custom'];
const TAB_PAGE = { home: 'tabHome', champ: 'tabChamp', free: 'tabFree', garage: 'tabGarage', custom: 'tabCustom' };
let TAB = 'home';
const hasSeason = () => Champ.hasSeason();
const FREE = { team: 0, track: selectedId, kind: 'race', nums: {} };
function loadFree() {
  const i = TEAMS.findIndex(t => t.key === store('free.team'));
  FREE.team = i >= 0 ? i : (hasSeason() ? Champ.teamIdx() : 0);
  const tid = parseInt(store('free.track'), 10); FREE.track = TRACKS.some(t => t.id === tid) ? tid : selectedId;
  FREE.kind = store('free.kind') === 'lap' ? 'lap' : 'race';
  try { const o = JSON.parse(store('free.nums') || '{}'); FREE.nums = o && typeof o === 'object' ? o : {}; } catch (e) { FREE.nums = {}; }
}
loadFree();
function saveFree() { store('free.team', TEAMS[FREE.team].key); store('free.track', String(FREE.track)); store('free.kind', FREE.kind); store('free.nums', JSON.stringify(FREE.nums)); }
// contesto del menu: serve a BOX e alla pre-gara per sapere quale scuderia e quale circuito sono in uso ('champ' o 'free')
let MCTX = hasSeason() ? 'champ' : 'free';
function syncCtx() {
  if (MCTX === 'champ' && hasSeason()) {
    G.playerTeam = Champ.teamIdx();
    const n = Champ.next(), cal = Champ.cal(); selectedId = n != null ? n : cal[cal.length - 1];
  } else { MCTX = 'free'; G.playerTeam = FREE.team; selectedId = FREE.track; }
}

// stato della giostra 3D: auto al centro (near), auto scelta con swipe/tocchi (target), giostra ferma (settled)
let homeNear = 0, homeTarget = 0, homeSettled = true;
const homeTeam = () => TEAMS[homeTarget] || TEAMS[0];
// HOME: senza stagione ogni auto si può scegliere per iniziare il campionato; con la stagione in corso la tua scuderia porta al campionato e le altre alla PROVA LIBERA
const homeMode = i => !hasSeason() ? 'choose' : (i === Champ.teamIdx() ? 'race' : 'try');
function updateHomeBtn() {
  const m = homeMode(homeNear), b = $('raceBtn');
  b.textContent = m === 'choose' ? tr('choose') : m === 'try' ? L2('PROVA', 'TRY') : tr('race');
  b.classList.toggle('show', homeSettled);
}
if (window.Home3D) Home3D.init({
  canvas: $('home3d'), flat: $('homeFlat'), surface: $('tabHome'),
  onTarget: i => { homeTarget = i; },
  onNear: i => { homeNear = i; updateHome(TEAMS[i]); updateHomeBtn(); },
  onSettled: s => { homeSettled = !!s; updateHomeBtn(); }
});
$('homeFlat').addEventListener('error', () => { const t = homeTeam(); if (t && t.spr) $('homeFlat').src = t.spr.full.toDataURL(); });

function updateHome(t) {
  t = t || TEAMS[homeTarget] || homeTeam();
  const changed = $('homeName').textContent !== t.name;
  $('homeName').textContent = t.name;
  if (changed) { const nm = document.querySelector('.home-name'); nm.classList.remove('pop'); void nm.offsetWidth; nm.classList.add('pop'); }
}
$('driverImg').addEventListener('error', () => { $('driverImg').style.display = 'none'; });

/* --- scelta della scuderia: riquadri (inizio stagione) e chip (prova libera) --- */
const CP = { sel: -1 };
const tmSw = t => '<span class="tm-sw" style="--b:' + t.body + ';--a:' + t.accent + '"></span>';
const tmBars = t => ['spd', 'acc', 'grip'].map(k => '<i title="' + tr(k) + '" style="width:' + clamp((+t[k] || 5) * 10, 10, 100) + '%"></i>').join('');
function buildChampGrid() {
  $('cpGrid').innerHTML = TEAMS.map(t => '<button type="button" class="tm-tile" data-i="' + t.i + '">' + tmSw(t) +
    '<span class="tm-n"><b>' + t.short + '</b><small>' + tr('numShort') + ' ' + t.num0 + '</small></span><span class="tm-st">' + tmBars(t) + '</span></button>').join('');
  markPick();
}
function markPick() {
  $('cpGrid').querySelectorAll('.tm-tile').forEach(b => { const on = +b.dataset.i === CP.sel; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('cpSel').textContent = CP.sel >= 0 ? TEAMS[CP.sel].name : L2('Tocca una scuderia', 'Tap a team');
  $('cpStart').disabled = CP.sel < 0;
}
$('cpGrid').addEventListener('click', e => { const b = e.target.closest('.tm-tile'); if (!b) return; CP.sel = +b.dataset.i; markPick(); });
$('cpStart').addEventListener('click', () => { if (CP.sel >= 0) startSeason(CP.sel); else toast(L2('Scegli prima una scuderia', 'Pick a team first')); });
let freeBuilt = false;
function buildFreeChips() {
  $('frChips').innerHTML = TEAMS.map(t => '<button type="button" role="option" class="tm-chip" data-i="' + t.i + '" title="' + t.name + '">' + tmSw(t) + '<b>' + t.short + '</b><small>' + t.num0 + '</small></button>').join('');
}
function markChips(scroll) {
  const box = $('frChips');
  box.querySelectorAll('.tm-chip').forEach(b => {
    const on = +b.dataset.i === FREE.team; b.classList.toggle('on', on); b.setAttribute('aria-selected', on);
    if (on && scroll) box.scrollLeft = b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2;
  });
}
$('frChips').addEventListener('click', e => {
  const b = e.target.closest('.tm-chip'); if (!b) return;
  FREE.team = +b.dataset.i; saveFree(); markChips(false); syncCtx(); updateFooter();
});
function markFreeMode() {
  $('segFreeMode').querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.v === FREE.kind));
  $('tabFree').classList.toggle('lapmode', FREE.kind === 'lap');
}
$('segFreeMode').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  FREE.kind = b.dataset.v === 'lap' ? 'lap' : 'race'; saveFree(); markFreeMode(); updateFooter();
});
// le opzioni (durata, difficoltà, gas automatico) sono le stesse per campionato e gara di prova: un solo blocco, spostato nella pagina in uso
function moveOpts(where) { const host = $(where === 'free' ? 'optsHostFree' : 'optsHostChamp'), o = $('opts'); if (o.parentNode !== host) host.appendChild(o); }

/* --- caroselli --- */
const champCar = makePicker({
  car: $('carousel'), prev: $('navPrev'), next: $('navNext'), active: () => TAB === 'champ',
  list: () => Champ.cal().map(id => trackById(id)), cur: () => selectedId, set: id => { selectedId = id; },
  go: id => { if (id === Champ.next()) startChamp(); else toast(Champ.resultAt(id) ? L2('Round già disputato', 'Round already raced') : L2('Prima completa i round precedenti', 'Complete the previous rounds first')); },
  info: (t, k) => {
    const tot = Champ.cal().length, res = Champ.resultAt(t.id), nx = Champ.next() === t.id;
    const left = tr('round') + ' ' + pad2(k + 1) + '/' + tot;
    if (res) { const txt = res.dnf ? L2('RITIRO', 'DNF') : 'P' + res.p + ' · +' + res.pts; return { cls: 'done', left, right: '✓ ' + txt, rcls: 'rdone', go: '✓ ' + txt }; }
    if (nx) return { cls: 'next', left, right: L2('PROSSIMO', 'NEXT'), rcls: 'rnext', go: '▶ ' + tr('go') };
    return { cls: 'lock', left, right: L2('IN ATTESA', 'LOCKED'), rcls: '', go: L2('Non ancora disponibile', 'Not available yet') };
  }
});
const freeCar = makePicker({
  car: $('carouselF'), prev: $('navPrevF'), next: $('navNextF'), active: () => TAB === 'free',
  list: () => TRACKS, cur: () => FREE.track, set: id => { FREE.track = id; selectedId = id; saveFree(); },
  go: () => freeGo(),
  info: t => ({ cls: '', left: pad2(t.id), right: t.cancelled ? tr('cancelled') : tr('firstgp') + ' ' + t.first, rcls: t.cancelled ? 'canc' : '', go: '▶ ' + tr('go') })
});
const updateCardBests = () => { champCar.bests(); freeCar.bests(); };
const centerCard = (id, smooth) => { if (TAB === 'champ') champCar.center(id, smooth); else if (TAB === 'free') freeCar.center(id, smooth); };
const stepCards = d => { if (TAB === 'champ') champCar.step(d); else if (TAB === 'free') freeCar.step(d); else if (TAB === 'home') stepHomeCar(d); else stepTab(d); };

/* --- pagine --- */
function renderChamp() {
  const has = hasSeason();
  $('cpPick').classList.toggle('hidden', has); $('cpSeason').classList.toggle('hidden', !has);
  if (!has) { buildChampGrid(); return; }
  moveOpts('champ');
  $('cpSeason').classList.toggle('over', Champ.complete());
  champCar.build(); renderFin();
  champCar.center(selectedId, false);
}
// stagione conclusa: titolo mondiale (o piazzamento finale) e tasto per ricominciare
function renderFin() {
  const el = $('cpFin'), over = Champ.complete(); el.classList.toggle('hidden', !over); if (!over) return;
  const pt = Champ.teamIdx(), S = Champ.standings(pt), me = S.drivers.findIndex(d => d.you) + 1, tk = S.teams.findIndex(t => t.t === pt) + 1, d = S.drivers[me - 1] || { pts: 0 };
  el.innerHTML = '<div class="fin-t">' + (me === 1 ? '<i class="medal m1"></i>' + L2('CAMPIONE DEL MONDO!', 'WORLD CHAMPION!') : L2('STAGIONE CONCLUSA', 'SEASON OVER')) + '</div>' +
    '<div class="fin-b">' + L2('Piloti: ', 'Drivers: ') + '<b>' + me + 'º</b> · ' + d.pts + ' pt · ' + L2('Costruttori: ', 'Constructors: ') + '<b>' + tk + 'º</b></div>' +
    '<button type="button" class="cp-go" id="cpNew">' + L2('NUOVA STAGIONE', 'NEW SEASON') + '</button>';
  $('cpNew').addEventListener('click', newSeason);
}
function newSeason() {
  Champ.reset(); CP.sel = -1; MCTX = 'free'; syncCtx();
  homeTarget = homeNear = FREE.team;
  if (TAB === 'champ') renderChamp(); else if (TAB === 'home') { updateHome(); if (window.Home3D && G.state === 'menu') Home3D.show(TEAMS, homeTarget); }
  updateHomeBtn(); updateFooter();
}
function renderFree() {
  moveOpts('free');
  if (!freeBuilt) { buildFreeChips(); freeCar.build(); freeBuilt = true; } else freeCar.bests();
  markFreeMode(); markChips(true); freeCar.center(FREE.track, false);
}
// barra in basso: scuderia e stagione (o PROVA LIBERA) + tasto di partenza
function updateFooter() {
  const ctx = $('fmCtx'), go = $('fmGo');
  let html = '', showGo = false, label = tr('race'), off = false;
  const seasonTxt = () => { const T = TEAMS[Champ.teamIdx()]; return '<i class="ctx-sw" style="background:' + T.body + '"></i><b>' + T.short + '</b> · ' + L2('STAGIONE ', 'SEASON ') + Champ.data.season + ' · ' + (Champ.complete() ? L2('CONCLUSA', 'OVER') : 'ROUND ' + Champ.round() + '/' + Champ.cal().length); };
  if (TAB === 'champ') {
    if (hasSeason()) { html = seasonTxt(); showGo = true; off = Champ.complete(); }
    else html = L2('STAGIONE ', 'SEASON ') + Champ.data.season + ' · ' + L2('scegli la scuderia', 'choose your team');
  } else if (TAB === 'free') {
    const T = TEAMS[FREE.team]; html = '<i class="ctx-sw" style="background:' + T.body + '"></i><b>' + T.short + '</b> · ' + L2('PROVA LIBERA · nessun effetto sul campionato', 'FREE PRACTICE · no effect on the championship');
    showGo = true; if (FREE.kind === 'lap') label = L2('IN PISTA', 'GO');
  } else if (TAB === 'home' && hasSeason()) html = seasonTxt();
  ctx.innerHTML = html;
  $('hStand').classList.toggle('hidden', !(hasSeason() && (TAB === 'champ' || TAB === 'home')));
  go.classList.toggle('hidden', !showGo); go.textContent = label; go.disabled = off;
}
$('fmGo').addEventListener('click', () => menuSelect());

function setTab(t) {
  if (!TABS.includes(t)) t = 'home';
  if (TAB === 'custom' && t !== 'custom' && window.Custom && !Custom.leave(() => setTab(t))) return;      // modifiche non salvate in CUSTOM: chiede conferma
  TAB = t;
  if (t === 'champ') MCTX = hasSeason() ? 'champ' : 'free'; else if (t === 'free') MCTX = 'free';
  if (t !== 'garage') syncCtx();
  TABS.forEach(k => $(TAB_PAGE[k]).classList.toggle('hidden', k !== t));
  $('menu').classList.toggle('gar-on', t === 'garage');
  $('menu').classList.toggle('cu-on', t === 'custom');
  if (t === 'garage' && window.Garage) Garage.showTab();
  if (window.Custom) { if (t === 'custom') Custom.show(); else Custom.hide(); Custom.homeShow(t === 'home' && G.state === 'menu'); }
  document.querySelectorAll('.fm-tab').forEach(b => { const on = b.dataset.tab === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
  if (G.state === 'menu' && t === 'home') { updateHome(); updateHomeBtn(); if (window.Home3D) Home3D.show(TEAMS, homeTarget); }
  else if (window.Home3D) Home3D.hide();
  if (t === 'champ') renderChamp();
  if (t === 'free') renderFree();
  updateFooter();
}
const stepTab = d => setTab(TABS[clamp(TABS.indexOf(TAB) + d, 0, TABS.length - 1)]);
// RACE / SCEGLI / PROVA sulla Home, secondo l'auto al centro della giostra (vale anche per tocco a destra, Invio e tasto A)
function goHome() {
  const i = homeTarget, m = homeMode(i);
  if (m === 'race') setTab('champ');
  else if (m === 'choose') askChoose(i);
  else { FREE.team = i; saveFree(); setTab('free'); }                                  // un'altra auto: la provi nella PROVA LIBERA, il campionato resta com'è
}
function askChoose(i) { startSeason(i); }                                           // conferma e scelta del numero sono nello stesso passaggio (vedi startSeason)
function startSeason(i, nums) {
  const t = TEAMS[i]; if (!t || hasSeason()) return;
  if (nums === undefined) {                                                         // chiede il numero (nums = null: numeri di base, senza chiedere)
    askNumber(i, {
      title: L2('Il tuo numero', 'Your number'), ok: L2('Inizia stagione', 'Start season'), def: t.num0,
      text: fill(L2('Guiderai la {name} per tutta la stagione (la scuderia non cambia fino alla nuova stagione). Scegli il tuo numero, da 0 a 99, non di un\'altra scuderia.', 'You will drive the {name} all season (no team change until the next season). Pick your number, 0–99, not used by another team.'), { name: t.name })
    }, r => startSeason(i, r));
    return;
  }
  if (!Champ.setTeam(t.key)) return;
  Champ.setNum(nums);
  MCTX = 'champ'; homeTarget = homeNear = i; updateHome(t);
  toast(fill(L2('{name}: stagione iniziata!', '{name}: season started!'), { name: t.short }));
  setTab('champ');
}
function menuSelect() {
  if (TAB === 'home') goHome();
  else if (TAB === 'champ') { if (hasSeason()) startChamp(); else if (CP.sel >= 0) startSeason(CP.sel); else toast(L2('Scegli prima una scuderia', 'Pick a team first')); }
  else if (TAB === 'free') freeGo();
}
function menuBack() { if (TAB !== 'home') setTab('home'); }

/* ---------------------------- garage e setup (garage.js · setup.js) ----------------------------
   Sequenza: PRE-GARA → GARAGE → MODIFICA SETUP → CONFERMA SETUP → RACE → GARA. startRace() apre la pre-gara; RACE resta bloccato finché il setup non è
   confermato (se lo si tocca porta al garage). All'avvio della gara applySetup() prende il setup confermato: da lì in poi il gioco non lo cambia più. */
const GA = {
  get lang() { return LANG; }, tr, toast, store, fmtTime, trackSVG, trackById,
  tracks: () => TRACKS, selectedId: () => selectedId,
  selectTrack(id) { selectedId = id; if (MCTX === 'free') { FREE.track = id; saveFree(); } },
  ctxLabel: () => { const t = TEAMS[G.playerTeam]; return (t ? t.short + ' · ' : '') + (MCTX === 'champ' ? L2('CAMPIONATO', 'CHAMP.') : L2('PROVA', 'FREE')); },
  sev: id => (window.Tyres ? Tyres.severity(id) : 'media'),
  sevBase: id => { const C = Tyres.cfg; return Tyres.model === 'west' && window.Setup ? Setup.climate(id).track : (C.trackTempBySev[Tyres.severity(id)] || C.trackTemp); },
  race(def) { applyRaceLen(def); return { laps: G.laps, mode: G.lapsOverride ? 'custom' : LEN_KEYS[G.lenMode] }; },
  fuelCfg: () => Sys.cfg.fuel,
  teamStats: () => carStats(TEAMS[G.playerTeam]),
  team: () => TEAMS[G.playerTeam], teamInfo: () => TEAMS[G.playerTeam],
  lapScale: ctx => Setup.lapScale(ctx),
  launch: () => launchRace(),
  openGarageTab() { if (G.state !== 'menu') toMenu(); setTab('garage'); },
  backToPre: () => Garage.openPre(),
  preWanted: () => false
};
if (window.Garage) Garage.init(GA);
// all'avvio della gara: prende il setup confermato (o il consigliato se la gara parte senza passare dal garage, come nei test) e lo applica alla fisica del giocatore
function applySetup() {
  G.suOn = false; G.su = null; G.setupVals = null; G.setupRec = null; G.wx = null; G.tele = [];
  if (!window.Garage || G.setupOff) return;
  const o = Garage.take(CUR); if (!o) return;
  G.suOn = true; G.su = o.su; G.setupVals = o.vals; G.setupRec = o.rec; G.wx = o.wx;
  G.startCmp = ['S', 'M', 'H'][o.vals.cmp | 0] || 'M'; store('startCmp', G.startCmp);
}
// le schede del menu reagiscono al primo tocco (pointerdown) e il tocco vale per la scheda più vicina in orizzontale, anche se il dito cade
// un po' sopra/sotto il pulsante o nello spazio fra due schede: prima servivano più tocchi perché il pulsante è piccolo e il click si perdeva
let tabPD = -1e9;
function tabAt(x) {
  let best = null, bd = 1e9;
  document.querySelectorAll('.fm-tab').forEach(b => { const r = b.getBoundingClientRect(), d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0; if (d < bd) { bd = d; best = b; } });
  return best;
}
$('fmTabs').addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const b = tabAt(e.clientX); if (!b) return;
  tabPD = performance.now(); setTab(b.dataset.tab);
});
// Tocco affidabile per tutti i pulsanti dei menu e delle finestre (ingranaggio, Chiudi, VIA, segmenti, riquadri scuderia…): su iPhone il «click» nativo
// si perde se il dito si sposta anche solo di qualche pixel (il gioco blocca lo scorrimento della pagina), per questo servivano più tocchi.
// pointerup arriva sempre: se il dito è rimasto entro 14 px dal punto di partenza si esegue il click subito e quello nativo, se arriva, viene scartato.
const FT_BOX = '#title, #slots, #nmpick, #menu, #prerace, #tele, #pause, #results, #qual, #standings, #settings, #confirm, #numpick, .topbtns';
let ftDown = null, ftLast = { el: null, t: -1e9 };
document.addEventListener('pointerdown', e => {
  ftDown = null;
  if (e.pointerType === 'mouse' || e.isPrimary === false) return;
  const el = e.target.closest && e.target.closest('button');
  if (!el || el.disabled || el.classList.contains('fm-tab') || el.closest('.touch') || !el.closest(FT_BOX)) return;
  ftDown = { el, x: e.clientX, y: e.clientY, id: e.pointerId };
}, true);
document.addEventListener('pointerup', e => {
  const d = ftDown; ftDown = null;
  if (!d || e.pointerId !== d.id || d.el.disabled || !d.el.isConnected) return;
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14) return;
  ftLast = { el: d.el, t: performance.now() };
  d.el.click();
}, true);
document.addEventListener('pointercancel', () => { ftDown = null; }, true);
document.addEventListener('click', e => {                                    // il click nativo dopo uno già eseguito da pointerup: doppione, si scarta
  if (!e.isTrusted || !ftLast.el) return;
  const dt = performance.now() - ftLast.t;
  if (dt < 700 && (ftLast.el.contains(e.target) || dt < 150)) { e.stopImmediatePropagation(); e.preventDefault(); }
}, true);
$('fmTabs').addEventListener('click', e => {                                  // tastiera / tecnologie assistive: il click senza pointerdown recente
  if (performance.now() - tabPD < 800) { e.preventDefault(); return; }
  const b = e.target.closest('.fm-tab'); if (b) setTab(b.dataset.tab);
});
// cambio macchina sulla Home: la giostra 3D ruota di un posto (con swipe lo fa da sola, qui servono tocchi, tastiera e joypad)
function stepHomeCar(d) {
  if (TAB !== 'home' || !TEAMS.length) return;
  if (window.Home3D) Home3D.step(d);
  else { homeTarget = homeNear = ((homeTarget + d) % TEAMS.length + TEAMS.length) % TEAMS.length; updateHome(); updateHomeBtn(); }
}
// due zone invisibili nella metà sinistra dello schermo: primo quarto = macchina precedente, secondo quarto = successiva.
// la metà destra resta com'era: un tocco = RACE (solo se l'auto al centro è tua). Dopo uno swipe il "click" finale non conta come tocco.
$('tabHome').addEventListener('click', e => {
  if (window.Home3D && Home3D.dragged) return;
  const r = $('menu').getBoundingClientRect(), f = (e.clientX - r.left) / Math.max(1, r.width);
  if (f < 0.25) stepHomeCar(-1); else if (f < 0.5) stepHomeCar(1); else goHome();
});
// tasto sotto l'auto al centro: RACE (la tua scuderia: porta al campionato), SCEGLI (nessuna stagione: la inizia con questa auto) o PROVA (un'altra auto: PROVA LIBERA)
$('raceBtn').addEventListener('click', e => { e.stopPropagation(); goHome(); });

// impostazioni (ingranaggio in alto a destra): azzera tutti i progressi
const modalOpen = () => Saves.isOpen() || !$('nmpick').classList.contains('hidden') || !$('settings').classList.contains('hidden') || !$('confirm').classList.contains('hidden') || !$('standings').classList.contains('hidden') || !$('tele').classList.contains('hidden') || !$('prerace').classList.contains('hidden');
function closeModal() { if (!$('nmpick').classList.contains('hidden')) $('nmNo').click(); else if (!$('confirm').classList.contains('hidden')) closeConfirm(false); else if (Saves.isOpen()) Saves.close(); else if (!$('tele').classList.contains('hidden')) show('tele', false); else if (!$('prerace').classList.contains('hidden')) Garage.closePre(); else if (!$('standings').classList.contains('hidden')) show('standings', false); else settingsBack(); }
function resetProgress() {
  try { Object.keys(localStorage).filter(k => /^apex\.(best\.|champ$)/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) { /* ok */ }
  Champ.wipe(); CP.sel = -1; MCTX = 'free'; syncCtx();
  const bl = parseFloat(store('best.' + selectedId)); G.best = isFinite(bl) ? bl : null;
  updateCardBests(); updateHomeBtn();
  show('settings', false);
  if (TAB !== 'home') setTab('home'); else updateFooter();
  toast(tr('resetDone'));
}
$('btnSettings').addEventListener('click', () => openSettings());
$('stClose').addEventListener('click', settingsBack);
$('btnReset').addEventListener('click', () => askConfirm(tr('resetTitle'), tr('resetText'), tr('resetOk'), resetProgress));

// gamepad nel menu: LB/RB cambiano scheda, croce o stick a sinistra/destra scorrono le piste, A conferma, B torna indietro, Y aiuto
const padPrev = {}; let padFresh = true;
function menuPad() {
  let gp = null;
  try { gp = (navigator.getGamepads && navigator.getGamepads() || [])[0]; } catch (e) { return; }
  if (!gp) return;
  const bt = i => !!(gp.buttons[i] && gp.buttons[i].pressed), ax = gp.axes[0] || 0;
  const now = { a: bt(0), b: bt(1), y: bt(3), lb: bt(4), rb: bt(5), l: bt(14) || ax < -0.55, r: bt(15) || ax > 0.55 };
  if (!padFresh) {                                   // solo sul fronte di salita: un tasto tenuto premuto conta una volta
    const hit = k => now[k] && !padPrev[k];
    if (modalOpen()) { if (hit('b')) closeModal(); else if (hit('a') && !$('prerace').classList.contains('hidden')) $('prRace').click(); Object.assign(padPrev, now); padFresh = false; return; }
    if (hit('a')) menuSelect();
    if (hit('b')) menuBack();
    if (hit('y')) toast(tr('controls'));
    if (hit('lb')) stepTab(-1);
    if (hit('rb')) stepTab(1);
    if (hit('l')) stepCards(-1);
    if (hit('r')) stepCards(1);
  }
  Object.assign(padPrev, now); padFresh = false;
}

function toMenu() {
  Q.S = null; Q.busy = false; show('qual', false);
  show('menu', true); show('results', false); show('pause', false); show('mapBtn', false); show('btnSettings', true);
  G.mode = null; syncCtx();                                          // il tipo di sessione (campionato / prova / giro libero) vale solo dal via ai risultati
  if (!CUR || CUR.id !== selectedId) loadTrack(selectedId);
  G.state = 'menu'; G.autopilot = true; G.suOn = false; G.su = null; G.wx = null; if (window.Radio) Radio.stop(); applyRaceLen(); resetRace(true);
  G.cars.forEach(c => { c.crossings = 1; });
  padFresh = true;
  updateCardBests(); updateTouchUI(); Snd.silence();
  setTab(TAB);
}

// 5 giri: prima del via serve la conferma del giocatore (usura gomme disattivata). In tutte le altre durate si parte subito.
function startRace(id) {
  applyNums();
  if (id) selectedId = id;
  if (window.Garage && !G.setupOff) { Garage.openPre(); return; }          // prima la pre-gara: senza setup confermato non si parte
  launchRace();
}
function launchRace() {
  if (G.lenMode === 0 && !G.lapsOverride && !G.skipWarn5) { askConfirm(tr('warn5T'), tr('warn5X'), tr('warn5Ok'), () => doStartRace()); return; }
  doStartRace();
}
function doStartRace(id) {
  if (id) selectedId = id;
  if (G.mode == null) G.mode = 'champ';
  if (!CUR || CUR.id !== selectedId) loadTrack(selectedId);
  applyRaceLen();
  Snd.init(); Snd.resume(); if (window.Radio) Radio.prepare();     // sblocca la voce del team e carica la clip radio dentro il gesto dell'utente
  if (window.Home3D) Home3D.hide();
  show('menu', false); show('results', false); show('pause', false); show('mapBtn', true); show('btnSettings', false);
  G.autopilot = false;
  applySetup();
  qBegin();                                                          // qualifica con giro lanciato → griglia dai tempi → startGrid()
}
/* ---- tre modi di partire ----
   • startChamp(): il round in programma del campionato, con la scuderia della stagione (G.mode = 'champ': i risultati vanno nelle classifiche)
   • startPractice(): gara di prova su un circuito a scelta con la scuderia di PROVA LIBERA (G.mode = 'practice': nessuna conseguenza sul campionato)
   • startFreeLap(): giro libero, da soli in pista, senza qualifiche né partenza né limite di giri (G.mode = 'lap') */
function startChamp() {
  if (!hasSeason()) { setTab('champ'); return; }
  const n = Champ.next();
  if (n == null) { toast(L2('Stagione conclusa: inizia una nuova stagione', 'Season over: start a new season')); return; }
  G.mode = 'champ'; MCTX = 'champ'; G.playerTeam = Champ.teamIdx(); startRace(n);
}
function startPractice(id) {
  G.mode = 'practice'; MCTX = 'free'; G.playerTeam = FREE.team;
  if (id) { FREE.track = id; saveFree(); }
  startRace(FREE.track);
}
function freeGo(skipAsk) {
  const go = () => (FREE.kind === 'lap' ? startFreeLap() : startPractice());
  if (skipAsk) { go(); return; }
  const ti = FREE.team, t = TEAMS[ti], keep = FREE.nums[t.key] || null;
  askNumber(ti, {
    title: L2('Il tuo numero', 'Your number'), ok: FREE.kind === 'lap' ? L2('In pista', 'Go') : L2('Via', 'Go'), def: keep ? keep.p : t.num0, keep,
    text: fill(L2('Prova libera con la {name}. Scegli il tuo numero, da 0 a 99, non di un\'altra scuderia.', 'Free practice with the {name}. Pick your number, 0–99, not used by another team.'), { name: t.name })
  }, r => { FREE.nums[t.key] = r; saveFree(); go(); });
}
function startFreeLap(id) {
  G.mode = 'lap'; MCTX = 'free'; G.playerTeam = FREE.team;
  if (id) { FREE.track = id; saveFree(); }
  selectedId = FREE.track;
  if (!CUR || CUR.id !== selectedId) loadTrack(selectedId);
  applyRaceLen();
  Snd.init(); Snd.resume();
  if (window.Home3D) Home3D.hide();
  show('menu', false); show('results', false); show('pause', false); show('qual', false); show('mapBtn', true); show('btnSettings', false);
  G.autopilot = false;
  applySetup();                                                      // setup salvato per il circuito (o il consigliato): nel giro libero non si passa dalla pre-gara
  Q.S = null; Q.busy = false; G.raceId = null; G.champRes = null; G.grid = null; G.qai = null; G.qRes = null; G.qPos = 0;
  resetRace(false);                                                  // in pista c'è solo la tua auto (vedi resetRace)
  G.state = 'racing'; G.countdown = 0; G.lights = 0; G.newBest = false;
  G.cars.forEach(c => locate(c, true));
  cam.x = G.player.x; cam.y = G.player.y; cam.zoom = 0;
  updateTouchUI();
}
// "Rigioca" dopo i risultati: stessa modalità di prima (nel campionato è il round successivo, se quello appena corso è già valso)
function again() {
  if (G.mode === 'lap') startFreeLap(); else if (G.mode === 'practice') startPractice(); else startChamp();
}
function endButtons() {
  const champ = G.mode == null || G.mode === 'champ', over = champ && Champ.complete();
  const lbl = champ && Champ.hasSeason() && G.champRes && !over ? L2('Prossima gara', 'Next race') : tr('again');
  ['btnAgain', 'btnGoAgain'].forEach(id => { const b = $(id); b.textContent = lbl; b.classList.toggle('hidden', over); });
  ['btnStand', 'btnGoStand'].forEach(id => $(id).classList.toggle('hidden', !champ));
}
function startGrid() {
  show('qual', false); Q.S = null; Q.busy = false; G.raceId = Date.now() + '-' + (++raceSeq); G.champRes = null;
  resetRace(false); G.qai = null;
  G.state = 'countdown'; G.countdown = 0; G.lights = 0; G.goDelay = 0.5 + Math.random() * 0.9; G.newBest = false;
  G.cars.forEach(c => locate(c, true));
  cam.x = G.player.x; cam.y = G.player.y; cam.zoom = 0;
  show('menu', false); show('mapBtn', true); show('btnSettings', false);
  updateTouchUI();
  if (G.grid && window.Comms) qGridRadio();
}

function raceClassify() {
  // regola delle due mescole: chi non ha usato due mescole diverse (gara asciutta da 5+ giri) riceve una penalità sul tempo
  for (const c of G.cars) { c.pen = (window.Tyres && ruleOn() && c.used && !usedTwo(c)) ? Tyres.cfg.rules.penaltyS : 0; c.penR = c.penDue || 0; c.totalTime = c.finished ? c.finishTime + c.pen + c.penR : null; }
  return G.cars.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.totalTime - b.totalTime;
    if (a.finished) return -1; if (b.finished) return 1;
    if (!!a.retired !== !!b.retired) return a.retired ? 1 : -1;
    return progress(b) - progress(a);
  });
}
/* ---- campionato (champ.js): ogni gara conclusa o interrotta dal ritiro del giocatore è un round ---- */
const champKind = () => G.lapsOverride ? (G.laps <= 5 ? 'sprint' : 'gp') : (G.lenMode === 0 ? 'sprint' : 'gp');
function champEnd(list) {
  if (!window.Champ || G.autopilot || G.mode !== 'champ' || !G.raceId || !list.length) return null;     // solo il campionato scrive nelle classifiche
  const lead = list[0], done = lead.finished ? G.laps : clamp(progress(lead) / TR.N, 0, G.laps);
  return Champ.record({ uid: G.raceId, id: CUR.id, kind: champKind(), laps: G.laps, done, diff: G.diff, grid: G.grid || null, me: G.playerTeam, pole: G.grid ? G.grid[0] : null,
    order: list.map(c => ({ t: c.i, you: !!c.human, retired: !!c.retired })) });
}
function showResults() {
  const list = raceClassify();
  G.results = list;
  G.champRes = champEnd(list);
  const pos = list.indexOf(G.player) + 1;
  let h = '<table class="res">';
  list.forEach((c, k) => {
    const lead = list[0];
    let t;
    if (c.finished) t = k === 0 ? fmtTime(c.totalTime) : '+' + (c.totalTime - lead.totalTime).toFixed(3);
    if (c.retired) t = '<small class="pen">' + L2('RITIRATO', 'DNF') + '</small>';
    else if (c.finished && (c.pen || c.penR)) t += (c.pen ? ' <small class="pen">+' + c.pen + 's ' + tr('penTyres') + '</small>' : '') + (c.penR ? ' <small class="pen">+' + c.penR + 's ' + L2('penalità', 'penalty') + '</small>' : '');
    else if (c.stops) t = (t == null ? tr('racing') : t) + ' <small class="pen">' + c.stops + ' ' + (c.stops === 1 ? tr('stopLbl') : tr('stopsLbl')) + '</small>';
    else t = tr('racing');
    h += '<tr class="' + (c.human ? 'me' : '') + '"><td>' + (k + 1) + '</td><td><span class="sw" style="background:' + c.color + '"></span><b class="num">' + c.num + '</b> ' + c.name + (c.human ? ' <i class="you">' + tr('you') + '</i>' : '') + '</td><td>' + (c.bestLap ? fmtTime(c.bestLap) : '') + '</td><td>' + t + '</td></tr>';
  });
  h += '</table>';
  $('resBody').innerHTML = h;
  champBox($('resChamp'), G.champRes);
  $('resNote').innerHTML = (pos === 1 ? '<i class="medal m1"></i>' + tr('win') : pos === 2 ? '<i class="medal m2"></i>' + tr('podium') : pos === 3 ? '<i class="medal m3"></i>' + tr('podium') : '') + (G.newBest ? '<br><i class="medal st"></i>' + tr('newbest') : '') + '<br>' + tr('bestlap') + ': <b>' + fmtTime(G.best) + '</b>';
  endButtons();
  show('results', true); show('mapBtn', false);
  G.state = 'results'; updateTouchUI(); Snd.silence(); if (window.Radio) Radio.stop();
}

/* ============================== QUALIFICHE =====================================
   Sessione di qualifica con giro lanciato. Ogni scuderia fa un giro cronometrato: i tempi decidono la griglia (nessuna posizione fissa).
   • IA: ogni auto gira DA SOLA sulla pista con la fisica vera della gara (stepCar, gomme, sistemi vettura, limiti di pista): il tempo
     dipende da vettura, mescola, pilota, carburante leggero e condizioni della pista, non da una formula inventata. Le qualità del
     pilota (skill, curva, frenata) estratte qui restano le stesse in gara: chi è veloce in qualifica lo è anche la domenica.
   • Giocatore: sceglie la mescola e guida un giro lanciato (rincorsa sul rettilineo, cronometro dal traguardo). Fuori dai limiti
     di pista il tempo viene cancellato. Tentativi: 1 (gara breve), 2 (metà gara), 3 (gara completa); ogni tentativo parte con
     gomme nuove e vale il migliore. «Guida l'ingegnere» fa fare il giro all'IA con il livello della difficoltà scelta.
   • Il giro più veloce (pole provvisoria) è il riferimento: distacco in tempo reale su 32 settori, radio a ⅓ e ⅔ di giro. */
const Q = { S: null, busy: false, fast: false };
let raceSeq = 0;
const QSEC = 32;
const qAtt = () => G.lapsOverride ? (G.laps <= 5 ? 1 : G.laps <= 10 ? 2 : 3) : ([1, 2, 3][G.lenMode] || 2);
const qn = (v, d) => { const s = v.toFixed(d); return LANG === 'it' ? s.replace('.', ',') : s; };
const qSpoken = t => { const m = Math.floor(t / 60), s = t - m * 60; return LANG === 'it' ? (m + (m === 1 ? ' minuto e ' : ' minuti e ') + qn(s, 2) + ' secondi') : (m + (m === 1 ? ' minute ' : ' minutes ') + qn(s, 2) + ' seconds'); };
const SPOKQ = { 'ASTON M.': 'Aston Martin', 'RB RACING': 'RB Racing', 'RED BULL': 'Red Bull' };
const qNm = ti => { const t = (ENTRIES[ti] && ENTRIES[ti].short) || ''; return SPOKQ[t] || t.toLowerCase().replace(/(^|\s)\S/g, m => m.toUpperCase()); };

// punto di partenza del giro lanciato: sul rettilineo prima del traguardo, con una rincorsa che dipende dalla pista
function qSpawn() {
  const { N, KAPm } = TR; let k = 1;
  while (k < 90 && Math.abs(KAPm[(N - k) % N]) < 5e-4) k++;
  const run = clamp(k - 3, 22, 64);
  return { idx: (N - run) % N, run };
}
// vettura da qualifica: gomme nuove già in temperatura (giro di uscita), carburante per un giro, batteria carica, mappa motore massima
function qCar(ti, cmp, ai) {
  const T = window.Tyres, sp = qSpawn(), { C, ANG } = TR, S = Q.S;
  const c = newCar(ti, 0), i0 = sp.idx, a = ANG[i0];
  c.idx = c.prevIdx = i0; c.x = C[i0].x; c.y = C[i0].y; c.a = a; c.lat = 0; c.d = 0; c.crossings = 0; c.tCross = [0];
  const v0 = VMAX * 0.42;
  c.vx = Math.cos(a) * v0; c.vy = Math.sin(a) * v0; c.speed = v0;
  c.human = ti === G.playerTeam; c.ai = null; c.vmax = VMAX * c.vStat;
  if (ai) { c.ai = Object.assign({ lane: 0, look: 0, aBrake: 800 }, ai); c.vmax = VMAX * c.vStat * (c.human ? 0.97 : diffCfg[G.diff].pace); }
  fitStart(c, cmp);
  const w = T.window(cmp); c.ty = T.make(cmp, w[0] + 0.45 * (w[1] - w[0]), ti + 1 + (S ? S.used * 7 : 0));
  c.plan = { wearLimit: 99, ruleFrac: 9, strat: 0.5 };
  if (window.Sys) { Sys.init(c, { laps: 1, km: CUR.km, len: TR.len, id: CUR.id }); c.sy.mode = 'push'; c.sy.bat = Math.max(c.sy.bat, 0.95); }
  c.qTl = new Array(QSEC + 1).fill(null); c.qs = -1; c.qOff = 0; c.lapBad = false; c.qLap = null; c.qSec = 0;
  locate(c, true); refreshGrip(c);
  return c;
}
// giro da solo con la fisica vera (stessa update() della gara). Restituisce { t, bad, tl } oppure null se non chiude il giro
function qSolo(c, cap) {
  const sv = { cars: G.cars, pl: G.player, st: G.state, rt: G.raceT, ban: G.banner };
  G.cars = [c]; G.player = c; G.state = 'quali'; G.raceT = 0; Q.fast = true;
  const max = Math.round(cap / STEP); let n = 0;
  while (!c.finished && n++ < max) update(STEP);
  Q.fast = false; G.cars = sv.cars; G.player = sv.pl; G.state = sv.st; G.raceT = sv.rt; G.banner = sv.ban;
  G.particles.length = 0; G.debris.length = 0; G.shake = 0; G.rumble = 0;
  return c.qLap || null;
}
// qualità del pilota IA (le stesse della gara) e giro cronometrato; un giro cancellato si ripete (max 3 prove)
function qRival(ti, R) {
  const S = Q.S, dc = diffCfg[G.diff];
  const p = S.ai[ti] || (S.ai[ti] = { skill: aiSkill(dc, R) * dc.v, laneBase: (R() - 0.5) * LM() * 1.1, aLat: 780 + R() * 90, aBrake: 800 });
  const cmp = R() < 0.88 ? 'S' : 'M';
  let best = null;
  for (let k = 0; k < 3 && !(best && !best.bad); k++) {
    const form = 1 + (R() - 0.5) * 0.02 - (R() < 0.06 ? 0.012 : 0);        // forma del giorno e piccolo errore occasionale
    const c = qCar(ti, cmp, { skill: p.skill * form, laneBase: p.laneBase * 0.5, aLat: p.aLat * (1 + (form - 1) * 1.6), aBrake: p.aBrake });
    const r = qSolo(c, TR.len / 190);
    if (r && (!best || (best.bad && !r.bad))) best = r;
  }
  qRecord(ti, cmp, best);
}
function qRecord(ti, cmp, r) {
  const S = Q.S, o = S.times[ti] || (S.times[ti] = { i: ti, t: null, tl: null, cmp, n: 0 });
  o.n++;
  if (r && !r.bad && (o.t == null || r.t < o.t)) { o.t = r.t; o.tl = r.tl; o.cmp = cmp; }
  S.last = { ti, t: r && !r.bad ? r.t : null, bad: !r || !!r.bad };
  qUpdateRef();
}
function qRows(S) {            // classifica della qualifica: tempi crescenti, senza tempo in fondo
  S = S || Q.S;
  const rows = ENTRIES.map(t => { const o = S.times[t.i]; return { i: t.i, t: o && o.t != null ? o.t : null, cmp: o ? o.cmp : null, n: o ? o.n : 0 }; });
  rows.sort((a, b) => (a.t == null) - (b.t == null) || (a.t - b.t) || (a.i - b.i));
  return rows;
}
function qUpdateRef() { const S = Q.S, r = qRows(S)[0]; S.ref = r && r.t != null ? S.times[r.i] : null; }
const qPos = (S, ti) => qRows(S).findIndex(r => r.i === ti) + 1;
// distacco in tempo reale dal giro di riferimento (interpolato tra i 32 settori); negativo = più veloce
function qDelta(c) {
  const S = Q.S, ref = S && S.ref; if (!ref || !ref.tl || !c || c.crossings !== 1 || c.finished) return null;
  const pos = c.idx * QSEC / TR.N, s = Math.min(QSEC - 1, pos | 0), f = pos - s, a = ref.tl[s], b = ref.tl[s + 1];
  if (a == null || b == null) return null;
  return (G.raceT - c.tCross[1]) - (a + (b - a) * f);
}
// ogni passo fisico in qualifica: tempi di settore e limiti di pista (quattro ruote fuori = tempo cancellato)
function qTrack(c, dt) {
  if (c.crossings === 1 && !c.finished) {
    const s = Math.min(QSEC - 1, (c.idx * QSEC / TR.N) | 0);
    if (s !== c.qs) { c.qs = s; c.qTl[s] = s === 0 ? 0 : G.raceT - c.tCross[1]; }
  }
  if (c.crossings >= 1 && !c.finished && c.surf >= 2 && (c.speed || 0) > 140) {
    c.qOff += dt;
    if (c.qOff > 0.22 && !c.lapBad) { c.lapBad = true; if (c.human && !c.ai && Q.S && !Q.fast) { Comms.push('qBad', null, { force: true, urgent: true }); } }
  } else c.qOff = Math.max(0, c.qOff - dt * 2);
}
function qCross(c, dir) {
  if (dir < 0) { c.crossings = Math.max(0, c.crossings - 1); return; }
  c.crossings++;
  c.tCross[c.crossings] = G.raceT;
  if (c.crossings === 2 && !Q.hold2) {                                 // (hold2: solo per le tarature di test)
    const lt = G.raceT - c.tCross[1], tl = c.qTl.slice(); tl[QSEC] = lt;
    c.qLap = { t: lt, bad: !!c.lapBad, tl };
    c.finished = true; c.finishTime = G.raceT;
    if (c.human && !c.ai && Q.S && !Q.fast) qHumanDone(c);
  }
}
function qTick(dt) {
  const S = Q.S; if (!S || Q.fast) return;
  const c = S.car;
  if (S.phase === 'run' && c && c.crossings === 1 && !c.finished) {          // radio a ⅓ e ⅔ di giro: distacco dal riferimento
    const k = S.secSaid, pos = c.idx * QSEC / TR.N;
    for (let n = 0; n < 2; n++) if (!k[n] && pos >= (n + 1) * QSEC / 3 - 0.5 && pos < (n + 1) * QSEC / 3 + 3) {
      k[n] = true;
      const d = qDelta(c); if (d == null || c.lapBad) continue;
      const own = S.times[G.playerTeam] && S.times[G.playerTeam].t != null && S.ref === S.times[G.playerTeam];
      Comms.push(d < 0 ? 'qSecUp' : 'qSecDn', { n: n + 1, d: (d < 0 ? '−' : '+') + qn(Math.abs(d), 2), w: qn(Math.abs(d), 2), rf: own ? L2('sul tuo migliore', 'on your best') : L2('sulla pole', 'on pole') }, { force: true });
    }
  }
  if (S.phase === 'done') { S.doneT += dt; if (S.doneT > 2.6) { S.phase = 'brief'; qShow(); } }
  if (S.phase === 'run' && c && G.raceT > TR.len / 140 + 10) { Comms.push('qBad', null, { force: true }); qAbort(); }          // auto ferma o fuori strada: tentativo chiuso
}
function qHumanDone(c) {
  const S = Q.S, r = c.qLap;
  qRecord(G.playerTeam, S.cmp, r);
  S.phase = 'done'; S.doneT = 0; qSay(r);
}
function qSay(r) {            // radio dopo il giro: tempo e posizione provvisoria
  const S = Q.S, ti = G.playerTeam, o = S.times[ti];
  if (!r || r.bad) { if (!o || o.t == null) Comms.push('qNone', null, { force: true }); return; }
  const rows = qRows(S), p = qPos(S, ti), t = r.t;
  if (o.t < r.t - 1e-6) { Comms.push('qLap', { t: fmtTime(t), ts: qSpoken(t), p, g: qn(t - rows[0].t, 3) }, { force: true }); return; }   // giro valido ma più lento del tuo migliore
  if (p === 1 && rows[1] && rows[1].t != null) Comms.push('qPole', { t: fmtTime(t), ts: qSpoken(t), g: qn(rows[1].t - t, 3), rn: qNm(rows[1].i) }, { force: true });
  else Comms.push('qLap', { t: fmtTime(t), ts: qSpoken(t), p, g: qn(t - rows[0].t, 3) }, { force: true });
}

/* ---- sessione: avvio, tentativi, griglia ---- */
function qBegin() {
  applyNums();
  const S = Q.S = { att: qAtt(), used: 0, cmp: store('qCmp') === 'M' || store('qCmp') === 'H' ? store('qCmp') : 'S', phase: 'calc', times: {}, ai: {}, ref: null, last: null, car: null, secSaid: [false, false], doneT: 0, prog: 0, tot: 0 };
  G.qai = S.ai; G.grid = null; G.cars = []; G.state = 'quali'; Q.busy = true;
  rcNew(true); G.incident = null; qPreview();
  Comms.reset(); show('mapBtn', false); show('btnSettings', false); show('menu', false); show('results', false);
  const R = mulberry((Date.now() ^ 0x5bd1) & 0xffff);
  const todo = ENTRIES.map(t => t.i).filter(i => i !== G.playerTeam || G.qSkip);
  S.tot = todo.length;
  const finish = () => {
    if (G.qSkip) { G.qSkip = false; qEnd(); return; }
    S.phase = 'brief'; Q.busy = false; qPreview(); qShow();
  };
  if (G.qSkip) {                       // test / avvio rapido: tutte le vetture (anche la tua) girano con l'IA, senza interfaccia
    const dc = diffCfg[G.diff];
    for (const ti of todo) {
      if (ti === G.playerTeam) { const c = qCar(ti, 'S', { skill: 0.95 * dc.v, laneBase: 0, aLat: 830, aBrake: 800 }); qRecord(ti, 'S', qSolo(c, TR.len / 190)); }
      else qRival(ti, R);
    }
    S.used = 1; finish(); return;
  }
  qShow();                              // schermata "calcolo" mentre le altre scuderie fanno il loro giro
  let k = 0;
  const step = () => {
    if (Q.S !== S) return;              // sessione annullata (menu)
    if (k < todo.length) { qRival(todo[k++], R); S.prog = k; qShow(); setTimeout(step, 0); } else finish();
  };
  setTimeout(step, 30);
}
function qPreview() {          // l'auto del giocatore ferma sul rettilineo, dietro al traguardo
  const S = Q.S, c = qCar(G.playerTeam, S.cmp, null);
  c.vx = c.vy = 0; c.speed = 0;
  G.cars = [c]; G.player = c; G.raceT = 0; G.banner = null; G.particles.length = 0; G.cine = null; G.incident = null;
  cam.x = c.x; cam.y = c.y; cam.zoom = baseZoom(); cam.rot = 0; S.car = c;
}
function qGo(auto) {
  const S = Q.S; if (!S || S.phase !== 'brief' || S.used >= S.att) return;
  S.used++; Snd.init(); Snd.resume(); show('qual', false);
  if (auto) {
    const dc = diffCfg[G.diff], c = qCar(G.playerTeam, S.cmp, { skill: 0.95 * dc.v, laneBase: 0, aLat: 830, aBrake: 800 });
    const r = qSolo(c, TR.len / 190); qRecord(G.playerTeam, S.cmp, r); qSay(r);
    qPreview(); qShow(); return;
  }
  const c = qCar(G.playerTeam, S.cmp, null);
  G.cars = [c]; G.player = c; G.raceT = 0; G.banner = null; G.particles.length = 0; G.state = 'quali';
  S.car = c; S.phase = 'run'; S.secSaid = [false, false]; S.doneT = 0;
  cam.x = c.x; cam.y = c.y; cam.zoom = baseZoom(); cam.rot = 0;
  Comms.reset(); Comms.push('qGo', { cmp: cmpName(S.cmp) }, { force: true });
  show('mapBtn', true); updateTouchUI();
}
function qAbort() {            // giro abbandonato (menu pausa → Riprova): conta come tentativo senza tempo
  const S = Q.S; if (!S || S.phase !== 'run') return;
  qRecord(G.playerTeam, S.cmp, null); S.phase = 'brief'; Comms.reset(); qPreview(); qShow();
}
function qOrder() { return qRows(Q.S).map(r => r.i); }
function qEnd() {              // fine qualifiche: griglia dai tempi e via alla gara
  const S = Q.S; if (!S) return;
  G.qRes = qRows(S).map(r => ({ i: r.i, t: r.t, cmp: r.cmp })); G.grid = qOrder(); G.qPos = G.grid.indexOf(G.playerTeam) + 1;
  Q.busy = false; show('qual', false);
  startGrid();
}

/* ---- schermata della sessione (DOM) ---- */
const qCmpHint = (cmp, S) => {            // stima del ritardo rispetto alla morbida con lo stesso modello usato dalla strategia (kLap 0,60 · esp. 1,15)
  const ref = S.ref ? S.ref.t : TR.len / 470, g = k => 1 - Tyres.baseGrip(k), d = ref * 0.60 * (Math.pow(g(cmp), 1.15) - Math.pow(g('S'), 1.15));
  return d < 0.03 ? L2('più veloce', 'fastest') : '~ +' + qn(d, 1) + ' s';
};
function qShow() {
  $('btnQAbort').textContent = L2('Annulla il giro', 'Abort lap');
  const S = Q.S; if (!S) return;
  const el = $('qual'); el.classList.remove('hidden');
  const rows = qRows(S), me = G.playerTeam, myPos = rows.findIndex(r => r.i === me) + 1, my = S.times[me];
  $('qTitle').textContent = L2('QUALIFICHE', 'QUALIFYING');
  $('qSub').textContent = (CUR && CUR.gp ? CUR.gp + ' · ' : '') + S.att + ' ' + (S.att === 1 ? L2('tentativo', 'attempt') : L2('tentativi', 'attempts')) + ' · ' + L2('giro lanciato', 'flying lap');
  const calc = S.phase === 'calc';
  el.classList.toggle('calc', calc);
  // tabella tempi
  const ref = rows[0] && rows[0].t != null ? rows[0].t : null;
  let h = '<table class="res qt">';
  rows.forEach((r, k) => {
    const T = ENTRIES[r.i], cm = r.cmp && Tyres.cfg.compounds[r.cmp];
    const gap = r.t == null ? '' : k === 0 ? '' : '+' + qn(r.t - ref, 3);
    const pending = r.t == null && calc && r.i !== me;
    h += '<tr class="' + (r.i === me ? 'me' : '') + '"><td>' + (k + 1) + '</td><td><span class="sw" style="background:' + T.body + '"></span><b class="num">' + T.num + '</b> ' + T.short + (r.i === me ? ' <i class="you">' + tr('you') + '</i>' : '') + '</td><td>' + (r.t != null ? fmtTime(r.t) : pending ? '…' : '—') + '</td><td>' + gap + '</td><td>' + (cm ? '<i class="dot s" style="background:' + cm.color + ';color:' + cm.text + '">' + r.cmp + '</i>' : '') + '</td></tr>';
  });
  $('qTower').innerHTML = h + '</table>';
  if (calc) {
    $('qCmpLbl').textContent = ''; $('qCmps').innerHTML = '';
    $('qInfo').textContent = L2('Gli altri piloti stanno facendo il giro lanciato… ', 'The other drivers are on their flying laps… ') + S.prog + '/' + S.tot;
    ['qGo', 'qAuto', 'qRace'].forEach(id => show(id, false)); show('qExit', true);
    return;
  }
  // scelta mescola
  $('qCmpLbl').textContent = L2('Mescola per il giro lanciato', 'Tyre for the flying lap');
  let b = '';
  for (const k of Tyres.cfg.order) { const c = Tyres.cfg.compounds[k]; b += '<button type="button" data-c="' + k + '" class="' + (k === S.cmp ? 'on' : '') + '"><i class="dot" style="background:' + c.color + ';color:' + c.text + '">' + k + '</i><b>' + (LANG === 'it' ? c.nameIt : c.name) + '</b><small>' + qCmpHint(k, S) + '</small></button>'; }
  $('qCmps').innerHTML = b;
  const left = S.att - S.used;
  let info = L2('Tentativi rimasti: ', 'Attempts left: ') + '<b>' + left + '/' + S.att + '</b>';
  if (S.last) info += '<br>' + (S.last.ti === me ? (S.last.bad ? '<span class="bad">' + L2('Ultimo giro: tempo cancellato', 'Last lap: deleted') + '</span>' : L2('Ultimo giro: ', 'Last lap: ') + '<b>' + fmtTime(S.last.t) + '</b>') : '');
  if (my && my.t != null) info += '<br>' + L2('Miglior tempo: ', 'Best: ') + '<b>' + fmtTime(my.t) + '</b> · P' + myPos;
  else if (S.used) info += '<br><span class="bad">' + L2('Nessun tempo valido', 'No valid time') + '</span>';
  $('qInfo').innerHTML = info;
  $('qGo').textContent = left > 0 ? L2('GIRO LANCIATO', 'FLYING LAP') : L2('TENTATIVI FINITI', 'NO ATTEMPTS LEFT');
  $('qGo').disabled = left <= 0; $('qAuto').disabled = left <= 0;
  $('qAuto').textContent = L2('Guida l\'ingegnere (auto)', 'Let the engineer drive (auto)');
  $('qRace').textContent = L2('VAI ALLA GARA · parti ', 'GO TO THE RACE · start ') + (my && my.t != null ? 'P' + myPos : L2('ultimo', 'last'));
  $('qRace').disabled = S.used < 1;
  $('qExit').textContent = L2('Esci', 'Exit');
  ['qGo', 'qAuto', 'qRace', 'qExit'].forEach(id => show(id, true));
}
$('qCmps').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !Q.S || Q.S.phase !== 'brief') return; Q.S.cmp = b.dataset.c; store('qCmp', b.dataset.c); qPreview(); qShow(); });
$('qGo').addEventListener('click', () => qGo(false));
$('qAuto').addEventListener('click', () => qGo(true));
$('qRace').addEventListener('click', () => { if (Q.S && Q.S.used >= 1) qEnd(); });
$('qExit').addEventListener('click', () => { Q.S = null; Q.busy = false; show('qual', false); toMenu(); });

/* ---- HUD in qualifica (canvas) ---- */
function drawQualiHUD(u) {
  const S = Q.S, P = G.player; if (!S || !P) return;
  const safeT = 6, lx = 12 * u, ul = u * KL;
  const live = S.phase === 'run' || S.phase === 'done';
  if (!live) return;
  measurePads();
  const L = hudLayout(u, P), oy = L.oy;
  const fin = P.finished && P.qLap;
  const cur = P.crossings >= 1 ? (fin ? P.qLap.t : G.raceT - P.tCross[1]) : 0;
  monoText(P.crossings >= 1 ? fmtTime(Math.max(0, cur)) : '-:--.---', lx, safeT * u + 14 * ul, 25 * ul, P.lapBad ? '#ff7b7b' : '#ffd23f', 'left');
  outText(L2('QUALI ', 'QUALI ') + S.used + '/' + S.att + ' · ' + cmpName(S.cmp).toUpperCase(), lx, safeT * u + 30 * ul, 8.5 * ul, '#fff', 'left');
  const chip = (txt, bg, fg, y) => {
    const w = 150 * ul, x = lx, h = 24 * ul;
    ctx.fillStyle = bg; rrect(x, y, w, h, 8 * ul); ctx.fill();
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 ' + 12 * ul + 'px "Formula1 Display", sans-serif'; ctx.fillText(txt, x + w / 2, y + h / 2 + 1, w - 10 * u);
  };
  const yy = oy - 4 * u + 2 * ul;
  if (P.lapBad) chip(L2('TEMPO CANCELLATO', 'LAP DELETED'), '#e03a3a', '#fff', yy);
  else if (!fin) {
    const d = qDelta(P);
    if (d != null) chip((d < 0 ? '−' : '+') + qn(Math.abs(d), 3), d < 0 ? '#1fae5c' : '#d93d3d', '#fff', yy);
  } else {
    const p = qPos(S, G.playerTeam), rows = qRows(S), t = P.qLap.t;
    chip(P.qLap.bad ? L2('NESSUN TEMPO', 'NO TIME') : 'P' + p + (p === 1 ? '' : ' · +' + qn(t - rows[0].t, 3)), P.qLap.bad ? '#e03a3a' : p === 1 ? '#1fae5c' : '#2d6df0', '#fff', yy);
  }
  // classifica provvisoria a sinistra: primi cinque + giocatore
  const rows = qRows(S), me = G.playerTeam, show5 = rows.slice(0, 5);
  const myK = rows.findIndex(r => r.i === me);
  if (myK >= 5) show5.push(rows[myK]);
  const rowH = 17 * ul, tx = 8 * u, ty = oy - 4 * u + 31 * ul, tw = 172 * ul, ref = rows[0].t;
  ctx.font = '700 ' + 9.5 * ul + 'px "Formula1 Display", sans-serif';
  show5.forEach(r => {
    const T = ENTRIES[r.i], k = rows.indexOf(r), y = ty + show5.indexOf(r) * rowH;
    ctx.fillStyle = r.i === me ? 'rgba(25,150,175,0.82)' : 'rgba(8,14,20,0.58)'; ctx.fillRect(tx, y, tw, rowH - 2);
    ctx.fillStyle = T.body; ctx.fillRect(tx + 19 * ul, y + 2, 4 * ul, rowH - 6);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(String(k + 1), tx + 4 * ul, y + rowH / 2 - 1);
    ctx.fillStyle = '#ffd23f'; ctx.fillText(String(T.num), tx + 29 * ul, y + rowH / 2 - 1);
    ctx.fillStyle = '#fff'; ctx.fillText(T.short, tx + 29 * ul + (T.num > 9 ? 16 : 9) * ul, y + rowH / 2 - 1, 52 * ul);
    ctx.textAlign = 'right'; ctx.fillStyle = '#d4e6ee'; ctx.fillText(r.t == null ? '—' : k === 0 ? fmtTime(r.t) : '+' + qn(r.t - ref, 3), tx + tw - 3 * ul, y + rowH / 2 - 1, 62 * ul);
  });
  drawSide(P, u, L);
  drawDash(P, u);
  let ys = Math.max(L.popY, topDomBottom());
  if (window.Comms) ys = Comms.draw(ctx, W, H, u, ys, L.popCx, L.popW, HB.maxY);
  easePush(L, ys);
}

/* ---- griglia di partenza dai tempi ---- */
function qGridRadio() {
  const g = G.grid, me = G.playerTeam, p = g.indexOf(me) + 1; if (!g.length || p < 1) return;
  if (p === 1) Comms.push('gridPole', null, { force: true });
  else Comms.push('gridPos', { p, rn: qNm(g[p - 2]), rb: g[p] != null ? qNm(g[p]) : L2('nessuno', 'nobody') }, { force: true });
}

/* ============================ CLASSIFICHE (UI) ============================
   Overlay con tre schede: PILOTI · COSTRUTTORI · GARE (griglia piazzamenti gara dopo gara). Dati e punti: champ.js. */
const ST = { tab: 'd' };
const stCode = n => String(n || '').replace(/^GP\s+/i, '').replace(/\s+GP\b.*$/i, '').replace(/[^A-Za-zÀ-ÿ]/g, '').slice(0, 3).toUpperCase() || '—';
function stSwatch(t) { const T = ENTRIES[t]; return '<span class="sw" style="background:' + (T ? T.body : '#666') + '"></span>'; }
function stShow(tab) {
  applyNums(true);
  if (!window.Champ) return;
  if (tab) ST.tab = tab;
  const pt = Champ.hasSeason() ? Champ.teamIdx() : G.playerTeam, S = Champ.standings(pt), Dt = Champ.data, el = $('standings');
  el.classList.remove('hidden');
  $('sTitle').textContent = L2('CAMPIONATO', 'CHAMPIONSHIP');
  $('sSub').textContent = L2('Stagione ', 'Season ') + Dt.season + ' · ' + S.rounds + (Champ.hasSeason() ? '/' + Champ.cal().length : '') + ' ' + (S.rounds === 1 ? L2('gara', 'race') : L2('gare', 'races'));
  const tabs = [['d', L2('PILOTI', 'DRIVERS')], ['t', L2('COSTRUTTORI', 'CONSTRUCTORS')], ['r', L2('GARE', 'RACES')]];
  $('sTabs').innerHTML = tabs.map(t => '<button type="button" data-v="' + t[0] + '" class="' + (t[0] === ST.tab ? 'on' : '') + '">' + t[1] + '</button>').join('');
  $('sNew').textContent = L2('Nuova stagione', 'New season');
  $('sClose').setAttribute('aria-label', L2('Chiudi', 'Close'));
  let h = '';
  const lead = ST.tab === 't' ? S.teams[0] : S.drivers[0];
  if (ST.tab === 'd' || ST.tab === 't') {
    h = '<table class="res st"><thead><tr><th>#</th><th>' + (ST.tab === 'd' ? L2('PILOTA', 'DRIVER') : L2('SCUDERIA', 'TEAM')) + '</th><th title="' + L2('Vittorie', 'Wins') + '">' + L2('V', 'W') + '</th><th title="' + L2('Podi', 'Podiums') + '">' + L2('P', 'P') + '</th><th>' + L2('GARE', 'RACES') + '</th><th>PT</th></tr></thead><tbody>';
    (ST.tab === 'd' ? S.drivers : S.teams).forEach((d, k) => {
      const T = ENTRIES[d.t], mine = ST.tab === 'd' ? d.you : d.t === pt;
      const name = ST.tab === 'd' ? (d.you ? L2('TU', 'YOU') + (T ? ' <small class="dim">' + T.short + '</small>' : '') : T.short) : T.name;
      const num = ST.tab === 'd' ? (T ? '<b class="num">' + T.num + '</b> ' : '') : '';
      const gap = k === 0 || lead.pts === d.pts ? '' : '<small class="dim"> −' + (lead.pts - d.pts) + '</small>';
      h += '<tr class="' + (mine ? 'me' : '') + '"><td>' + (k + 1) + '</td><td>' + stSwatch(d.t) + num + name + (ST.tab === 't' && mine ? ' <i class="you">' + tr('you') + '</i>' : '') + '</td><td>' + d.w + '</td><td>' + d.p + '</td><td>' + d.r + (d.dnf ? ' <small class="dim">(' + d.dnf + ' DNF)</small>' : '') + '</td><td><b>' + d.pts + '</b>' + gap + '</td></tr>';
    });
    h += '</tbody></table>';
    if (!S.rounds) h += '<p class="stnote">' + L2('Nessuna gara disputata: ogni gara conclusa assegna punti a piloti e costruttori e viene salvata.', 'No races yet: every finished race awards points to drivers and constructors and is saved.') + '</p>';
  } else {
    const rds = Dt.rounds;
    if (!rds.length) h = '<p class="stnote">' + L2('Nessuna gara disputata.', 'No races yet.') + '</p>';
    else {
      h = '<table class="res st grid"><thead><tr><th>#</th><th>' + L2('PILOTA', 'DRIVER') + '</th>';
      rds.forEach(r => { h += '<th title="' + r.tn + '">' + r.n + '<small>' + stCode(r.tn) + '</small></th>'; });
      h += '<th>PT</th></tr></thead><tbody>';
      S.drivers.filter(d => d.r > 0 || d.you).forEach((d, k) => {
        const T = ENTRIES[d.t];
        h += '<tr class="' + (d.you ? 'me' : '') + '"><td>' + (S.drivers.indexOf(d) + 1) + '</td><td>' + stSwatch(d.t) + (d.you ? L2('TU', 'YOU') : T.short) + '</td>';
        rds.forEach((r, ri) => {
          const x = d.per[ri];
          if (!x) { h += '<td></td>'; return; }
          const cls = x.dnf ? 'dnf' : x.p === 1 ? 'p1' : x.p === 2 ? 'p2' : x.p === 3 ? 'p3' : x.pts > 0 ? 'pt' : '';
          h += '<td class="cell ' + cls + '" title="' + (x.dnf ? 'DNF' : 'P' + x.p + ' · +' + x.pts) + (x.g ? ' · ' + L2('griglia ', 'grid ') + x.g : '') + '">' + (x.dnf ? 'R' : x.p) + '</td>';
        });
        h += '<td><b>' + d.pts + '</b></td></tr>';
      });
      h += '</tbody></table><div class="stlist">';
      rds.slice().reverse().forEach(r => {
        const win = r.res.find(x => x.p === 1 && !x.dnf), me = r.res.find(x => x.y), W = win && ENTRIES[win.t];
        h += '<div class="strow"><b>' + r.n + '</b><span>' + r.tn + ' <small class="dim">' + (r.kind === 'sprint' ? L2('breve', 'short') : 'GP') + ' · ' + r.laps + ' ' + L2('giri', 'laps') + (r.f < 0.999 ? ' · ' + Math.round(r.f * 100) + '%' : '') + '</small></span><span>' + L2('vince ', 'won by ') + (win ? (win.y ? L2('TU', 'YOU') : (W ? W.short : '?')) : '—') + '</span><span>' + (me ? (me.dnf ? 'DNF' : 'P' + me.p + ' · +' + me.pts) : '—') + '</span></div>';
      });
      h += '</div>';
    }
  }
  $('sBody').innerHTML = h;
  const me = $('sBody').querySelector('tr.me'); if (me && me.scrollIntoView) me.scrollIntoView({ block: 'nearest' });
}
function stClose() { show('standings', false); }
$('sTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) stShow(b.dataset.v); });
$('sClose').addEventListener('click', stClose);
$('sNew').addEventListener('click', () => askConfirm(L2('Nuova stagione', 'New season'), L2('La stagione attuale (classifiche di piloti e costruttori) verrà azzerata e dovrai scegliere di nuovo la scuderia.', 'The current season (drivers and constructors standings) will be reset and you will have to choose your team again.'), L2('Azzera', 'Reset'), () => { newSeason(); stClose(); }));
$('hStand').addEventListener('click', () => stShow());
$('btnStand').addEventListener('click', () => stShow());
$('btnGoStand').addEventListener('click', () => stShow());
// riepilogo del round: punti, posizione in classifica piloti e costruttori
function champBox(el, r) {
  if (!el) return;
  if (G.autopilot || !window.Champ || G.mode === 'lap') { el.innerHTML = ''; return; }
  if (G.mode === 'practice') { el.innerHTML = '<div class="champsum"><div class="cs-t">' + L2('PROVA LIBERA · GARA DI PROVA', 'FREE PRACTICE · PRACTICE RACE') + '</div><div class="cs-b dim">' + L2('Nessun punto: il campionato resta com\'è.', 'No points: the championship stays as it is.') + '</div></div>'; return; }
  if (!r) { el.innerHTML = '<div class="champsum"><div class="cs-b dim">' + L2('Campionato: gara non valida (meno di 2 giri), nessun punto.', 'Championship: invalid race (under 2 laps), no points.') + '</div></div>'; return; }
  const pt = Champ.hasSeason() ? Champ.teamIdx() : G.playerTeam, S = Champ.standings(pt), tk = S.teams.findIndex(t => t.t === pt) + 1, d = r.rankBefore ? r.rankBefore - r.rank : 0;
  const arrow = d > 0 ? ' <span class="up">▲' + d + '</span>' : d < 0 ? ' <span class="dn">▼' + (-d) + '</span>' : '';
  const part = r.round.f < 0.999 ? ' <span class="dim">(' + L2('gara interrotta · tabella ', 'race stopped · table ') + r.round.tbl + ')</span>' : '';
  el.innerHTML = '<div class="champsum"><div class="cs-t">' + L2('CAMPIONATO · ROUND ', 'CHAMPIONSHIP · ROUND ') + r.round.n + '</div><div class="cs-b"><b>' + (r.pts > 0 ? '+' + r.pts : '0') + '</b> pt' + part + '<br>' + L2('Piloti: ', 'Drivers: ') + '<b>' + r.rank + 'º</b> · ' + r.total + ' pt' + arrow + ' &nbsp;·&nbsp; ' + L2('Costruttori: ', 'Constructors: ') + '<b>' + tk + 'º</b></div></div>';
  champFinal(el, S);
}
function champFinal(el, S) {                                           // ultimo round: titolo mondiale o piazzamento finale
  if (!Champ.complete()) return;
  const me = S.drivers.findIndex(x => x.you) + 1;
  el.innerHTML += '<div class="champsum fin"><div class="cs-t">' + (me === 1 ? '<i class="medal m1"></i>' + L2('CAMPIONE DEL MONDO!', 'WORLD CHAMPION!') : L2('STAGIONE CONCLUSA', 'SEASON OVER')) + '</div><div class="cs-b">' + L2('Classifica finale piloti: ', 'Final drivers standing: ') + '<b>' + me + 'º</b></div></div>';
}
function champGameOver() {                                              // il giocatore si ritira: round registrato con 0 punti per lui (solo in campionato)
  const list = raceClassify(); G.champRes = champEnd(list);
  const el = $('goChamp'); if (el) champBox(el, G.champRes);
  endButtons();
}

/* ------------------------- particelle ---------------------------------- */
function sparks(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = 60 + Math.random() * 200;
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.25 + Math.random() * 0.25, max: 0.5, size: 1.6, col: '255,210,90', add: true });
  }
}
/* strisce di gomma sull'asfalto: ogni ruota che frena forte, si blocca o scivola in curva lascia un segno scuro. I segni restano per tutta la sessione
   (qualifica compresa) e si sommano dove passano molte auto, così la traiettoria ideale diventa via via più nera. Buffer circolare, disegno a gruppi. */
function skidReset() { SK.n = 0; SK.head = 0; }
function skidPush(ax, ay, bx, by, a) {
  const o = SK.head * 5, B = SK.buf; B[o] = ax; B[o + 1] = ay; B[o + 2] = bx; B[o + 3] = by; B[o + 4] = a;
  SK.head = (SK.head + 1) % SK.N; if (SK.n < SK.N) SK.n++;
}
function skidStep(c, dt) {
  if (Q.fast || G.state === 'menu' || c.pit || c.retired) { if (c.mk) c.mk = null; return; }
  const v = c.speed, inp = c.input || {};
  let a = 0, lockSide = 0;                                                       // intensità base per tutte e 4 le ruote, più i bloccaggi
  if (c.surf === 0 && v > 70) {
    if ((inp.brake || 0) > 0.8 && v > 170) a = 0.09 + 0.10 * clamp((v - 170) / 320, 0, 1);       // forte frenata da alta velocità
    if (c.slip > 55) a = Math.max(a, 0.09 + 0.26 * clamp((c.slip - 55) / 60, 0, 1));              // curva al limite / sbandata
    if (c.lockT > 0) lockSide = c.lockFront ? 1 : 2;                              // bloccaggio: coppia anteriore o posteriore, segno forte
  }
  if (a < 0.08 && !lockSide) { if (c.mk) c.mk = null; return; }
  const mk = c.mk || (c.mk = [null, null, null, null]);
  for (let i = 0; i < 4; i++) {
    const front = i < 2, aa = lockSide ? ((lockSide === 1) === front ? 0.62 : a) : a;
    if (aa < 0.08) { mk[i] = null; continue; }
    const w = wheelPos(c, i), l = mk[i];
    if (!l) { mk[i] = { x: w.x, y: w.y }; continue; }
    const dx = w.x - l.x, dy = w.y - l.y, d2 = dx * dx + dy * dy;
    if (d2 > 6400) { mk[i] = { x: w.x, y: w.y }; continue; }                      // salto (teletrasporto/rientro): niente linea lunga
    if (d2 >= 36) { skidPush(l.x, l.y, w.x, w.y, aa); l.x = w.x; l.y = w.y; }
  }
}
function drawSkids(x0, y0, x1, y1) {
  if (!SK.n) return;
  const B = SK.buf, N = SK.N, st = SK.n < N ? 0 : SK.head, LV = ['rgba(6,6,8,0.15)', 'rgba(6,6,8,0.28)', 'rgba(6,6,8,0.46)'];
  const P = [null, null, null]; let cnt = 0;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 2.2; ctx.setLineDash([]);
  for (let k = 0; k < 3; k++) {                                                   // un passaggio per livello di intensità: stesso stile per tutto il gruppo
    ctx.strokeStyle = LV[k];
    for (let q = 0; q < SK.n; q++) {
      const o = ((st + q) % N) * 5, ax = B[o], ay = B[o + 1], bx = B[o + 2], by = B[o + 3], a = B[o + 4];
      const lv = a < 0.2 ? 0 : a < 0.4 ? 1 : 2; if (lv !== k) continue;
      if ((ax < x0 && bx < x0) || (ax > x1 && bx > x1) || (ay < y0 && by < y0) || (ay > y1 && by > y1)) continue;
      (P[k] || (P[k] = new Path2D())); P[k].moveTo(ax, ay); P[k].lineTo(bx, by);
      if (++cnt >= 40) { ctx.stroke(P[k]); P[k] = null; cnt = 0; }               // gruppi da 40 tratti: i passaggi successivi si sovrappongono e scuriscono
    }
    if (P[k]) { ctx.stroke(P[k]); P[k] = null; } cnt = 0;
  }
  ctx.restore();
}
function emitFx(c, dt) {
  skidStep(c, dt);
  if (c.blow && !c.retired) blowFx(c, dt);
  if (c.dmg) dmgFx(c, dt);
  if (c.speed < 60 && c.slip < 60) return;
  const cs = Math.cos(c.a), sn = Math.sin(c.a);
  if (c.surf === 3 && c.speed > 90 && Math.random() < dt * 30) {
    G.particles.push({ x: c.x - cs * 14 * CS, y: c.y - sn * 14 * CS, vx: -c.vx * 0.1 + (Math.random() - 0.5) * 40, vy: -c.vy * 0.1 + (Math.random() - 0.5) * 40, life: 0.6, max: 0.6, size: 4, col: '120,150,80' });
  } else if (c.surf === 2 && c.speed > 120 && Math.random() < dt * 14) {
    G.particles.push({ x: c.x - cs * 14 * CS, y: c.y - sn * 14 * CS, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20, life: 0.4, max: 0.4, size: 3, col: '210,210,210' });
  }
  if (c.slip > 130 && c.speed > 150 && Math.random() < dt * 40) {
    G.particles.push({ x: c.x - (cs * 12 + sn * 7) * CS, y: c.y - (sn * 12 - cs * 7) * CS, vx: 0, vy: 0, life: 0.5, max: 0.5, size: 3.5, col: '235,235,235' });
    G.particles.push({ x: c.x - (cs * 12 - sn * 7) * CS, y: c.y - (sn * 12 + cs * 7) * CS, vx: 0, vy: 0, life: 0.5, max: 0.5, size: 3.5, col: '235,235,235' });
  }
}

/* =====================================================================
   DIREZIONE GARA — Safety Car, Virtual Safety Car, bandiere gialle e blu, penalità
   ---------------------------------------------------------------------
   Tutto passa da G.rc (creato in resetRace → rcNew) e da tre punti d'aggancio nel ciclo:
     • rcTick(dt)   prima del giro delle auto: incidenti pianificati, pericoli, decisione SC/VSC, moto della Safety Car
     • rcCap(c)     tetto di velocità imposto a QUALSIASI auto (IA in aiDrive, giocatore tramite l'assistenza rcAssist)
     • rcAfter(dt)  dopo il giro: sorpassi, limiti di pista, bandiere blu, delta VSC → penalità vere (penalize)
   Le penalità sono tempi (c.penDue): si scontano in sosta a bandiera verde (pitDrive, c.pit.svc negativo = attesa) oppure
   si sommano al tempo finale (showResults). La regola delle due mescole resta a parte (c.pen).
   ===================================================================== */
const RC = {
  scFrac: 0.60, vscFrac: 0.66,       // velocità di riferimento = profilo da gara (TR.vRef) × questo fattore
  gapT: CAR_L * 2.2, catchMul: 2.2, catchK: 1.5,   // SC: distanza obiettivo in colonna, quanto può recuperare chi è staccato, guadagno del regolatore
  graceS: 5,                         // secondi concessi dopo la chiamata per portarsi alla velocità imposta
  ySingleV: 340, yDoubleV: 200,      // limiti di velocità nelle zone gialle (u/s ≈ 197 e 116 km/h)
  yBack: 130, yFwd: 14,              // campioni di pista a monte e a valle del pericolo coperti dalla bandiera
  clearT: { crash: 62, mech: 40, spin: 5, stop: 12, deb: 50 },   // secondi per rimuovere il pericolo
  towT: 3.2, ramp: 5,                // traino dei commissari; rientro progressivo al ritmo gara dopo la bandiera verde
  planMean: [0.55, 0.95, 1.45],      // incidenti attesi per gara (5 giri / mezza / completa)
  pen: 5, blueGap: 1.3, blueIgnoreT: 4.5, blueMax: 3
};
const wd = (a, b) => { const N = TR.N; const d = (((a - b) % N) + N) % N; return d > N / 2 ? d - N : d; };      // differenza di campioni con segno (a davanti a b = +)
const secOf = i => Math.min(2, Math.floor(i / TR.N * 3));
const isPl = c => !!c && c.human && !G.autopilot;
const leaderOf = () => { let b = null; for (const c of G.cars) if (!c.retired && !c.finished && (!b || progress(c) > progress(b))) b = c; return b; };
const smooth01 = f => { f = clamp(f, 0, 1); return f * f * (3 - 2 * f); };
const PEN_WHY = {
  scPass: ['sorpasso in regime di Safety Car', 'overtaking under the Safety Car'], vscPass: ['sorpasso in regime di VSC', 'overtaking under VSC'],
  yelPass: ['sorpasso in bandiera gialla', 'overtaking under yellow flags'], yelSpeed: ['velocità eccessiva in doppia gialla', 'too fast under double yellow'],
  offPass: ['vantaggio uscendo dai limiti di pista', 'gaining an advantage off the track'], limits: ['limiti di pista ripetuti', 'repeated track limit violations'],
  contact: ['contatto evitabile', 'avoidable contact'], blue: ['bandiere blu ignorate', 'ignored blue flags'],
  pitSpeed: ['eccesso di velocità in corsia box', 'speeding in the pit lane'], unsafe: ['rilascio non sicuro dai box', 'unsafe release from the pits'],
  vscDelta: ['delta VSC non rispettato', 'VSC delta not respected'], scSpeed: ['velocità eccessiva dietro la Safety Car', 'too fast behind the Safety Car']
};
const penWhy = k => (PEN_WHY[k] || [k, k])[LANG === 'it' ? 0 : 1];

// profilo di velocità "da gara" lungo il tracciato (curve + frenate), calcolato una volta per pista: base della SC e della VSC
function rcBuildRef() {
  if (TR.vRefId === CUR.id && TR.vRef) return;
  const { N, KAPm } = TR, v = new Float32Array(N), vc = VMAX * 0.98;
  for (let i = 0; i < N; i++) v[i] = Math.min(vc, PH.vCornerF(KAPm[i] * 1.05, AI_LAT));
  for (let pass = 0; pass < 2; pass++) for (let i = N - 1; i >= 0; i--) { const j = (i + 1) % N, lim = PH.vBack(v[j], DS, AI_BRK, 0); if (lim < v[i]) v[i] = lim; }
  TR.vRef = v; TR.vRefId = CUR.id;
}
const pois = (m, R) => { const L = Math.exp(-m); let k = 0, p = 1; do { k++; p *= R(); } while (p > L); return k - 1; };

function rcNew(isDemo) {
  rcBuildRef();
  const R = mulberry((Date.now() * 7 + 13) & 0xffff);
  const rc = G.rc = { mode: 'green', phase: '', clock: 0, restartT: 99, scLaps: 0, sc: null, haz: [], plan: [], noPass: false, hid: 0, minLaps: 1, vscT: 0, t0: 0, pairs: {}, blue: {},
    flash: 0, log: [], head: null, warned: {}, yWarn: false, acc: 0, acc2: 0, scAdvised: false, inT: 0, stats: { sc: 0, vsc: 0, yellow: 0, pen: 0, blue: 0 } };
  if (isDemo || G.mode === 'lap') return;                          // giro libero: nessun incidente pianificato
  const mean = G.planMean != null ? G.planMean : G.lapsOverride ? 0.8 : RC.planMean[G.lenMode];
  const n = pois(mean, R), span = Math.max(0.3, G.laps - 3.6);
  for (let k = 0; k < n; k++) {
    const r = R(), type = r < 0.38 ? 'mech' : r < 0.72 ? 'crash' : 'spin';
    rc.plan.push({ at: 1.2 + R() * span + k * 0.3, type, done: false });
  }
}

/* ----- incidenti delle auto IA (guasto meccanico, uscita di pista, testacoda) ----- */
function rcPick() {
  const cs = G.cars.filter(c => c.ai && c !== G.player && !c.pit && !c.retired && !c.finished && !c.fault && !c.blow && c.surf === 0 && (c.speed || 0) > 140 && c.crossings >= 1 && !c.towed);
  return cs.length ? cs[(Math.random() * cs.length) | 0] : null;
}
function rcStartFault(type, c) { c = c || rcPick(); if (!c || !c.ai) return false; c.fault = { type, phase: 'arm', t: 0, out: 1 }; return true; }
function rcHazAdd(c, kind, o) {
  const rc = G.rc, h = Object.assign({ id: ++rc.hid, c, kind, idx: c ? c.idx : 0, lat: c ? c.lat : 0, x: c ? c.x : 0, y: c ? c.y : 0, dbl: false, born: rc.clock, clearAt: null, cleared: false, stopped: false, decided: false }, o || {});
  rc.haz.push(h); rc.stats.yellow++; return h;
}
const rcHazOf = c => G.rc.haz.find(h => h.c === c && !h.cleared && h.kind !== 'deb');
function rcFaultBegin(c, f) {
  const h = rcHazAdd(c, f.type); h.dbl = Math.abs(c.lat) < HALF + 10;
  if (f.type !== 'mech') {                                                         // brandelli di carbonio sull'asfalto e scintille
    sparks(c.x, c.y, 14);
    for (let q = 0; q < 16; q++) { const a = Math.random() * TAU, s = 40 + Math.random() * 160; G.debris.push({ x: c.x, y: c.y, a: Math.random() * TAU, va: (Math.random() - 0.5) * 12, vx: c.vx * 0.6 + Math.cos(a) * s, vy: c.vy * 0.6 + Math.sin(a) * s, l: 3 + Math.random() * 8, w: 1.4 + Math.random() * 2.4, age: 0 }); }
    if (f.type === 'crash') { const d = rcHazAdd(null, 'deb', { idx: c.idx, lat: c.lat * 0.6, x: c.x, y: c.y }); d.clearAt = G.rc.clock + RC.clearT.deb; }
  }
}
function rcRetire(c) {
  if (c.retired) return;
  const f = c.fault; c.retired = true; c.fault = null; c.pitIntent = false; c.pitWant = null;
  c.input.steer = 0; c.input.throttle = 0; c.input.brake = 1; c.dnf = { t: G.raceT, lap: Math.max(1, c.crossings), type: f ? f.type : 'stop' };
  const rc = G.rc, type = f ? f.type : 'stop', h = rcHazOf(c) || rcHazAdd(c, type);
  h.stopped = true; h.idx = c.idx; h.lat = c.lat; h.x = c.x; h.y = c.y; h.dbl = Math.abs(c.lat) < HALF - 4; h.kind = type; h.clearAt = rc.clock + (RC.clearT[type] || 40);
  rcRequest(type === 'crash' || h.dbl ? 2 : 1, type);
}
function aiFault(c, dt) {                                  // restituisce comandi che sostituiscono quelli normali dell'IA (null = guida normale)
  const f = c.fault, { N, KAP, KAPm } = TR; f.t += dt;
  if (f.phase === 'arm') {
    const k = (c.idx + 16) % N, ok = f.type === 'mech' ? f.t > 0.2 : (KAPm[k] > 0.0042 && (c.speed || 0) > 210);
    if (!ok && f.t < 160) return null;
    f.phase = 'go'; f.t = 0; f.out = f.type === 'mech' ? (c.lat >= 0 ? 1 : -1) : (Math.sign(KAP[k]) ? -Math.sign(KAP[k]) : 1);
    rcFaultBegin(c, f);
  }
  if (f.type === 'mech') {
    c.pwr = Math.max(0, 1 - f.t / 5);
    if (Math.random() < dt * 26) G.particles.push({ x: c.x - Math.cos(c.a) * 18, y: c.y - Math.sin(c.a) * 18, vx: -c.vx * 0.15 + (Math.random() - 0.5) * 24, vy: -c.vy * 0.15 + (Math.random() - 0.5) * 24, life: 1.2, max: 1.2, size: 4.4, col: '200,200,200' });
    if ((f.t > 1 && (c.speed || 0) < 8) || f.t > 40) rcRetire(c);
    return { want: f.out * (HALF + 2), thr: 0, brk: f.t > 3.2 ? 0.15 : 0, noReset: true };
  }
  if (f.type === 'crash') {
    if (f.t < 0.8) return { steer: f.out, thr: 0.8, brk: 0, noReset: true };
    if ((f.t > 1.4 && (c.speed || 0) < 10) || f.t > 22) rcRetire(c);
    return { steer: 0, thr: 0, brk: 0, noReset: true };
  }
  // testacoda: esce in curva, recupera e riparte (il pericolo dura pochi secondi)
  if (f.t < 0.55) return { steer: f.out, thr: 0.5, brk: 0.35, noReset: true };
  if (f.t < 1.1) return { steer: -f.out * 0.6, thr: 0.2, brk: 0.7, noReset: true };
  if (f.t > 3.4) { c.fault = null; const h = rcHazOf(c); if (h && h.clearAt == null) h.clearAt = G.rc.clock + 2.5; return null; }
  return { noReset: true };
}

/* ----- pericoli in pista: auto ferme, ritirate, detriti → bandiere gialle ----- */
function rcTowStart(c) { const { C, ANG } = TR, i = c.idx, side = c.lat >= 0 ? 1 : -1, to = side * (HALF + 52); c.tow = { t: 0, x0: c.x, y0: c.y, x1: C[i].x - Math.sin(ANG[i]) * to, y1: C[i].y + Math.cos(ANG[i]) * to }; c.towed = true; }
function rcTowStep(c, dt) {
  const T = c.tow; T.t += dt; const k = smooth01(T.t / RC.towT);
  c.x = T.x0 + (T.x1 - T.x0) * k; c.y = T.y0 + (T.y1 - T.y0) * k; c.vx = c.vy = 0; c.speed = 0;
  if (Math.random() < dt * 8) G.particles.push({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, life: 0.8, max: 0.8, size: 3.4, col: '190,190,190' });
  if (T.t >= RC.towT) { c.tow = null; c.towed = false; locate(c, true); }
}
function rcHazards(dt) {
  const rc = G.rc;
  for (const c of G.cars) {                                                         // auto ferme in pista (contatti, testacoda): pericolo temporaneo
    if (c.pit || c.finished || c.retired || c.fault || c.towed || G.raceT < 7) { c.stopT = 0; continue; }
    if ((c.speed || 0) < 45) c.stopT = (c.stopT || 0) + dt; else c.stopT = 0;
    if (c.stopT > 1.8 && !rcHazOf(c)) rcHazAdd(c, 'stop');
  }
  for (const h of rc.haz) {
    if (h.cleared) continue;
    const c = h.c;
    if (c && !h.stopped) { h.idx = c.idx; h.lat = c.lat; h.x = c.x; h.y = c.y; h.dbl = Math.abs(c.lat) < HALF + 10; }
    if (h.kind === 'stop' && c) {
      if ((c.speed || 0) > 110 || c.pit || c.retired) { if (c.retired) { h.kind = 'crash'; h.stopped = true; h.clearAt = rc.clock + RC.clearT.stop; } else h.cleared = true; continue; }
      if (!h.decided && rc.clock - h.born > 9) { h.decided = true; rcRequest(1, 'stop'); }
    }
    if (h.kind === 'spin' && c && !c.fault && h.clearAt == null) h.clearAt = rc.clock + RC.clearT.spin;
    if (h.clearAt != null && rc.clock >= h.clearAt && !h.cleared) {
      if (c && c.retired && !h.towed && Math.abs(c.lat) < HALF + 22) { rcTowStart(c); h.towed = true; h.clearAt = rc.clock + RC.towT + 0.4; }
      else { h.cleared = true; if (c && c.retired) h.c = c; }
    }
    if (c && c.tow) rcTowStep(c, dt);
  }
  if (rc.haz.length > 16) rc.haz = rc.haz.filter(h => !h.cleared || rc.clock - h.born < 8);
}
const rcActive = () => G.rc.haz.some(h => !h.cleared);
function rcSchedule() {
  const rc = G.rc; if (!rc.plan.length || rc.mode !== 'green' || G.raceT < 8 || rcActive()) return;
  const ld = leaderOf(); if (!ld) return;
  const lp = progress(ld) / TR.N;
  for (const e of rc.plan) if (!e.done && lp >= e.at) { if (rcStartFault(e.type)) e.done = true; else e.at += 0.12; return; }
}
function yCap(c) {                                                               // limite di velocità nella zona di una bandiera gialla
  let cap = Infinity;
  for (const h of G.rc.haz) {
    if (h.cleared || h.c === c) continue;
    const d = wd(h.idx, c.idx), vz = h.dbl ? RC.yDoubleV : RC.ySingleV;
    if (d > -RC.yFwd && d < RC.yBack) cap = Math.min(cap, vz);
    else if (d >= RC.yBack && d < RC.yBack + 90) cap = Math.min(cap, Math.sqrt(vz * vz + 2 * 650 * (d - RC.yBack) * DS));   // frenata anticipata verso la zona
  }
  return cap;
}
const inYellow = i => { for (const h of G.rc.haz) { if (h.cleared) continue; const d = wd(h.idx, i); if (d > -RC.yFwd && d < RC.yBack) return h; } return null; };
const secYellow = i => { const s = secOf(i); let v = 0; for (const h of G.rc.haz) if (!h.cleared && secOf(h.idx) === s) v = Math.max(v, h.dbl ? 2 : 1); return v; };
const secYellowAge = i => { const s = secOf(i); let b = 1e9; for (const h of G.rc.haz) if (!h.cleared && secOf(h.idx) === s) b = Math.min(b, G.rc.clock - h.born); return b; };

/* ----- Safety Car e Virtual Safety Car ----- */
function rcRequest(sev, why) {
  const rc = G.rc; if (G.state !== 'racing' || !rc) return;
  const ld = leaderOf(); if (!ld) return;
  const left = lapsLeftOf(ld);
  if (sev >= 2) { if (rc.mode !== 'sc' && left >= 2.0) rcStartSC(why); else if (rc.mode === 'green' && left >= 1.3) rcStartVSC(why); }
  else if (rc.mode === 'green' && left >= 1.3) rcStartVSC(why);
}
function rcAiPits(kind) {                                                        // l'IA valuta la sosta approfittando della neutralizzazione
  const f = kind === 'sc' ? 0.75 : 0.45;
  for (const c of G.cars) {
    if (isPl(c) || c.pit || c.pitIntent || c.finished || c.retired || !c.ty || !c.ai || lastLap(c) || c.crossings < 1) continue;
    const left = lapsLeftOf(c); if (left < 3.2 || !PIT) continue;
    const S = c.ty, lp = progress(c) / TR.N, due = ruleOn() && !usedTwo(c) && lp >= G.laps * (c.plan.ruleFrac - 0.2);   // la sosta obbligatoria era già nei piani a breve
    const need = S.wmax >= (kind === 'sc' ? 34 : 50) || due || S.punct.some(Boolean);
    if (need && Math.random() < f) { c.pitIntent = true; c.pitWant = Tyres.recommend(S.cmp, Math.max(1, left - 0.3), TR.sev, ruleOn() && !usedTwo(c)); }
  }
}
function rcPitSaving() {                                                          // secondi risparmiati fermandosi ora rispetto a una sosta a bandiera verde
  const P = PIT, rc = G.rc; if (!P) return 0;
  const L = P.uE - P.u0; let sum = 0, n = 0;
  for (let u = P.u0; u < P.uE; u += 100) { sum += TR.vRef[(((Math.round(u / DS)) % TR.N) + TR.N) % TR.N]; n++; }
  const vf = Math.max(150, sum / Math.max(1, n) * 0.96), f = rc.mode === 'sc' ? RC.scFrac : RC.vscFrac;
  return Math.max(0, L / (vf * f) - L / vf);
}
function rcAdvise() {                                                             // consiglio al giocatore: conviene fermarsi?
  const P = G.player, rc = G.rc;
  if (!isPl(P) || !P.ty || P.pit || P.pitIntent || P.retired || P.blow || !PIT || rc.scAdvised || lastLap(P)) return;
  const left = lapsLeftOf(P); if (left < 3.2) return;
  const S = P.ty, need = S.wmax >= 30 || (ruleOn() && !usedTwo(P)) || S.punct.some(Boolean);
  if (!need) return;
  rc.scAdvised = true;
  const cmp = Tyres.recommend(S.cmp, Math.max(1, left - 0.3), TR.sev, ruleOn() && !usedTwo(P));
  Comms.push('scBox', { gain: rcPitSaving().toFixed(0), cmp: cmpName(cmp) }, { force: true });
}
function rcStartSC(why) {
  const rc = G.rc, N = TR.N, lead = leaderOf(); if (!lead) return;
  rc.mode = 'sc'; rc.phase = 'run'; rc.t0 = rc.clock; rc.scLaps = 0; rc.noPass = true; rc.why = why; rc.inT = 0; rc.scAdvised = false; rc.stats.sc++; rc.flash = 0; rc.yWarn = false;
  rc.minLaps = G.laps <= 8 ? 1 : 2;
  rc.sc = { s: (lead.idx + 60) % N, v: Math.max(lead.speed || 0, 220), alpha: 0, mode: 'track', u: 0, x: 0, y: 0, a: 0, lastS: (lead.idx + 60) % N };
  rc.pairs = {}; rc.log.push({ t: G.raceT, ev: 'SC', why });
  Comms.push('scOn', null, { force: true, urgent: true });
  rcAiPits('sc'); rc.advT = 2.2;
}
function rcStartVSC(why) {
  const rc = G.rc;
  rc.mode = 'vsc'; rc.phase = 'run'; rc.t0 = rc.clock; rc.vscT = 0; rc.noPass = true; rc.why = why; rc.scAdvised = false; rc.stats.vsc++; rc.pairs = {}; rc.yWarn = false;
  for (const c of G.cars) { c.vscD = 0; c.vscRef = 0; c.vscEl = 0; c.vscIdx = c.idx; c.vscSec = secOf(c.idx); c.vscViol = 0; c.vscArm = false; c.rcOver = 0; }
  rc.log.push({ t: G.raceT, ev: 'VSC', why });
  Comms.push('vscOn', null, { force: true, urgent: true });
  rcAiPits('vsc'); rc.advT = 2.2;
}
function rcGreen(kind) {
  const rc = G.rc;
  rc.mode = 'green'; rc.phase = ''; rc.sc = null; rc.restartT = 0; rc.noPass = false; rc.flash = 3.2; rc.head = null;
  rc.log.push({ t: G.raceT, ev: 'GREEN' });
  Comms.push(kind === 'vsc' ? 'vscGreen' : 'scGreen', null, { force: true, urgent: true });
}
function rcPos(sc) {                                                              // posizione e direzione della Safety Car
  const { C, ANG, N } = TR;
  if (sc.mode === 'track') {
    const i0 = Math.floor(sc.s) % N, f = sc.s - Math.floor(sc.s), i1 = (i0 + 1) % N;
    sc.x = C[i0].x + (C[i1].x - C[i0].x) * f; sc.y = C[i0].y + (C[i1].y - C[i0].y) * f; sc.a = ANG[i0] + wrapAng(ANG[i1] - ANG[i0]) * f;
  } else if (sc.mode === 'pit' && PIT) {
    const P = PIT, lat = u => (u < P.u0 ? P.latEdge : u < P.u0 + P.ramp ? P.latEdge + (P.F - P.latEdge) * smooth01((u - P.u0) / P.ramp) : u < P.uX0 ? P.F : u < P.uE ? P.F + (P.latEdge - P.F) * smooth01((u - P.uX0) / P.ramp) : P.latEdge);
    const p = P.pt(sc.u, lat(sc.u)), q = P.pt(sc.u + 14, lat(sc.u + 14));
    sc.x = p.x; sc.y = p.y; sc.a = Math.atan2(q.y - p.y, q.x - p.x);
  }
}
function rcSC(dt) {
  const rc = G.rc, sc = rc.sc, N = TR.N; if (!sc) return;
  rc.advT -= dt; if (rc.advT <= 0 && !rc.scAdvised) { rc.advT = 99; rcAdvise(); }
  sc.alpha = Math.min(1, sc.alpha + dt / 1.2);
  if (sc.mode === 'track') {
    let head = null, hd = 1e9;                                                    // il capofila della colonna: l'auto più vicina dietro la SC
    for (const c of G.cars) { if (c.pit || c.retired || c.finished || c.towed) continue; const d = (((sc.s - c.idx) % N) + N) % N * DS; if (d < hd) { hd = d; head = c; } }
    rc.head = head;
    let tgt = TR.vRef[Math.floor(sc.s) % N] * RC.scFrac;
    if (head && hd > 520) tgt *= clamp(1 - (hd - 520) / 1500, 0.3, 1);          // la SC aspetta il capofila se resta troppo indietro
    sc.v += clamp(tgt - sc.v, -260 * dt, 170 * dt);
    const ns = sc.s + sc.v * dt / DS;
    if (ns >= N) rc.scLaps++;
    sc.s = ns % N;
    if (rc.phase === 'run') {
      const ld = leaderOf(), left = ld ? lapsLeftOf(ld) : 9;
      let tail = 0, nQ = 0, busy = false;                                         // colonna compatta: tutte le auto del giro del leader vicine alla SC
      for (const c of G.cars) { if (c.retired || c.finished || c.towed) continue; if (c.pit) { busy = true; continue; } if (ld && progress(c) < progress(ld) - N * 0.98) continue; nQ++; tail = Math.max(tail, (((sc.s - c.idx) % N) + N) % N * DS); }
      const closed = !busy && tail <= RC.gapT * (nQ + 1) + 500, long = rc.clock - rc.t0 > 3.2 * (N * DS / (TR.vRef[0] * RC.scFrac));
      if ((!rcActive() && rc.scLaps >= rc.minLaps && rc.clock - rc.t0 > 20 && (closed || long)) || left < 1.45) { rc.phase = 'in'; rc.inT = 0; Comms.push('scIn', null, { force: true, urgent: true }); }
    } else if (rc.phase === 'in') {
      rc.inT += dt;
      if (PIT) { const u = PIT.uOfIdx(Math.floor(sc.s) % N); if (u >= PIT.u0 - 40 && u < PIT.u0 + 500) { sc.mode = 'pit'; sc.u = u; rc.phase = 'pit'; } }
      if (!PIT && rc.inT > 14) { rc.phase = 'pit'; }
    }
  } else if (sc.mode === 'pit') {
    sc.v += clamp(pitLimitU() * 0.9 - sc.v, -300 * dt, 120 * dt); sc.u += sc.v * dt;
    if (sc.u >= PIT.uE) { sc.mode = 'gone'; }
  }
  if (!PIT && rc.phase === 'pit' && sc.mode === 'track') sc.alpha = Math.max(0, sc.alpha - dt * 1.6);
  if (sc.mode === 'gone' || sc.alpha <= 0 && rc.phase === 'pit') sc.mode = 'gone';
  if (sc.mode !== 'gone') rcPos(sc);
}
function rcVSC(dt) {
  const rc = G.rc; rc.vscT += dt;
  rc.advT -= dt; if (rc.advT <= 0 && !rc.scAdvised) { rc.advT = 99; rcAdvise(); }
  const ld = leaderOf(), left = ld ? lapsLeftOf(ld) : 9;
  if (rc.phase === 'run') {
    if ((!rcActive() && rc.vscT > 14) || left < 1.1) { rc.phase = 'end'; rc.endT = 0; Comms.push('vscEnd', null, { force: true }); }
  } else if (rc.phase === 'end') { rc.endT += dt; if (rc.endT > 7) rcGreen('vsc'); }
}

// tetto di velocità imposto da bandiere / SC / VSC / ripartenza (Infinity = nessuno). Vale per l'IA e, con l'assistenza attiva, per il giocatore
function rcCap(c) {
  const rc = G.rc; if (!rc || G.state !== 'racing' || c.pit || c.retired || c.fault) return Infinity;
  const i = c.idx, N = TR.N, base = TR.vRef[i];
  let cap = yCap(c), follow = 0;
  if (rc.mode === 'vsc') { cap = Math.min(cap, base * RC.vscFrac * (c.ai ? 0.97 : 1)); follow = CAR_L * 1.35; }
  else if (rc.mode === 'sc') { cap = Math.min(cap, base * RC.scFrac * (rc.phase === 'pit' ? 1.04 : RC.catchMul)); follow = RC.gapT; }
  else if (rc.restartT < RC.ramp) { cap = Math.min(cap, base * (RC.scFrac + (1 - RC.scFrac) * smooth01(rc.restartT / RC.ramp))); follow = CAR_L * 1.5; }
  else if (isFinite(cap) || secYellow(i) > 0) follow = CAR_L * 1.5;               // zona/settore giallo: colonna ordinata, niente sorpassi
  if (follow) {
    let bd = 1e9, bv = 0;
    for (const o of G.cars) {
      if (o === c || o.pit || o.retired || o.towed || o.finished || o.fault || (o.stopT || 0) > 0.6) continue;   // chi è fermo non fa da apripista: lo si evita passando dall'altro lato
      const d = wd(o.idx, i); if (d > 0 && d < 70) { const g = d * DS; if (g < bd && Math.abs(o.lat - c.lat) < 72) { bd = g; bv = o.speed || 0; } }
    }
    const sc = rc.sc;
    if (rc.mode === 'sc' && sc && sc.mode === 'track' && sc.alpha > 0.25) { const d = (((sc.s - i) % N) + N) % N; if (d < 70) { const g = d * DS - CAR_L * 0.2; if (g < bd) { bd = g; bv = sc.v; } } }
    if (bd < 1e9) cap = Math.min(cap, Math.max(0, bv + RC.catchK * (bd - follow)));
  }
  return cap;
}
// assistenza al giocatore: limitatore di gas + frenata dolce fino al tetto (stile limitatore box); spenta dalle impostazioni = guida manuale e controlli veri
function rcAssist(c) {
  const rc = G.rc; if (!rc || !G.rcAssist || c.pit || c.retired) return;
  if (rc.mode === 'green' && rc.restartT >= RC.ramp && !isFinite(yCap(c))) return;
  if (rc.mode === 'green' && rc.restartT < RC.ramp) return;                       // dopo il verde il giocatore è libero
  const cap = rcCap(c); if (!isFinite(cap)) return;
  const inp = c.input, v = c.speed || 0; c.cap = cap;
  if (v > cap - 14) inp.throttle = Math.min(inp.throttle, clamp((cap - v) / 14, 0, 1));
  if (v > cap + 4) inp.brake = Math.max(inp.brake, clamp((v - cap) / 60, 0.12, 0.9));
}

/* ----- penalità ----- */
function penalize(c, s, key) {
  if (!c || c.retired || G.state === 'menu' || G.mode === 'lap') return;     // giro libero: nessuna penalità (il giro fuori dai limiti però non vale)
  c.penL = c.penL || []; c.penL.push({ s, key, t: G.raceT, served: false });
  c.penDue = (c.penDue || 0) + s; G.rc.stats.pen++; G.rc.log.push({ t: G.raceT, ev: 'PEN', car: c.tag, key, s });
  if (isPl(c)) { Comms.push('penalty', { s, why: penWhy(key) }, { force: true, urgent: true }); pickDirty = true; }
}
const penServable = c => G.rc && G.rc.mode === 'green' && !lastLap(c) && G.state === 'racing' && (c.penDue || 0) > 0;

/* ----- controlli dopo il passo di fisica: sorpassi, limiti di pista, bandiere blu, delta VSC ----- */
function rcPasses(dt) {
  const rc = G.rc, cars = G.cars, n = cars.length; rc.pend = rc.pend || {};
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    const A = cars[a], B = cars[b], key = A.i * 32 + B.i;
    if (A.pit || B.pit || A.finished || B.finished || A.retired || B.retired || A.towed || B.towed) { delete rc.pairs[key]; delete rc.pend[key]; continue; }
    const g = wd(A.idx, B.idx);
    if (Math.abs(g) > 26) { delete rc.pairs[key]; delete rc.pend[key]; continue; }
    const s = Math.abs(g) >= 5 ? Math.sign(g) : 0, prev = rc.pairs[key];
    if (s) { if (prev && prev !== s) rc.pend[key] = { s, t: 0 }; rc.pairs[key] = s; }
    const pd = rc.pend[key];
    if (!pd) continue;
    if (s && s !== pd.s) { delete rc.pend[key]; continue; }                      // è tornato indietro: non era un sorpasso
    pd.t += dt; if (pd.t < 0.5) continue;                                          // il sorpasso vale solo se il vantaggio regge mezzo secondo
    delete rc.pend[key];
    const P = pd.s > 0 ? A : B, V = pd.s > 0 ? B : A;                              // P ha superato V
    if (G.raceT < 8 || (V.speed || 0) < 40 || V.fault || (V.stopT || 0) > 0.6) continue;
    // regole sui sorpassi: l'IA le rispetta con il suo tetto di velocità (qui si conta soltanto l'eventuale scarto); il giocatore viene punito
    const hit = (key) => { if (isPl(P)) penalize(P, RC.pen, key); else rc.stats.aiViol = (rc.stats.aiViol || 0) + 1; };
    if (rc.mode === 'sc' || rc.mode === 'vsc') { if (rc.clock - rc.t0 > 3.5) hit(rc.mode === 'sc' ? 'scPass' : 'vscPass'); continue; }
    if ((secYellow(P.idx) || secYellow(V.idx)) && Math.min(secYellowAge(P.idx), secYellowAge(V.idx)) > 3.5) { hit('yelPass'); continue; }
    if (P.surf >= 2 && V.surf === 0) hit('offPass');
  }
}
function rcLimits(c, dt) {
  if (c.pit || c.retired || c.fault || c.blow || c.finished || G.rc.mode !== 'green' || G.raceT < 6 || (c.speed || 0) < 140) { c.tlT = 0; return; }
  if (c.surf >= 2) {
    c.tlT = (c.tlT || 0) + dt;
    if (c.tlT > 0.22 && !c.tlFlag) {
      c.tlFlag = true; c.tl = (c.tl || 0) + 1; c.lapBad = true;
      if (isPl(c)) { if (c.tl % 3 === 0) penalize(c, RC.pen, 'limits'); else Comms.push('trackLimits', { n: c.tl % 3 }, { force: true }); G.banner = { text: L2('GIRO CANCELLATO', 'LAP DELETED'), time: L2('limiti di pista', 'track limits'), t: 2.4, human: true, warn: true }; }
      else if (c.tl % 3 === 0) penalize(c, RC.pen, 'limits');
    }
  } else { c.tlT = Math.max(0, (c.tlT || 0) - dt * 2); if (c.tlT <= 0 && c.surf === 0) c.tlFlag = false; }
}
function rcBlue(dt) {
  const rc = G.rc, N = TR.N;
  const on = rc.mode === 'green' && G.state === 'racing' && rc.restartT > 3;
  for (const Y of G.cars) {
    let by = null;
    if (on && !Y.pit && !Y.retired && !Y.finished && !Y.fault && !Y.towed) for (const X of G.cars) {
      if (X === Y || X.pit || X.retired || X.finished || X.fault) continue;
      if (progress(X) - progress(Y) < N * 0.85) continue;                        // X non è almeno un giro davanti a Y in gara
      const d = wd(Y.idx, X.idx); if (d <= 0 || d > 45) continue;                // X è fisicamente subito dietro Y
      const tg = d * DS / Math.max(X.speed || 0, 120);
      if (tg <= RC.blueGap && (X.speed || 0) >= (Y.speed || 0) * 0.97) { if (!by || tg < by.tg) by = { X, tg }; }
    }
    if (by) {
      const B = Y.blueF = Y.blueF || { t: 0, by: by.X, counted: false };
      B.by = by.X; B.t += dt; B.tg = by.tg; B.off = 0;
      if (isPl(Y) && B.t < dt * 1.5 + 0.01) { Comms.push('blue', { who: by.X.tag }, { cool: 8 }); }
      const blocked = Math.abs(by.X.lat - Y.lat) < 46 && by.tg < 0.9;           // lo sta ancora trattenendo
      if (blocked && B.t > RC.blueIgnoreT && !B.counted) {
        B.counted = true; Y.blueIgn = (Y.blueIgn || 0) + 1; rc.stats.blue++;
        if (!isPl(Y)) rc.stats.aiViol = (rc.stats.aiViol || 0) + 1;                 // l'IA cede sempre per programma: qui si conta solo lo scarto
        else if (Y.blueIgn % RC.blueMax === 0) penalize(Y, RC.pen, 'blue'); else Comms.push('blueIgn', { n: Y.blueIgn % RC.blueMax }, { force: true });
      }
    } else if (Y.blueF) { Y.blueF.off += dt; if (Y.blueF.off > 1.2) Y.blueF = null; }
  }
}
function rcVscCheck(dt) {                                                         // il sistema confronta il tempo di ogni settore col tempo minimo di riferimento
  const rc = G.rc; if (rc.mode !== 'vsc') return;
  const N = TR.N;
  for (const c of G.cars) {
    if (c.pit || c.retired || c.finished || c.towed) { c.vscIdx = c.idx; c.vscRef = 0; c.vscEl = 0; c.vscD = 0; continue; }
    let n = (c.idx - c.vscIdx + N) % N; if (n > 40) n = 0;
    for (let j = 1; j <= n; j++) c.vscRef += DS / (TR.vRef[(c.vscIdx + j) % N] * RC.vscFrac);
    c.vscIdx = c.idx; c.vscEl += dt; c.vscD = c.vscRef - c.vscEl;
    const s = secOf(c.idx);
    if (s !== c.vscSec) {                                                         // fine settore: il delta deve essere ≥ 0
      if (c.vscArm && c.vscD < -0.05 && rc.phase === 'run') {
        c.vscViol++;
        if (isPl(c)) { if (c.vscViol >= 2 || !G.rcAssist) penalize(c, RC.pen, 'vscDelta'); else Comms.push('vscDelta', null, { force: true }); }
        else if (c.vscViol >= 2) penalize(c, RC.pen, 'vscDelta');
      }
      c.vscArm = rc.vscT > RC.graceS + 3; c.vscSec = s; c.vscRef = 0; c.vscEl = 0; c.vscD = 0;
    }
    if (isPl(c) && !G.rcAssist && c.vscArm && c.vscD < -0.15) Comms.push('vscDelta', null, {});
  }
}
function rcScCheck(c, dt) {                                                       // senza assistenza: andare oltre il tetto della SC per troppo tempo è una violazione
  const rc = G.rc;
  if (rc.mode !== 'sc' || !isPl(c) || c.pit || c.retired || G.rcAssist || rc.clock - rc.t0 < RC.graceS) { c.rcOver = Math.max(0, (c.rcOver || 0) - dt); return; }
  const cap = rcCap(c);
  if ((c.speed || 0) > cap * 1.14 + 8) { c.rcOver = (c.rcOver || 0) + dt; if (c.rcOver > 1.2) Comms.push('scSpeed', null, {}); if (c.rcOver > 4.2) { c.rcOver = -6; penalize(c, RC.pen, 'scSpeed'); } }
  else c.rcOver = Math.max(0, c.rcOver - dt);
}
function rcYellowSpeed(c, dt) {                                                   // doppia gialla: chi non rallenta viene punito (solo giocatore: l'IA rispetta già il tetto)
  if (!isPl(c) || c.pit) return;
  const h = inYellow(c.idx);
  if (h && h.c !== c && h.dbl && (c.speed || 0) > RC.yDoubleV * 1.13 + 8 && d_ok(h, c)) { c.yelT = (c.yelT || 0) + dt; if (c.yelT > 0.9 && !(c.yelDone || {})[h.id]) { c.yelDone = c.yelDone || {}; c.yelDone[h.id] = true; penalize(c, RC.pen, 'yelSpeed'); } }
  else c.yelT = Math.max(0, (c.yelT || 0) - dt);
}
const d_ok = (h, c) => { const d = wd(h.idx, c.idx); return d > 0 && d < RC.yBack - 20; };   // solo prima del pericolo (e un po' dentro la zona)
function rcFlagsRadio() {                                                         // radio gialla del giocatore: quando entra nella zona di un pericolo, e quando si libera
  const P = G.player, rc = G.rc; if (!isPl(P) || P.retired || rc.mode !== 'green') return;
  let any = false, best = null;
  for (const h of rc.haz) {
    if (h.cleared || h.c === P) continue;
    const d = wd(h.idx, P.idx);
    if (d > -RC.yFwd && d < RC.yBack + 60) {
      any = true; const lv = h.dbl ? 2 : 1;
      if ((rc.warned[h.id] || 0) < lv && (!best || lv > best.lv)) best = { h, lv };      // un solo avviso per volta: vince il pericolo più grave
    }
  }
  if (best) {
    for (const h of rc.haz) if (!h.cleared && h.c !== P && secOf(h.idx) === secOf(best.h.idx) && (rc.warned[h.id] || 0) < best.lv) rc.warned[h.id] = best.lv;   // stesso settore: già detto
    rc.warned[best.h.id] = best.lv; rc.yWarn = true;
    Comms.push(best.lv === 2 ? 'yellow2' : 'yellow', { sec: 'S' + (secOf(best.h.idx) + 1) }, { force: true, urgent: best.lv === 2 });
  }
  if (!any && rc.yWarn && !rcActive()) { rc.yWarn = false; Comms.push('yellowClear', null, { force: true }); }
}
function rcAfter(dt) {
  const rc = G.rc; if (!rc || G.state !== 'racing') return;
  rc.acc += dt; rc.acc2 += dt;
  for (const c of G.cars) { rcLimits(c, dt); rcScCheck(c, dt); rcYellowSpeed(c, dt); }
  if (rc.acc >= 0.05) { const d1 = rc.acc; rc.acc = 0; rcPasses(d1); rcFlagsRadio(); }
  if (rc.acc2 >= 0.1) { const d2 = rc.acc2; rc.acc2 = 0; rcBlue(d2); }
  rcVscCheck(dt);
}
function rcTick(dt) {
  const rc = G.rc; if (!rc || G.state !== 'racing') return;
  rc.clock += dt; rc.restartT += dt; if (rc.flash > 0) rc.flash -= dt;
  rcHazards(dt); rcSchedule();
  if (rc.mode === 'sc') rcSC(dt); else if (rc.mode === 'vsc') rcVSC(dt);
}
// ripartenza: dopo che la SC è rientrata il primo passaggio sul traguardo dà il verde
function rcOnCross(c) {
  const rc = G.rc; if (!rc || rc.mode !== 'sc' || rc.phase !== 'pit') return;
  if (c.pit || c.retired) return;
  rcGreen('sc');
}
// auto IA: eventuale pericolo vicino (passa dal lato opposto)
function rcHazAhead(i) {
  for (const h of G.rc.haz) { if (h.cleared || h.kind === 'deb') continue; const gp = wd(h.idx, i); if (gp > -10 && gp < 95) return h; }
  return null;
}
// penalità in corsia box: eccesso di velocità e rilascio non sicuro
function rcPitSpeed(c, v, dt) {
  const p = c.pit; if (!p || p.spdDone || !PIT) return;
  const u = PIT.uOfIdx(c.idx), Lm = pitLimitU();
  if (p.rail || (u >= PIT.u0 && u <= PIT.uE)) { if (v > Lm * 1.06 + 4) { p.spdT = (p.spdT || 0) + dt; if (p.spdT > 0.5) { p.spdDone = true; penalize(c, RC.pen, 'pitSpeed'); } } else p.spdT = Math.max(0, (p.spdT || 0) - dt); }
}
// il pericolo dei contatti: la colpa va a chi tampona (o a chi chiude lateralmente) quando l'urto è forte
function rcContact(A, B, dx, dy, vn) {
  if (G.state !== 'racing' || A.retired || B.retired || A.fault || B.fault || A.pit || B.pit || G.raceT < 16) return;   // niente colpe nel caos della partenza
  const key = A.i * 32 + B.i, now = G.raceT, rc = G.rc; rc.cdt = rc.cdt || {};
  if (rc.cdt[key] != null && now - rc.cdt[key] < 3) return;
  const fa = dx * Math.cos(A.a) + dy * Math.sin(A.a), fb = -dx * Math.cos(B.a) - dy * Math.sin(B.a);   // quanto il muso di A/B punta sull'altra auto
  const ca = A.vx * dx + A.vy * dy, cb = -(B.vx * dx + B.vy * dy);                                       // quanto A/B si muovono verso l'altra
  let culprit = null;
  if (fa > 0.55 && fb < 0.1 && ca > cb + 20) culprit = A; else if (fb > 0.55 && fa < 0.1 && cb > ca + 20) culprit = B;
  else if (Math.abs(fa) < 0.5 && Math.abs(fb) < 0.5) {                                                   // fianco a fianco: chi si butta addosso
    const la = Math.abs(-A.vx * dy + A.vy * dx), lb = Math.abs(-B.vx * dy + B.vy * dx);
    if (vn > 90 && Math.abs(la - lb) > 45) culprit = la > lb ? A : B;
  }
  rc.cdt[key] = now;
  // il giocatore risponde di ogni contatto forte; fra auto IA (che si sfiorano di continuo) solo gli urti violenti
  if (culprit && (isPl(A) || isPl(B) || vn > 190)) { rc.cdt[key] = now + 3; penalize(culprit, RC.pen, 'contact'); }
}

/* ----- disegno: Safety Car, segnali dei pericoli, barra di direzione gara ----- */
function drawRCWorld(hw, hh) {
  const rc = G.rc; if (!rc) return;
  for (const h of rc.haz) {                                                       // cartello giallo accanto al pericolo (commissari con la bandiera)
    if (h.cleared || h.kind === 'deb' && false) continue;
    if (Math.abs(h.x - cam.x) > hw + 60 || Math.abs(h.y - cam.y) > hh + 60) continue;
    const tw = TR.ANG[h.idx], s = h.lat >= 0 ? 1 : -1, px = TR.C[h.idx].x - Math.sin(tw) * s * (HALF + 14), py = TR.C[h.idx].y + Math.cos(tw) * s * (HALF + 14);
    const k = 0.75 + 0.25 * Math.sin(G.t * (h.dbl ? 9 : 4));
    ctx.save(); ctx.translate(px, py); ctx.scale(0.9, 0.9);
    ctx.fillStyle = '#2a2a2a'; ctx.fillRect(-0.8, -2, 1.6, 12);
    ctx.fillStyle = h.dbl ? '#ffd23f' : '#ffe27a'; ctx.globalAlpha = k;
    ctx.beginPath(); ctx.moveTo(0.8, -2); ctx.lineTo(13, 1.5); ctx.lineTo(0.8, 5); ctx.closePath(); ctx.fill();
    if (h.dbl) { ctx.beginPath(); ctx.moveTo(0.8, 5); ctx.lineTo(13, 8.5); ctx.lineTo(0.8, 12); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  const s = rc.sc;
  if (s && s.mode !== 'gone' && s.alpha > 0 && Math.abs(s.x - cam.x) < hw + 80 && Math.abs(s.y - cam.y) < hh + 80) {
    const on = Math.floor(G.t * 6) % 2 === 0, im = SC_IMG.im;
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a); ctx.globalAlpha = s.alpha;
    if (im) {
      // sprite pixel art (assets/cars/safetycar.png, muso a destra, 0.326 u/px come le monoposto) + luci lampeggianti sopra
      const k = SC_IMG.k, w = im.naturalWidth * k, h = im.naturalHeight * k;
      if (SC_IMG.sh) { ctx.globalAlpha = s.alpha * 0.32; ctx.drawImage(SC_IMG.sh, -w / 2 + 2.2, -h / 2 + 3, w, h); ctx.globalAlpha = s.alpha; }
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
      const cy = h / 2, px = v => -w / 2 + v * k;                                   // coordinate dello sprite (px) -> unità di mondo
      const bar = (x0, x1, y0, y1, lit) => {
        ctx.fillStyle = lit ? '#ffe08a' : '#6b4a00'; ctx.fillRect(px(x0), -cy + y0 * k, (x1 - x0) * k, (y1 - y0) * k);
        if (lit) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = s.alpha * 0.45; ctx.fillStyle = '#ff9a00'; ctx.fillRect(px(x0 - 3), -cy + (y0 - 2) * k, (x1 - x0 + 6) * k, (y1 - y0 + 4) * k); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = s.alpha; }
      };
      const mid = im.naturalHeight / 2;
      bar(94, 98, mid - 13.5, mid - 0.8, on); bar(94, 98, mid + 0.8, mid + 13.5, !on);   // barra sul tetto: due metà alternate
      bar(4, 6.2, 2, mid - 1, !on); bar(4, 6.2, mid + 1, im.naturalHeight - 2, on);      // striscia LED sull'alettone
    } else {                                                                              // se il file manca: disegno da codice
      const L = CAR_L * 1.12, Wd = CAR_W * 1.1;
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; rrect(-L / 2 + 3, -Wd / 2 + 4, L, Wd, 8); ctx.fill();
      ctx.fillStyle = '#26303a'; for (const wx of [-L * 0.3, L * 0.3]) for (const wy of [-1, 1]) ctx.fillRect(wx - 6, wy * (Wd / 2 - 1) - 2.5 + (wy > 0 ? 0 : -2), 12, 5);
      ctx.fillStyle = '#e9eef2'; rrect(-L / 2, -Wd / 2, L, Wd, 9); ctx.fill();
      ctx.fillStyle = '#cdd5dc'; rrect(L * 0.12, -Wd * 0.4, L * 0.34, Wd * 0.8, 6); ctx.fill();
      ctx.fillStyle = '#1a2a34'; rrect(-L * 0.16, -Wd * 0.38, L * 0.3, Wd * 0.76, 5); ctx.fill();
      ctx.fillStyle = '#ff9a00'; ctx.fillRect(-L / 2 + 3, -1.6, L - 6, 3.2);
      ctx.fillStyle = on ? '#ffc21a' : '#6b4a00'; ctx.fillRect(-L * 0.1, -Wd * 0.34, 5, Wd * 0.32);
      ctx.fillStyle = on ? '#6b4a00' : '#ffc21a'; ctx.fillRect(-L * 0.1, Wd * 0.02, 5, Wd * 0.32);
    }
    ctx.restore();
    ctx.save(); ctx.globalAlpha = s.alpha; ctx.fillStyle = '#ffb02e'; ctx.font = '900 9px "Formula1 Display", sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 3;
    ctx.strokeText('SC', s.x, s.y - 20); ctx.fillText('SC', s.x, s.y - 20); ctx.restore();
  }
}
function drawRC(u, yStart, cx, wMax) {
  const rc = G.rc, P = G.player;
  if (!rc || !P || G.state === 'menu' || G.state === 'gameover') return yStart;
  const items = [], lim = (G.rcAssist && isFinite(P.cap || Infinity) && P.cap && (rc.mode !== 'green')) ? ' · ' + L2('limitatore ', 'limiter ') + Math.round(P.cap * KMH) + ' km/h' : '';
  if (rc.mode === 'sc') {
    const sub = rc.phase === 'run' ? L2('niente sorpassi · box aperta', 'no overtaking · pit open') : rc.phase === 'in' ? L2('SC rientra · via al traguardo', 'SC in · restart at the line') : L2('ripartenza al traguardo', 'restart at the line');
    items.push({ t: 'SAFETY CAR', s: sub + lim, bg: '#ffb02e', fg: '#1b1300', blink: rc.phase !== 'run' });
  } else if (rc.mode === 'vsc') {
    const d = P.vscD || 0;
    items.push({ t: rc.phase === 'end' ? 'VSC · ' + L2('IN TERMINE', 'ENDING') : 'VIRTUAL SAFETY CAR', s: 'DELTA ' + (d >= 0 ? '+' : '') + d.toFixed(2) + lim, bg: d < -0.05 && P.vscArm ? '#ff4040' : '#ffb02e', fg: d < -0.05 && P.vscArm ? '#fff' : '#1b1300', blink: rc.phase === 'end' });
  } else if (rc.flash > 0) items.push({ t: L2('VIA LIBERA', 'GREEN FLAG'), s: L2('si corre!', 'racing!'), bg: '#38e07b', fg: '#06210f' });
  if (rc.mode === 'green' && !P.retired) {
    const sy = secYellow(P.idx), hz = inYellow(P.idx);
    if (sy > 0 || (hz && hz.c !== P)) { const dbl = Math.max(sy, hz && hz.c !== P ? (hz.dbl ? 2 : 1) : 0) === 2; items.push({ t: (dbl ? L2('DOPPIA GIALLA', 'DOUBLE YELLOW') : L2('BANDIERA GIALLA', 'YELLOW FLAG')) + ' · S' + (secOf(P.idx) + 1), s: dbl ? L2('rallenta · pronto a fermarti', 'slow · be ready to stop') : L2('niente sorpassi in settore', 'no overtaking in sector'), bg: '#ffd23f', fg: '#241c00', blink: dbl }); }
  }
  if (P.blueF && P.blueF.by && rc.mode === 'green') items.push({ t: L2('BANDIERA BLU', 'BLUE FLAG'), s: P.blueF.by.tag + L2(' ti sta doppiando', ' is lapping you'), bg: '#2f7bff', fg: '#fff', blink: true });
  const w = Math.min(wMax, 260 * u), x = cx - w / 2, h = 30 * u, tX = cx;
  let y = yStart;                                                                 // in alto al centro, insieme agli altri avvisi
  items.slice(0, 2).forEach(it => {
    const a = it.blink ? 0.78 + 0.22 * Math.sin(G.t * 8) : 1;
    ctx.globalAlpha = a; ctx.fillStyle = it.bg; rrect(x, y, w, h, 8 * u); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = it.fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 ' + 11.5 * u + 'px "Formula1 Display", sans-serif'; ctx.fillText(it.t, tX, y + 10 * u, w - 10 * u);
    ctx.font = '700 ' + 8.6 * u + 'px "Formula1 Display", sans-serif'; ctx.fillText(it.s, tX, y + 22 * u, w - 10 * u);
    y += h + 4 * u;
  });
  yStart = y;
  // bordo dello schermo: ambra con SC/VSC, giallo in zona gialla
  const edge = (rc.mode !== 'green') ? '255,176,46' : (secYellow(P.idx) ? '255,210,40' : null);
  if (edge) { const p = 0.35 + 0.2 * Math.sin(G.t * 5); ctx.strokeStyle = 'rgba(' + edge + ',' + p + ')'; ctx.lineWidth = 5 * u; ctx.strokeRect(2.5 * u, 2.5 * u, W - 5 * u, H - 5 * u); }
  return yStart;
}

/* ------------------------------ aggiornamento -------------------------- */
const cam = { x: 0, y: 0, zoom: 0.7, rot: 0 };
/* ---- TS (Time Slower): il tasto a destra del contamarce porta TUTTO il tempo di gioco a x0.2 (fisica, IA, gomme, box, cronometro).
   Il fattore si applica ai passi di simulazione (passi più corti, stessa frequenza: il moto resta fluido); la radio e le scritte restano a tempo reale. ---- */
const TS_K = 0.2;
let TSV = 1, RDT = 0;                                    // fattore corrente (con rampa morbida) · durata reale del passo in corso (0 = fuori dal ciclo)
const tsAllowed = () => !!(G.player && G.player.sy && !G.autopilot && !G.player.retired && !G.cine && (G.state === 'racing' || G.state === 'countdown' || G.state === 'finishing'));
function toggleSlow() {
  if (!G.slow && !tsAllowed()) return;
  G.slow = !G.slow; if (window.Snd) Snd.beep(G.slow ? 300 : 620, 0.07);
  syncTs();
}
function syncTs() { const b = $('tsBtn'); if (b) { b.classList.toggle('on', !!G.slow); b.setAttribute('aria-pressed', G.slow ? 'true' : 'false'); } }
function update(dt) {
  const rdt = RDT || dt;                                 // tempo reale del passo: radio, banner e scossa non rallentano
  G.t += dt;
  if (G.state === 'paused' || G.state === 'results' && false) return;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - rdt * 30);
  {                                                       // tremolio continuo sui cordoli rossi/bianchi: cresce con la velocità e sparisce appena si torna sull'asfalto
    const P = G.player; let tg = 0;
    if (FXS.on && FXS.kerb > 0 && !Q.fast && P && P.human && !P.ai && !P.wreck && !P.retired && P.surf === 1 && (G.state === 'racing' || G.state === 'quali')) {
      const kmh = Math.abs(P.vf || 0) * KMH;
      tg = 6 * Math.sqrt(clamp((kmh - 25) / 230, 0, 1)) * FXS.kerb / 100;
    }
    G.rumble += (tg - G.rumble) * Math.min(1, rdt * 16);
    if (G.rumble < 0.02 && tg === 0) G.rumble = 0;
  }

  if (G.state === 'countdown') {
    G.countdown += dt;
    const target = Math.min(5, Math.floor(G.countdown / 0.85) + 1);
    if (target > G.lights && G.lights < 5) { G.lights = target; Snd.beep(440, 0.12); }
    if (G.lights >= 5 && G.countdown > 5 * 0.85 + G.goDelay) { G.state = 'racing'; G.lights = 0; G.raceT = 0; Snd.beep(880, 0.4); G.cars.forEach(c => { c.tCross[0] = 0; }); }
  }

  const racing = G.state === 'racing' || G.state === 'finishing' || G.state === 'results' || G.state === 'menu' || G.state === 'gameover' || G.state === 'quali';
  const active = racing;
  if (G.state === 'racing' || G.state === 'finishing' || G.state === 'quali') G.raceT += dt;
  if (G.state === 'menu') G.raceT += dt;
  if (G.state === 'racing' && window.Strat) stx();

  G.dirtyT = (G.dirtyT || 0) + dt; if (G.dirtyT >= 1 / 30) { G.dirtyT = 0; if (G.state === 'racing') updateDirty(); }
  rcTick(dt); sysPlayerTick(dt);
  for (const c of G.cars) {
    if (c.retired) { c.input.steer = 0; c.input.throttle = 0; c.input.brake = 1; }     // ritirata: comandi disattivati per sempre
    else if (c.wreck && !c.ai) { c.input.steer = 0; c.input.throttle = 0; c.input.brake = 1; }   // distrutta (giocatore): niente comandi mentre striscia fino a fermarsi
    else if (c.pit) pitDrive(c, dt);
    else if (c.ai && (G.state !== 'countdown')) aiDrive(c, dt);
    else if (c.human && !c.ai) {
      if (G.state === 'racing' || G.state === 'countdown' || (G.state === 'quali' && Q.S && Q.S.phase === 'run' && !c.finished)) pollInput();
      else { c.input.steer = 0; c.input.throttle = 0; c.input.brake = 0.4; }
      if (G.state === 'racing' && !c.blow && !c.wreck) rcAssist(c);
      if (G.state === 'countdown') { c.input.throttle = 0; c.input.brake = 0; c.input.steer = 0; }
    } else { c.input.throttle = 0; c.input.brake = 1; }
    if (c.finished && c.human === false) { c.input.throttle = 0.4; }
    if (c.finished && c.human) { c.input.throttle = 0; c.input.brake = 0.35; c.input.steer = 0; }
    if (c.retired) retiredStep(c, dt); else if (c.wreck) wreckStep(c, dt); else stepCar(c, dt, active);
    if (c.sy && G.state !== 'menu') { Sys.step(c, dt, sysEnv(c, c.human && !c.ai ? gapsOf(c) : null)); if (c.ai && !c.retired && G.state === 'racing') Sys.aiTick(c, dt, sysAiX); if (G.mode === 'lap') c.sy.fuel = c.sy.mid; }   // giro libero: carburante sempre al peso di riferimento
    if (c.st && G.state === 'racing') Strat.tick(c, dt, STX);
    if (c.pit && c.pit.rail) railStep(c, dt);
    else { locate(c, false); if (c.pit) c.surf = 0; }
    if (c.human && G.state === 'racing') teleStep(c);                                         // la corsia box è asfalto: niente erba/via di fuga sotto le ruote
    if (G.state !== 'countdown' && !c.pit && !c.towed) barrierCollide(c);
    if (G.state === 'quali') qTrack(c, dt);
    if (c.ty && (G.state === 'racing' || G.state === 'finishing' || G.state === 'quali')) Tyres.step(c, dt, tyreEnv(c));
    if (G.state === 'racing') pitLogic(c);
    if (c.blow && !c.retired) blowCheck(c);
    if (c.wreck && !c.retired) wreckCheck(c);
    emitFx(c, dt);
  }
  carCollisions(dt);
  rcAfter(dt);
  if (G.cine) {                                                       // regia del ritiro: camera, commissari, camion, buio
    const ev = Incident.step(G.cine, G.player, dt, FX);
    for (const e of ev) {
      if (e === 'radio' && window.Comms) Comms.push('retire', null, { force: true, urgent: true });
      else if (e === 'ready') show('goBtns', true);
    }
  }
  if (G.state === 'quali') qTick(dt);
  if (G.state === 'racing' || G.state === 'finishing' || G.state === 'gameover' || (G.state === 'quali' && !Q.fast)) { if (G.mode !== 'lap') { Comms.update(rdt); tyreAlerts(rdt); } }
  if (G.state === 'racing' && window.Strat) { Strat.tickAll(G.cars, STX); if (G.player && !G.player.ai) Strat.playerTick(G.player, dt, STX, STIO); }
  for (let i = G.debris.length - 1; i >= 0; i--) {                    // brandelli di gomma: rotolano e si fermano sull'asfalto
    const p = G.debris[i]; p.age += dt;
    if (p.age > 60) { G.debris.splice(i, 1); continue; }
    const f = Math.exp(-2.6 * dt); p.vx *= f; p.vy *= f; p.va *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
  }

  // particelle
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.life -= dt; if (p.life <= 0) { G.particles.splice(i, 1); continue; }
    const pf = Math.pow(0.96, dt * 120); p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= pf; p.vy *= pf;
  }
  if (G.particles.length > 400) G.particles.splice(0, G.particles.length - 400);

  const P = G.player;
  if (G.banner) { G.banner.t -= rdt; if (G.banner.t <= 0) G.banner = null; }

  // contromano
  if (G.state === 'racing') {
    const diff = Math.abs(wrapAng(P.a - TR.ANG[P.idx]));
    if (diff > 2.1 && P.speed > 60) G.wrongT += dt; else G.wrongT = Math.max(0, G.wrongT - dt * 2);
  } else G.wrongT = 0;

  if (G.state === 'finishing') { G.finishT += dt; if (G.finishT > 2.6) showResults(); }

  // audio
  if (Q.fast) { /* giro IA in qualifica: niente audio né camera */ }
  else if (G.state === 'racing' || G.state === 'finishing' || (G.state === 'quali' && Q.S && (Q.S.phase === 'run' || Q.S.phase === 'done'))) {
    const smp = window.EngSnd && EngSnd.frame(dt, G, P, true);                    // motori a campioni (giocatore + auto vicine); se non sono pronti suona il sintetico
    Snd.engine((P.rpm - RPM_IDLE) / (RPM_MAX - RPM_IDLE), P.input.throttle, !smp, P.gear);
    Snd.squeal(clamp((P.slip - 90) / 160, 0, 1));
  } else if (G.state !== 'paused') {
    Snd.engine(0, 0, false); Snd.squeal(0);
    if (window.EngSnd) EngSnd.frame(dt, G, P, G.state === 'countdown');         // sulla griglia si sente il minimo e i colpi di acceleratore
  }

  // camera
  if (G.freezeCam || Q.fast) return;
  const tgt = G.state === 'menu' ? followTarget() : P;
  const look = 0.22;
  const cx = tgt.x + (tgt.vx || 0) * look + (G.cine ? G.cine.ox : 0), cy = tgt.y + (tgt.vy || 0) * look + (G.cine ? G.cine.oy : 0);
  const k = 1 - Math.exp(-dt * 6);
  cam.x += (cx - cam.x) * k; cam.y += (cy - cam.y) * k;
  const zt = baseZoom() * (1 - 0.30 * clamp((tgt.speed || 0) / VMAX, 0, 1)) * (G.cine ? G.cine.camZoom : 1);
  cam.zoom = cam.zoom ? cam.zoom + (zt - cam.zoom) * (1 - Math.exp(-dt * 2.5)) : zt;
  cam.rot = G.cine ? G.cine.camRot : 0;
}

function followTarget() {
  // in menu segue il leader
  let best = G.cars[0];
  for (const c of G.cars) if (progress(c) > progress(best)) best = c;
  return best;
}

/* ------------------------------ disegno -------------------------------- */
const cv = $('game'), ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 150));
function baseZoom() { return clamp(Math.sqrt(W * H) / 760, 0.5, 1.25) * ZOOM_K; }

function strokeChunks(list, x0, y0, x1, y1, style, width, extra) {
  ctx.strokeStyle = style; ctx.lineWidth = width;
  if (extra) extra();
  for (const c of list) {
    if (c.x1 < x0 || c.x0 > x1 || c.y1 < y0 || c.y0 > y1) continue;
    ctx.stroke(c.p);
  }
}

function drawDecks(x0, y0, x1, y1) {
  ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  for (const d of TR.decks) {
    if (d.x1 < x0 || d.x0 > x1 || d.y1 < y0 || d.y0 > y1) continue;
    ctx.save(); ctx.translate(6, 8); ctx.strokeStyle = 'rgba(0,0,0,0.34)'; ctx.lineWidth = TRACK_W + 18; ctx.stroke(d.c); ctx.restore();   // ombra sul tratto che passa sotto
    ctx.strokeStyle = '#b4babf'; ctx.lineWidth = TRACK_W + 14; ctx.stroke(d.c);                                                        // soletta di cemento
    ctx.strokeStyle = '#3a3d43'; ctx.lineWidth = TRACK_W; ctx.stroke(d.c);                                                             // asfalto
    ctx.strokeStyle = '#7d848c'; ctx.lineWidth = 6; ctx.stroke(d.l); ctx.stroke(d.r);                                                  // parapetti
    ctx.strokeStyle = '#eef1f3'; ctx.lineWidth = 3; ctx.stroke(d.l); ctx.stroke(d.r);
  }
  ctx.lineCap = 'round';
}

function drawWorld() {
  const z = cam.zoom;
  const fk = FXS.on && !DEMO.on ? FXS.cam / 100 : 0, sh = (G.shake * FXS.hit / 100 + G.rumble) * fk, sx = (Math.random() - 0.5) * sh, sy = (Math.random() - 0.5) * (sh + G.rumble * 0.3 * fk);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.save();
  ctx.translate(W / 2 + sx, H / 2 + sy); if (cam.rot) ctx.rotate(cam.rot); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y);
  const rv = cam.rot ? Math.hypot(W, H) / 2 / z + 60 : 0;                   // con la camera ruotata si copre il cerchio che contiene lo schermo
  const hw = rv || W / 2 / z + 60, hh = rv || H / 2 / z + 60;
  const x0 = cam.x - hw, x1 = cam.x + hw, y0 = cam.y - hh, y1 = cam.y + hh;

  // erba
  ctx.fillStyle = PATS[GROUND]; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

  // laghetti
  for (const p of DECOR.ponds) {
    if (p.x + p.rx < x0 || p.x - p.rx > x1 || p.y + p.rx < y0 || p.y - p.rx > y1) continue;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = '#d8c98f'; ctx.beginPath(); ctx.ellipse(0, 0, p.rx + 14, p.ry + 14, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b88b5'; ctx.beginPath(); ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.ellipse(-p.rx * 0.2, -p.ry * 0.25, p.rx * 0.5, p.ry * 0.22, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // via di fuga (azzurra) con bordo bianco
  strokeChunks(TR.L_run_o, x0, y0, x1, y1, '#e9eef0', TRACK_W + 2 * (KERB + RUNOFF) + 10);
  strokeChunks(TR.L_run, x0, y0, x1, y1, GEOM === 'tight' ? '#a3abb2' : '#1d9fb4', TRACK_W + 2 * (KERB + RUNOFF));
  // asfalto
  strokeChunks(TR.L_asp, x0, y0, x1, y1, '#3a3d43', TRACK_W);
  // righe laterali bianche
  strokeChunks(TR.L_edgeL, x0, y0, x1, y1, 'rgba(255,255,255,0.9)', 2.4);
  strokeChunks(TR.L_edgeR, x0, y0, x1, y1, 'rgba(255,255,255,0.9)', 2.4);

  // cordoli
  ctx.lineCap = 'butt';
  for (const k of TR.kerbs) {
    if (k.x1 < x0 || k.x0 > x1 || k.y1 < y0 || k.y0 > y1) continue;
    ctx.setLineDash([]); ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = KERB; ctx.stroke(k.path);
    ctx.setLineDash([8, 8]); ctx.strokeStyle = '#d4202c'; ctx.stroke(k.path);
  }
  ctx.setLineDash([]); ctx.lineCap = 'round';

  drawSkids(x0, y0, x1, y1);
  drawStartLine();
  if (PIT && G.state !== 'menu') drawPit(x0, y0, x1, y1);
  drawTires(x0, y0, x1, y1);

  // barriere: ombra + muro bianco
  ctx.save(); ctx.translate(3, 4);
  strokeChunks(TR.L_barL, x0, y0, x1, y1, 'rgba(15,45,15,0.55)', BAR_W + 1);
  strokeChunks(TR.L_barR, x0, y0, x1, y1, 'rgba(15,45,15,0.55)', BAR_W + 1);
  ctx.restore();
  strokeChunks(TR.L_barL, x0, y0, x1, y1, '#7d848c', BAR_W + 1); strokeChunks(TR.L_barR, x0, y0, x1, y1, '#7d848c', BAR_W + 1);
  strokeChunks(TR.L_barL, x0, y0, x1, y1, '#eef1f3', BAR_W - 2.5); strokeChunks(TR.L_barR, x0, y0, x1, y1, '#eef1f3', BAR_W - 2.5);

  // tribune
  for (const s of DECOR.stands) {
    if (Math.abs(s.x - cam.x) > hw + 200 || Math.abs(s.y - cam.y) > hh + 200) continue;
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; rrect(-s.w / 2 + 16, -s.h / 2 + 20, s.w, s.h, 28); ctx.fill();
    ctx.fillStyle = '#f2ecdd'; rrect(-s.w / 2, -s.h / 2, s.w, s.h, 28); ctx.fill();
    ctx.strokeStyle = 'rgba(150,140,115,0.55)'; ctx.lineWidth = 2;
    const n = Math.floor(s.w / 36);
    for (let q = 1; q < n; q++) { ctx.beginPath(); ctx.moveTo(-s.w / 2 + q * s.w / n, -s.h / 2 + 6); ctx.lineTo(-s.w / 2 + q * s.w / n, s.h / 2 - 6); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; rrect(-s.w / 2 + 8, -s.h / 2 + 8, s.w - 16, s.h * 0.35, 16); ctx.fill();
    ctx.restore();
  }

  if (G.cine) Incident.drawGate(ctx, G.cine, PATS[GROUND]);                 // varco nel muro per il recupero
  // brandelli di gomma sull'asfalto
  if (G.debris.length) {
    for (const p of G.debris) {
      if (Math.abs(p.x - cam.x) > hw || Math.abs(p.y - cam.y) > hh) continue;
      ctx.fillStyle = p.col || '#0a0a0c';
      ctx.globalAlpha = clamp((60 - p.age) / 8, 0, 1);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillRect(-p.l / 2, -p.w / 2, p.l, p.w); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  // ombre auto + auto
  const cars = G.cars.slice().sort((a, b) => a.y - b.y);
  const hasDeck = TR.decks && TR.decks.length > 0, isLow = c => hasDeck && TR.br[c.idx] === 1;
  for (const c of cars) if (!hasDeck || isLow(c)) drawCarShadow(c);
  // particelle (sotto le auto)
  for (const p of G.particles) {
    const a = clamp(p.life / p.max, 0, 1);
    if (p.add) { ctx.fillStyle = 'rgba(' + p.col + ',' + a + ')'; ctx.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2); }
    else { ctx.fillStyle = 'rgba(' + p.col + ',' + (a * 0.45) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.7), 0, TAU); ctx.fill(); }
  }
  const inView = c => Math.abs(c.x - cam.x) < hw + 40 && Math.abs(c.y - cam.y) < hh + 40;
  if (hasDeck) {                                                          // cavalcavia: prima chi passa sotto, poi l'impalcato, poi tutti gli altri
    for (const c of cars) if (isLow(c) && inView(c)) drawCar(c);
    drawDecks(x0, y0, x1, y1);
    for (const c of cars) if (!isLow(c)) drawCarShadow(c);
    for (const c of cars) if (!isLow(c) && inView(c)) drawCar(c);
  } else for (const c of cars) if (inView(c)) drawCar(c);
  for (const c of G.cars) if (c.pit) drawCrew(c);
  drawRCWorld(hw, hh);
  if (G.cine) Incident.drawActors(ctx, G.cine, G.t);                        // camion di recupero e commissari

  // portale del traguardo (sopra le auto) + ombra
  drawGantry();

  // alberi (sopra tutto)
  const spr = SPRITES;
  for (const t of DECOR.trees) {
    if (t.x < x0 - 70 || t.x > x1 + 70 || t.y < y0 - 70 || t.y > y1 + 70) continue;
    const s = spr[t.k]; const size = 80 * t.sc * (t.k >= 5 ? 0.6 : 0.8);
    ctx.save(); ctx.translate(t.x, t.y);
    if (t.k < 3) ctx.rotate(t.rot);
    ctx.drawImage(s, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  // palazzi (circuiti cittadini)
  for (const b of DECOR.blocks) {
    if (b.x + b.w / 2 < x0 - 40 || b.x - b.w / 2 > x1 + 40 || b.y + b.h / 2 < y0 - 40 || b.y - b.h / 2 > y1 + 40) continue;
    const so = 14 * b.tall;
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(b.x - b.w / 2 + so, b.y - b.h / 2 + so * 1.25, b.w, b.h);
    ctx.fillStyle = b.col; ctx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(b.x - b.w / 2 + 5, b.y - b.h / 2 + 5, b.w - 10, b.h - 10);
    ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 2; ctx.strokeRect(b.x - b.w / 2 + 5, b.y - b.h / 2 + 5, b.w - 10, b.h - 10);
    ctx.fillStyle = 'rgba(60,66,74,0.65)';
    for (let q = 0; q < b.units; q++) ctx.fillRect(b.x - b.w / 2 + 14 + q * 24, b.y - b.h / 2 + 14, 14, 11);
  }

  // nomi sopra le auto avversarie
  ctx.font = '700 7px "Formula1 Display", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const c of G.cars) {
    if (c.human || G.state === 'menu') continue;
    if (Math.hypot(c.x - cam.x, c.y - cam.y) > 300) continue;
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.fillStyle = '#fff';
    ctx.strokeText(String(c.num), c.x, c.y - CAR_L / 2 - 8); ctx.fillText(String(c.num), c.x, c.y - CAR_L / 2 - 8);
  }
  ctx.restore();
}

/* ------------------------- disegno della corsia box ------------------------- */
// Tutto viene dalla geometria di pit.js (la stessa usata dalla guida automatica): fascia d'ingresso, corsia veloce + corsia di lavoro,
// fascia d'uscita, garage e piazzole. Si disegna sopra l'erba/le vie di fuga e sotto le barriere.
function drawPit(x0, y0, x1, y1) {
  const P = PIT; if (!P || !P.pLane) return;
  ctx.save(); ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  const LW = P.laneW;
  // bordo bianco + asfalto: ramp d'ingresso, corsia, ramp d'uscita
  const LWd = Math.abs(P.W - P.F) + LW, strips = [[P.pRampIn, LW + 5, LW + 1], [P.pRampOut, LW + 5, LW + 1], [P.pLane, LWd + 4, LWd]];
  for (const [p, wo] of strips) { ctx.strokeStyle = '#e9eef0'; ctx.lineWidth = wo; ctx.stroke(p); }
  for (const [p, , wi] of strips) { ctx.strokeStyle = '#4a4e56'; ctx.lineWidth = wi; ctx.stroke(p); }
  // linea tratteggiata tra corsia veloce e corsia di lavoro
  ctx.setLineDash([10, 8]); ctx.strokeStyle = 'rgba(255,214,64,0.85)'; ctx.lineWidth = 1.4; ctx.stroke(P.pFastLine); ctx.setLineDash([]);
  // garage (tetto scuro con fascia nel colore del team sul lato corsia) e piazzole (rettangolo di sosta nel colore del team)
  const side = P.side;
  for (const g of P.garages) {
    if (g.x < x0 - 120 || g.x > x1 + 120 || g.y < y0 - 120 || g.y > y1 + 120) continue;
    const t = boxTeam(g.k);
    ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.a);
    if (g.h > 6) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(-g.w / 2 + 5, -g.h / 2 + 6, g.w, g.h);
      ctx.fillStyle = '#2f343c'; ctx.fillRect(-g.w / 2, -g.h / 2, g.w, g.h);
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(-g.w / 2 + 3, -g.h / 2 + 3, g.w - 6, g.h - 6);
      ctx.fillStyle = t.body; ctx.fillRect(-g.w / 2, -side * g.h / 2 - 3, g.w, 6);
    }
    ctx.restore();
  }
  for (const m of P.boxMarks) {
    if (m.x < x0 - 120 || m.x > x1 + 120 || m.y < y0 - 120 || m.y > y1 + 120) continue;
    const t = boxTeam(m.k), mine = G.player && boxOf(G.player) === m.k, hot = mine && G.player.pitIntent;
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.a);
    ctx.lineWidth = hot ? 2.2 : 1.4; ctx.strokeStyle = hot ? 'rgba(76,214,232,' + (0.55 + 0.45 * Math.sin(G.t * 7)) + ')' : t.body;
    ctx.globalAlpha = hot ? 1 : 0.9; ctx.strokeRect(-CAR_L / 2 - 3, -CAR_W / 2 - 3, CAR_L + 6, CAR_W + 6);
    ctx.globalAlpha = 1; ctx.fillStyle = t.body; ctx.fillRect(CAR_L / 2 + 4, -2, 6, 4);
    ctx.restore();
  }
  // linee di ingresso/uscita (si applica il limite) + scritta del limite dipinta sull'asfalto
  for (const [u, served] of [[P.u0, false], [P.uE, true]]) {
    const q = P.pt(u, P.latAt(u, 0, served));
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a);
    ctx.fillStyle = '#fff'; ctx.fillRect(-1.5, -LW / 2, 3, LW);
    ctx.restore();
  }
  { const uu = P.u0 + P.ramp + 70, q = P.pt(uu, (P.F + P.W) / 2 - P.side * LW * 0.5);
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a + Math.PI / 2 * 0); ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '900 11px "Formula1 Display", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(Tyres.limitKmh(CUR.id)), 0, 0); ctx.restore(); }
  ctx.restore();
}
// squadra ai box (pitfx.js): in attesa nel box, entra in azione quando l'auto arriva, arretra quando riparte
function drawCrew(c) {
  const p = c.pit, P = PIT; if (!p || !P || !window.PitFx) return;
  const ub = P.ub[p.k], dB = ub - (p.u != null ? p.u : P.uOfIdx(c.idx));
  if (p.st === 'in' && dB > 330) return;
  if (p.st === 'out' && -dB > 330) return;
  const box = P.pt(ub, P.W), ca = Math.cos(box.a), sa = Math.sin(box.a), ex = c.x - box.x, ey = c.y - box.y;
  const dx = ex * ca + ey * sa, dy = -ex * sa + ey * ca;                            // scarto dell'auto rispetto al box, nel riferimento del box
  const b = p.st === 'serve' || p.st === 'wait' ? 1 : clamp(1 - Math.abs(dB) / 80, 0, 1);
  const eng = p.st === 'in' ? clamp(1 - dB / 260, 0, 1) : p.st === 'out' ? clamp(1 + dB / 200, 0, 1) : 1;
  const t = ENTRIES[c.i] || TEAMS[0];
  ctx.save(); ctx.translate(box.x, box.y); ctx.rotate(box.a); ctx.scale(AS, AS);
  PitFx.drawCrew(ctx, { p, eng, t: G.t, color: t.body, garage: P.side, carDx: dx * b / AS, carDy: dy * b / AS, newCol: cmpColor(p.swapped ? c.ty.cmp : (c.pitWant || 'M')) });
  ctx.restore();
}

function drawStartLine() {
  const { C, ANG } = TR, i = 0, a = ANG[i], p = C[i];
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
  const cols = Math.round(TRACK_W / 5), rows = 2, cw = TRACK_W / cols, rh = 5;
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    ctx.fillStyle = (r + q) % 2 ? '#111' : '#f5f5f5';
    ctx.fillRect(-rh + r * rh, -HALF + q * cw, rh, cw + 0.5);
  }
  ctx.restore();
  // piazzole di partenza: ognuna è disegnata esattamente dove parte l'auto (stessa formula di newCar), lungo la mezzeria e con l'angolo della strada in quel punto,
  // così anche dove il rettilineo curva (Miami, Monaco, Baku…) le auto stanno dentro i loro riquadri
  const { N } = TR;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2;
  for (let s = 0; s < TOTAL_CARS; s++) {
    const idx = (N - (GRID_BACK0 + s * GRID_STEP) % N + N) % N, lat = (s % 2 ? 1 : -1) * gridLat(), ai = ANG[idx];
    ctx.save(); ctx.translate(C[idx].x - Math.sin(ai) * lat, C[idx].y + Math.cos(ai) * lat); ctx.rotate(ai);
    ctx.strokeRect(-CAR_L / 2 - 2, -CAR_W / 2 - 2, CAR_L + 4, CAR_W + 4);
    ctx.restore();
  }
}

function drawTires(x0, y0, x1, y1) {
  // linea tratteggiata rossa/bianca sopra il muro esterno, solo in curva
  ctx.lineCap = 'butt';
  for (const k of TR.kerbs) {
    if (!k.tire) {
      const { N, ANG, C } = TR, side = k.sign > 0 ? -1 : 1;  // lato esterno
      const p = new Path2D(); let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
      for (let i = k.from - 4; i <= k.to + 4; i++) {
        const ii = (i + N * 4) % N, d = side * TR.wallD[ii];
        const x = C[ii].x - Math.sin(ANG[ii]) * d, y = C[ii].y + Math.cos(ANG[ii]) * d;
        if (i === k.from - 4) p.moveTo(x, y); else p.lineTo(x, y);
        bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y);
      }
      k.tire = { p, x0: bx0 - 10, y0: by0 - 10, x1: bx1 + 10, y1: by1 + 10 };
    }
    const t = k.tire;
    if (t.x1 < x0 || t.x0 > x1 || t.y1 < y0 || t.y0 > y1 || k.len < 160) continue;
    ctx.setLineDash([]); ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = BAR_W - 3; ctx.stroke(t.p);
    ctx.setLineDash([8, 8]); ctx.strokeStyle = '#d4202c'; ctx.stroke(t.p);
  }
  ctx.setLineDash([]); ctx.lineCap = 'round';
}

function drawGantry() {
  const { C, ANG } = TR, i = 5, a = ANG[i], p = C[i];
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a); ctx.scale(0.55, 0.55);
  const L = (TRACK_W + 30) / 0.55;
  // ombra
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.moveTo(26, -L / 2 + 24); ctx.lineTo(36, -L / 2 + 24); ctx.lineTo(36, L / 2 + 24); ctx.lineTo(26, L / 2 + 24); ctx.closePath(); ctx.fill();
  // trave
  ctx.fillStyle = '#6e747d'; ctx.fillRect(-5, -L / 2, 10, L);
  ctx.fillStyle = '#aab1ba'; ctx.fillRect(-5, -L / 2, 4, L);
  ctx.fillStyle = '#2b2f36'; ctx.fillRect(-9, -L / 2 - 4, 18, 14); ctx.fillRect(-9, L / 2 - 10, 18, 14);
  // semaforo luci (spente / accese in partenza)
  const lit = G.state === 'countdown' ? G.lights : 0;
  for (let s = 0; s < 5; s++) {
    ctx.fillStyle = s < lit ? '#ff2a2a' : '#3a1212';
    ctx.beginPath(); ctx.arc(-1, -26 + s * 13, 4.8, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/* ----------------------- immagini delle auto (sostituibili) ----------------------- */
// Ogni auto è un file in assets/cars/: <key>.png (oppure .jpg, .jpeg, .webp; si prova in quest'ordine),
// oppure il percorso indicato in teams.js con il campo `img`.
// Se nessun file si carica, il gioco disegna l'auto da codice (pixel art generata sotto).
const teamImgList = t => t.img ? [t.img] : ['png', 'jpg', 'jpeg', 'webp'].map(e => 'assets/cars/' + t.key + '.' + e);
function loadFirstImage(list, ok, fail) {
  let k = 0;
  const next = () => {
    if (k >= list.length) { if (fail) fail(); return; }
    const src = list[k++], im = new Image();
    im.onload = () => ok(im, src);
    im.onerror = next;
    im.src = src;
  };
  next();
}
function loadTeamImage(t) {
  t.sprImg = null; t.shadowImg = null; t.sprNF = null;
  loadFirstImage(teamImgList(t), im => {
    if (window.Custom) { const ci = Custom.spriteFor(t); if (ci) im = ci; }        // livrea personalizzata (scheda CUSTOM): sprite dall'alto disegnato dal giocatore
    t.sprImg = im;
    // copia dell'immagine senza le ruote anteriori: vengono ridisegnate a parte e girano con lo sterzo (drawFrontWheels)
    try {
      if (window.PitFx) {
        const iw = im.naturalWidth, ih = im.naturalHeight, k = iw / CAR_L, nf = document.createElement('canvas'); nf.width = iw; nf.height = ih;
        const g2 = nf.getContext('2d'); g2.drawImage(im, 0, 0); g2.globalCompositeOperation = 'destination-out'; g2.fillStyle = '#000';
        for (const w of PitFx.WHEELS) if (w.front) g2.fillRect(iw / 2 + (w.x - w.w / 2 - 0.8) * k, ih / 2 + (w.y - w.h / 2 - 0.8) * k, (w.w + 1.6) * k, (w.h + 1.6) * k);
        t.sprNF = nf;
      }
    } catch (e) { t.sprNF = null; }
    // sagoma nera dell'auto (stessa trasparenza dell'immagine) per l'ombra: così non resta un rettangolo scuro tra le ruote
    try {
      const sc = document.createElement('canvas'); sc.width = im.naturalWidth; sc.height = im.naturalHeight;
      const g = sc.getContext('2d'); g.drawImage(im, 0, 0);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, sc.width, sc.height);
      t.shadowImg = sc;
    } catch (e) { t.shadowImg = null; }
  });
}

// Safety car: sprite pixel art originale (una GT nera con marcature rosse, senza loghi reali), stesso stile delle monoposto
const SC_IMG = { im: null, sh: null, k: CAR_L / 221 };
loadFirstImage(['assets/cars/safetycar.png'], im => {
  SC_IMG.im = im;
  try {
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    SC_IMG.sh = c;
  } catch (e) { SC_IMG.sh = null; }
});

/* ----------------------- auto in pixel art (generate da codice) ----------------------- */
const PX_W = 76, PX_H = 44, PX = 0.5;      // griglia dello sprite: celle da mezza unità di mondo, muso verso +x
const DIGITS = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
                 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111' };
const hex2rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function makeCarSprites(team) {
  const body = hex2rgb(team.body), acc = hex2rgb(team.accent), hel = hex2rgb(team.helmet || team.accent);
  const DARK = [22, 24, 28], TIRE = [14, 15, 18], TIRE2 = [27, 28, 33], BLACK = [0, 0, 0], WHITE = [255, 255, 255];
  const sp = team.shape || 1;
  const poly = [[18, -1.6], [18, 1.6], [9, 2.2], [3, 5 * sp], [-3, 7 * sp], [-12, 5.2 * sp], [-15, 2], [-15, -2], [-12, -5.2 * sp], [-3, -7 * sp], [3, -5 * sp], [9, -2.2]];
  const inPoly = (x, y) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  // livrea: restituisce true dove va il colore secondario
  const pat = (x, y) => {
    const ay = Math.abs(y);
    switch (team.pattern) {
      case 'chevron': { for (const xs of [-6, 1.5]) if (x < xs && Math.abs(ay - (xs - x) * 0.6) < 0.85) return true; return false; }
      case 'chevron2': { for (const xs of [-9, -2]) if (x > xs && Math.abs(ay - (x - xs) * 0.55) < 1.1) return true; return false; }
      case 'split': return y > 0.2;
      case 'stripe': return Math.abs(ay - 1.7) < 0.75 && x > -14 && x < 16.5;
      case 'stripe2': return ay < 1.2 && x > -14.5 && x < 17.5;
      case 'sides': return ay > 4.3 && x > -12 && x < 2;
      case 'bands': return x > -12 && x < 13 && Math.floor((x + 12) / 4) % 2 === 1;
      case 'nose': return x > 8.5 || x < -11;
      case 'checker': return x > -14 && x < -5 && (Math.floor(x + 14) + Math.floor(y + 8)) % 2 === 0;
      case 'dots': { const gx = Math.round((x + 12) / 3.2) * 3.2 - 12, gy = Math.round(y / 3.6) * 3.6; return gy !== 0 && x > -12 && x < 14 && Math.hypot(x - gx, y - gy) < 0.95; }
      case 'wing': return Math.abs(y - x * 0.3) < 0.95;
      default: return false;
    }
  };
  const make = withFront => {
    const cv = document.createElement('canvas'); cv.width = PX_W; cv.height = PX_H;
    const g = cv.getContext('2d'), img = g.createImageData(PX_W, PX_H), d = img.data;
    const isBody = new Uint8Array(PX_W * PX_H), op = new Uint8Array(PX_W * PX_H);
    const put = (i, j, c) => { const o = (j * PX_W + i) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; op[j * PX_W + i] = 1; };
    for (let j = 0; j < PX_H; j++) for (let i = 0; i < PX_W; i++) {
      const x = -19 + (i + 0.5) * PX, y = -11 + (j + 0.5) * PX, ay = Math.abs(y);
      let col = null;
      if (x >= -13 && x <= -3 && ay >= 5 && ay <= 10.5) col = Math.floor(x + 13) % 2 ? TIRE : TIRE2;                    // ruote posteriori
      if (withFront && x >= 5.5 && x <= 14.5 && ay >= 5.2 && ay <= 10.8) col = Math.floor(x + 13) % 2 ? TIRE : TIRE2;   // ruote anteriori
      if (x >= -18.5 && x <= -14 && ay <= 8.5) col = ay > 7.5 ? acc : x < -16.6 ? body : DARK;                           // ala posteriore
      if (x >= 14.5 && x <= 18.8 && ay <= 9.5) col = ay > 8.4 ? acc : x > 17 ? body : DARK;                              // ala anteriore
      if (inPoly(x, y)) {
        isBody[j * PX_W + i] = 1;
        col = pat(x, y) ? acc : body;
        if (!pat(x, y)) { if (y < -3.4) col = mixc(col, WHITE, 0.16); else if (y > 3.4) col = mixc(col, BLACK, 0.16); }
      }
      if (x >= -3.2 && x <= -1 && ay < 1.2) col = DARK;                                                                    // presa d'aria
      if (((x - 2) / 4.5) ** 2 + (y / 3.2) ** 2 <= 1) col = DARK;                                                          // abitacolo
      if ((x - 2.2) ** 2 + y * y <= 2.3 * 2.3) col = (x > 3.2 && ay < 1.3) ? [24, 36, 58] : hel;                           // casco + visiera
      const rr = Math.hypot(x - 2.2, y);
      if (Math.abs(rr - 4.2) < 0.3 && x > 2.5 && ay < 3.9) col = [74, 78, 88];                                             // halo
      if (col) put(i, j, col);
    }
    // contorno scuro sui bordi della scocca
    const o2 = d.slice();
    for (let j = 0; j < PX_H; j++) for (let i = 0; i < PX_W; i++) {
      if (!isBody[j * PX_W + i]) continue;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const ii = i + a, jj = j + b; return ii < 0 || jj < 0 || ii >= PX_W || jj >= PX_H || !op[jj * PX_W + ii]; });
      if (nb) { const o = (j * PX_W + i) * 4; for (let k = 0; k < 3; k++) o2[o + k] = d[o + k] * 0.5; }
    }
    d.set(o2);
    // numero sul cofano motore (si legge con l'auto rivolta verso destra)
    const txt = String(team.num), dw = 6, gp = 2, tw = txt.length * dw + (txt.length - 1) * gp;
    const lum = (0.299 * body[0] + 0.587 * body[1] + 0.114 * body[2]) / 255;
    const nc = lum > 0.6 ? [18, 20, 26] : [250, 250, 252];
    const i0 = Math.round((-8.6 + 19) / PX - tw / 2), j0 = PX_H / 2 - 5;
    for (let jj = j0 - 2; jj < j0 + 12; jj++) for (let ii = i0 - 2; ii < i0 + tw + 2; ii++) {   // targhetta tinta unita sotto il numero
      if (!isBody[jj * PX_W + ii]) continue;
      const o = (jj * PX_W + ii) * 4; d[o] = body[0]; d[o + 1] = body[1]; d[o + 2] = body[2];
    }
    [...txt].forEach((ch, k) => {
      const p = DIGITS[ch];
      for (let py = 0; py < 5; py++) for (let px = 0; px < 3; px++) if (p[py * 3 + px] === '1')
        for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
          const ii = i0 + k * (dw + gp) + px * 2 + a, jj = j0 + py * 2 + b, o = (jj * PX_W + ii) * 4;
          d[o] = nc[0]; d[o + 1] = nc[1]; d[o + 2] = nc[2]; d[o + 3] = 255;
        }
    });
    g.putImageData(img, 0, 0);
    return cv;
  };
  return { body: make(false), full: make(true) };
}

function drawCarShadow(c) {
  ctx.save(); ctx.translate(c.x + 3 * CS, c.y + 4 * CS); ctx.rotate(c.a);
  const sh = (c.dmg && c.dmg.sh) || c.team.shadowImg;
  if (sh) {
    const w = CAR_L, h = CAR_L * sh.height / sh.width;
    ctx.globalAlpha = 0.30; ctx.drawImage(sh, -w / 2, -h / 2, w, h);
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; rrect(-CAR_L / 2, -CAR_W / 2 + 2 * CS, CAR_L, CAR_W - 4 * CS, 5 * CS); ctx.fill();
  }
  ctx.restore();
}

const cmpColor = k => (window.Tyres && Tyres.cfg.compounds[k] ? Tyres.cfg.compounds[k].color : '#ffffff');
// ruote anteriori che girano con lo sterzo (angolo visivo esagerato: ~30° da fermo, ~13° alla massima velocità), con la fascia del compound
function drawFrontWheels(c) {
  const WH = PitFx.WHEELS, lost = c.dmg && c.dmg.lost, kv = clamp((c.speed || 0) / VMAX, 0, 1);
  const ang = clamp(c.steerEff || 0, -1, 1) * (0.52 - 0.3 * kv), col = c.ty ? cmpColor(c.ty.cmp) : null;
  for (let i = 0; i < 2; i++) {
    if (lost && lost[i]) continue;
    const w = WH[i], sg = w.y < 0 ? -1 : 1;
    ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(ang);
    ctx.fillStyle = '#121317'; rrect(-w.w / 2, -w.h / 2, w.w, w.h, 1.1); ctx.fill();
    ctx.strokeStyle = '#2f323a'; ctx.lineWidth = 0.55; ctx.stroke();
    ctx.fillStyle = '#23262c'; ctx.fillRect(-w.w / 2 + 1, -0.3, w.w - 2, 0.6);                    // scanalatura al centro del battistrada
    if (col) { ctx.fillStyle = col; ctx.globalAlpha = 0.92; ctx.fillRect(-w.w / 2 + 1.1, sg * (w.h / 2 - 1.25), w.w - 2.2, 1.05); ctx.globalAlpha = 1; }
    ctx.restore();
  }
}
function drawCar(c) {
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a);
  const lf = (c.pit && window.PitFx) ? PitFx.lift(c.pit) : 0;                      // sul cric l'auto si alza (leggero ingrandimento)
  if (lf) ctx.scale(1 + 0.035 * lf, 1 + 0.035 * lf);
  const im = c.team.sprImg;
  if (im) {
    // immagine dell'auto (assets/cars): muso verso destra, ruote comprese, sfondo trasparente.
    // Lunghezza fissa CAR_L (tutte le F1 hanno le stesse misure), altezza in proporzione.
    const w = CAR_L, h = CAR_L * im.naturalHeight / im.naturalWidth;
    const nf = c.team.sprNF, base = nf || im;                                         // senza ruote anteriori: le disegna drawFrontWheels
    let src = base;
    if (c.dmg) { if (c.dmg.dirty) { Crash.render(c, base); c.dmg.dirty = false; } if (c.dmg.cv) src = c.dmg.cv; }       // auto danneggiata: sprite ridisegnato con i pezzi mancanti
    ctx.drawImage(src, -w / 2, -h / 2, w, h);
    ctx.save(); ctx.scale(AS, AS);                                                    // ruote, fasce, squadra e cric sono nelle coordinate degli sprite (72 di lunghezza)
    if (nf) drawFrontWheels(c);
    if (window.PitFx && c.ty) {
      PitFx.drawBands(ctx, cmpColor(c.ty.cmp), c.dmg && c.dmg.lost, !!nf);                                    // fascia del compound montato su ogni ruota
      const p = c.pit;                                                              // cambio gomme: ruote scoperte, gomme vecchie/nuove, cric (stato reale della sosta)
      if (p && PIT) PitFx.drawCar(ctx, { p, oldCol: cmpColor(p.oldCmp), newCol: cmpColor(p.swapped ? c.ty.cmp : (c.pitWant || 'M')), t: G.t, asphalt: '#4a4e56', garage: PIT.side });
      if (c.blow && window.Incident) Incident.drawBlown(ctx, c.blow.i, { t: c.blow.t, k: c.speed / VMAX });   // gomma scoppiata
      if (c.retired && window.Incident) Incident.drawHazard(ctx, G.t);                                         // luci di emergenza
    }
    ctx.restore();
  } else {
    ctx.scale(CS, CS);                 // l'auto disegnata da codice resta nelle coordinate di prima
    const steer = c.steer * 0.35;
    // ruote anteriori (ruotano con lo sterzo)
    ctx.fillStyle = '#0e0f12';
    ctx.save(); ctx.translate(10, -8); ctx.rotate(steer); ctx.fillRect(-4.5, -3, 9, 5.5); ctx.fillStyle = '#23252b'; ctx.fillRect(-4.5, -0.3, 9, 0.6); ctx.restore();
    ctx.fillStyle = '#0e0f12';
    ctx.save(); ctx.translate(10, 8); ctx.rotate(steer); ctx.fillRect(-4.5, -2.5, 9, 5.5); ctx.fillStyle = '#23252b'; ctx.fillRect(-4.5, 0.3, 9, 0.6); ctx.restore();
    // scocca, ali, ruote posteriori e numero: sprite pixel art generato da codice
    ctx.drawImage(c.spr.body, -19, -11, 38, 22);
    ctx.scale(1 / CS, 1 / CS);
  }
  if (c.sy && c.sy.aero > 0.04) {                                   // ala anteriore danneggiata: estremità mancanti e pezzi piegati
    const d = Math.min(1, c.sy.aero * 1.6), fx = ART_L * 0.5 - 3.5, ey = ART_L / 2.66 * 0.5 - 2.2;
    ctx.save(); ctx.scale(AS, AS);
    ctx.fillStyle = '#3a3e45'; ctx.fillRect(fx - 3 * d, -ey - 1.5 * d, 5.5 * d + 1, 4 * d + 1); ctx.fillRect(fx - 1.2 * d, ey - 2.6 * d, 4.2 * d + 1, 4.6 * d + 1);
    ctx.fillStyle = '#ff9f2e'; ctx.fillRect(fx + 1.2, -ey + 2.6 * d, 1.4, 1.4); ctx.fillRect(fx + 0.4, ey - 3.8 * d, 1.4, 1.4);
    ctx.restore();
  }
  // freno acceso
  if (c.input.brake > 0.3 && c.speed > 20) { ctx.fillStyle = '#ff2d2d'; ctx.fillRect(-CAR_L * 0.43, -1.5 * CS, 2 * CS, 3 * CS); }
  ctx.restore();
}

/* HUD */
function outText(t, x, y, size, fill, align, stroke) {
  ctx.font = '900 ' + size + 'px "Formula1 Display", sans-serif';
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size / 5); ctx.strokeStyle = stroke || 'rgba(0,0,0,0.85)';
  ctx.strokeText(t, x, y); ctx.fillStyle = fill || '#fff'; ctx.fillText(t, x, y);
}

let miniCanvas = null, bigMini = null;
function mkMini(S) {
  const B = TR.bounds, pad = S * 0.07, k = S / 110;
  const sc = (S - pad * 2) / Math.max(B.maxx - B.minx, B.maxy - B.miny);
  const c = document.createElement('canvas'); c.width = c.height = S * 2;
  const m = c.getContext('2d'); m.scale(2, 2);
  m.fillStyle = 'rgba(8,14,20,0.62)'; m.beginPath(); m.arc(S / 2, S / 2, S / 2, 0, TAU); m.fill();
  m.lineJoin = 'round'; m.lineCap = 'round';
  const ox = pad + ((S - pad * 2) - (B.maxx - B.minx) * sc) / 2, oy = pad + ((S - pad * 2) - (B.maxy - B.miny) * sc) / 2;
  const path = new Path2D();
  TR.C.forEach((p, i) => { const x = ox + (p.x - B.minx) * sc, y = oy + (p.y - B.miny) * sc; if (i === 0) path.moveTo(x, y); else path.lineTo(x, y); });
  path.closePath();
  m.strokeStyle = 'rgba(255,255,255,0.92)'; m.lineWidth = 4.5 * k; m.stroke(path);
  m.strokeStyle = '#3a3d43'; m.lineWidth = 2.6 * k; m.stroke(path);
  return { c, S, sc, ox, oy, B };
}
function buildMini() { miniCanvas = mkMini(150); bigMini = mkMini(300); }
// disegna una mappa (piccola nell'HUD, grande nella pausa) con auto, pericoli gialli e Safety Car
function drawMapOn(c2, mc, mx, my, S, r) {
  c2.drawImage(mc.c, mx, my, S, S);
  const k = S / mc.S, mp = (x0, y0) => ({ x: mx + (mc.ox + (x0 - mc.B.minx) * mc.sc) * k, y: my + (mc.oy + (y0 - mc.B.miny) * mc.sc) * k });
  for (const c of G.cars) {
    const q = mp(c.x, c.y);
    c2.fillStyle = c.color; c2.strokeStyle = '#000'; c2.lineWidth = 1;
    c2.beginPath(); c2.arc(q.x, q.y, c.human ? 1.4 * r : r, 0, TAU); c2.fill();
    if (c.human) { c2.strokeStyle = '#fff'; c2.lineWidth = Math.max(1.6, r * 0.5); c2.stroke(); }
  }
  if (G.rc) {
    for (const h of G.rc.haz) if (!h.cleared) { const q = mp(h.x, h.y); c2.fillStyle = '#ffd23f'; c2.strokeStyle = '#000'; c2.lineWidth = 1; c2.beginPath(); c2.moveTo(q.x, q.y - 1.3 * r); c2.lineTo(q.x + 1.2 * r, q.y + 0.9 * r); c2.lineTo(q.x - 1.2 * r, q.y + 0.9 * r); c2.closePath(); c2.fill(); c2.stroke(); }
    const sc = G.rc.sc;
    if (sc && sc.mode !== 'gone' && sc.alpha > 0.2) { const q = mp(sc.x, sc.y); c2.fillStyle = '#ffb02e'; c2.strokeStyle = '#000'; c2.lineWidth = 1.2; c2.fillRect(q.x - 1.1 * r, q.y - 1.1 * r, 2.2 * r, 2.2 * r); c2.strokeRect(q.x - 1.1 * r, q.y - 1.1 * r, 2.2 * r, 2.2 * r); }
  }
}
// cifre a larghezza fissa (il carattere ha cifre proporzionali): il cronometro e la velocità non "ballano"
function monoText(t, x, y, size, fill, align, stroke) {
  ctx.font = '900 ' + size + 'px "Formula1 Display", sans-serif'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const wd = ctx.measureText('0').width, cw = [...t].map(ch => /\d/.test(ch) ? wd : ctx.measureText(ch).width), tot = cw.reduce((p, q) => p + q, 0);
  let px = align === 'center' ? x - tot / 2 : align === 'right' ? x - tot : x;
  ctx.textAlign = 'center'; ctx.lineWidth = Math.max(3, size / 5); ctx.strokeStyle = stroke || 'rgba(0,0,0,0.85)'; ctx.fillStyle = fill || '#fff';
  const m0 = ctx.measureText('0'), top0 = y - m0.actualBoundingBoxAscent, hh = m0.actualBoundingBoxAscent + m0.actualBoundingBoxDescent, ds = size * 0.17;
  [...t].forEach((ch, i) => {
    const cx = px + cw[i] / 2;
    if (ch === ':') {                                                      // i due punti del Bold fornito sono incompleti: li disegno come quadrati arrotondati dello spessore delle cifre
      ctx.lineWidth = Math.max(3, size / 5);
      for (const f of [0.3, 0.72]) { const yy = top0 + hh * f; rrect(cx - ds / 2, yy - ds / 2, ds, ds, ds * 0.22); ctx.stroke(); ctx.fill(); }
    } else { ctx.strokeText(ch, cx, y); ctx.fillText(ch, cx, y); }
    px += cw[i];
  });
  ctx.textAlign = 'left'; return tot;
}

/* ---------------- layout dell'HUD ----------------
   Colonna sinistra: cronometro, miglior giro, posizione, classifica.
   Centro in alto: SOLO avvisi temporanei (radio, BOX, bandiere, giro veloce), uno sotto l'altro e mai sopra ad altro.
   Destra in alto: mappa (tocco = mappa grande + opzioni) e pannello gomme. Basso: tachimetro con la plancia BOX · OT · motore attaccata sopra. */
const KT = 0.85;                                                        // scala del pannello gomme (1 = grandezza precedente)
const KL = 0.85;                                                        // scala di cronometro, posizione e classifica
const HB = { maxY: 1e9, push: 0, padT: 0, padL: 0, padR: 0, padAt: -1e9, mapKey: '', stackBot: 0 };
function measurePads() {                                                // ingombro dei pad touch (pedali e frecce), riletto ogni 0,4 s
  const t = performance.now(); if (t - HB.padAt < 400) return; HB.padAt = t;
  const el = $('touch'); HB.padT = 0; HB.padL = 0; HB.padR = 0;
  if (touchMode && !el.classList.contains('hidden')) {
    const pr = el.querySelector('.pad.right').getBoundingClientRect(), pl = el.querySelector('.pad.left').getBoundingClientRect();
    HB.padT = Math.min(pr.top, pl.top); HB.padL = pl.right; HB.padR = pr.left;
  }
}
function hudLayout(u, P) {
  const port = H > W, TW = 158 * u * KT, TH = 146 * u * KT, gap = 5 * u, hasTy = !!(window.Tyres && P && P.ty);
  const oy = 46 * u + (port ? HB.push : 0), y0 = port ? oy : 6 * u;
  let S = 130 * u;
  if (port && hasTy) S = clamp(HB.maxY - y0 - gap - TH, 78 * u, 130 * u);                  // in verticale, con gli avvisi attivi la mappa si rimpicciolisce un poco per non toccare la plancia
  let floorY = H - 8 * u;
  if (touchMode && HB.padT > 0) floorY = Math.min(floorY, HB.padT - 6 * u);
  const L = { port, oy, y0, map: null, tyre: null, left: 0 };
  const sFit = floorY - y0 - gap - TH;                                                    // altezza rimasta per la mappa se le gomme stanno sotto
  if (!port && hasTy && sFit >= 115 * u) S = Math.min(S, sFit);
  if (port || !hasTy || sFit >= 115 * u) {                                                // mappa sopra, gomme sotto
    const bw = hasTy ? TW : S, x0 = W - 8 * u - bw;
    L.map = { x: x0 + (bw - S) / 2, y: y0, s: S };
    if (hasTy) L.tyre = { x: x0, y: y0 + S + gap, w: TW, h: TH };
    L.left = x0;
  } else {                                                                                // schermo basso: mappa e gomme affiancate in alto a destra
    S = Math.min(135 * u, floorY - y0); L.map = { x: W - 8 * u - S, y: y0, s: S };
    L.tyre = { x: L.map.x - gap - TW, y: y0, w: TW, h: TH };
    L.left = L.tyre.x;
  }
  if (port) { L.popW = Math.min(W - 16 * u, 292 * u); L.popY = 46 * u; L.popCx = W / 2; }
  else {
    const lim0 = 162 * u, lim1 = L.left - 8 * u;                                          // tra la classifica e il blocco mappa/gomme
    L.popW = clamp(Math.min(292 * u, lim1 - lim0), 150 * u, 292 * u); L.popY = 6 * u;
    L.popCx = clamp(W / 2, lim0 + L.popW / 2, lim1 - L.popW / 2); L.lim0 = lim0; L.lim1 = lim1;
  }
  return L;
}
function drawSide(P, u, L) {
  if (miniCanvas && L.map) {
    drawMapOn(ctx, miniCanvas, L.map.x, L.map.y, L.map.s, 3.4 * u);
    const key = [L.map.x, L.map.y, L.map.s].map(Math.round).join(','); if (key !== HB.mapKey) { HB.mapKey = key; const el = $('mapBtn'); el.style.left = Math.round(L.map.x) + 'px'; el.style.top = Math.round(L.map.y) + 'px'; el.style.width = el.style.height = Math.round(L.map.s) + 'px'; }
  }
  if (L.tyre && window.Tyres && P.ty) drawTyrePanel(P, u * KT, L.tyre.x, L.tyre.y, L.tyre.w);
}
// parte bassa dei messaggi DOM che stanno in alto al centro (selettore gomme del pit stop, toast)
function topDomBottom() {
  let b = 0;
  if (!pickEl.classList.contains('hidden') && pickMode0 === 'pit' && H <= W) b = Math.max(b, pickEl.getBoundingClientRect().bottom);
  const t = $('toast'); if (t.classList.contains('show') && t.classList.contains('top')) b = Math.max(b, t.getBoundingClientRect().bottom);
  return b ? b + 6 : 0;
}
// in verticale il resto dell'HUD scende morbidamente della quota occupata dagli avvisi
function easePush(L, ysEnd) {
  const tgt = L.port ? Math.max(0, ysEnd - L.popY) : 0;
  HB.push += (tgt - HB.push) * 0.22; if (Math.abs(tgt - HB.push) < 0.4) HB.push = tgt;
  HB.stackBot = ysEnd;
}

function rrect(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// cruscotto in basso al centro: luci dei giri come sul volante F1, velocità in km/h e marcia (N, 1-8, R)
function drawDash(P, u) {
  if (!BL.sys) { drawDashBox(P, u); return; }
  const kmh = Math.round((P.speed || 0) * KMH), g = P.gear || 0, gs = g < 0 ? 'R' : g === 0 ? 'N' : String(g), su = BL.su;
  const x0 = BL.cx - BL.cw / 2, ly = BL.lightsY, lh = BL.lightsH, cy = BL.midY;
  const glass = () => { ctx.fillStyle = 'rgba(8,14,20,0.66)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.2; ctx.stroke(); };
  // luci dei giri (come sul volante F1), sopra la barra comandi e della stessa larghezza
  rrect(x0, ly, BL.cw, lh, 8 * su); glass();
  const lit = P.rpm >= 11700 ? ((Math.floor(G.t * 10) % 2) ? 15 : 0) : Math.round(clamp((P.rpm - 7800) / (RPM_MAX - 7800), 0, 1) * 15);
  for (let i = 0; i < 15; i++) {
    ctx.fillStyle = i < lit ? (i < 5 ? '#38e07b' : i < 10 ? '#ff3b3b' : '#3ba3ff') : '#2b323b';
    ctx.beginPath(); ctx.arc(x0 + 12 * su + i * ((BL.cw - 24 * su) / 14), ly + lh / 2, 3 * su, 0, TAU); ctx.fill();
  }
  // velocità: a sinistra della barra comandi
  const sw = 84 * su, sh = 42 * su, sx = x0 - 6 * su - sw, sy = cy - sh / 2;
  rrect(sx, sy, sw, sh, 10 * su); glass();
  monoText(String(kmh), sx + sw / 2, sy + 16 * su, 24 * su, '#ffffff', 'center');
  outText('km/h', sx + sw / 2, sy + 34 * su, 7.5 * su, '#9fe3ee', 'center');
  // marcia: a destra
  const gw = 46 * su, gh = 42 * su, gx = x0 + BL.cw + 6 * su, gy = cy - gh / 2, flash = P.shiftT > 0;
  rrect(gx, gy, gw, gh, 10 * su); glass();
  if (flash) { ctx.fillStyle = 'rgba(255,210,63,0.95)'; rrect(gx + 3 * su, gy + 3 * su, gw - 6 * su, gh - 6 * su, 7 * su); ctx.fill(); }
  outText(gs, gx + gw / 2, gy + gh / 2 + 1 * su, 28 * su, flash ? '#241a00' : '#ffffff', 'center', flash ? 'rgba(0,0,0,0)' : undefined);
}
// riquadro unico (qualifiche e quando i comandi non ci sono): luci, velocità e marcia
function drawDashBox(P, u) {
  const kmh = Math.round((P.speed || 0) * KMH), g = P.gear || 0, gs = g < 0 ? 'R' : g === 0 ? 'N' : String(g);
  const su = BL.su, bw = BL.dashW, bh = BL.dashH, x = BL.cx - bw / 2, y = BL.dashY;
  ctx.fillStyle = 'rgba(8,14,20,0.66)'; rrect(x, y, bw, bh, 12 * su); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.2; ctx.stroke();
  const lit = P.rpm >= 11700 ? ((Math.floor(G.t * 10) % 2) ? 15 : 0) : Math.round(clamp((P.rpm - 7800) / (RPM_MAX - 7800), 0, 1) * 15);
  for (let i = 0; i < 15; i++) {
    ctx.fillStyle = i < lit ? (i < 5 ? '#38e07b' : i < 10 ? '#ff3b3b' : '#3ba3ff') : '#2b323b';
    ctx.beginPath(); ctx.arc(x + 14 * su + i * ((bw - 28 * su) / 14), y + 9.5 * su, 3.1 * su, 0, TAU); ctx.fill();
  }
  const num = String(kmh);
  const nw = monoText(num, x + 14 * su, y + 38 * su, 28 * su, '#ffffff', 'left');
  outText('km/h', x + 14 * su + nw + 4 * su, y + 45 * su, 8.5 * su, '#9fe3ee', 'left');
  const gw = 38 * su, gh = 36 * su, gx = x + bw - gw - 12 * su, gy = y + 20 * su, flash = P.shiftT > 0;
  ctx.fillStyle = flash ? 'rgba(255,210,63,0.95)' : 'rgba(255,255,255,0.14)'; rrect(gx, gy, gw, gh, 8 * su); ctx.fill();
  outText(gs, gx + gw / 2, gy + gh / 2 + 1 * su, 27 * su, flash ? '#241a00' : '#ffffff', 'center', flash ? 'rgba(0,0,0,0)' : undefined);
}

/* ------------------------- pannello gomme (stile volante F1) ------------------------- */
const TY_SEV_COL = ['#9fe7b6', '#ffd23f', '#ff9f2e', '#ff4747'];
// numeri a larghezza fissa e senza contorno (le cifre del carattere sono proporzionali: le temperature non devono "ballare")
function fixedNum(t, x, y, size, fill, weight) {
  ctx.font = (weight || '800') + ' ' + size + 'px "Formula1 Display", sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  const wd = ctx.measureText('0').width, cw = [...t].map(ch => /\d/.test(ch) ? wd : ctx.measureText(ch).width), tot = cw.reduce((p, q) => p + q, 0);
  let px = x - tot / 2; ctx.fillStyle = fill;
  [...t].forEach((ch, i) => { ctx.fillText(ch, px + cw[i] / 2, y); px += cw[i]; });
  ctx.textAlign = 'left'; return tot;
}
function drawTyrePanel(P, u, x, y, w) {
  const S = P.ty; if (!S || !window.Tyres) return y;
  const T = Tyres, cp = T.cfg.compounds[S.cmp], ov = T.overall(S), al = G.al || {}, F = (wt, s) => wt + ' ' + s * u + 'px "Formula1 Display", sans-serif';
  const pad = 4 * u, hdr = 22 * u, cw = (w - pad * 3) / 2, chh = 37 * u, gr = 25 * u;
  let line = null, col = '#b9ccd6', keep = false;
  const pt = P.pit;
  if (pt) {
    const lim = Tyres.limitKmh(CUR.id);
    if (pt.st === 'serve') { line = tr('pitStop') + ' ' + Math.max(0, pt.dur - pt.svc).toFixed(1) + ' s'; col = '#ffd23f'; }
    else if (pt.st === 'wait') { line = tr('pitStop') + ' OK'; col = '#38e07b'; }
    else { line = tr('pitLane') + ' · ' + lim + ' km/h'; col = '#4cd6e8'; }
  } else if (P.pitIntent) { line = tr('boxThis') + ' · ' + (P.pitWant || '?'); col = '#4cd6e8'; }
  else if (al.advice && !lastLap(P)) { if (Math.floor(G.t * 2.5) % 2 === 0) line = tr('boxNow'); col = '#ff4747'; keep = true; }
  else if (P.stops) line = P.stops + ' ' + (P.stops === 1 ? tr('stopLbl') : tr('stopsLbl'));
  const sr = line || keep ? 15 * u : 0;                              // il pannello non cambia altezza mentre la scritta BOX lampeggia
  const h = hdr + chh * 2 + pad * 3 + gr + sr + 2 * u;
  ctx.fillStyle = 'rgba(8,14,20,0.74)'; rrect(x, y, w, h, 9 * u); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1; ctx.stroke();
  // mescola montata + stato generale
  ctx.fillStyle = cp.color; ctx.beginPath(); ctx.arc(x + 14 * u, y + 12 * u, 8.5 * u, 0, TAU); ctx.fill();
  ctx.fillStyle = cp.text; ctx.font = F('900', 10); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(S.cmp, x + 14 * u, y + 12.5 * u);
  ctx.textAlign = 'left'; ctx.fillStyle = TY_SEV_COL[ov.sev]; ctx.font = F('800', 10.5);
  const blink = ov.sev >= 3 && Math.floor(G.t * 3) % 2 === 0;
  if (!blink) ctx.fillText(T.label(ov.key, LANG).toUpperCase(), x + 28 * u, y + 12.5 * u, w - 34 * u);
  // quattro gomme: FL FR / RL RR (come il display del volante). Colore = fascia termica, numero grande = temperatura, barra = usura
  for (let i = 0; i < 4; i++) {
    const cx = x + pad + (i & 1) * (cw + pad), cy = y + hdr + (i >> 1) * (chh + pad), b = S.band[i], bc = T.BAND_COLORS[b];
    const pulse = b === 4 ? 0.5 + 0.5 * Math.sin(G.t * 9) : 0;
    ctx.fillStyle = bc; ctx.globalAlpha = 0.22 + 0.18 * pulse; rrect(cx, cy, cw, chh, 6 * u); ctx.fill(); ctx.globalAlpha = 1;
    ctx.lineWidth = 1.5; ctx.strokeStyle = bc; rrect(cx, cy, cw, chh, 6 * u); ctx.stroke();
    fixedNum(Math.round(S.disp[i]) + '°', cx + cw / 2, cy + 13 * u, 18 * u, '#fff', '800');
    const wr = S.wear[i], wc = wr < T.cfg.alerts.wearWarn ? '#38e07b' : wr < T.cfg.alerts.wearHigh ? '#ffd23f' : wr < T.cfg.alerts.wearPit ? '#ff9f2e' : '#ff3b3b';
    fixedNum(Math.round(wr) + '%', cx + cw / 2, cy + 26.5 * u, 9 * u, '#d4e6ee', '700');
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(cx + 6 * u, cy + chh - 5.5 * u, cw - 12 * u, 3 * u);
    ctx.fillStyle = wc; ctx.fillRect(cx + 6 * u, cy + chh - 5.5 * u, (cw - 12 * u) * clamp(wr / 100, 0, 1), 3 * u);
    const flag = S.punct[i] ? ['!', '#ff3b3b'] : S.blist[i] > 0.25 ? ['B', '#ff9f2e'] : S.grain[i] > 0.25 ? ['G', '#ffd23f'] : null;   // blistering / graining / foratura
    if (flag) { ctx.fillStyle = flag[1]; ctx.font = F('900', 9); ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(flag[0], cx + cw - 4 * u, cy + 7 * u); }
  }
  // grip: numero grande + barra; a destra i giri di vita residua; sotto lo stato box
  const gy = y + hdr + chh * 2 + pad * 2 + 1 * u, gp = P.grip || 1;
  const gcol = gp >= T.cfg.alerts.gripWarn ? '#e8f1f6' : gp >= T.cfg.alerts.gripBad ? '#ffd23f' : '#ff6b5a';
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = F('700', 8.5); ctx.fillStyle = '#9fb6c4';
  ctx.fillText(tr('gripLbl'), x + 7 * u, gy + 8 * u);
  const lw = ctx.measureText(tr('gripLbl')).width;
  fixedNum(Math.round(gp * 100) + '%', x + 7 * u + lw + 4 * u + 17 * u, gy + 8 * u, 15 * u, gcol, '900');
  const ll = T.lapsLeft(S); ctx.textAlign = 'right'; ctx.fillStyle = '#b9ccd6'; ctx.font = F('700', 9);
  if (S.rate > 0.15 && ll < 60) ctx.fillText('~' + ll.toFixed(1) + ' ' + (LANG === 'it' ? 'giri' : 'laps'), x + w - 7 * u, gy + 8 * u);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 7 * u, gy + 18.5 * u, w - 14 * u, 3.5 * u);
  ctx.fillStyle = gcol; ctx.fillRect(x + 7 * u, gy + 18.5 * u, (w - 14 * u) * clamp((gp - 0.55) / 0.45, 0, 1), 3.5 * u);
  if (line) { ctx.textAlign = 'center'; ctx.font = F('900', 10); ctx.fillStyle = col; ctx.fillText(line, x + w / 2, gy + gr + 6 * u, w - 10 * u); }
  return y + h;
}

function drawSlowFx() {
  const a = clamp((1 - TSV) / (1 - TS_K), 0, 1), r = Math.hypot(W, H) / 2;
  const g = ctx.createRadialGradient(W / 2, H / 2, r * 0.45, W / 2, H / 2, r);
  g.addColorStop(0, 'rgba(76,214,232,0)'); g.addColorStop(1, 'rgba(76,214,232,' + (0.26 * a).toFixed(3) + ')');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function drawHUD() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const u = clamp(Math.min(W, H) / 400, 0.8, 1.5);
  const P = G.player;
  const st = G.state;
  const safeT = 6;

  measurePads();
  updateSysHud(P, u);
  HB.maxY = Math.max(H * 0.3, BL.top - 6);                          // gli avvisi non scendono mai sul tachimetro
  if (st === 'quali' || (st === 'paused' && G.prevState === 'quali')) { drawQualiHUD(u); return; }
  if (st === 'menu' || st === 'gameover') return;                   // nel finale l'interfaccia sparisce: restano le bande, il buio e la radio (frame)
  if (TSV < 0.995) drawSlowFx();                                    // TS attivo: leggero alone ciano sui bordi (sotto l'interfaccia)

  const L = hudLayout(u, P), lx = 12 * u, oy = L.oy;

  // cronometro del giro, in alto a sinistra; sotto il miglior giro (e l'eventuale penalità)
  const cur = P.crossings >= 1 ? G.raceT - P.tCross[P.crossings] : G.raceT;
  const ul = u * KL;
  monoText(fmtTime(Math.max(0, st === 'countdown' ? 0 : cur)), lx, safeT * u + 14 * ul, 25 * ul, '#ffd23f', 'left');
  let bx = lx;
  if (G.best != null) { const bt = tr('bestlap').toUpperCase() + ' ' + fmtTime(G.best); outText(bt, lx, safeT * u + 30 * ul, 8.5 * ul, '#ffffff', 'left'); bx = lx + ctx.measureText(bt).width + 8 * ul; }
  if (P.penDue > 0) outText('+' + P.penDue + 's PEN', bx, safeT * u + 30 * ul, 8.5 * ul, '#ff5a5a', 'left');

  // posizione + giro
  const order = G.cars.slice().sort((a, b) => (!!a.retired - !!b.retired) || progress(b) - progress(a));
  const fin = G.cars.filter(c => c.finished).sort((a, b) => a.finishTime - b.finishTime);
  const rank = c => c.finished ? fin.indexOf(c) + 1 : fin.length + order.filter(o => !o.finished).indexOf(c) + 1;
  const pos = rank(P);
  const py = oy - 4 * u;
  const LAPM = G.mode === 'lap';
  if (LAPM) {                                                      // giro libero: numero del giro, ultimo giro e migliore della sessione
    const lt = P.lapTimes.length ? P.lapTimes[P.lapTimes.length - 1] : null;
    outText(tr('lap') + ' ' + Math.max(1, P.crossings), lx, py + 14 * ul, 22 * ul, '#fff', 'left');
    outText(L2('ULTIMO ', 'LAST ') + (lt != null ? fmtTime(lt) : '--:--.---'), lx, py + 31 * ul, 9.5 * ul, '#cfe0ea', 'left');
    outText(L2('SESSIONE ', 'SESSION ') + (P.bestLap != null ? fmtTime(P.bestLap) : '--:--.---'), lx, py + 43 * ul, 9.5 * ul, '#ffd23f', 'left');
  } else {
    outText('P' + pos, lx, py + 14 * ul, 27 * ul, '#fff', 'left');
    const pw = ctx.measureText('P' + pos).width;
    outText('/' + TOTAL_CARS, lx + pw + 3 * ul, py + 21 * ul, 11 * ul, '#cfe0ea', 'left');
    const pw2 = ctx.measureText('/' + TOTAL_CARS).width, shownLap = Math.min(G.laps, Math.max(1, P.crossings));
    outText(tr('lap') + ' ' + shownLap + '/' + G.laps, lx + pw + pw2 + 11 * ul, py + 21 * ul, 10 * ul, '#fff', 'left');
  }
  drawSide(P, u, L);
  drawDash(P, u);

  // classifica: posizione, colore, numero e scuderia
  const rowH = 17 * ul, tx = 8 * u, ty = py + 31 * ul, tw = 164 * ul;
  const lead = order[0];
  ctx.font = '700 ' + 9.5 * ul + 'px "Formula1 Display", sans-serif';
  (LAPM ? [] : order).forEach((c, k) => {
    const y = ty + k * rowH;
    ctx.fillStyle = c.human ? 'rgba(25,150,175,0.82)' : 'rgba(8,14,20,0.58)';
    ctx.fillRect(tx, y, tw, rowH - 2);
    ctx.fillStyle = c.color; ctx.fillRect(tx + 19 * ul, y + 2, 4 * ul, rowH - 6);
    ctx.fillStyle = c.accent; ctx.fillRect(tx + 23 * ul, y + 2, 1.5 * ul, rowH - 6);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(String(k + 1), tx + 4 * ul, y + rowH / 2 - 1);
    ctx.fillStyle = '#ffd23f'; ctx.fillText(String(c.num), tx + 29 * ul, y + rowH / 2 - 1);
    ctx.fillStyle = '#fff'; ctx.fillText(c.tag, tx + 29 * ul + (c.num > 9 ? 16 : 9) * ul, y + rowH / 2 - 1, 70 * ul);
    ctx.textAlign = 'right'; ctx.fillStyle = '#d4e6ee';
    const gap = c.retired ? 'DNF' : k === 0 ? '' : '+' + ((progress(lead) - progress(c)) * DS / Math.max(240, c.speed || 0, 1) ).toFixed(1);
    ctx.fillText(gap, tx + tw - 3 * ul, y + rowH / 2 - 1);
  });

  // nome del Gran Premio durante la partenza (sotto agli avvisi, se ce ne sono)
  const gpY = Math.max(H * 0.17, HB.stackBot + 16 * u);
  if ((st === 'countdown' || (st === 'racing' && G.raceT < 2.2)) && CUR) {
    const a = st === 'racing' ? clamp((2.2 - G.raceT) / 0.8, 0, 1) : 1;
    ctx.globalAlpha = a;
    outText(CUR.gp.toUpperCase(), W / 2, gpY, 22 * u, '#ffffff', 'center');
    outText(CUR.circuit + ' · ' + CUR.city, W / 2, gpY + 22 * u, 10 * u, '#cfe0ea', 'center');
    ctx.globalAlpha = 1;
  }

  // semaforo di partenza
  if (st === 'countdown') {
    const y = Math.max(H * 0.30, gpY + 54 * u), r = 15 * u, gap = 40 * u;
    ctx.fillStyle = 'rgba(8,14,20,0.7)'; rrect(W / 2 - gap * 2.5, y - r - 10 * u, gap * 5, r * 2 + 20 * u, 14 * u); ctx.fill();
    for (let s = 0; s < 5; s++) {
      ctx.fillStyle = s < G.lights ? '#ff2a2a' : '#3a1313';
      ctx.beginPath(); ctx.arc(W / 2 + (s - 2) * gap, y, r, 0, TAU); ctx.fill();
      if (s < G.lights) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(W / 2 + (s - 2) * gap - 4 * u, y - 5 * u, r * 0.35, 0, TAU); ctx.fill(); }
    }
  }
  if (st === 'racing' && G.raceT < 1.2) {
    outText('GO!', W / 2, H * 0.30, 54 * u, '#45e07a', 'center');
  }

  // corsia box: indicazione grande al centro (limitatore / cronometro della sosta)
  if (P.pit && st === 'racing') {
    const pt = P.pit;
    if (pt.st === 'serve') { if (pt.svc < 0) { outText(L2('PENALITÀ ', 'PENALTY ') + (-pt.svc).toFixed(1), W / 2, H * 0.36, 30 * u, '#ff5a5a', 'center'); } else outText(Math.max(0, pt.dur - pt.svc).toFixed(1), W / 2, H * 0.36, 40 * u, '#ffd23f', 'center'); }
    else if (pt.st === 'in' || pt.st === 'out') { if (Math.floor(G.t * 3) % 2 === 0 || pt.st === 'out') outText(tr('limiter') + ' ' + Tyres.limitKmh(CUR.id), W / 2, H * 0.37, 17 * u, '#4cd6e8', 'center'); }
  }

  // avvisi temporanei in alto al centro: BOX/pit (selettore e messaggi), bandiere, giro veloce, radio. Si impilano senza mai sovrapporsi
  let ys = Math.max(L.popY, topDomBottom());
  ys = drawRC(u, ys, L.popCx, L.popW);
  if (G.banner && ys + 44 * u < HB.maxY) ys = drawBanner(u, ys, L.popCx, L.popW);
  if (window.Comms && (st === 'racing' || st === 'finishing' || st === 'paused')) ys = Comms.draw(ctx, W, H, u, ys, L.popCx, L.popW, HB.maxY);
  easePush(L, ys);
  if (G.wrongT > 0.6) {
    if (Math.floor(G.t * 4) % 2 === 0) outText(tr('wrong'), W / 2, H * 0.42, 28 * u, '#ff4747', 'center');
  }
  if (st === 'finishing') outText(tr('finish'), W / 2, H * 0.34, 46 * u, '#fff', 'center');
}
// banner "giro veloce / penalità" (viola o rosso), nella pila degli avvisi
function drawBanner(u, y, cx, wMax) {
  const b = G.banner, w = Math.min(wMax, 260 * u), h = 44 * u, x = cx - w / 2;
  const a = clamp(b.t / 0.4, 0, 1);
  ctx.globalAlpha = a;
  const grd = ctx.createLinearGradient(x, y, x + w, y); grd.addColorStop(0, b.warn ? '#a11616' : '#6b24b8'); grd.addColorStop(1, b.warn ? '#e03030' : '#a14df0');
  ctx.fillStyle = grd; rrect(x, y, w, h, 10 * u); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 ' + 10.5 * u + 'px "Formula1 Display", sans-serif'; ctx.fillText(b.text, cx, y + 14 * u, w - 14 * u);
  ctx.font = '900 ' + 16 * u + 'px "Formula1 Display", sans-serif'; ctx.fillText(b.time, cx, y + 32 * u, w - 14 * u);
  ctx.globalAlpha = 1;
  return y + h + 6 * u;
}

/* ---- pausa: mappa grande + pannello opzioni, aperti insieme dal tocco sulla minimappa ---- */
const pmCv = $('pmapCv'), pmCtx = pmCv.getContext('2d'); let pmCap = '';
function drawPauseMap() {
  if (!bigMini || $('pause').classList.contains('hidden')) return;
  const s = Math.round(pmCv.getBoundingClientRect().width); if (s < 40) return;
  if (pmCv.width !== s * DPR) { pmCv.width = pmCv.height = s * DPR; }
  pmCtx.setTransform(DPR, 0, 0, DPR, 0, 0); pmCtx.clearRect(0, 0, s, s);
  drawMapOn(pmCtx, bigMini, 0, 0, s, Math.max(3.4, s / 56));
  const cap = (CUR ? CUR.gp + ' · ' + CUR.circuit : '') + (G.laps && G.mode !== 'lap' ? ' · ' + tr('lap') + ' ' + Math.min(G.laps, Math.max(1, (G.player && G.player.crossings) || 1)) + '/' + G.laps : '');
  if (cap !== pmCap) { pmCap = cap; $('pmapCap').textContent = cap; }
}

/* ------------------------------ ciclo ---------------------------------- */
let last = 0, acc = 0;
const STEP = 1 / 120;
const DBG = { hold: false };                           // solo per i test: ferma l'avanzamento in tempo reale (si va avanti con __apex.sim)
/* ------------------------------ schermata iniziale: sfondo di gara + menu principale ------------------------------
   Lo sfondo è una gara vera, giocata dal motore del gioco con le 22 auto guidate dall'IA (stessa simulazione del menu), ripresa da una regia di camera:
   gruppo di auto, inseguimento di una vettura, camera fissa a bordo pista in curva, vista alta e larga, leader. Non è collegato a nessun salvataggio:
   non legge né scrive la carriera, i setup o le impostazioni; gira solo finché la schermata iniziale (o una sua sotto-schermata) è aperta. */
const DEMO_SHIFT = 0.13;                               // quota di larghezza di cui il soggetto è spostato a destra, lontano dal menu
const DEMO = { lx: undefined, ly: 0, lvx: 0, lvy: 0, on: false, t: 0, track: -1, trackT: 0, shot: null, last: '', fadeA: 1, ph: 'in', prof: null };
/* L'animazione di sfondo NON è più una gara simulata: è una coreografia calcolata (cinematica), così auto e camera sono fluide e il telefono non lavora per niente.
   Le 22 auto scorrono lungo la mezzeria della pista vera con un profilo di velocità ricavato dalla curvatura (frenate in curva, accelerazioni sui rettilinei) tarato sul
   tempo sul giro del record del circuito; ognuna è la stessa traiettoria ritardata di un certo tempo (gruppetti) con una piccola oscillazione di ritardo (sorpassi) e
   corsie diverse. La posizione di ogni auto e della camera è una FUNZIONE CONTINUA DEL TEMPO (nessun passo di simulazione, nessuna interpolazione): niente scatti. */
/* LINEA LISCIA DEL TITOLO: la mezzeria della pista (dati reali) ha piccole irregolarità: sulla camera ravvicinata fanno "tremare" la direzione delle auto (fino a ±2°)
   e la velocità. Per l'animazione del titolo posizione, direzione e curvatura vengono lisciate con una gaussiana circolare (σ in campioni di pista). */
function gsmooth(arr, sig) {
  const N = arr.length, R = Math.max(1, Math.ceil(sig * 3)), w = new Float64Array(2 * R + 1); let s = 0;
  for (let k = -R; k <= R; k++) { w[k + R] = Math.exp(-k * k / (2 * sig * sig)); s += w[k + R]; }
  const out = new Float32Array(N);
  for (let i = 0; i < N; i++) { let a = 0; for (let k = -R; k <= R; k++) a += w[k + R] * arr[((i + k) % N + N) % N]; out[i] = a / s; }
  return out;
}
const DEMO_SIG = { line: 4, head: 3, kap: 5, vel: 4 };
function demoProfile() {
  const { N, ds, C } = TR, U = 6.207, vmax = 325 / 3.6 * U;
  const X = new Float64Array(N), Y = new Float64Array(N); for (let i = 0; i < N; i++) { X[i] = C[i].x; Y[i] = C[i].y; }
  const sx = gsmooth(X, DEMO_SIG.line), sy = gsmooth(Y, DEMO_SIG.line), sa0 = new Float64Array(N);
  for (let i = 0; i < N; i++) { const p = (i - 1 + N) % N, n = (i + 1) % N; sa0[i] = Math.atan2(sy[n] - sy[p], sx[n] - sx[p]); }
  const ux = new Float64Array(N), uy = new Float64Array(N); for (let i = 0; i < N; i++) { ux[i] = Math.cos(sa0[i]); uy[i] = Math.sin(sa0[i]); }
  const cx = gsmooth(ux, DEMO_SIG.head), cy = gsmooth(uy, DEMO_SIG.head), sa = new Float32Array(N);          // la direzione si liscia come vettore (niente salti a ±π)
  for (let i = 0; i < N; i++) sa[i] = Math.atan2(cy[i], cx[i]);
  const kr = new Float64Array(N); for (let i = 0; i < N; i++) kr[i] = Math.abs(wrapAng(sa[(i + 1) % N] - sa[(i - 1 + N) % N])) / (2 * ds);
  const k = gsmooth(kr, DEMO_SIG.kap);
  const v = new Float32Array(N), Tc = new Float64Array(N + 1);
  const aAcc = vv => Math.max(3, 12 * (1 - Math.pow(vv / U / 92, 2))) * U;
  function run(aLatM) {
    const aL = aLatM * U, aDec = 42 * U;
    for (let i = 0; i < N; i++) v[i] = Math.min(vmax, Math.sqrt(aL / Math.max(k[i], 1e-5)));
    for (let r = 0; r < 2 * N; r++) { const i = (N - 1 - r % N + N) % N, n = (i + 1) % N; v[i] = Math.min(v[i], Math.sqrt(v[n] * v[n] + 2 * aDec * ds)); }
    for (let r = 0; r < 2 * N; r++) { const i = r % N, p = (i - 1 + N) % N; v[i] = Math.min(v[i], Math.sqrt(v[p] * v[p] + 2 * aAcc(v[p]) * ds)); }
    const vs = gsmooth(v, DEMO_SIG.vel); for (let i = 0; i < N; i++) v[i] = vs[i];                       // velocità senza spigoli: nessuno "strattone" in frenata e in uscita di curva
    let T = 0; for (let i = 0; i < N; i++) { T += 2 * ds / (v[i] + v[(i + 1) % N]); Tc[i + 1] = T; }
    return T;
  }
  const target = (CUR && CUR.recT ? CUR.recT : 85) * 1.04;
  let lo = 18, hi = 95;
  for (let it = 0; it < 14; it++) { const mid = (lo + hi) / 2; if (run(mid) > target) lo = mid; else hi = mid; }
  const T = run((lo + hi) / 2);
  return { v, Tc, T, N, sx, sy, sa };
}
function demoSetup() {
  DEMO.prof = demoProfile(); const R = Math.random;
  const cs = G.cars.slice().sort(() => R() - 0.5);
  let tau = 0;
  cs.forEach((c, r) => {
    if (r) tau += R() < 0.8 ? 0.3 + 0.25 * R() : 1.2 + 1.4 * R();                      // gruppetti con vuoti fra l'uno e l'altro
    c.dm = { rank: r, tau, ta: 0.08 + 0.05 * R(), tw: 2 * Math.PI / (9 + 8 * R()), tp: R() * 6.28,                // oscillazione del ritardo (sorpassi)
             lb: (r % 2 ? 1 : -1) * 0.36, la: (0.05 + 0.02 * R()) * (HALF < 34 ? 0.5 : 1), lw: 2 * Math.PI / (6 + 5 * R()), lp: R() * 6.28, g: 1 };
    c.retired = false; c.wreck = false; c.finished = false; c.input = c.input || { steer: 0, throttle: 0, brake: 0 }; c.shiftT = 0;
  });
  DEMO.order = cs;
}
function demoPose(c, t) {
  const P = DEMO.prof, { N } = TR, SX = P.sx, SY = P.sy, SA = P.sa, d = c.dm;
  let u = t - d.tau - d.ta * Math.sin(d.tw * t + d.tp); u = ((u % P.T) + P.T) % P.T;
  let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P.Tc[m] <= u) lo = m; else hi = m; }
  const i0 = lo, i1 = (lo + 1) % N, f = (u - P.Tc[i0]) / Math.max(1e-6, P.Tc[i0 + 1] - P.Tc[i0]);
  const cx = SX[i0] + (SX[i1] - SX[i0]) * f, cy = SY[i0] + (SY[i1] - SY[i0]) * f, ang = SA[i0] + wrapAng(SA[i1] - SA[i0]) * f;
  const sp = P.v[i0] + (P.v[i1] - P.v[i0]) * f, arg = d.lw * t + d.lp;
  const lat = HALF * (d.lb + d.la * Math.sin(arg)), dlat = HALF * d.la * d.lw * Math.cos(arg);
  const a = ang + Math.atan2(dlat, sp);
  c.x = cx - Math.sin(ang) * lat; c.y = cy + Math.cos(ang) * lat; c.a = a; c.speed = sp; c.vx = sp * Math.cos(a); c.vy = sp * Math.sin(a);
  c.idx = i0; c.lat = lat; c.d = Math.abs(lat);
  c.steer = clamp(TR.KAP[i0] * L_WHEEL, -1, 1);
  const dv = P.v[(i0 + 4) % N] - P.v[i0], kmh = sp * 0.58;
  if (!d.br && dv < -14) { d.br = 1; d.brT = t; } else if (d.br && dv > -5 && Math.abs(t - d.brT) > 0.35) d.br = 0;          // luce dei freni con isteresi: niente lampeggio
  const thT = d.br ? 0 : dv > 6 ? 1 : 0.75; d.th = d.th === undefined ? thT : d.th + (thT - d.th) * 0.15;                  // gas morbido
  c.input.throttle = d.th; c.input.brake = d.br ? 1 : 0;
  let g = d.g || 1;
  while (g < 8 && kmh / GEAR_K[g] * 1000 > 11000) g++;
  while (g > 1 && kmh / GEAR_K[g] * 1000 < 6200) g--;
  d.g = g; c.gear = g; c.rpm = clamp(kmh / GEAR_K[g] * 1000, RPM_IDLE, RPM_MAX);
}
function demoPoseAll(t) { for (const c of G.cars) demoPose(c, t); }
function demoLoad() {
  const list = TRACKS.filter(t => !t.cancelled), other = list.filter(t => t.id !== DEMO.track), pool = other.length ? other : list;
  const t = pool[Math.floor(Math.random() * pool.length)];
  DEMO.track = t.id; DEMO.trackT = 0;
  if (!CUR || CUR.id !== t.id) loadTrack(t.id);
  G.mode = null; G.state = 'menu'; G.autopilot = true; G.suOn = false; G.su = null; G.wx = null; G.freezeCam = true;
  G.laps = 999; resetRace(true);
  demoSetup();
  DEMO.t = 20 + Math.random() * 40; demoPoseAll(DEMO.t);                   // si parte da un punto a caso della coreografia
  G.shake = 0; G.rumble = 0; DEMO.shot = null;
}
function demoNext() {
  let type; do { type = ['pack', 'chase', 'side', 'lead'][Math.floor(Math.random() * 4)]; } while (type === DEMO.last);   // solo inquadrature ravvicinate
  DEMO.last = type;
  const bz = baseZoom(), cs = DEMO.order, R = Math.random;
  const s = { type, t0: DEMO.t, dur: 7 + R() * 5, z: bz * 2.4, dir: R() < 0.5 ? -1 : 1, rot0: 0 };
  if (type === 'chase') { s.car = cs[Math.floor(R() * cs.length)]; s.z = bz * (2.5 + R() * 0.4); s.dur = 6 + R() * 3; }
  if (type === 'lead') { s.car = cs[0]; s.z = bz * 2.3; }
  if (type === 'pack') {                                                  // un gruppetto: un'auto e quelle che la seguono entro ~1,3 s
    const k = Math.floor(R() * (cs.length - 2)), grp = [cs[k]];
    for (let j = k + 1; j < cs.length && cs[j].dm.tau - cs[k].dm.tau < 1.6 && grp.length < 4; j++) grp.push(cs[j]);
    s.grp = grp; s.z = bz * (1.75 + R() * 0.3);
  }
  if (type === 'side') {                                                  // camera ferma a bordo pista nella curva che la prima auto raggiunge fra ~3,5 s
    const lead = cs[0], ahead = clamp(Math.round(Math.max(160, lead.speed || 300) * 3.4 / TR.ds), 60, Math.floor(TR.N / 3)), i0 = (lead.idx + ahead) % TR.N;
    let bi = i0, bk = -1;
    for (let k = -45; k <= 45; k++) { const i = (i0 + k + TR.N) % TR.N, kv = Math.abs(TR.KAP[i] || 0); if (kv > bk) { bk = kv; bi = i; } }
    s.x = TR.C[bi].x; s.y = TR.C[bi].y; s.z = bz * (1.7 + R() * 0.4); s.rot0 = (R() - 0.5) * 0.3; s.dur = 8 + R() * 2;
  }
  DEMO.shot = s;
}
function demoAim(s, t) {   // inquadratura in funzione del tempo: il soggetto sta nella metà destra dello schermo (a sinistra c'è il menu)
  const e = t - s.t0; let x, y, z = s.z * (1 + 0.012 * e), rot = 0;
  if (s.type === 'chase' || s.type === 'lead') { const c = s.car; x = c.x; y = c.y; rot = Math.sin(e * 0.5) * 0.05; }
  else if (s.type === 'pack') { x = 0; y = 0; for (const c of s.grp) { x += c.x; y += c.y; } x /= s.grp.length; y /= s.grp.length; }
  else { x = s.x; y = s.y; rot = s.rot0; }
  return { x: x - Math.cos(rot) * W * DEMO_SHIFT / z, y: y + Math.sin(rot) * W * DEMO_SHIFT / z, z, rot };
}
function demoFrame(dt) {
  DEMO.t += dt;
  G.shake = 0; G.rumble = 0;
  demoPoseAll(DEMO.t);
  if (!DEMO.shot) { demoNext(); DEMO.ph = 'in'; DEMO.fadeA = Math.max(DEMO.fadeA, 0.01); }
  let s = DEMO.shot;
  if (DEMO.ph === 'run' && DEMO.t - s.t0 > s.dur) DEMO.ph = 'out';
  if (DEMO.ph === 'out') {
    DEMO.fadeA = Math.min(1, DEMO.fadeA + dt / 0.22);
    if (DEMO.fadeA >= 1) {
      DEMO.trackT += s.dur;
      if (DEMO.trackT > 150) { demoLoad(); }                              // ogni ~2,5 minuti un altro circuito
      demoNext(); s = DEMO.shot; DEMO.ph = 'in';
    }
  } else if (DEMO.ph === 'in') { DEMO.fadeA = Math.max(0, DEMO.fadeA - dt / 0.45); if (DEMO.fadeA <= 0) DEMO.ph = 'run'; }
  const a = demoAim(s, DEMO.t);
  cam.x = a.x; cam.y = a.y; cam.zoom = a.z; cam.rot = a.rot;               // la camera è esattamente la funzione del tempo: nessun inseguimento con ritardo
  drawWorld();
  // suono: i motori delle auto sentiti dalla camera (con effetto Doppler); la velocità della camera si ricava dal suo spostamento (nei tagli di inquadratura vale 0)
  if (window.EngSnd) {
    const dd = Math.max(dt, 1e-3), jump = DEMO.lx === undefined ? 1e9 : Math.hypot(cam.x - DEMO.lx, cam.y - DEMO.ly);
    if (jump > 350) { DEMO.lvx = 0; DEMO.lvy = 0; }
    else { const kk = Math.min(1, dd * 8); DEMO.lvx += ((cam.x - DEMO.lx) / dd - DEMO.lvx) * kk; DEMO.lvy += ((cam.y - DEMO.ly) / dd - DEMO.lvy) * kk; }
    DEMO.lx = cam.x; DEMO.ly = cam.y;
    EngSnd.frameDemo(dt, G, { x: cam.x, y: cam.y, vx: DEMO.lvx, vy: DEMO.lvy, rot: cam.rot, z: cam.zoom, hw: W / 2 }, DEMO.fadeA < 0.95);
  }
  if (DEMO.fadeA > 0.004) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = 'rgba(3,5,8,' + DEMO.fadeA.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
}
function showTitle() {
  if (DEMO.on) return;
  DEMO.on = true; DEMO.ph = 'in'; DEMO.fadeA = 1;
  show('menu', false); show('results', false); show('pause', false); show('btnSettings', false); show('mapBtn', false);
  if (window.Home3D) Home3D.hide();
  demoLoad(); show('title', true);
}
function hideTitle() { if (!DEMO.on) return; DEMO.on = false; DEMO.shot = null; DEMO.lx = undefined; show('title', false); G.freezeCam = false; if (window.EngSnd) EngSnd.silence(); if (window.Music) Music.bed(1); }
// dal titolo si entra nel menu: la gara di sfondo si chiude e la simulazione ricomincia dalla pista della carriera
function enterMenu(tab) {
  hideTitle(); toMenu(); setTab(tab || 'home');
  cam.zoom = baseZoom(); { const f = followTarget(); cam.x = f.x; cam.y = f.y; }
}
$('ttPlay').addEventListener('click', () => enterMenu('home'));
$('ttLoad').addEventListener('click', () => Saves.open('career', 'load', { onDone: () => enterMenu('home') }));
$('ttSet').addEventListener('click', () => openSettings());
$('ttNew').addEventListener('click', () => newGame());
$('fmHome').addEventListener('click', () => showTitle());
$('hSave').addEventListener('click', () => Saves.open('career', 'save'));
function titleKey(e) {
  const bs = [...document.querySelectorAll('#ttList .tt-b')], i = bs.indexOf(document.activeElement);
  if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { e.preventDefault(); bs[(i + (e.code === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus(); uiTick(); }
  else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); (i >= 0 ? bs[i] : $('ttPlay')).click(); }
}
// click dei menu: un tick sobrio su pulsanti di titolo, slot, impostazioni e schede
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#title button, #slots button, #settings button, #nmpick button, #confirm button, .fm-back, #hSave')) uiTick(); }, true);
function uiTick() { if (!Snd.on) return; Snd.init(); Snd.resume(); Snd.tick(); }

/* ------------------------------ salvataggi: carriera (10 slot) · setup (5 slot, vedi saves.js e garage.js) ------------------------------ */
function careerSnapshot() {
  const D = Champ.data, i = Champ.teamIdx(), t = TEAMS[i] || null, S = i >= 0 ? Champ.standings(i) : null;
  const me = S ? S.drivers.find(d => d.you) : null, rank = me ? S.drivers.indexOf(me) + 1 : 0;
  const meta = { team: t ? t.name : '', short: t ? t.short : '', teamKey: t ? t.key : '', teamIdx: i, num: t ? (D.num && Number.isInteger(D.num.p) ? D.num.p : t.num0) : null, color: t ? t.body : '#888',
    season: D.season, done: Champ.done().length, total: Champ.cal().length, pts: me ? me.pts : 0, rank: me && S.rounds ? rank : 0 };
  const opt = {}; ['segLen', 'segDiff', 'segAssist'].forEach(k => { const v = store('opt.' + k); if (v != null) opt[k] = v; });
  const custom = window.Custom ? Custom.snapshot() : null;
  return { v: 1, meta, data: { custom, champ: JSON.parse(JSON.stringify(D)), free: { team: TEAMS[FREE.team].key, track: FREE.track, kind: FREE.kind, nums: JSON.parse(JSON.stringify(FREE.nums)) }, opt } };
}
function careerApply(d) {
  if (!d || !Champ.restore(d.champ)) return false;
  if (d.custom && window.Custom) Custom.restore(d.custom);
  if (d.free) { store('free.team', d.free.team); store('free.track', String(d.free.track)); store('free.kind', d.free.kind); store('free.nums', JSON.stringify(d.free.nums || {})); loadFree(); }
  if (d.opt) for (const k in d.opt) { store('opt.' + k, String(d.opt[k])); if (SEGS[k]) SEGS[k](); }
  CP.sel = -1; MCTX = hasSeason() ? 'champ' : 'free'; syncCtx(); homeTarget = homeNear = hasSeason() ? Champ.teamIdx() : FREE.team;
  const bl = parseFloat(store('best.' + selectedId)); G.best = isFinite(bl) ? bl : null;
  return true;
}
function setupInfo() {
  const t = TEAMS[G.playerTeam] || TEAMS[0], nm = MCTX === 'champ' && hasSeason() ? Champ.data.num : FREE.nums[t.key];
  return { name: t.name, color: t.body, num: nm && Number.isInteger(nm.p) ? nm.p : t.num0, track: trackById(selectedId).gp || trackById(selectedId).name };
}
if (window.Custom) Custom.init({ teams: TEAMS, teamIdx: () => (hasSeason() ? Champ.teamIdx() : FREE.team), toast, reload: loadTeamImage, confirm: (t, x, ok, fn, no) => askConfirm(t, x, ok, fn, { no, warn: true }) });
Saves.init({
  toast, tick: uiTick,
  confirm: (t, x, ok, no, fn, warn) => askConfirm(t, x, ok, fn, { no, warn }),
  career: { hasProgress: () => hasSeason(), snapshot: careerSnapshot, apply: careerApply },
  setup: { info: setupInfo, get: () => Garage.getVals(), apply: v => Garage.applyVals(v) }
});
// NEW GAME: azzera solo la carriera in corso (mai gli slot). Se ha progressi non salvati in nessuno slot si chiede conferma.
function newGame() {
  const go = () => {
    Champ.wipe(); CP.sel = -1; MCTX = 'free'; syncCtx(); homeTarget = homeNear = FREE.team; Saves.career.markSynced();
    enterMenu('champ'); toast('New career: pick your team');
  };
  if (Saves.career.dirty()) askConfirm('START A NEW GAME?', 'Your current career has progress that is not saved in any slot and will be lost.\n\nYour save slots are not touched: nothing saved is ever deleted.', 'YES – NEW GAME', go, { no: 'NO – CANCEL', warn: true });
  else go();
}

function frame(ts) {
  const dt = Math.min(0.1, (ts - last) / 1000 || 0); last = ts;
  if (window.Music) { Music.sync(G.state === 'menu' && Snd.on); if (DEMO.on && window.EngSnd && EngSnd.demoBusy) DEMO.busyT = 1.5; else DEMO.busyT = Math.max(0, (DEMO.busyT || 0) - dt); Music.bed(DEMO.on && DEMO.busyT > 0 ? 0.8 : 1); }   // sotto la gara di sfondo i motori prevalgono: la musica scende          // musica dei menu: solo nel menu, muta appena inizia qualifica/gara/prova/giro libero
  if (DEMO.on && G.state !== 'menu') hideTitle();
  if (G.state === 'menu') { acc = 0; if (DEMO.on) demoFrame(dt); else menuPad(); requestAnimationFrame(frame); return; }   // il menu ha il suo schermo: la gara resta ferma (sotto il titolo corre la gara di sfondo)
  acc += dt; if (DBG.hold) acc = 0;
  if (G.state === 'quali' && (!Q.S || (Q.S.phase !== 'run' && Q.S.phase !== 'done'))) { acc = 0; if (window.Comms) Comms.update(dt); }     // briefing: la fisica resta ferma, la radio continua
  if (G.slow && !tsAllowed() && G.state !== 'paused') { G.slow = false; syncTs(); }                  // TS si spegne da solo a fine gara, ritiro o menu
  const tsT = G.slow && G.state !== 'paused' ? TS_K : 1;                                           // in pausa si torna a tempo reale (la scelta di TS resta)
  TSV += (tsT - TSV) * (1 - Math.exp(-dt * 9)); if (Math.abs(tsT - TSV) < 0.004) TSV = tsT;        // rampa morbida: ~0.3 s per entrare/uscire dal rallentatore
  let n = 0;
  while (acc >= STEP && n < 12) { RDT = STEP; update(STEP * TSV); RDT = 0; acc -= STEP; n++; }
  if (n >= 12) acc = 0;
  drawWorld(); drawHUD(); if (G.state === 'paused') drawPauseMap();
  drawSlider();
  if (G.cine) {                                                                // finale: bande da film, buio progressivo, scritta; la radio resta sopra al buio
    const u = clamp(Math.min(W, H) / 400, 0.8, 1.5);
    Incident.drawOverlay(ctx, G.cine, W, H, u, { title: tr('over'), sub: tr(G.cineWhy === 'crash' ? 'overCrash' : 'overSub') });
    if (window.Comms) Comms.draw(ctx, W, H, u, H * 0.085 + 14 * u);
  }
  if (window.Tyres) { updatePick(dt); updateBoxUI(); }
  requestAnimationFrame(frame);
}

/* ------------------------------ avvio ---------------------------------- */
makeSprites();
TEAMS.forEach(t => { t.spr = makeCarSprites(t); loadTeamImage(t); });
syncCtx();
homeTarget = homeNear = hasSeason() ? Champ.teamIdx() : FREE.team;      // la giostra parte dalla tua scuderia
loadTrack(selectedId);
resize();
toMenu();
cam.zoom = baseZoom();
{ const f = followTarget(); cam.x = f.x; cam.y = f.y; }
if (!window.__apexNoTitle) showTitle();                    // si parte dal menu principale con la gara di sfondo
addEventListener('resize', () => { if (G.state === 'menu' && (TAB === 'champ' || TAB === 'free')) centerCard(TAB === 'free' ? FREE.track : selectedId, false); });
// il carattere del gioco (Formula1 Display) deve essere pronto prima di disegnare testo sul canvas: Regular, Bold e i glifi : ; presi dal Regular
Promise.race([
  Promise.all(['500 16px "Formula1 Display"', '900 16px "Formula1 Display"'].map(f => document.fonts.load(f))).then(() => document.fonts.load('900 16px "Formula1 Display"', ':;')),
  new Promise(r => setTimeout(r, 3000))
]).catch(() => {}).then(() => requestAnimationFrame(frame));

// piccolo hook per test automatici / debug
window.__apex = {
  DEMO, demoFrame, demoPoseAll, demoLoad,
  Strat: window.Strat, stx, Champ: window.Champ, stShow, champEnd, raceClassify, champBox, Q, qCar, qSolo, qRows, qGo, qEnd, qBegin, qShow, qPreview, qRival, qDelta, qAbort, qAtt, startGrid,
  G, TR, DECOR, cam, diffCfg,
  sim(seconds, opts) {
    opts = opts || {};
    const steps = Math.round(seconds / STEP);
    for (let i = 0; i < steps; i++) { if (opts.bot) opts.bot(STEP); update(STEP); }
  },
  KEYS, TEAMS, ENTRIES, FREE, startChamp, startPractice, startFreeLap, freeGo, again, endButtons, syncCtx, renderChamp, renderFree, newSeason, startSeason, Sys, gapsOf, sysEnv, playerOT, playerMode, showResults, aiDrive, RC, rcStartFault, rcStartSC, rcStartVSC, rcGreen, rcCap, penalize, rcPitSaving, inYellow, secYellow, secOf, wd, leaderOf, toggleBox, pitLogic, DBG, startBlow, blowCap, crashHit, startWreck, Crash: window.Crash, SK, blowYaw, BLOW, tyreAlerts, Tyres, Incident, get cine() { return G.cine; }, get PIT() { return PIT; }, tyreEnv, pitLimitU,
  toMenu, lapsFor, applyRaceLen, startRace, doStartRace, trackById, askConfirm, closeConfirm, cancelBox, updatePick, updateBoxUI, updateLenLabels, get selectedId() { return selectedId; }, set selectedId(v) { selectedId = v; }, TRACKS, loadTrack, buildTrack, setTab, stepTab, stepCards, champCar, freeCar, menuSelect, menuBack, get TAB() { return TAB; },
  start(laps, autopilot, id, mode, skipWarn, setup, gmode) {
    G.mode = gmode || 'champ';
    if (mode != null) { G.lenMode = mode; G.lapsOverride = 0; } else { G.lapsOverride = laps > 0 ? laps : 0; if (!laps) G.lenMode = 0; }
    G.skipWarn5 = skipWarn !== false; G.qSkip = true; G.setupOff = !setup; if (id) { selectedId = id; } doStartRace(id);
    if (autopilot) { const p = G.player; G.autopilot = true; p.ai = { skill: 0.97, lane: 0, laneBase: 0, aLat: 820, aBrake: 800, look: 0 }; }
  },
  overview(w, h) {
    // inquadra tutta la pista
    const B = TR.bounds; resize();
    const sc = Math.min(W / (B.maxx - B.minx + 1000), H / (B.maxy - B.miny + 1000));
    cam.x = (B.minx + B.maxx) / 2; cam.y = (B.miny + B.maxy) / 2; cam.zoom = sc;
    G.shake = 0; G.rumble = 0; G.freezeCam = true; drawWorld();
  },
  fitOverview() { return this.overview(); }
};
Object.assign(window.__apex, { drawWorld, demoPose, DEMO, showTitle, hideTitle, enterMenu, newGame, openSettings, FXS, SEGS, careerSnapshot, careerApply, setupInfo, uiTick });
})();
