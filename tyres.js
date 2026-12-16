/* =====================================================================
   tyres.js — modello degli pneumatici e parametri dei pit stop
   ---------------------------------------------------------------------
   Questo file contiene (1) TUTTI i parametri modificabili del sistema
   gomme/box e (2) il modello fisico, senza dipendere da game.js.

   Tutti i numeri sono marcati con la loro origine:
     [PDF]  scheda dati "F1 2026 – Gomme, strategia e tempi" fornita col progetto
     [PIR]  Pirelli Motorsport (racingspot / press kit)
     [FIA]  regolamento sportivo FIA 2026 e competition notes Pirelli
     [GAME] valore di calibrazione del gioco (le gare durano 2-8 giri invece
            di ~57, i circuiti sono sagome semplificate): modificabile.

   Temperature: il modello distingue SEMPRE tre cose, come chiesto:
     Ts  = temperatura superficiale del battistrada (quella che mostra il volante)
     Tc  = temperatura interna / di carcassa (più lenta, più bassa di Ts)
     Tg  = temperatura "efficace" per l'aderenza = mix di Ts e Tc
   e quattro fenomeni diversi:
     usura normale        : consumo meccanico, cresce coi giri e con lo stile di guida
     degrado termico      : usura accelerata con Ts oltre la finestra (irreversibile)
     graining             : superficie fredda che scivola, strappi in gomma (REVERSIBILE)
     blistering           : carcassa oltre il limite per troppo tempo, bolle (IRREVERSIBILE,
                            porta al cedimento della gomma)
   ===================================================================== */
(function () {
'use strict';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const CFG = window.APEX_TYRES = {

  /* ------------------------------ scala di gioco ------------------------------ */
  baseLapMs: 90000,        // [PDF] giro di riferimento usato per trasformare ms/giro in aderenza
  lifeScale: 0.40,         // [GAME] giri di gioco per ogni giro "vero" di vita utile. Le gare di gioco
                           //        durano 2-8 giri: con 0,40 la Soft (18 giri veri) dura ~7 giri di gioco a ritmo
                           //        di riferimento (~5-6 con lo stile aggressivo dell'IA)
  fullLifeScale: 1.6,      // [GAME] calibrazione della GARA COMPLETA (giri veri): i moltiplicatori di usura in gara valgono in media ~1,5-2,3 (stile di guida, temperatura, traiettoria),
                           //        quindi con la vita "da scheda" a scala 1 l'IA farebbe 2-7 soste. Con 1,6 i pit stop tornano F1-credibili (1-2 soste a Melbourne, Spa, Monaco; 2-3 a Madrid;
                           //        4 sul più severo, Barcellona). Mezza gara = metà di questo valore (stessa strategia in scala); 5 giri = nessuna usura.
  lifeEff: 0.8,            // [GAME] la gomma PIÙ consumata delle quattro (quella che decide la sosta) dura ~80 % della media: si usa per consigli e stime
  feel: 2.8,               // [GAME] amplificazione ms/giro -> aderenza, così la perdita si SENTE alla guida
  trackTemp: 35,           // [GAME] °C dell'asfalto di riferimento (usato se la pista non ha una severità nota)
  trackTempBySev: { bassa: 32, media: 36, alta: 40 },   // [PIR] le piste "severe" sono quelle calde/abrasive (Barcellona 2026 ha toccato 52 °C)
  blanketTemp: 70,         // [FIA] coperte termiche: massimo ~70 °C per le slick
  startBelowWindow: 8,     // [GAME] alla partenza (dopo il giro di formazione) le gomme sono a 'inizio finestra' meno 8 °C

  /* ------------------------------ mescole ------------------------------ */
  // window = finestra operativa del battistrada in °C. Valori pubblicati da Pirelli (2019): C4 90-120,
  // C3 105-135, C2 110-135 (C1 110-140, C5 85-115). Pirelli non pubblica le finestre 2026 per mescola, quindi
  // si usano come base; ampiezza ~30 °C come dichiarato da Pirelli ("Seeing through the window").  [PIR]
  // deltaMs = distacco di passo a gomma nuova (Soft 0 / Medium +400 / Hard +800)  [PDF]
  // deg    = ms persi per ogni giro di età;  life = vita utile in giri (per severità della pista)  [PDF]
  compounds: {
    S: { key: 'S', name: 'SOFT',   nameIt: 'MORBIDA', color: '#ee2a35', text: '#fff', pirelli: 'C4', window: [90, 120],  deltaMs: 0,
         deg: { bassa: 60, media: 120, alta: 280 },  life: { bassa: 22, media: 18, alta: 12 } },
    M: { key: 'M', name: 'MEDIUM', nameIt: 'MEDIA',   color: '#ffd23f', text: '#222', pirelli: 'C3', window: [105, 135], deltaMs: 400,
         deg: { bassa: 40, media: 80, alta: 250 },   life: { bassa: 32, media: 28, alta: 20 } },
    H: { key: 'H', name: 'HARD',   nameIt: 'DURA',    color: '#f4f4f4', text: '#222', pirelli: 'C2', window: [110, 135], deltaMs: 400 * 2,
         deg: { bassa: 25, media: 50, alta: 200 },   life: { bassa: 45, media: 38, alta: 27 } }
  },
  order: ['S', 'M', 'H'],  // Inter e Full Wet non sono implementate: il progetto non ha la pioggia

  cliffMs: 150,            // [PDF] ms in più per ogni giro oltre la vita utile (cumulativo)

  // severità (usura) per circuito, id come in tracks.js. Default 'media'.
  //  bassa : Miami, Spa, Monza (esempi della scheda [PDF]) + Jeddah (abrasività 2/5 [PIR])
  //  alta  : Barcellona caldo, Madring, Qatar [PDF]; Bahrain (abrasività 5/5 [PIR]); Suzuka e Silverstone
  //          ("distruggi-gomme" per i carichi sulla carcassa [Motorsport Magazine / F1Technical])
  severityDefault: 'media',
  severity: { 5: 'bassa', 6: 'bassa', 12: 'bassa', 15: 'bassa', 3: 'alta', 4: 'alta', 9: 'alta', 11: 'alta', 16: 'alta', 23: 'alta' },

  /* ------------------------------ temperature ------------------------------ */
  thermal: {
    // fasce rispetto alla finestra [lo, hi] del battistrada (Ts):
    //   cold  : Ts < lo - lowMargin      troppo fredda  (graining, perdita di grip)
    //   low   : lo - lowMargin <= Ts < lo  un po' bassa
    //   opt   : lo <= Ts <= hi             ottimale
    //   hot   : hi < Ts <= hi + hotMargin  troppo calda (grip e durata calano)
    //   crit  : Ts > hi + hotMargin  o carcassa oltre il limite: degrado termico / rischio blistering
    // "uscire di ~10 °C dalla finestra fa perdere il picco di grip" [PIR, Isola]
    lowMargin: 10, hotMargin: 10,
    carcassOffset: 8,      // [GAME] a regime la carcassa è ~8 °C più fredda del battistrada
    carcassCrit: 5,        // [GAME] blistering se Tc > hi + 5 °C a lungo (surriscaldamento INTERNO)
    tauUp: 4.0,            // [GAME] s: costante di tempo di riscaldamento della superficie
    tauDown: 5.5,          // [GAME] s: raffreddamento della superficie (più rapido a velocità alta)
    tauPit: 25,            // [GAME] s: raffreddamento in corsia box (coperte/ferma, aria quasi ferma)
    tauCarcass: 35,        // [GAME] s: la carcassa segue la superficie lentamente
    wSurface: 0.6,         // [GAME] peso di Ts nella temperatura efficace Tg (il resto è carcassa)
    // calore generato (°C sopra la temperatura dell'asfalto a regime) — calibrato sulla guida dell'IA del gioco [GAME]
    heat: { roll: 66, lat: 62, latFront: 1.0, latRear: 1.0, transfer: 0.55, brake: 36, brakeFront: 1.25, brakeRear: 0.55,
            traction: 40, slide: 36, slideFrom: 45, slideSpan: 80, kerb: 8, runoff: 4, grass: -6 },
    refs: { lat: 450, slip: 60 }   // carichi di riferimento (unità di gioco), ~90° percentile dell'IA
  },

  /* ------------------------------ modello termico NUOVO (due nodi: battistrada Tt + carcassa Tc) ------------------------------
     Struttura, equazioni e parametri da West & Limebeer 2020 (IFAC-PapersOnLine, doi:10.1016/j.ifacol.2020.12.1446) [PUBBLICATO]:
       m_t c_t dTt/dt = Q_attrito - Q_asfalto - Q_aria + Q_tc      m_c c_c dTc/dt = Q_defl - Q_tc
     Il calore nasce dalle forze e dagli slittamenti della fisica di gioco (velocità, accelerazioni longitudinale e laterale, pattinamento), non da valori fissi
     per curva. I quattro moltiplicatori (gains) e le finestre sono TARATURE [SCELTA] da regolare giocando; le temperature sono stime di un modello, non misure
     sulle gomme 2026. Il modello vecchio resta disponibile (T.setModel('classic'), Impostazioni → Tyre heat model). */
  west: {
    gains: { F: 1.8, R: 2.13, road: 0.11, mass: 0.61 },   // [SCELTA] calore anteriore, calore posteriore, scambio con l'asfalto, capacità termica del battistrada
    heatK: 0.78,                                           // [SCELTA] moltiplicatore globale del calore d'attrito, ritarato sulle forze del gioco (vedi calibrazione in README)
    refAir: 30.5, refTrack: 50.3,                          // [GARA] meteo del giro di riferimento (Barcellona 2026, mediane di gara): a questo meteo il modello non sposta nulla
    car: { mass: 803, wheelbase: 3.4, track: 1.6, hcg: 0.30, frontWeight: 0.46, frontAero: 0.45, frontRoll: 0.50, brakeFront: 0.57,
           CdA: 1.0, mu: 1.8, ClA: 5.09, alphaPeak: 8 * Math.PI / 180, kappaPeak: 0.10 },   // [SCELTA] vettura ipotizzata (803 kg = 768 di regolamento + 35 di carburante)
    slideAlpha: 0.3, softT0: 170, softSpan: 40, gripTau: 15, coldMul: 0.5, grainOff: 12, grainRate: 0.4, dispTau: 2.5,    // [SCELTA] quanto lo slittamento oltre il limite (c.slip) aggiunge all'angolo di deriva, in frazione del picco
    spinKappa: 0.12,    // [SCELTA] pattinamento in accelerazione (c.spin = 1) sulle posteriori
    lockKappa: 0.28,    // [SCELTA] ruota bloccata in frenata
    kerb: 1.12,         // [SCELTA] calore d'attrito in più sul cordolo
    dirtyCool: 0.2,     // [SCELTA] scia: l'aria turbolenta toglie fino al 20 % del raffreddamento convettivo (le anteriori si scaldano)
    axTau: 0.12         // s: filtro sull'accelerazione longitudinale ricavata dalla velocità
  },
  // finestre di aderenza del battistrada per mescola (°C): [classic] quelle originali, [west] quelle della linea guida (più dura = più calda, come Pirelli 2019)
  windows: { classic: { S: [90, 120], M: [105, 135], H: [110, 135] }, west: { S: [90, 115], M: [100, 125], H: [105, 135] } },

  /* ------------------------------ usura e degrado ------------------------------ */
  wear: {
    // moltiplicatori dell'usura base (100 / (vita_utile * lifeScale) % a giro) — tutti >= 1 [GAME]
    slide: 0.9,       // pattinamento laterale (slip oltre slideFrom)
    lateral: 0.7,     // curve oltre il carico di riferimento, ruote esterne
    brake: 1.1,       // frenate violente (brake * velocità)
    brakeRepeat: 0.8, // extra se si frena forte più volte di fila (EMA lenta)
    traction: 1.4,    // pattinamento in accelerazione (ruote posteriori)
    surface: [1, 1.8, 2.6, 3.2],   // asfalto, cordolo, via di fuga, erba
    hotPerDeg: 0.06,  // + per ogni °C di Ts oltre la finestra: DEGRADO TERMICO (irreversibile)
    hotCrit: 0.05,    // ulteriore pendenza oltre hi + hotMargin
    cold: 0.012,      // + per ogni °C sotto lo 'low' (graining): strappi di gomma
    dirtyAir: 0.2,    // [PDF] aria sporca: +10-30 % di degrado
    noise: 0.06       // [PDF] rumore stint-per-stint
  },

  /* ------------------------------ aderenza ------------------------------ */
  grip: {
    coldAt32: 0.12,   // perdita di aderenza con Tg 32 °C sotto la finestra
    hotAt20: 0.10,    // perdita con Tg 20 °C sopra la finestra
    grainMax: 0.09,   // perdita massima per graining
    blistMax: 0.22,   // perdita massima per blistering
    punctureMul: 0.5, // gomma forata
    burstMul: 0.55,   // gomma scoppiata: si somma alla foratura (aderenza finale ~0,27 del normale)
    min: 0.40
  },

  /* ------------------------------ danneggiamento ------------------------------ */
  // Danno = bolle (blistering) + usura oltre il limite (100 %). Oltre `failFrom` la gomma può cedere (probabilità/s crescente
  // col danno); oltre `burstWear` cede di certo. Il cedimento è uno SCOPPIO: game.js lo trasforma in foratura con fisica
  // propria (instabilità, perdita di velocità, ritiro). In una gara di 8 giri chi ignora i consigli dell'ingegnere
  // supera il 100 % e in 1-2 giri di margine rischia lo scoppio; chi rientra al box non lo vede mai.
  damage: {
    overWear: 100,        // % di usura oltre la quale la carcassa inizia a cedere
    wearSpan: 50,         // punti di usura oltre il limite che portano il danno da 0 a 1
    failFrom: 0.30,       // soglia di danno oltre la quale la gomma può cedere
    failPerSec: 0.10,     // probabilità/s al massimo del danno
    burstWear: 150,       // % di usura oltre la quale la gomma cede di certo
    burstPerSec: 0.5,     // ... con questa probabilità/s
    blistPerSec: 0.045    // velocità di formazione delle bolle quando Tc è fuori limite
  },

  /* ------------------------------ avvisi ------------------------------ */
  alerts: {
    wearWarn: 60, wearHigh: 78, wearPit: 85,   // % di usura (massima fra le 4 gomme)
    gripWarn: 0.93, gripBad: 0.84,
    hotSecs: 1.5, coldSecs: 6, degMult: 1.8,
    damageWarn: 0.12, damageCrit: 0.30,        // danno (0..1): ~106 % e ~115 % di usura
    wheelHotAbove: 3, wheelHotSecs: 2.5,       // una singola gomma oltre la finestra (+°C) per questi secondi: avviso per ruota
    repeatCooldown: 28                         // s prima di ripetere lo stesso avviso
  },

  /* ------------------------------ regole di gara ------------------------------ */
  rules: {
    twoCompounds: true,       // [PDF/FIA] gara asciutta: almeno 2 mescole diverse (=> almeno 1 sosta)
    twoCompoundsMinLaps: 5,   // [GAME] la regola vale per le gare da 5 giri in su (2-3 giri = sprint)
    penaltyS: 30              // [GAME] secondi di penalità a chi non la rispetta
  },

  /* ------------------------------ box (pit lane) ------------------------------ */
  pit: {
    limitKmh: 80,                         // [FIA] limite in corsia box 2026: 80 km/h
    limitKmhByTrack: { 8: 60 },           // [PDF/FIA] Monaco: 60 km/h
    limitMargin: 0.985,                   // si guida appena sotto il limite
    stationaryMs: [2000, 2500],           // [PDF] sosta con 4 gomme da fermi
    approach: 460,                        // [GAME] u: da questa distanza dalla linea d'ingresso il box prende in carico l'auto (zona di avvicinamento)
    approachFar: 1000,                    // [GAME] u: se l'auto NON è già sul lato box, la presa in carico parte prima, per spostarla con calma sul bordo giusto
    laneRate: 105,                        // [GAME] u/s: velocità con cui la guida assistita sposta l'auto verso il bordo lato box
    brakeMax: 800,                        // [GAME] u/s²: frenata che la guida assistita può chiedere all'auto; se serve di più, la presa in carico slitta al giro dopo
    manualEntry: true,                    // [GAME] chi entra a mano nella rampa d'ingresso (senza premere BOX) viene preso in carico comunque
    approachDecel: 105,                   // [GAME] u/s² frenata progressiva per arrivare alla linea d'ingresso già al limite (~1,7 g: dentro la frenata reale)
    decel: 130,                           // [GAME] u/s² frenata massima della guida automatica in corsia (~2,1 g)
    stopDecel: 95,                        // [GAME] u/s² frenata finale fino al box
    accel: 58,                            // [GAME] u/s² ripartenza dal box (~1 g: la trazione di un'F1 a bassa velocità)
    // geometria (unità di mondo; 1 u = 0,161 m come la fisica: auto, box e corsia sono alla scala vera)
    boxSpacing: 100,                      // distanza tra i box (11 team: ~16 m a testa)
    laneWidth: 24, ramp: 340, swing: 64,
    // lato della corsia box rispetto al senso di marcia e spostamento del centro dei box rispetto al traguardo.
    // 'R' = destra, 'L' = sinistra, 'auto' = il lato libero. Monaco: corsia a destra [F1.com]. Le sagome del progetto
    // sono semplificate: lato e posizione sono ricavati dal rettilineo del traguardo e verificati contro la pista.
    tracks: { 8: { side: 'R' } },
    default: { side: 'R', shift: 0 }
  },

  /* ------------------------------ nomi di stato ------------------------------ */
  states: {
    it: { cold: 'FREDDE', low: 'BASSE', opt: 'OTTIMALI', hot: 'CALDE', crit: 'CRITICHE', worn: 'USURATE', dead: 'AL LIMITE', punct: 'FORATA', ok: 'OK', warm: 'IN TEMPERATURA' },
    en: { cold: 'COLD', low: 'LOW', opt: 'OPTIMAL', hot: 'HOT', crit: 'CRITICAL', worn: 'WORN', dead: 'AT LIMIT', punct: 'PUNCTURE', ok: 'OK', warm: 'WARMING UP' }
  }
};

/* ============================ funzioni del modello ============================ */
const T = window.Tyres = {};

T.cfg = CFG;
T.severity = id => CFG.severity[id] || CFG.severityDefault;
T.limitKmh = id => CFG.pit.limitKmhByTrack[id] || CFG.pit.limitKmh;
// Durata della gara → vita delle gomme. Le vite in CFG.compounds sono in giri VERI (calibrate sulla distanza reale del circuito):
//   full   = parametri standard di scheda × calibrazione di gioco CFG.fullLifeScale
//   half   = vita dimezzata in proporzione (metà della scala della gara completa): stessa strategia, stessa frazione di gara
//   sprint = 5 giri: consumo/degrado/danni DISATTIVATI; restano le caratteristiche delle mescole (grip, finestra termica)
//   custom = (solo test/compatibilità) scala CFG.lifeScale
T.race = { mode: 'custom', scale: CFG.lifeScale, noWear: false };
T.setRace = mode => {
  const r = T.race; r.mode = mode;
  r.noWear = mode === 'sprint';
  r.scale = mode === 'full' || mode === 'sprint' ? CFG.fullLifeScale : mode === 'half' ? CFG.fullLifeScale * 0.5 : CFG.lifeScale;
  return r;
};
T.lifeLaps = (cmp, sev) => T.race.noWear ? Infinity : CFG.compounds[cmp].life[sev] * T.race.scale * CFG.lifeEff;          // vita utile in giri DI GIOCO
T.window = cmp => CFG.compounds[cmp].window;

// aderenza di base della mescola (distacco di passo -> aderenza)
T.baseGrip = cmp => 1 - 2 * CFG.compounds[cmp].deltaMs / CFG.baseLapMs * CFG.feel;
// perdita di tempo (ms) per usura w% (formula della scheda: degrado × età + cliff × (età - vita))
T.wearLossMs = (cmp, sev, w) => {
  const cp = CFG.compounds[cmp], life = cp.life[sev], f = w / 100;
  return cp.deg[sev] * life * f + CFG.cliffMs * life * Math.max(0, f - 1);
};
T.wearGrip = (cmp, sev, w) => clamp(1 - 2 * T.wearLossMs(cmp, sev, w) / CFG.baseLapMs * CFG.feel, 0.3, 1);

// nuovo set di quattro gomme (FL, FR, RL, RR). temp0 = temperatura di partenza (coperte / giro di formazione)
T.make = (cmp, temp0, seed) => {
  const t = temp0 != null ? temp0 : CFG.blanketTemp;
  const r = () => 1 + (((Math.sin((seed || 1) * 12.9898 + (cmp.charCodeAt(0)) * 78.233) * 43758.5453) % 1) - 0.5) * 2 * CFG.wear.noise;
  return {
    cmp, laps: 0, rate: 0, born: 0,
    Ts: [t, t, t, t], Tc: [t - 4, t - 4, t - 4, t - 4], Tg: [t, t, t, t],
    wear: [0, 0, 0, 0], grain: [0, 0, 0, 0], blist: [0, 0, 0, 0], dmg: [0, 0, 0, 0], punct: [false, false, false, false],
    g: [1, 1, 1, 1], band: [2, 2, 2, 2], mWear: 1, mTherm: 1, noise: r(),
    brakeEma: 0, disp: [t, t, t, t]
  };
};

// banda termica del singolo pneumatico: 0 cold, 1 low, 2 opt, 3 hot, 4 crit
T.bandOf = (cmp, Ts, Tc) => {
  const [lo, hi] = CFG.compounds[cmp].window, th = CFG.thermal;
  if (Ts > hi + th.hotMargin || Tc > hi + th.carcassCrit) return 4;
  if (Ts > hi) return 3;
  if (Ts >= lo) return 2;
  if (Ts >= lo - th.lowMargin) return 1;
  return 0;
};
T.BANDS = ['cold', 'low', 'opt', 'hot', 'crit'];
T.BAND_COLORS = ['#3ba3ff', '#4cd6e8', '#38e07b', '#ff9f2e', '#ff3b3b'];

// aderenza del singolo pneumatico dato lo stato termico
T.tempEffect = 1;                                   // 0..1 (Impostazioni → Game physics): quanta della perdita di aderenza dovuta alla temperatura è applicata (1 = realistico, 0 = nessuna)
const gTemp = (cmp, Tg) => {
  const [lo, hi] = CFG.compounds[cmp].window, g = CFG.grip;
  let r = 1;
  if (Tg < lo) r = 1 - g.coldAt32 * (T.model === 'west' ? CFG.west.coldMul : 1) * Math.pow((lo - Tg) / 32, 1.15);
  else if (Tg > hi) r = 1 - g.hotAt20 * Math.pow((Tg - hi) / 20, 1.3);
  return T.tempEffect >= 1 ? r : 1 - (1 - r) * T.tempEffect;
};

T.gTemp = gTemp;
// moltiplicatore di usura dovuto alla temperatura (stesse formule di T.step) a regime: carcassa = superficie − carcassOffset (setup.js lo usa per stimare l'usura)
T.mTherm = (cmp, Ts) => {
  const [lo, hi] = CFG.compounds[cmp].window, th = CFG.thermal, W = CFG.wear, Tc = Ts - th.carcassOffset;
  let mT = 1;
  if (Ts > hi) mT += W.hotPerDeg * (Ts - hi) + W.hotCrit * Math.max(0, Ts - hi - th.hotMargin);
  if (Tc > hi + th.carcassCrit) mT += 0.04 * (Tc - hi - th.carcassCrit);
  if (Ts < lo - th.lowMargin) mT += W.cold * (lo - th.lowMargin - Ts);
  return mT;
};

/* ============================ modello termico nuovo (West & Limebeer 2020) ============================ */
T.model = 'west';                                    // 'west' = nuovo · 'classic' = precedente (bersaglio + ritardo del primo ordine)
T.setModel = k => {
  T.model = k === 'classic' ? 'classic' : 'west';
  const w = CFG.windows[T.model];
  for (const c of CFG.order) { const a = CFG.compounds[c].window; a[0] = w[c][0]; a[1] = w[c][1]; }
  return T.model;
};
const W_TYRE = { m_t: 0.5, c_t: 2400, c_c: 1600, h_t: 12000, a_cp: 0.056, D: 0.66, alphaC: 8 * Math.PI / 180, cs1: 0.3, cs2: 0.8 };
const W_AXLE = [{ m_c: 9.5, c_w: 0.20, W: 0.355 }, { m_c: 11.5, c_w: 0.22, W: 0.380 }];      // anteriore, posteriore
const W_P = [[0.7291, 0.0060, 252.53], [0.5670, 0.0, 263.48], [0.5071, 0.0125, 174.93], [0.6124, 0.0, 181.38]];   // FL, FR, RL, RR: p1, p2, p3
/* Le quattro terne pubblicate (West & Limebeer / Tremlett & Limebeer, identificate sul giro di Barcellona, che è ORARIO) differiscono tra sinistra e destra perché le
   due gomme di un asse sono identiche: la differenza è il ruolo di gomma ESTERNA (sinistra, in un circuito orario) e INTERNA (destra). Nei circuiti ANTIORARI il ruolo si
   scambia (Pirelli: a Interlagos e Abu Dhabi lavora di più la destra), quindi lì si scambiano le costanti di sinistra e destra (FL↔FR, RL↔RR). Orari: valori pubblicati come sono. */
T.dir = 1;                                                      // +1 circuito orario · −1 antiorario (impostato da game.js a ogni caricamento pista, dalla curvatura netta)
T.setDir = d => { T.dir = d < 0 ? -1 : 1; return T.dir; };
const W_K_AIR = 0.028, W_NU_AIR = 1.8e-5, W_G = 9.81, W_RHO = 1.15;
const W_L = [1 / (1 / W_TYRE.D + 1 / W_AXLE[0].W), 1 / (1 / W_TYRE.D + 1 / W_AXLE[1].W)];
const hForc = (speed, L) => Math.max(10, W_K_AIR / L * 0.0239 * Math.pow(speed * L / W_NU_AIR, 0.805));   // W/m²K (almeno 10: convezione naturale da fermi)
// forze sulle quattro ruote: v m/s, ax m/s² (+ accelera), ay m/s² (+ curva a sinistra). Scrive in out.{Fx,Fy,Fz,kap,alp}
T.west = { };
T.west.forces = (v, ax, ay, out) => {
  const K = CFG.west.car, m = K.mass, Lw = K.wheelbase;
  const down = 0.5 * W_RHO * K.ClA * v * v;
  const Fzf = m * W_G * K.frontWeight + down * K.frontAero - m * ax * K.hcg / Lw;
  const Fzr = m * W_G * (1 - K.frontWeight) + down * (1 - K.frontAero) + m * ax * K.hcg / Lw;
  const lat = m * ay * K.hcg / K.track;
  const fz = [Fzf / 2 - lat * K.frontRoll, Fzf / 2 + lat * K.frontRoll, Fzr / 2 - lat * (1 - K.frontRoll), Fzr / 2 + lat * (1 - K.frontRoll)];
  for (let i = 0; i < 4; i++) fz[i] = Math.max(fz[i], 300);
  const FxTot = m * ax + 0.5 * W_RHO * K.CdA * v * v;
  for (let i = 0; i < 4; i++) {
    const front = i < 2, axle = front ? fz[0] + fz[1] : fz[2] + fz[3], share = fz[i] / axle;
    const fx = FxTot >= 0 ? (front ? 0 : FxTot * 0.5) : FxTot * (front ? K.brakeFront : 1 - K.brakeFront) * 0.5;
    const fy = m * ay * (front ? K.frontWeight : 1 - K.frontWeight) * share;
    const use = Math.hypot(fx, fy) / (K.mu * fz[i]), slip = 1 - Math.pow(1 - Math.min(use, 0.95), 1 / 3), nrm = Math.hypot(fx, fy) + 1e-9;
    out.Fx[i] = fx; out.Fy[i] = fy; out.Fz[i] = fz[i];
    out.kap[i] = K.kappaPeak * slip * Math.abs(fx) / nrm; out.alp[i] = K.alphaPeak * slip * Math.abs(fy) / nrm;
  }
  return out;
};
// derivate di una gomma (i: 0 FL 1 FR 2 RL 3 RR): temperature °C, u m/s, forze N, kappa, alpha rad, meteo (aria, asfalto, vento contrario m/s, acqua 0..2).
// gains = { F, R, road, mass }; kHeat = moltiplicatore globale del calore; coolK = scala del raffreddamento (scia); dTset = °C di regime in più (setup). Scrive [dTt, dTc, Qfric] in res
T.west.deriv = (i, Tt, Tc, u, Fx, Fy, Fz, kap, alp, Tair, Ttrack, wind, wet, gains, kHeat, coolK, dTset, res) => {
  const front = i < 2, ax = W_AXLE[front ? 0 : 1], P = W_P[T.dir < 0 ? i ^ 1 : i], g = gains, wi = front ? 0 : 1;
  const cl = W_TYRE.a_cp * Math.pow(Math.max(Fz, 0) / 1000, 0.7), Atot = Math.PI * W_TYRE.D * ax.W, Aconv = Atot - ax.c_w * cl;
  const cs = Math.min(Math.abs(alp) / W_TYRE.alphaC, 1) * (W_TYRE.cs2 - W_TYRE.cs1) + W_TYRE.cs1, Acp = ax.c_w * cs * cl;
  const Qfric = kHeat * (front ? g.F : g.R) * P[0] * u * (Math.abs(Fx * kap) + Math.abs(Fy * Math.tan(alp)));
  const Qdefl = P[1] * u * Fx * Fx / Math.max(Math.abs(Fz), 500);
  const C = hForc(u, W_L[wi]) * Aconv * coolK;                                      // aria asciutta senza vento, W/K
  const dC = hForc(Math.abs(u + wind), W_L[wi]) * Aconv * coolK * (1 + wet) - C;     // aggiunta da vento e acqua
  const R = W_TYRE.h_t * Acp;                                                        // conduttanza con l'asfalto, W/K
  // CHOICE (guida): un meteo diverso da quello di riferimento sposta la temperatura di regime come nel modello pubblicato; al meteo di riferimento non cambia nulla
  const WC = CFG.west, k = (g.road * R + C) / (R + C);
  const Qconv = C * (Tt - WC.refAir) + k * (dC * (Tt - Tair) - C * (Tair - WC.refAir));
  const Qroad = g.road * R * (Tt - WC.refTrack) - k * R * (Ttrack - WC.refTrack);
  const Qtc = P[2] * Atot * (Tc - Tt);
  const Qset = dTset ? dTset * (C + g.road * R) : 0;                                 // sposta la temperatura di regime di dTset °C
  res[0] = (Qfric + Qset - Qroad - Qconv + Qtc) / (g.mass * W_TYRE.m_t * W_TYRE.c_t);
  res[1] = (Qdefl - Qtc) / (ax.m_c * W_TYRE.c_c);
  res[2] = Qfric;
  return res;
};
const WF = { Fx: [0, 0, 0, 0], Fy: [0, 0, 0, 0], Fz: [0, 0, 0, 0], kap: [0, 0, 0, 0], alp: [0, 0, 0, 0] }, WR = [0, 0, 0];

/* passo del modello. c = auto (usa c.ty, c.speed, c.slip, c.latAcc, c.omega, c.spin, c.input, c.surf)
   env = { len, vmax, sev, trackTemp, dirty (0..1), inPit (bool), rnd() } */
T.step = (c, dt, env) => {
  const S = c.ty; if (!S) return;
  const cmp = S.cmp, cp = CFG.compounds[cmp], th = CFG.thermal, H = th.heat, W = CFG.wear, G = CFG.grip, D = CFG.damage;
  const lo = cp.window[0], hi = cp.window[1];
  const v = c.speed || 0, vn = clamp(v / env.vmax, 0, 1), inp = c.input;
  const slip = c.slip || 0, lat = c.latAcc || 0, brk = inp.brake || 0, spin = c.spin || 0;
  // carico laterale relativo a ciò che la gomma può dare: con meno grip il pilota resta al limite (stesso slittamento, stesso calore),
  // così la temperatura non crolla insieme alla velocità in curva (niente circolo vizioso usura -> freddo -> meno grip)
  const gNow = clamp(c.grip || 1, 0.5, 1);
  const latN = lat / (th.refs.lat * gNow), outRight = (c.omega || 0) >= 0;           // curva a destra: ruote esterne = sinistre
  const slipN = clamp((slip - H.slideFrom) / H.slideSpan, 0, 2);
  S.brakeEma += (clamp(brk * (0.3 + 0.7 * vn), 0, 1) - S.brakeEma) * Math.min(1, dt / 6);
  const sev = env.sev, life = cp.life[sev] * T.race.scale, NW = T.race.noWear;
  const lapsPerSec = v / env.len;
  const baseWear = 100 / life;                                              // % per giro di guida di riferimento
  const dirty = env.dirty || 0;
  let worst = 0, mWearAvg = 0, mThermMax = 1;
  const west = T.model === 'west', WC = CFG.west;
  if (west && dt > 0) {                                                          // forze sulle ruote dalla fisica di gioco (unità del gioco -> SI)
    const ms = env.ms || 0.58 / 3.6, gU = env.gU || 60.9, vm = v * ms;
    const axRaw = S.v0 == null ? 0 : clamp((v - S.v0) * ms / dt, -60, 25);       // accelerazione longitudinale (m/s²) dalla variazione di velocità
    S.v0 = v; S.axf = (S.axf || 0) + (axRaw - (S.axf || 0)) * Math.min(1, dt / WC.axTau);
    T.west.forces(vm, S.axf, clamp((c.ay || 0) / gU, 0, 5.5) * 9.81 * (outRight ? -1 : 1), WF);   // ay > 0 = curva a sinistra (convenzione del modello)
  }

  for (let i = 0; i < 4; i++) {
    const front = i < 2, left = (i & 1) === 0, outside = outRight === left;
    const share = 1 + (outside ? 1 : -1) * H.transfer * clamp(latN, 0, 1.6);      // trasferimento di carico laterale
    let Ts = S.Ts[i], Tc = S.Tc[i];
    if (west) {
      if (dt > 0) {
        const u = v * (env.ms || 0.58 / 3.6);
        let kap = WF.kap[i], alp = WF.alp[i];
        if (slipN > 0) alp += WC.car.alphaPeak * WC.slideAlpha * Math.min(slipN, 1);       // sbandata: più angolo di deriva a parità di forza
        if (!front) kap += WC.spinKappa * spin;                                                // pattinamento in accelerazione
        if (c.lockT > 0 && !!c.lockFront === front) kap += WC.lockKappa;                       // ruota bloccata
        const airT = env.air != null ? env.air : WC.refAir;
        const road = c.surf === 3 ? airT : c.surf === 2 ? 0.5 * (env.trackTemp + airT) : env.trackTemp;     // erba e via di fuga: asfalto "più freddo"
        const dTset = (env.suT ? env.suT.dT[i] : 0) + (front ? 0 : env.tmp || 0);                 // setup e modalità motore: °C di regime in più o in meno
        const kH = WC.heatK * (c.surf === 1 ? WC.kerb : 1), coolK = 1 - WC.dirtyCool * dirty;
        const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n;
        for (let k = 0; k < n; k++) {
          T.west.deriv(i, Ts, Tc, u, WF.Fx[i], WF.Fy[i], WF.Fz[i], kap, alp, airT, road, env.wind || 0, env.wet || 0, WC.gains, kH, coolK, dTset, WR);
          let dTs = WR[0];
          if (dTs > 0 && Ts > WC.softT0) dTs *= Math.max(0, 1 - (Ts - WC.softT0) / WC.softSpan);   // tetto morbido: oltre ~210 °C il battistrada non si scalda più (si degrada, non si surriscalda all'infinito)
          Ts += h * dTs; Tc += h * WR[1];
        }
        Ts = clamp(Ts, -20, 320); Tc = clamp(Tc, -20, 320);
      }
    } else {
    let tgt = env.trackTemp + H.roll * vn;
    tgt += H.lat * Math.pow(latN, 1.5) * share * (front ? H.latFront : H.latRear);
    tgt += H.brake * brk * (0.35 + 0.65 * vn) * (front ? H.brakeFront : H.brakeRear);
    tgt += H.traction * spin * (front ? 0.2 : 1);
    tgt += H.slide * slipN;
    tgt += c.surf === 1 ? H.kerb : c.surf === 2 ? H.runoff : c.surf === 3 ? H.grass : 0;
    tgt += dirty * 8;
    if (env.suT) tgt += env.suT.dT[i];                                          // setup: camber, toe, pressione, molle (°C in più o in meno per questa gomma)
    if (!front) tgt += env.tmp || 0;                                            // modalità motore: più o meno coppia sulle posteriori
    const up = tgt > Ts;
    const tau = up ? th.tauUp : (env.inPit ? th.tauPit : th.tauDown / (0.55 + 0.9 * vn));
    Ts += (tgt - Ts) * (1 - Math.exp(-dt / tau));
    Tc += (Ts - th.carcassOffset - Tc) * (1 - Math.exp(-dt / th.tauCarcass));
    }
    S.Ts[i] = Ts; S.Tc[i] = Tc;
    let Tg;
    if (west) {                                                                    // nuovo modello: l'aderenza segue la temperatura del battistrada, mediata su ~WC.gripTau s
      if (!S.Tgs) S.Tgs = S.Ts.slice();                                            // (le oscillazioni di 40-60 °C dentro il giro non sono grip che appare e sparisce)
      S.Tgs[i] += (Ts - S.Tgs[i]) * (dt > 0 ? 1 - Math.exp(-dt / WC.gripTau) : 1);
      Tg = S.Tgs[i];
    } else Tg = th.wSurface * Ts + (1 - th.wSurface) * (Tc + th.carcassOffset);
    S.Tg[i] = Tg;
    S.band[i] = T.bandOf(cmp, west ? Tg : Ts, Tc);                              // nuovo modello: la fascia (HUD, radio) segue la temperatura mediata, non i picchi di curva

    // ---- usura: base × stile × temperatura × superficie ----
    let m = 1;
    m += W.slide * clamp((slip - 50) / 70, 0, 2);
    m += W.lateral * clamp((lat / gNow - 480) / 400, 0, 2) * (outside ? 1.2 : 0.6);
    m += W.brake * brk * brk * vn * (front ? 1.25 : 0.7) + W.brakeRepeat * Math.max(0, S.brakeEma - 0.12) * (front ? 1 : 0.6);
    m += W.traction * spin * (front ? 0.3 : 1);
    m *= W.surface[c.surf] || 1;
    // degrado termico: irreversibile, cresce con i °C oltre la finestra (e più ripido oltre hotMargin)
    let mT = 1;
    if (Ts > hi) mT += W.hotPerDeg * (Ts - hi) + W.hotCrit * Math.max(0, Ts - hi - th.hotMargin);
    if (S.Tc[i] > hi + th.carcassCrit) mT += 0.04 * (S.Tc[i] - hi - th.carcassCrit);
    if (Ts < lo - th.lowMargin) mT += W.cold * (lo - th.lowMargin - Ts);        // graining: la superficie sfrega e si strappa
    m *= mT * (1 + dirty * W.dirtyAir) * S.noise;
    if (NW) S.wear[i] = 0; else S.wear[i] += dt * lapsPerSec * baseWear * m * (front ? (env.wearF || 1) : (env.wearR || 1)) * (env.suT ? env.suT.wear[i] : 1);     // 5 giri: nessun consumo; peso, ala e modalità motore
    mWearAvg += m / 4; if (mT > mThermMax) mThermMax = mT;

    // ---- graining (reversibile): superficie fredda + slittamento ----
    if (NW) S.grain[i] = 0;
    else if (west ? (Tg < lo - WC.grainOff && slip > 25) : (Ts < lo - 3 && slip > 25)) S.grain[i] = Math.min(1, S.grain[i] + dt * 0.05 * (west ? WC.grainRate : 1) * clamp(((west ? lo - WC.grainOff - Tg : lo - 3 - Ts)) / 15, 0, 1) * clamp(slip / 60, 0, 1.5));
    else if (west ? Tg >= lo - WC.grainOff : Ts >= lo - 3) S.grain[i] = Math.max(0, S.grain[i] - dt * 0.07);
    // ---- blistering (irreversibile): carcassa oltre il limite per troppo tempo ----
    const over = Tc - (hi + th.carcassCrit);
    if (NW) S.blist[i] = 0;
    else if (over > 0) S.blist[i] = Math.min(1, S.blist[i] + dt * D.blistPerSec * clamp(over / 8, 0.2, 2));
    // ---- danno complessivo e cedimento ----
    const dmg = NW ? 0 : clamp(0.55 * S.blist[i] + Math.max(0, S.wear[i] - D.overWear) / D.wearSpan, 0, 1);
    S.dmg[i] = dmg;
    if (!NW && !S.punct[i] && !env.inPit && env.rnd && dt > 0) {
      let rate = dmg > D.failFrom ? D.failPerSec * (dmg - D.failFrom) / (1 - D.failFrom) : 0;
      if (S.wear[i] >= D.burstWear) rate += D.burstPerSec;
      if (rate > 0 && env.rnd() < dt * rate) { S.punct[i] = true; if (env.onFail) env.onFail(c, i); }
    }
    if (dmg > worst) worst = dmg;

    // ---- aderenza finale del singolo pneumatico ----
    let g = T.baseGrip(cmp) * T.wearGrip(cmp, sev, S.wear[i]) * gTemp(cmp, Tg) * (1 - G.grainMax * S.grain[i]) * (1 - G.blistMax * S.blist[i]);
    if (env.suT) g *= env.suT.grip[i];                                         // setup: impronta (camber e pressione)
    if (S.punct[i]) g *= G.punctureMul;
    const bst = S.burst && S.burst[i]; if (bst) g *= G.burstMul;
    S.g[i] = clamp(g, bst ? 0.12 : G.min, 1.02);
    S.disp[i] += (Ts - S.disp[i]) * Math.min(1, west ? dt / WC.dispTau : dt * 5);                      // valore mostrato: leggermente filtrato
  }
  S.mWear = NW ? 1 : mWearAvg; S.mTherm = NW ? 1 : mThermMax; S.worstDmg = worst;
  S.laps += dt * lapsPerSec;
  const wmax = Math.max(S.wear[0], S.wear[1], S.wear[2], S.wear[3]);
  S.rate += ((NW ? 0 : lapsPerSec * baseWear * mWearAvg) - S.rate) * Math.min(1, dt / 4);         // % a giro, filtrato
  S.wmax = wmax;
  c.gripF = (S.g[0] + S.g[1]) / 2; c.gripR = (S.g[2] + S.g[3]) / 2; c.grip = (c.gripF + c.gripR) / 2;
};

// giri di gioco rimasti prima del 100 % di usura al ritmo attuale
T.lapsLeft = S => { const w = S.wmax || 0, r = Math.max(S.rate, 1e-3); return Math.max(0, (100 - w) / r); };

// stato generale (per la scritta nell'HUD): { key, sev: 0 ok .. 3 critico }
T.overall = (S, G) => {
  if (S.punct.some(Boolean)) return { key: 'punct', sev: 3 };
  const worstBand = Math.max(...S.band), avgTg = (S.Tg[0] + S.Tg[1] + S.Tg[2] + S.Tg[3]) / 4, lo = CFG.compounds[S.cmp].window[0];
  const A = CFG.alerts, wmax = S.wmax || 0;
  if (worstBand === 4 || S.worstDmg > A.damageCrit) return { key: 'crit', sev: 3 };
  if (wmax >= 100) return { key: 'dead', sev: 3 };
  if (wmax >= A.wearHigh) return { key: 'worn', sev: 2 };
  if (worstBand === 3) return { key: 'hot', sev: 2 };
  if (avgTg < lo - CFG.thermal.lowMargin) return { key: 'cold', sev: 1 };
  if (avgTg < lo - 2) return { key: 'warm', sev: 0 };
  if (wmax >= A.wearWarn) return { key: 'worn', sev: 1 };
  return { key: 'ok', sev: 0 };
};

// mescola consigliata per i giri rimasti: la più morbida che regge la distanza (con margine); con la regola
// delle due mescole si esclude, se possibile, quella montata
T.recommend = (curCmp, lapsLeft, sev, needDifferent) => {
  const list = CFG.order.filter(k => !needDifferent || k !== curCmp);
  const ok = list.filter(k => T.lifeLaps(k, sev) >= lapsLeft * 1.12);
  if (ok.length) return ok[0];                       // order è dal più morbido al più duro
  return list[list.length - 1];
};

// nome della ruota (0 FL, 1 FR, 2 RL, 3 RR) per la radio
T.WHEEL = { it: ['anteriore sinistra', 'anteriore destra', 'posteriore sinistra', 'posteriore destra'], en: ['front left', 'front right', 'rear left', 'rear right'] };
T.wheelName = (i, lang) => (T.WHEEL[lang] || T.WHEEL.en)[i];

T.label = (key, lang) => (CFG.states[lang] || CFG.states.en)[key] || key;
})();
