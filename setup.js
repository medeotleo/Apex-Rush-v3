/* =====================================================================
   setup.js — GARAGE E SETUP DELLA MONOPOSTO
   ---------------------------------------------------------------------
   Modulo "puro" (come tyres.js e sys.js): niente DOM, niente disegno. Contiene
     1) l'elenco di TUTTI i parametri regolabili (limiti, passo, valore di riferimento, testi);
     2) il meteo di gara (temperatura aria e asfalto);
     3) il profilo del circuito (curvatura a segmenti) e le sue caratteristiche (cordoli/buche, curve lente, rettilinei);
     4) il MODELLO: ogni parametro cambia grandezze fisiche (carico e resistenza aerodinamica, aderenza meccanica,
        bilanciamento, stabilità, frenata, trazione, temperature e usura di OGNI gomma, raffreddamento, ERS...)
        che game.js applica alla fisica vera dell'auto (stepCar, Sys.step, Tyres.step), non a un tempo "finto";
     5) un simulatore di giro a segmenti (stesse formule della fisica di gioco) per la STIMA del tempo e del delta
        per curve / rettilinei / frenata / trazione;
     6) il SETUP CONSIGLIATO: un ottimizzatore che minimizza la stima del tempo (più i costi di usura, temperatura,
        stabilità, bloccaggi e raffreddamento) per quel circuito e quel meteo: Monza e Monaco escono diversi.

   REGOLA DI PARITÀ: gli effetti verso la fisica sono sempre RELATIVI al setup consigliato del circuito.
   Con il consigliato la vettura si comporta come prima (stessa calibrazione dell'IA e delle gomme); ogni scostamento
   ha vantaggi e compromessi misurabili. Ciò che il giocatore imposta viene applicato davvero: nessun bonus a fine giro.

   Modello semplificato ma coerente: le relazioni sono documentate qui sotto (coefficienti marcati [M] = modello di gioco).
   Pioggia: il meteo supporta `wet` (0..1) nel modello e nei consigli, ma le gare del gioco sono sempre asciutte.
   ===================================================================== */
(function () {
'use strict';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const S = (window.Setup = {});

/* ------------------------------------------------------------------ costanti fisiche di gioco (le imposta game.js) */
const K = S.K = { AERO: 1.82e-4, VMAX: 640, KMH: 0.58, ALAT: 820, ABRAKE: 800, AILAT: 0.93, AIBRK: 0.88, DS: 10, ALPHA: 2.5, BETA: 1.3, EXPV: 0.12, GFX: 1.7, GRX: 1.1, LATX: 1.35, ACCX: 1.15 };   // GFX/GRX/LATX/ACCX: la fisica di gioco reagisce all'aderenza più del giro a segmenti (sterzo, sovrasterzo, pattinamento): fattori misurati   // ALPHA/BETA: carico aerodinamico → aderenza e frenata (calibrazione di gioco: le curve del gioco sono dolci, quindi l'aero pesa di più); EXPV: velocità massima ∝ resistenza^-EXPV

/* ------------------------------------------------------------------ 1) parametri
   t = 'n' numerico | 's' selettore · ref = valore di riferimento (assetto "neutro") · opt = entra nell'ottimizzatore del consigliato */
S.TABS = [
  { id: 'aero', n: ['Aerodinamica', 'Aerodynamics'] },
  { id: 'susp', n: ['Sospensioni', 'Suspension'] },
  { id: 'brk',  n: ['Freni', 'Brakes'] },
  { id: 'tyre', n: ['Pneumatici', 'Tyres'] },
  { id: 'pu',   n: ['Power Unit / Elettronica', 'Power Unit / Electronics'] },
  { id: 'fuel', n: ['Carburante e Strategia', 'Fuel & Strategy'] }
];
const CMP3 = [['Soft', 'Soft'], ['Medium', 'Medium'], ['Hard', 'Hard']];
const P = S.PARAMS = [
  // ---- aerodinamica
  { k: 'fw', tab: 'aero', t: 'n', min: 10, max: 40, step: 1, ref: 25, dec: 0, u: '°', opt: 1,
    n: ['Ala anteriore (flap)', 'Front wing (flap)'],
    d: ['Più angolo = più carico davanti: inserimento più pronto e vettura più stabile in curva veloce. Ma aumenta la resistenza, scalda e consuma le gomme anteriori e, se esageri, rende la macchina nervosa.', 'More angle = more front downforce: sharper turn-in and stability in fast corners. But more drag, hotter and faster-wearing front tyres, and a nervous car if overdone.'] },
  { k: 'rw', tab: 'aero', t: 'n', min: 10, max: 45, step: 1, ref: 28, dec: 0, u: '°', opt: 1,
    n: ['Ala posteriore', 'Rear wing'],
    d: ['Più carico = più stabilità e velocità in curva (soprattutto le veloci) ma più resistenza: si perde velocità massima sui rettilinei. Meno carico fa l\'opposto (Monza).', 'More downforce = more stability and corner speed (esp. fast corners) but more drag: lower top speed on the straights. Less does the opposite (Monza).'] },
  { k: 'ab', tab: 'aero', t: 'n', min: -4, max: 4, step: 0.5, ref: 0, dec: 1, u: '%', opt: 1, sign: 1,
    n: ['Bilanciamento aero', 'Aero balance'],
    d: ['Sposta carico tra avantreno e retrotreno (+ = più davanti). Più davanti: la macchina gira meglio ma tende a scappare dietro in curva veloce (sovrasterzo). Più dietro: stabile ma sottosterzante.', 'Moves downforce between axles (+ = more front). More front: better rotation but the rear may step out in fast corners (oversteer). More rear: stable but understeery.'] },
  { k: 'rhF', tab: 'aero', t: 'n', min: 24, max: 44, step: 0.5, ref: 32, dec: 1, u: 'mm', opt: 1,
    n: ['Altezza da terra ant.', 'Front ride height'],
    d: ['Fondo e diffusore lavorano meglio più vicino all\'asfalto, ma se l\'altezza dinamica scende troppo il fondo tocca su cordoli e dossi: si perde carico di colpo e la macchina diventa instabile (scintille).', 'The floor and diffuser work best close to the ground, but if the running height gets too low the floor bottoms out on kerbs and bumps: sudden downforce loss and instability (sparks).'] },
  { k: 'rhR', tab: 'aero', t: 'n', min: 56, max: 92, step: 1, ref: 72, dec: 0, u: 'mm', opt: 1,
    n: ['Altezza da terra post.', 'Rear ride height'],
    d: ['Più alta dietro = più "rake" (inclinazione): più carico dal fondo fino a un limite, ma più resistenza e un retrotreno più leggero in frenata.', 'Higher at the back = more rake: more floor downforce up to a limit, but more drag and a lighter rear under braking.'] },
  { k: 'xm', tab: 'aero', t: 's', min: 0, max: 2, step: 1, ref: 1, opt: 1,
    n: ['Aero attiva (X-mode)', 'Active aero (X-mode)'], o: [['Off', 'Off'], ['Standard', 'Standard'], ['Aggressiva', 'Aggressive']],
    d: ['Regolamento 2026: sui rettilinei le ali si aprono (modalità X) e la resistenza cala; in curva e in frenata tornano chiuse. Aggressiva: apre prima e di più, più velocità di punta ma meno stabilità. Off: sempre chiuse.', '2026 rules: on straights the wings open (X-mode) and drag falls; they close for corners and braking. Aggressive: opens earlier and wider, more top speed but less stability. Off: always closed.'] },
  // ---- sospensioni e geometrie
  { k: 'camF', tab: 'susp', t: 'n', min: -4, max: -1.5, step: 0.1, ref: -3.0, dec: 1, u: '°', opt: 1,
    n: ['Camber anteriore', 'Front camber'],
    d: ['Inclinazione della ruota vista di fronte. Più negativo = più aderenza laterale in curva, ma meno impronta in frenata, più calore sul bordo interno e più usura. Troppo poco: la gomma lavora male.', 'Wheel tilt seen from the front. More negative = more cornering grip, but less contact patch under braking, more heat on the inner edge and more wear. Too little: the tyre works poorly.'] },
  { k: 'camR', tab: 'susp', t: 'n', min: -3, max: -0.5, step: 0.1, ref: -1.8, dec: 1, u: '°', opt: 1,
    n: ['Camber posteriore', 'Rear camber'],
    d: ['Come l\'anteriore, ma sul retrotreno: più camber = più grip in curva e più stabilità, meno trazione in uscita e più usura e calore sulle posteriori.', 'Same as the front but at the rear: more camber = more cornering grip and stability, less traction out of corners, more rear wear and heat.'] },
  { k: 'toeF', tab: 'susp', t: 'n', min: -0.4, max: 0.1, step: 0.01, ref: -0.15, dec: 2, u: '°', opt: 1,
    n: ['Toe anteriore (− = divergente)', 'Front toe (− = out)'],
    d: ['Convergenza/divergenza vista dall\'alto. Più divergente (−) = inserimento più pronto, ma meno stabilità sul rettilineo, più resistenza e più calore/usura sulle anteriori.', 'Toe seen from above. More toe-out (−) = sharper turn-in, but less straight-line stability, more drag and more heat/wear on the front tyres.'] },
  { k: 'toeR', tab: 'susp', t: 'n', min: 0, max: 0.5, step: 0.01, ref: 0.2, dec: 2, u: '°', opt: 1,
    n: ['Toe posteriore (+ = convergente)', 'Rear toe (+ = in)'],
    d: ['Più convergente = più stabilità e trazione, ma più resistenza al rotolamento e più calore/usura sulle posteriori. Troppo poco: la coda diventa nervosa.', 'More toe-in = more stability and traction, but more rolling resistance and rear heat/wear. Too little: a nervous tail.'] },
  { k: 'spF', tab: 'susp', t: 'n', min: 80, max: 220, step: 5, ref: 140, dec: 0, u: 'N/mm', opt: 1,
    n: ['Molle anteriori', 'Front springs'],
    d: ['Più rigide = piattaforma aerodinamica stabile e risposta pronta nei cambi di direzione; ma su cordoli e dossi la gomma perde contatto. Più morbide: meglio sui cordoli, ma il fondo sbatte e la risposta è vaga.', 'Stiffer = stable aero platform and sharp response; but on kerbs and bumps the tyre loses contact. Softer: better on kerbs, but the floor wallows and response is vague.'] },
  { k: 'spR', tab: 'susp', t: 'n', min: 90, max: 240, step: 5, ref: 160, dec: 0, u: 'N/mm', opt: 1,
    n: ['Molle posteriori', 'Rear springs'],
    d: ['Come le anteriori, sul retrotreno: influiscono su trazione in uscita e stabilità. Il rapporto con le anteriori decide il bilanciamento (più rigide dietro = più sovrasterzo).', 'Same as the front, at the rear: they affect traction and stability. The ratio to the front springs sets the balance (stiffer at the rear = more oversteer).'] },
  { k: 'arF', tab: 'susp', t: 'n', min: 1, max: 10, step: 1, ref: 5, dec: 0, u: '', opt: 1,
    n: ['Barra antirollio ant.', 'Front anti-roll bar'],
    d: ['Rigidezza al rollio dell\'avantreno. Più rigida davanti = più sottosterzo e risposta nervosa; più morbida = più grip davanti ma rollio e vettura meno precisa.', 'Front roll stiffness. Stiffer = more understeer and a sharper response; softer = more front grip but more roll and a less precise car.'] },
  { k: 'arR', tab: 'susp', t: 'n', min: 1, max: 10, step: 1, ref: 5, dec: 0, u: '', opt: 1,
    n: ['Barra antirollio post.', 'Rear anti-roll bar'],
    d: ['Rigidezza al rollio del retrotreno. Più rigida dietro = più sovrasterzo; più morbida = più trazione e stabilità, ma meno rotazione.', 'Rear roll stiffness. Stiffer = more oversteer; softer = more traction and stability, but less rotation.'] },
  { k: 'dpC', tab: 'susp', t: 'n', min: 1, max: 10, step: 1, ref: 5, dec: 0, u: '', opt: 1,
    n: ['Smorzamento compressione', 'Bump damping'],
    d: ['Velocità con cui le sospensioni si comprimono. Più alto = piattaforma ferma (aerodinamica, stabilità in frenata) ma duro su cordoli e dossi; più basso = assorbe meglio ma la macchina ondeggia.', 'How fast the suspension compresses. Higher = steady platform (aero, braking stability) but harsh on kerbs and bumps; lower = absorbs better but the car wallows.'] },
  { k: 'dpR', tab: 'susp', t: 'n', min: 1, max: 10, step: 1, ref: 5, dec: 0, u: '', opt: 1,
    n: ['Smorzamento estensione', 'Rebound damping'],
    d: ['Velocità con cui le sospensioni si estendono. Più alto = la macchina si risistema in fretta dopo frenata e cordolo (trazione, stabilità); troppo alto: la ruota resta schiacciata e perde aderenza sui dossi.', 'How fast the suspension extends. Higher = the car resettles quickly after braking and kerbs (traction, stability); too high: the wheel stays packed down and loses grip on bumps.'] },
  { k: 'wd', tab: 'susp', t: 'n', min: 44, max: 48, step: 0.1, ref: 45.5, dec: 1, u: '% ant.', opt: 1,
    n: ['Bilanciamento meccanico (peso)', 'Mechanical balance (weight)'],
    d: ['Distribuzione del peso (zavorra). Più peso davanti = più sottosterzo e più carico anteriore in frenata (serve più brake bias); più peso dietro = più rotazione e trazione, ma frenata meno stabile.', 'Weight distribution (ballast). More front weight = more understeer and more front load under braking (needs more brake bias); more rear weight = more rotation and traction, but a less stable braking.'] },
  // ---- freni
  { k: 'bb', tab: 'brk', t: 'n', min: 52, max: 62, step: 0.5, ref: 57, dec: 1, u: '% ant.', opt: 1,
    n: ['Brake bias', 'Brake bias'],
    d: ['Percentuale di frenata sull\'avantreno. Troppo davanti: bloccaggi anteriori (macchie sulle gomme, frenata più lunga). Troppo dietro: la coda si alleggerisce e si scompone. L\'ideale dipende da pesi, aerodinamica e carburante.', 'Share of braking on the front axle. Too far forward: front lock-ups (flat spots, longer stops). Too far back: the rear gets light and steps out. The ideal depends on weight, aero and fuel.'] },
  { k: 'bc', tab: 'brk', t: 'n', min: 1, max: 10, step: 1, ref: 5, dec: 0, u: '', opt: 1,
    n: ['Raffreddamento freni (condotti)', 'Brake cooling (ducts)'],
    d: ['Condotti più aperti = freni più freddi (meno rischio di fading) ma più resistenza aerodinamica. Condotti chiusi = più efficienza ma i freni surriscaldano, soprattutto sui circuiti con molte frenate o con il caldo.', 'More open ducts = cooler brakes (less fade) but more drag. Closed ducts = more efficiency but the brakes overheat, especially on braking-heavy tracks or in the heat.'] },
  { k: 'bw', tab: 'brk', t: 'n', min: 0, max: 100, step: 5, ref: 50, dec: 0, u: '%', opt: 1,
    n: ['Brake-by-wire (recupero post.)', 'Brake-by-wire (rear regen)'],
    d: ['Quanta frenata posteriore è affidata al recupero elettrico. Alto: si ricarica di più la batteria ma il pedale è meno coerente, la frenata meno modulabile e la coda meno stabile. Basso: pedale naturale, meno energia.', 'How much rear braking is handled by electrical regen. High: more battery charge but a less consistent pedal, less modulation and a less stable rear. Low: natural pedal, less energy.'] },
  // ---- pneumatici
  { k: 'cmp', tab: 'tyre', t: 's', min: 0, max: 2, step: 1, ref: 1, opt: 0, o: CMP3, cmpKeys: ['S', 'M', 'H'],
    n: ['Mescola di partenza', 'Starting compound'],
    d: ['Soft: massima prestazione sul giro ma degrada in fretta. Medium: compromesso. Hard: dura di più ma parte più lenta. Il comportamento cambia con circuito e temperatura.', 'Soft: best lap pace but degrades fast. Medium: compromise. Hard: lasts longer but starts slower. Behaviour changes with track and temperature.'] },
  { k: 'pFL', tab: 'tyre', t: 'n', min: 21, max: 27, step: 0.1, ref: 23.5, dec: 1, u: 'psi', opt: 1,
    n: ['Pressione ant. sinistra', 'Front-left pressure'],
    d: ['Pressione di partenza. Troppo alta: impronta ridotta, centro del battistrada surriscaldato, meno grip. Troppo bassa: più deformazione, carcassa calda, più usura sulle spalle. L\'ideale scende con il caldo.', 'Starting pressure. Too high: smaller contact patch, overheated tread centre, less grip. Too low: more flex, hot carcass, more shoulder wear. The ideal falls in the heat.'] },
  { k: 'pFR', tab: 'tyre', t: 'n', min: 21, max: 27, step: 0.1, ref: 23.5, dec: 1, u: 'psi', opt: 1,
    n: ['Pressione ant. destra', 'Front-right pressure'], d: null },
  { k: 'pRL', tab: 'tyre', t: 'n', min: 19, max: 25, step: 0.1, ref: 21.5, dec: 1, u: 'psi', opt: 1,
    n: ['Pressione post. sinistra', 'Rear-left pressure'], d: null },
  { k: 'pRR', tab: 'tyre', t: 'n', min: 19, max: 25, step: 0.1, ref: 21.5, dec: 1, u: 'psi', opt: 1,
    n: ['Pressione post. destra', 'Rear-right pressure'], d: null },
  // ---- power unit ed elettronica
  { k: 'dm', tab: 'pu', t: 's', min: 0, max: 2, step: 1, ref: 1, opt: 1,
    n: ['Mappa di erogazione', 'Deployment map'], o: [['Uscita curva', 'Corner exit'], ['Bilanciata', 'Balanced'], ['Rettilineo', 'Straights']],
    d: ['Dove spendere l\'energia elettrica. Uscita curva: più spinta a bassa velocità (circuiti guidati). Rettilineo: più spinta ad alta velocità (circuiti veloci). La quantità totale è la stessa: cambia dove la usi.', 'Where to spend the electrical energy. Corner exit: more push at low speed (twisty tracks). Straights: more push at high speed (fast tracks). The total is the same: what changes is where you use it.'] },
  { k: 'dl', tab: 'pu', t: 'n', min: 70, max: 130, step: 5, ref: 100, dec: 0, u: '%', opt: 1,
    n: ['Livello di erogazione ERS', 'ERS deployment level'],
    d: ['Quanta energia spendi ogni giro. Più alto = più accelerazione adesso, ma la batteria si scarica prima e nei giri dopo resti senza spinta. Più basso = batteria piena per sorpassi e Overtake.', 'How much energy you spend each lap. Higher = more acceleration now, but the battery empties sooner and you run out of boost on later laps. Lower = a full battery for passing and Overtake.'] },
  { k: 'hv', tab: 'pu', t: 'n', min: 60, max: 140, step: 5, ref: 100, dec: 0, u: '%', opt: 1,
    n: ['Recupero energetico', 'Energy recovery'],
    d: ['Intensità del recupero in frenata e a gas sollevato. Più recupero = batteria che si ricarica meglio, ma si solleva prima del punto di frenata (tempo perso) e le posteriori scaricano. Meno recupero: più libertà, meno energia.', 'Recovery strength under braking and lifting. More recovery = a better-charging battery, but you lift earlier (time lost) and the rear unloads. Less recovery: more freedom, less energy.'] },
  { k: 'pc', tab: 'pu', t: 'n', min: 1, max: 10, step: 1, ref: 5, dec: 0, u: '', opt: 1,
    n: ['Raffreddamento power unit', 'Power unit cooling'],
    d: ['Aperture delle fiancate. Più aperte = motore e batteria più freschi (nessuna limitazione di potenza) ma più resistenza. Chiuse = più velocità, ma con caldo e spinta continua la PU surriscalda e la potenza viene ridotta.', 'Sidepod openings. More open = cooler engine and battery (no power limit) but more drag. Closed = more speed, but in the heat and with sustained push the PU overheats and power is cut.'] },
  { k: 'dEn', tab: 'pu', t: 'n', min: 0, max: 100, step: 5, ref: 50, dec: 0, u: '%', opt: 1,
    n: ['Differenziale: ingresso', 'Diff: corner entry'],
    d: ['Bloccaggio a gas chiuso (in frenata e in inserimento). Alto = stabilità in ingresso ma meno rotazione (sottosterzo); basso = la macchina ruota ma la coda si alleggerisce e può scappare.', 'Lock when off-throttle (braking and turn-in). High = stability on entry but less rotation (understeer); low = the car rotates but the rear gets light and can step out.'] },
  { k: 'dMd', tab: 'pu', t: 'n', min: 0, max: 100, step: 5, ref: 50, dec: 0, u: '%', opt: 1,
    n: ['Differenziale: centro curva', 'Diff: mid-corner'],
    d: ['Precarico a metà curva. Alto = più stabilità e un po\' di sottosterzo in percorrenza; basso = più libertà delle ruote interne, auto più rotante ma meno precisa.', 'Preload mid-corner. High = more stability and a bit of understeer; low = freer inside wheel, a more rotating but less precise car.'] },
  { k: 'dEx', tab: 'pu', t: 'n', min: 0, max: 100, step: 5, ref: 50, dec: 0, u: '%', opt: 1,
    n: ['Differenziale: uscita', 'Diff: corner exit'],
    d: ['Bloccaggio sotto gas. Alto = più trazione in uscita, ma il muso fatica a chiudere la traiettoria; troppo basso = le ruote interne pattinano (accelerazione persa, gomme posteriori calde e consumate).', 'Lock under power. High = more traction on exit, but the nose struggles to tighten the line; too low = the inside wheel spins (lost acceleration, hot and worn rear tyres).'] },
  { k: 'eb', tab: 'pu', t: 'n', min: 0, max: 100, step: 5, ref: 50, dec: 0, u: '%', opt: 1,
    n: ['Freno motore', 'Engine braking'],
    d: ['Quanto frena il motore a gas sollevato. Alto = decelerazione più forte (aiuta i freni) e più rotazione in ingresso, ma le posteriori si scaricano e si consumano. Basso = più scorrevole, più stabile.', 'How much the engine slows you when lifting. High = stronger deceleration (helps the brakes) and more rotation on entry, but the rear unloads and wears. Low = smoother, more stable.'] },
  // ---- carburante e strategia
  { k: 'fu', tab: 'fuel', t: 'n', min: 0, max: 115, step: 0.5, ref: 0, dec: 1, u: 'kg', opt: 0,
    n: ['Carburante iniziale', 'Starting fuel'],
    d: ['Più carburante = più peso: accelerazione, frenata e tempo sul giro peggiorano (circa 0,03 s per kg). Ma deve bastare per tutta la gara; se non basta dovrai andare in modalità RISPARMIA.', 'More fuel = more weight: acceleration, braking and lap time get worse (about 0.03 s per kg). But it must last the whole race; if it doesn\'t you will have to run the SAVE mode.'] },
  { k: 'ns', tab: 'fuel', t: 's', min: 0, max: 2, step: 1, ref: 1, opt: 0, o: [['Nessuna', 'None'], ['1 sosta', '1 stop'], ['2 soste', '2 stops']],
    n: ['Soste previste', 'Planned stops'],
    d: ['Piano di gara. Il gioco calcola il giro in cui le gomme arrivano al limite e te lo ricorda; la sosta la chiami tu col tasto BOX. Con 5 giri l\'usura è disattivata.', 'Race plan. The game works out the lap where the tyres hit the limit and reminds you; you call the stop with the BOX button. With 5 laps wear is switched off.'] },
  { k: 'c2', tab: 'fuel', t: 's', min: 0, max: 2, step: 1, ref: 2, opt: 0, o: CMP3, cmpKeys: ['S', 'M', 'H'],
    n: ['Mescola 2° stint', 'Stint 2 compound'],
    d: ['Mescola da montare alla prima sosta. Con la regola delle due mescole (gare dal mezzo giro in su) devi usarne almeno due diverse, altrimenti c\'è una penalità.', 'Compound for the first stop. With the two-compound rule you must use at least two different ones, otherwise there is a penalty.'] },
  { k: 'c3', tab: 'fuel', t: 's', min: 0, max: 2, step: 1, ref: 1, opt: 0, o: CMP3, cmpKeys: ['S', 'M', 'H'],
    n: ['Mescola 3° stint', 'Stint 3 compound'],
    d: ['Mescola da montare alla seconda sosta (solo con 2 soste).', 'Compound for the second stop (only with 2 stops).'] }
];
const IDX = {}; P.forEach(p => { IDX[p.k] = p; });
S.def = k => IDX[k];
P.forEach(p => { if (!p.d && p.k.startsWith('p')) p.d = IDX.pFL.d; });
// i quattro pneumatici: 0 AS, 1 AD, 2 PS, 3 PD
S.TYRE_KEYS = ['pFL', 'pFR', 'pRL', 'pRR'];

S.refVals = () => { const v = {}; P.forEach(p => { v[p.k] = p.ref; }); return v; };
S.clampVal = (k, x) => { const p = IDX[k]; if (!p) return x; x = clamp(+x, p.min, p.max); if (p.step) x = p.min + Math.round((x - p.min) / p.step) * p.step; return +x.toFixed(p.dec != null ? p.dec : 0); };
S.fmt = (k, x) => { const p = IDX[k]; if (!p) return String(x); if (p.t === 's') return (p.o[Math.round(x)] || ['?', '?'])[S.lang === 'en' ? 1 : 0]; let s = (+x).toFixed(p.dec); if (p.sign && x > 0) s = '+' + s; return s.replace('-', '−') + (p.u ? ' ' + p.u : ''); };
S.lang = 'it';
S.txt = a => (a ? (S.lang === 'en' ? a[1] : a[0]) : '');

/* Temperatura media di superficie di ogni gomma [AS, AD, PS, PD] per circuito, misurata nella fisica di gioco (tyres.js) con l'auto al ritmo dell'IA, mescola Medium e asfalto di
   riferimento della severità del circuito. È ciò che il modello usa per sapere se le gomme lavorano fredde o calde: con più calore (pressione, camber) le Soft di Monza vanno meglio,
   a Barcellona peggio. Con un asfalto diverso la temperatura si sposta di pari valore. */
/* Come TID, ma misurata col modello termico nuovo (West & Limebeer) nel clima medio di ogni GP (aria e asfalto 2026, vento 0). Rimisurata con le piste in scala reale (Medium, auto al ritmo dell'IA). */
const TIDW = {1: [87, 65, 113, 101], 2: [103, 70, 119, 115], 3: [90, 100, 124, 114], 4: [69, 61, 94, 97], 5: [84, 107, 117, 120], 6: [91, 109, 123, 124], 7: [66, 51, 85, 83], 8: [86, 72, 112, 115], 9: [138, 93, 141, 128], 10: [90, 78, 107, 108], 11: [114, 78, 126, 116], 12: [93, 70, 109, 105], 13: [126, 98, 142, 136], 14: [125, 87, 137, 126], 15: [91, 65, 104, 96], 16: [114, 86, 126, 120], 17: [62, 77, 100, 101], 18: [69, 89, 110, 112], 19: [87, 89, 128, 115], 20: [83, 69, 105, 106], 21: [72, 113, 115, 125], 22: [52, 61, 84, 82], 23: [123, 82, 134, 118], 24: [61, 95, 97, 110]};
const TID = { 1: [107, 100, 103, 96], 2: [114, 106, 112, 103], 3: [111, 111, 108, 108], 4: [110, 104, 107, 101], 5: [94, 97, 91, 94], 6: [103, 108, 100, 106], 7: [103, 97, 100, 94], 8: [109, 103, 106, 100], 9: [119, 110, 116, 107], 10: [106, 101, 103, 98], 11: [115, 109, 112, 106], 12: [100, 96, 97, 93], 13: [110, 103, 106, 99], 14: [115, 108, 112, 105], 15: [95, 90, 92, 87], 16: [111, 107, 108, 103], 17: [96, 99, 93, 96], 18: [97, 102, 94, 99], 19: [102, 106, 99, 103], 20: [104, 99, 101, 96], 21: [106, 114, 104, 111], 22: [99, 103, 96, 100], 23: [116, 107, 112, 104], 24: [104, 109, 100, 106] };

/* Giro di riferimento in secondi di gioco (setup neutro, auto da sola in pista al ritmo dell'IA, asfalto di riferimento): serve a mostrare il giro stimato in tempi di gioco. */
const LAP0 = { 1: 70.5, 2: 78.44, 3: 79.05, 4: 77.03, 5: 74.36, 6: 68.82, 7: 62.5, 8: 67.12, 9: 65.59, 10: 60.55, 11: 78.94, 12: 90.63, 13: 69.69, 14: 72.42, 15: 68.09, 16: 77.38, 17: 103.69, 18: 79.1, 19: 85.16, 20: 67.97, 21: 64.47, 22: 75.91, 23: 75.68, 24: 67.75 };
S.lapScale = ctx => (LAP0[ctx.id] && ctx.feat && ctx.feat.t0 ? LAP0[ctx.id] / ctx.feat.t0 : 1);

/* ------------------------------------------------------------------ 2) meteo
   Temperatura dell'asfalto = quella di base della severità del circuito (tyres.js) + scostamento del giorno; aria dipende dal clima del circuito. */
/* Clima di ogni GP. [GARA] aria, asfalto e vento sono le mediane di gara misurate nelle 23 gare 2026 (meteo_gare_2026.csv); `cs` = quota di cielo coperto
   tipica. Jeddah non ha una gara 2026 nei dati: valori [SCELTA] di una serata calda sul Mar Rosso. Il gioco ha solo gare asciutte: la pioggia misurata (Bahrain,
   Olanda, San Paolo, Canada) non viene riprodotta. Ogni gara estrae un giorno diverso attorno a questi valori: aria ± ~2,5 °C, cielo, vento e asfalto coerenti. */
const WXB = { 1: { air: 24.3, track: 36.0, wind: 2.5, max: 4.6 }, 2: { air: 15.5, track: 22.4, wind: 2.2, max: 4.5 }, 3: { air: 18.5, track: 34.4, wind: 2.0, max: 3.7 }, 4: { air: 26.5, track: 33.8, wind: 1.7, max: 6.4 },
  5: { air: 29.0, track: 32.0, wind: 3.0, max: 6.0, est: 1 }, 6: { air: 27.3, track: 36.8, wind: 1.0, max: 4.8 }, 7: { air: 12.8, track: 17.9, wind: 2.8, max: 6.2 }, 8: { air: 23.7, track: 37.4, wind: 0.7, max: 3.5 },
  9: { air: 30.6, track: 50.4, wind: 2.6, max: 5.2 }, 10: { air: 34.5, track: 50.8, wind: 1.4, max: 3.5 }, 11: { air: 25.0, track: 39.7, wind: 1.5, max: 4.8 }, 12: { air: 18.0, track: 30.7, wind: 2.0, max: 4.0 },
  13: { air: 30.9, track: 50.8, wind: 2.4, max: 4.7 }, 14: { air: 18.9, track: 32.8, wind: 1.4, max: 3.8 }, 15: { air: 32.2, track: 55.4, wind: 1.2, max: 3.8 }, 16: { air: 30.8, track: 53.6, wind: 1.3, max: 4.1 },
  17: { air: 26.3, track: 44.0, wind: 1.2, max: 5.1 }, 18: { air: 30.3, track: 42.7, wind: 1.2, max: 2.4 }, 19: { air: 27.0, track: 36.6, wind: 2.2, max: 3.9 }, 20: { air: 24.0, track: 42.3, wind: 1.7, max: 5.8 },
  21: { air: 16.1, track: 24.8, wind: 2.6, max: 5.5 }, 22: { air: 11.9, track: 14.0, wind: 0.6, max: 2.4 }, 23: { air: 25.1, track: 28.9, wind: 1.2, max: 2.9 }, 24: { air: 26.1, track: 30.1, wind: 1.4, max: 3.2 } };
const HUMB = { 1: 60, 2: 70, 3: 65, 4: 45, 5: 55, 6: 70, 7: 60, 8: 65, 9: 55, 10: 60, 11: 65, 12: 75, 13: 50, 14: 75, 15: 55, 16: 40, 17: 60, 18: 80, 19: 60, 20: 50, 21: 70, 22: 25, 23: 40, 24: 60 };   // [SCELTA] umidità tipica
const NIGHT = { 4: 1, 5: 1, 18: 1, 22: 1, 23: 1, 24: 1 };
S.climate = id => WXB[id] || { air: 24, track: 36, wind: 1.5, max: 4 };
S.weather = (def, seed) => {
  let a = (seed >>> 0) || 1; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => { let u = 0; for (let i = 0; i < 4; i++) u += rnd(); return (u - 2) * 1.73; };          // ~N(0,1)
  const B = S.climate(def.id), night = !!NIGHT[def.id], delta = B.track - B.air;
  const air = clamp(B.air + clamp(gauss() * 2.4, -5.5, 5.5), B.air - 6, B.air + 6);
  // cielo: dove l'asfalto è molto più caldo dell'aria il sole domina; dove lo scarto è piccolo il cielo è spesso coperto
  const r = rnd(), pS = night ? 0 : delta >= 16 ? 0.7 : delta >= 9 ? 0.4 : 0.15, pP = delta >= 16 ? 0.25 : delta >= 9 ? 0.4 : 0.35;
  const skyKey = night ? 'night' : r < pS ? 'sunny' : r < pS + pP ? 'part' : 'cloud';
  const kS = night ? 1 : skyKey === 'sunny' ? 1.12 : skyKey === 'part' ? 0.98 : 0.72;
  const track = Math.max(air - 1, air + delta * kS * (1 + gauss() * 0.05) + gauss() * 0.8);
  const windMs = clamp(B.wind * (0.6 + 0.9 * rnd()), 0.3, B.max);
  return { trackId: def.id, air: Math.round(air * 10) / 10, track: Math.round(track * 10) / 10, dTrack: Math.round((track - B.track) * 10) / 10, wet: 0, sky: skyKey,
    hum: Math.round(clamp((HUMB[def.id] || 55) + (night ? 5 : 0) + gauss() * 7, 15, 95)), wind: Math.round(windMs * 3.6), windMs: Math.round(windMs * 10) / 10, windDir: rnd() * Math.PI * 2 };
};
S.SKY = { sunny: ['Soleggiato', 'Sunny'], part: ['Parz. nuvoloso', 'Partly cloudy'], cloud: ['Nuvoloso', 'Cloudy'], night: ['Notte, sereno', 'Night, clear'] };

/* ------------------------------------------------------------------ 3) circuito
   Profilo di curvatura: stesso calcolo di buildTrack (game.js) ma senza grafica; poi decimato per il simulatore di giro. */
const PROF = {};
S.profile = def => {
  if (PROF[def.id]) return PROF[def.id];
  const raw = def.pts, n = raw.length / 2, pts = [];
  for (let i = 0; i < n; i++) pts.push({ x: raw[2 * i], y: raw[2 * i + 1] });
  const cr = (p0, p1, p2, p3, t) => {
    const d = (a, b) => Math.pow(Math.hypot(b.x - a.x, b.y - a.y), 0.5) || 1e-4;
    const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), tt = t1 + (t2 - t1) * t;
    const mix = (a, b, ta, tb) => ({ x: (tb - tt) / (tb - ta) * a.x + (tt - ta) / (tb - ta) * b.x, y: (tb - tt) / (tb - ta) * a.y + (tt - ta) / (tb - ta) * b.y });
    const A1 = mix(p0, p1, t0, t1), A2 = mix(p1, p2, t1, t2), A3 = mix(p2, p3, t2, t3), B1 = mix(A1, A2, t0, t2), B2 = mix(A2, A3, t1, t3);
    return mix(B1, B2, t1, t2);
  };
  const dense = [];
  for (let i = 0; i < n; i++) { const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n]; for (let s = 0; s < 8; s++) dense.push(cr(p0, p1, p2, p3, s / 8)); }
  const cum = [0];
  for (let i = 1; i <= dense.length; i++) { const a = dense[i - 1], b = dense[i % dense.length]; cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y)); }
  const len = cum[cum.length - 1], N = Math.round(len / K.DS), ds = len / N, C = [];
  let j = 0;
  for (let i = 0; i < N; i++) { const tg = i * ds; while (cum[j + 1] < tg) j++; const f = (tg - cum[j]) / (cum[j + 1] - cum[j] || 1); const a = dense[j], b = dense[(j + 1) % dense.length]; C.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }); }
  const ANG = new Float32Array(N), KAP = new Float32Array(N), sm = new Float32Array(N), KAPm = new Float32Array(N);
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  for (let i = 0; i < N; i++) { const a = C[i], b = C[(i + 1) % N]; ANG[i] = Math.atan2(b.y - a.y, b.x - a.x); }
  for (let i = 0; i < N; i++) KAP[i] = wrap(ANG[(i + 1) % N] - ANG[(i - 1 + N) % N]) / (2 * ds);
  for (let i = 0; i < N; i++) { let s = 0; for (let k = -3; k <= 3; k++) s += KAP[(i + k + N) % N]; sm[i] = s / 7; }
  for (let i = 0; i < N; i++) { let m = 0; for (let k = -4; k <= 4; k++) m = Math.max(m, Math.abs(sm[(i + k + N) % N])); KAPm[i] = m; }
  // decimazione ×3: per ogni gruppo si tiene la curvatura massima
  const G3 = 3, M = Math.floor(N / G3), kap = new Float32Array(M);
  for (let i = 0; i < M; i++) { let m = 0; for (let k = 0; k < G3; k++) m = Math.max(m, KAPm[i * G3 + k]); kap[i] = m; }
  return (PROF[def.id] = { n: M, ds: ds * G3, kap, len, N, ds0: ds, lenKm: def.km });
};
// caratteristiche del circuito per il modello: buche/cordoli, gravità e quota di curve
const BUMPY = { 5: 0.8, 6: 0.65, 8: 0.9, 16: 0.7, 17: 0.85, 18: 0.8, 22: 0.7, 7: 0.7, 1: 0.6, 13: 0.55, 20: 0.6, 21: 0.65 };
S.trackInfo = (def, sev) => {
  const bump = BUMPY[def.id] != null ? BUMPY[def.id] : (def.geom === 'tight' ? 0.7 : 0.4);
  return { id: def.id, bump, tight: def.geom === 'tight', sev: sev || 'media', sevIdx: sev === 'alta' ? 1 : sev === 'bassa' ? -1 : 0 };
};

/* ------------------------------------------------------------------ 4) il modello
   raw(v, ctx): grandezze ASSOLUTE del setup v (1 o 0 = valore di riferimento). Le formule sono documentate accanto ai coefficienti. */
const camOpt = (front, ctx) => (front ? -3.4 : -2.1) - 0.55 * ((ctx.feat ? ctx.feat.cornerShare : 0.5) - 0.5);
const pOpt = (i, ctx, v) => {                    // pressione ideale di partenza: scende col caldo (la pressione sale con la temperatura), sale con la severità del circuito e con la mescola dura
  const wx = ctx.wx, front = i < 2, cm = v && v.cmp != null ? v.cmp : ctx.cmpIdx;
  return (front ? 23.5 : 21.5) - 0.05 * (wx.track - 36) + 0.12 * ctx.tr.sevIdx + 0.18 * (cm - 1) - 0.8 * wx.wet;
};
function raw(v, ctx) {
  const wx = ctx.wx, bump = ctx.tr.bump, R = {};
  const fwD = v.fw - 25, rwD = v.rw - 28, rake = v.rhR - v.rhF;
  const kF = v.spF / 140, kR = v.spR / 160, kA = (kF + kR) / 2, dA = (v.dpC + v.dpR) / 2, aA = (v.arF + v.arR) / 10;
  // --- piattaforma: molle morbide o ammortizzatori scarichi = fondo che ondeggia (perde carico); troppo rigidi = cordoli e dossi fanno saltare la ruota
  const platAero = 0.35 * Math.max(0, 0.95 - kA) + 0.012 * Math.max(0, 4.5 - dA);
  const bumpL = bump * (0.05 * Math.max(0, kA - 0.9) + 0.010 * Math.max(0, dA - 4.5) + 0.004 * Math.max(0, aA - 1.1));
  R.kerb = 1 - (0.10 * Math.max(0, kA - 0.9) + 0.02 * Math.max(0, dA - 4.5) + 0.02 * Math.max(0, aA - 1.1)) * (0.4 + 0.6 * bump);
  // --- fondo: efficienza con altezza e rake; altezza dinamica (compressione per il carico) e contatto col suolo
  const effF = clamp(1 + 0.012 * (32 - v.rhF) + 0.004 * (rake - 40), 0.78, 1.18);
  const CLf = 1 + 0.030 * fwD, CLr = 1 + 0.032 * rwD;
  const CL0 = 0.50 * effF + 0.17 * CLf + 0.33 * CLr;
  const rhDyn = v.rhF - 7.5 * CL0 / kF, bLim = 17 + 8 * bump;
  R.bot = clamp((bLim - rhDyn) / 4, 0, 1);
  const floor = effF * (1 - 0.14 * R.bot) * (1 - platAero);
  R.CL = 0.50 * floor + 0.17 * CLf + 0.33 * CLr;
  R.sF = (0.50 * floor * (0.45 - 0.004 * (rake - 40)) + 0.17 * CLf) / R.CL + v.ab * 0.01;
  // --- resistenza: ali, condotti freni, fiancate PU, convergenze, rake e pressione (resistenza al rotolamento)
  let pLow = 0; for (let i = 0; i < 4; i++) pLow += Math.max(0, pOpt(i, ctx, v) - v[S.TYRE_KEYS[i]]) / 4;
  R.CD = 1 + 0.0055 * fwD + 0.0095 * rwD + 0.0065 * (v.bc - 5) + 0.0075 * (v.pc - 5) + 0.06 * (Math.abs(v.toeF) - 0.15) + 0.08 * (v.toeR - 0.2) + 0.0015 * (rake - 40) + 0.004 * pLow;
  R.xmD = [0, 0.20, 0.27][v.xm | 0];                    // riduzione di resistenza a ali aperte (rettilineo)
  // --- bilanciamento (+ sovrasterzo, − sottosterzo): trasferimento di carico (molle + barre), pesi, camber, toe, differenziale, freno motore, aero
  const Rf = 0.55 * kF + 0.45 * v.arF / 5, Rr = 0.55 * kR + 0.45 * v.arR / 5, lltd = Rf / (Rf + Rr);
  const balM = -2.4 * (lltd - 0.5) - 0.30 * (v.wd - 45.5) - 0.22 * (v.camF + 3.0) + 0.22 * (v.camR + 1.8) - 0.8 * (v.toeF + 0.15) - 0.7 * (v.toeR - 0.20)
             - 0.004 * (v.dEn - 50) - 0.003 * (v.dMd - 50) - 0.003 * (v.dEx - 50) + 0.003 * (v.eb - 50);
  R.balA = 6.5 * (R.sF - 0.395);
  R.balL = balM; R.balH = 0.8 * balM + R.balA;
  R.latBal = clamp(1 - 0.45 * Math.pow(0.5 * R.balL + 0.5 * R.balH, 2), 0.55, 1);     // il bilanciamento sbagliato costa aderenza utile
  // --- aderenza meccanica non legata alle gomme (dossi/piattaforma, risposta, differenziale a centro curva)
  R.resp = 1 + 0.05 * (kA - 1) + 0.02 * (aA - 1) + 0.30 * (-v.toeF - 0.15) - 0.0006 * (v.dMd - 50);
  R.latM = (1 - bumpL) * (1 + 0.012 * (1 - Math.pow((v.dMd - 45) / 55, 2))) * (1 + 0.10 * (R.resp - 1)) * (1 - 0.35 * platAero) * R.latBal;
  R.latM = clamp(R.latM, 0.55, 1.1);
  // --- stabilità (0 ok … 1 instabile): fondo a terra, piattaforma, toe, frenata posteriore, sovrasterzo, aero aggressiva, differenziale d'ingresso
  R.stab = clamp(0.85 * R.bot + 0.45 * Math.max(0, 0.9 - kA) + 0.05 * Math.max(0, 4.5 - dA) + 0.9 * Math.max(0, 0.20 - v.toeR) + 1.2 * Math.max(0, -v.toeF - 0.25)
    + 0.5 * Math.max(0, v.bw - 65) / 35 + 0.7 * Math.max(0, R.balH - 0.25) + 0.25 * Math.max(0, (30 - v.dEn) / 30) + (v.xm === 2 ? 0.07 : 0), 0, 1);
  // --- trazione: differenziale d'uscita (picco intorno al 62 %), spinta ERS, camber posteriore
  R.tracD = 1 + 0.06 * (1 - Math.pow((v.dEx - 62) / 55, 2));
  R.spin = 1 + 1.2 * Math.max(0, (55 - v.dEx) / 55);
  // --- frenata: brake bias ideale = peso anteriore + trasferimento di carico (+ quota aero davanti); efficienza, bloccaggi, camber, BBW
  R.bOpt = v.wd + 11.5 + 18 * (R.sF - 0.395);
  const dB = v.bb - R.bOpt; R.dB = dB;
  const brkCam = 1 - 0.011 * Math.max(0, -v.camF - 2.8);
  R.brkE = clamp((1 - 0.0034 * dB * dB) * brkCam * (1 - 0.012 * Math.pow((v.bw - 50) / 50, 2)) * (1 + 0.0035 * (v.eb - 50) / 50), 0.75, 1.02);
  R.lockF = 0.06 * Math.pow(Math.max(0, dB - 0.8), 1.4);
  R.lockR = 0.05 * Math.pow(Math.max(0, -dB - 1.0), 1.4) + 0.05 * Math.max(0, v.bw - 70) / 30;
  R.dfB = 0;
  // --- raffreddamento (assoluto, col meteo)
  R.coolB = (0.62 + 0.076 * v.bc) * (1 - 0.0065 * (wx.air - 26));
  R.coolPU = (0.70 + 0.06 * v.pc) * (1 - 0.006 * (wx.air - 26));
  // --- ERS: mappa (dove), livello (quanto), recupero
  const dlK = v.dl / 100, mp = v.dm | 0;
  R.accLo = [0.045, 0, -0.035][mp] * dlK; R.accHi = [-0.030, 0, 0.040][mp] * dlK;
  R.recLoss = 0.10 * (v.hv / 100 - 1);                       // sollevare prima per recuperare costa accelerazione e velocità
  R.accErs = (1 + 0.0007 * (v.dl - 100)) * (1 - R.recLoss);
  R.depK = Math.pow(dlK, 1.5);
  R.harvK = (v.hv / 100) * (0.75 + 0.5 * v.bw / 100);
  R.coast = 1 + 0.6 * (v.hv / 100 - 1);                  // sollevare prima per recuperare = decelerazione a gas chiuso in più
  R.ebK = 0.5 + v.eb / 100;
  // --- gomme, una per una (0 AS, 1 AD, 2 PS, 3 PD): aderenza diretta (impronta), calore (°C di superficie), usura (moltiplicatore)
  R.tg = [0, 0, 0, 0]; R.tw = [0, 0, 0, 0]; R.tt = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const front = i < 2, cam = front ? v.camF : v.camR, camRef = front ? -3.0 : -1.8, toe = front ? Math.abs(v.toeF) : v.toeR;
    const dp = v[S.TYRE_KEYS[i]] - pOpt(i, ctx, v), Rs = front ? Rf : Rr;
    const gC = 1 - 0.012 * Math.pow(cam - camOpt(front, ctx), 2);
    const gP = 1 - 0.0045 * dp * dp - (dp < 0 ? 0.0015 * dp * dp : 0);
    const wC = 1 + 0.085 * Math.max(0, camRef - cam) + 0.04 * Math.max(0, cam - camRef);
    const wT = 1 + 0.9 * toe, wP = 1 + 0.032 * Math.abs(dp) * (dp < 0 ? 1.25 : 1), wS = 1 + 0.03 * (Rs - 1);
    const wR = front ? 1 + 0.002 * (v.fw - 25) : (1 + 0.25 * Math.max(0, (55 - v.dEx) / 55)) * (1 + 0.03 * (v.eb - 50) / 50);
    const tC = 2.0 * (camRef - cam), tT = 12 * toe, tP = 1.5 * dp, tS = 2 * (Rs - 1), tD = front ? 0 : 4 * Math.max(0, (55 - v.dEx) / 55);
    R.tg[i] = gC * gP * (front ? 1 : (1 - 0.014 * Math.max(0, -v.camR - 1.6)));
    R.tw[i] = wC * wT * wP * wS * wR;
    R.tt[i] = tC + tT + tP + tS + tD;
  }
  return R;
}
S.raw = raw;

/* effetti RELATIVI (verso la fisica di gioco): rapporto o differenza tra il setup e la base (il consigliato oppure il riferimento neutro) */
function rel(A, B, ref) {     // ref: setup neutro; il calore delle gomme è assoluto rispetto a lui (temperature di gioco), il resto è relativo a B
  const su = {
    acc: (A.accErs / B.accErs) * (A.tracD / B.tracD), vmax: Math.pow(A.CD / B.CD, -K.EXPV) * (1 - 0.4 * (A.recLoss - B.recLoss)), drag: A.CD / B.CD,
    brk: A.brkE / B.brkE, lat: (A.latM / B.latM), gF: 1,
    dfK: A.CL / B.CL - 1, dfB: A.CL / B.CL - 1,
    accLo: A.accLo - B.accLo, accHi: A.accHi - B.accHi, xDrag: A.xmD - B.xmD,
    bal: A.balL - B.balL, balH: A.balH - B.balH, resp: A.resp / B.resp, stab: A.stab - B.stab, kerb: A.kerb / B.kerb,
    spin: A.spin / B.spin, lockF: Math.max(0, A.lockF - B.lockF), lockR: Math.max(0, A.lockR - B.lockR), bot: Math.max(0, A.bot - B.bot),
    coolB: A.coolB / B.coolB, coolPU: A.coolPU / B.coolPU, depK: A.depK / B.depK, harvK: A.harvK / B.harvK, coast: A.coast / B.coast, ebK: A.ebK / B.ebK,
    tyre: { dT: [0, 0, 0, 0], wear: [1, 1, 1, 1], grip: [1, 1, 1, 1] }
  };
  const RR = ref || B;
  for (let i = 0; i < 4; i++) { su.tyre.dT[i] = A.tt[i] - RR.tt[i]; su.tyre.wear[i] = A.tw[i] / B.tw[i]; su.tyre.grip[i] = A.tg[i] / B.tg[i]; }
  su.raw = A;
  return su;
}
S.rel = rel;
// identità: tutte le altre auto (IA) e il giocatore con il setup consigliato
S.ID = () => ({ acc: 1, vmax: 1, drag: 1, brk: 1, lat: 1, gF: 1, dfK: 0, dfB: 0, accLo: 0, accHi: 0, xDrag: 0, bal: 0, balH: 0, resp: 1, stab: 0, kerb: 1, spin: 1, lockF: 0, lockR: 0, bot: 0,
  coolB: 1, coolPU: 1, depK: 1, harvK: 1, coast: 1, ebK: 1, tyre: { dT: [0, 0, 0, 0], wear: [1, 1, 1, 1], grip: [1, 1, 1, 1] }, id: true });

/* ------------------------------------------------------------------ 5) simulatore di giro a segmenti
   Stesse relazioni della fisica di gioco (stepCar/aiDrive): velocità di curva da curvatura e aderenza (con carico aerodinamico ∝ v²),
   passate in avanti (accelerazione con resistenza dell'aria e potenza) e all'indietro (frenata). Il tempo è la somma dei segmenti. */
const PH = () => window.Phys;
// velocità massima di regime (u/s): accelerazione netta di phys.js = resistenza extra del setup (la tabella ha già la resistenza di riferimento dentro)
function vTermReal(accM, vm, drag) {
  const P = PH(); let lo = 100, hi = vm * 1.2;
  for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2, tn = P.accG(m * K.KMH * K.VMAX / vm), f = (tn > 0 ? tn * accM : tn) * P.G_U - (drag - 1) * K.AERO * m * m; if (f > 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
S.lap = (ctx, su, fuelDiff) => {
  const pf = ctx.prof, n = pf.n, ds = pf.ds, T = ctx.team, fd = fuelDiff || 0, P = PH();
  const accM = Math.max(0.3, T.accMul * (1 + K.ACCX * (su.acc - 1)) * (1 - 0.0011 * fd)), brkM = Math.max(0.3, su.brk * (1 - 0.0007 * fd)), latM = Math.max(0.3, (1 + K.LATX * (su.lat - 1)) * (1 - 0.0004 * fd));
  const tyG = (su.tyre.grip[0] + su.tyre.grip[1]) / 2, tyR = (su.tyre.grip[2] + su.tyre.grip[3]) / 2, tg = ctx.gTemp ? ctx.gTemp(su) : 1;
  const gF = Math.max(0.3, 1 + K.GFX * (tyG * tg - 1)), gR = Math.max(0.3, 1 + K.GRX * (tyR * tg - 1));
  const vm = K.VMAX * T.vStat * 0.97 * su.vmax * (1 - 0.00012 * fd);
  const accTop = accM * Math.pow(gR, 1.3) * (1 + su.accLo * 0.2 + su.accHi * 0.8);                  // la velocità di regime nasce da accelerazione (aderenza posteriore^1,3, ERS) contro resistenza
  const vtN = vTermReal(accTop, vm, su.drag), vtX = vTermReal(accTop, vm, su.drag * (1 - su.xDrag));
  const fLat = K.AILAT * (K.ALAT / 825) * T.hMul * latM * Math.pow(gF, 0.9) * Math.min(1, su.gF + 0.1);   // come aiDrive: aderenza laterale usata (angolo di sterzo massimo × gomme anteriori)
  const vc = new Float32Array(n), v = new Float32Array(n + 1), isX = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const kap = Math.max(pf.kap[i], 1e-4);
    isX[i] = pf.kap[i] < 4e-4 ? 1 : 0;
    const cap = isX[i] ? vtX : vtN;
    const vcorner = su.dfK ? P.vCornerA(kap, fLat, su.dfK) : P.vCornerF(kap, fLat);       // carico aerodinamico: cambia la parte aerodinamica dell'aderenza (phys.js)
    vc[i] = Math.min(cap, vcorner);
  }
  const bm = K.AIBRK * (K.ABRAKE / 800) * brkM * (0.55 * gF + 0.45 * gR);
  // all'indietro (frenata): tabella di frenata totale (phys.js) con più freno ad alta velocità (carico aerodinamico) e freno motore del setup
  for (let i = 0; i < n; i++) v[i] = vc[i];
  v[n] = v[0];
  for (let pass = 0; pass < 2; pass++) {
    for (let i = n - 1; i >= 0; i--) {
      const vn = v[i + 1];
      const bo = Math.max(0, P.brkG(vn * K.KMH) * P.G_U - K.AERO * vn * vn);
      const b = bo * bm * P.brkAero(su.dfB, vn * K.KMH) + K.AERO * su.drag * vn * vn + 0.14 * 9.81 * 3.6 / K.KMH * 0.5 * su.coast * su.ebK;
      const vp = Math.sqrt(vn * vn + 2 * b * ds);
      if (vp < v[i]) v[i] = vp;
    }
    v[n] = v[0];
    // in avanti (trazione/accelerazione)
    for (let i = 0; i < n; i++) {
      const cur = v[i], X = isX[i], kv = cur / K.VMAX, kv2 = kv * kv;
      const ers = 1 + su.accLo * (1 - kv2) + su.accHi * kv2;
      const tr = Math.pow(gR, 1.3), tn = P.accG(cur * K.KMH * K.VMAX / vm);
      const a = (tn > 0 ? tn * accM * ers * tr : tn) * P.G_U - (su.drag * (X ? 1 - su.xDrag : 1) - 1) * K.AERO * cur * cur;
      const vnx = Math.sqrt(Math.max(1, cur * cur + 2 * a * ds));
      const j = (i + 1) % n;
      if (vnx < v[j]) v[j] = Math.max(vnx, 40);
    }
  }
  // tempi e fasi
  let t = 0; const tAt = new Float32Array(n), lab = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const a = v[i], b = v[(i + 1) % n], dt = ds / Math.max(40, (a + b) / 2);
    t += dt; tAt[i] = dt;
    const cap = isX[i] ? vtX : vtN;
    lab[i] = b < a - 0.5 ? 2 : (b > a + 0.5 ? (a < 0.78 * cap ? 3 : 1) : (a < 0.92 * cap ? 0 : 1));    // 0 curva · 1 rettilineo · 2 frenata · 3 trazione
  }
  return { t, tAt, lab, vmaxKmh: Math.max(...v) * K.KMH, v };
};

/* ------------------------------------------------------------------ 6) valutazione, consigliato, indicatori */
const WEARW = { sprint: 0, half: 0.6, full: 1, custom: 0.8 };
S.makeCtx = o => {      // o: { def, sev, wx, prof, mode, laps, team, K, fuel:{need,min,max,kgLap,...}, cmp }
  const tr = S.trackInfo(o.def, o.sev);
  const ctx = { id: o.def.id, tr, wx: o.wx, prof: o.prof, mode: o.mode || 'full', laps: o.laps, team: o.team, fuel: o.fuel, cmpIdx: o.cmpIdx != null ? o.cmpIdx : 1, key: '' };
  // caratteristiche del circuito dal giro neutro: quota di tempo in curva, in rettilineo, in frenata
  const su0 = S.ID(), L0 = S.lap(ctx, su0, 0);
  let tc = 0, ts = 0, tb = 0, tt = 0;
  for (let i = 0; i < L0.tAt.length; i++) { const l = L0.lab[i]; if (l === 0) tc += L0.tAt[i]; else if (l === 1) ts += L0.tAt[i]; else if (l === 2) tb += L0.tAt[i]; else tt += L0.tAt[i]; }
  ctx.feat = { cornerShare: (tc + tt) / L0.t, straightShare: ts / L0.t, brakeShare: tb / L0.t, t0: L0.t, vmaxKmh: L0.vmaxKmh };
  ctx.wearW = WEARW[ctx.mode] != null ? WEARW[ctx.mode] : 1;
  // temperatura di partenza di ogni gomma (fisica di gioco, setup neutro) corretta per l'asfalto del giorno
  ctx.sevBase = o.sevBase != null ? o.sevBase : 36;
  const westM = !!(window.Tyres && Tyres.model === 'west'), B0 = S.climate(o.def.id);
  const t0 = (westM && TIDW[o.def.id]) || TID[o.def.id];
  // nuovo modello: a parità di guida 1 °C di asfalto sposta le gomme di ~0,6 °C e 1 °C d'aria di ~0,4 °C (regola rapida della linea guida); vecchio modello: 1 a 1 sull'asfalto
  const dTr = westM ? 0.6 * (ctx.wx.track - B0.track) + 0.4 * (ctx.wx.air - B0.air) : ctx.wx.track - ctx.sevBase;
  ctx.Ts0 = (t0 || [108, 102, 108, 102]).map(x => x + dTr);
  ctx.cmpK = ['S', 'M', 'H'][ctx.cmpIdx];
  ctx.gTemp = sux => {   // aderenza dovuta alla temperatura delle quattro gomme (stessa funzione di tyres.js: sotto o sopra la finestra della mescola si perde grip)
    const T = window.Tyres, ck = sux.cmpK || ctx.cmpK; if (!T || !T.gTemp) return 1;
    const lo = T.window(ck)[0]; let g = 0;
    for (let i = 0; i < 4; i++) { const ts = ctx.Ts0[i] + sux.tyre.dT[i]; g += T.gTemp(ck, ts - 0.5) * (1 - 0.03 * Math.max(0, Math.min(1, (lo - 3 - ts) / 15))) / 4; }   // + graining (superficie fredda che slitta)
    return g;
  };
  ctx.thermW = (sux, i, ck) => { const T = window.Tyres; ck = ck || ctx.cmpK; return T && T.mTherm ? T.mTherm(ck, ctx.Ts0[i] + sux.tyre.dT[i]) / T.mTherm(ck, ctx.Ts0[i]) : 1; };
  return ctx;
};
// costo (in secondi) equivalente di ciò che il solo tempo sul giro non vede: usura, temperatura, stabilità, bloccaggi, raffreddamento, energia
function costs(ctx, A, su, lapT, v) {
  let wAvg = 0; for (let i = 0; i < 4; i++) wAvg += su.tyre.wear[i] * ctx.thermW(su, i) / 4;     // usura: setup × effetto della temperatura (degrado termico o graining)
  const cw = ctx.wearW * lapT * 0.016 * (wAvg - 1);
  const ct = 0;
  const cs = lapT * 0.06 * A.stab * A.stab + lapT * 0.01 * A.stab;
  const cl = lapT * 0.5 * (A.lockF + A.lockR) * 0.02;
  const cb = lapT * 0.25 * Math.pow(Math.max(0, 1.05 - A.coolB), 2) + lapT * 0.25 * Math.pow(Math.max(0, 1.05 - A.coolPU), 2);
  const net = 0.46 * A.harvK - 0.36 * A.depK;                                  // energia netta per giro (frazione di batteria): ~ +0,10 in STANDARD
  const clip = net >= 0 ? 0 : clamp(1 - 0.65 / (-net * Math.max(1, ctx.laps)), 0, 1);
  const ce = lapT * 0.015 * clip;
  let reg = 0; for (const p of P) if (p.opt && p.t === 'n') reg += Math.pow((v[p.k] - p.ref) / (p.max - p.min), 2);
  return cw + ct + cs + cl + cb + ce + lapT * 0.006 * reg;
}
const FUELDIFF = (v, ctx) => (ctx.fuel ? v.fu - ctx.fuel.need : 0);
function J(v, ctx) {
  const A = raw(v, ctx), su = rel(A, ctx.refRaw, ctx.refRaw), L = S.lap(ctx, su, 0);
  return L.t + costs(ctx, A, su, L.t, v);
}
const SNAP = {};
S.recommend = ctx => {
  const key = [ctx.id, window.Tyres && Tyres.model, ctx.wx.air, ctx.wx.track, ctx.wx.wet, ctx.mode, ctx.laps, ctx.cmpIdx, ctx.team.accMul.toFixed(3)].join('|');
  ctx.refRaw = raw(S.refVals(), ctx);
  if (SNAP[key]) return SNAP[key];
  const v = S.refVals(); v.fu = ctx.fuel ? ctx.fuel.need : 0; v.cmp = ctx.cmpIdx;
  const keys = P.filter(p => p.opt).map(p => p.k);
  let best = J(v, ctx);
  for (let sweep = 0; sweep < 4; sweep++) {
    let moved = false;
    for (const k of keys) {
      const p = IDX[k], cur = v[k];
      let bestX = cur, bestJ = best;
      const cands = p.t === 's' ? [0, 1, 2].filter(x => x >= p.min && x <= p.max) : [];
      if (p.t === 'n') { for (const m of [-6, -3, -1.5, -1, 1, 1.5, 3, 6]) cands.push(S.clampVal(k, cur + m * p.step * (sweep < 2 ? 1 : 0.5))); }
      for (const x of cands) { if (x === cur) continue; v[k] = x; const j = J(v, ctx); if (j < bestJ - 1e-6) { bestJ = j; bestX = x; } }
      v[k] = bestX; if (bestX !== cur) { best = bestJ; moved = true; }
    }
    if (!moved) break;
  }
  // coppie sinistra/destra: stesse pressioni se la pista è quasi simmetrica (si lasciano quelle trovate, ma mai a più di 0,3 psi fra loro)
  for (const [a, b] of [['pFL', 'pFR'], ['pRL', 'pRR']]) { const m = S.clampVal(a, (v[a] + v[b]) / 2); v[a] = m; v[b] = m; }
  Object.assign(v, strategyDefaults(ctx, v));
  return (SNAP[key] = v);
};
// strategia consigliata: mescola di partenza e soste secondo la durata della gara
function strategyDefaults(ctx, v) {
  const T = window.Tyres, out = {};
  const laps = ctx.laps, noWear = ctx.mode === 'sprint';
  const order = ['S', 'M', 'H'];
  let start = 'M';
  if (T) {
    const sev = ctx.tr.sev;
    start = noWear ? 'S' : (order.find(k => T.lifeLaps(k, sev) >= laps * 0.62) || 'H');
    if (!noWear && T.lifeLaps('M', sev) >= laps * 0.95) start = 'M';
  }
  out.cmp = order.indexOf(start);
  const life = k => (T ? T.lifeLaps(k, ctx.tr.sev) : 99);
  const ns = noWear ? 0 : (life(start) >= laps * 1.05 ? (laps >= 5 && ctx.mode !== 'half' && ctx.mode !== 'custom' ? 1 : 0) : (life(start) * 2 >= laps * 1.1 ? 1 : 2));
  out.ns = noWear ? 0 : Math.max(ns, ctx.mode === 'sprint' ? 0 : (laps >= 5 ? 1 : 0));
  out.c2 = order.indexOf(start === 'H' ? 'M' : (start === 'S' ? 'M' : 'H'));
  out.c3 = order.indexOf(start === 'S' ? 'M' : 'M');
  if (out.c3 === out.c2 && out.ns === 2) out.c3 = order.indexOf('H');
  return out;
}
S.strategyDefaults = strategyDefaults;

/* valutazione completa per l'interfaccia */
S.evaluate = (v, ctx, recVals) => {
  recVals = recVals || S.recommend(ctx);
  const R = raw(recVals, ctx), A = raw(v, ctx);
  const su = rel(A, R, ctx.refRaw), suRef = rel(A, ctx.refRaw, ctx.refRaw), suR = rel(R, R, ctx.refRaw);
  // mescola: rispetto al consigliato cambia il passo iniziale (aderenza di base di tyres.js) e la durata (giri di vita)
  const TY = window.Tyres, CN = ['S', 'M', 'H'], cA = CN[v.cmp | 0], cB = CN[recVals.cmp | 0];
  const cg = TY ? TY.baseGrip(cA) / TY.baseGrip(cB) : 1;
  let lifeR = TY ? TY.lifeLaps(cB, ctx.tr.sev) / TY.lifeLaps(cA, ctx.tr.sev) : 1; if (!isFinite(lifeR)) lifeR = 1;
  if (cg !== 1) su.tyre.grip = su.tyre.grip.map(g => g * cg);
  const fdS = FUELDIFF(v, ctx), fdR = FUELDIFF(recVals, ctx);
  su.cmpK = cA; suR.cmpK = cB;
  const Lr = S.lap(ctx, suR, fdR), Ls = S.lap(ctx, su, fdS);
  const ph = [0, 0, 0, 0]; for (let i = 0; i < Lr.lab.length; i++) ph[Lr.lab[i]] += Ls.tAt[i] - Lr.tAt[i];
  // indicatori (−1 … +1 o 0 … 1), relativi al consigliato
  // temperature medie di superficie previste per ogni gomma (gioco) e usura: setup × temperatura (rispetto al consigliato) × durata della mescola
  const tyT = [0, 1, 2, 3].map(i => ctx.Ts0[i] + su.tyre.dT[i]);
  const win = TY && TY.window ? TY.window(cA) : [105, 135];
  let wAvg = 0; for (let i = 0; i < 4; i++) wAvg += su.tyre.wear[i] * (TY && TY.mTherm ? TY.mTherm(cA, tyT[i]) / TY.mTherm(cB, ctx.Ts0[i] + suR.tyre.dT[i]) : 1) / 4;
  wAvg *= lifeR;
  const dev = tyT.reduce((s, x) => s + x, 0) / 4 - (win[0] + win[1]) / 2;
  const ind = {
    bal: clamp((A.balL * 0.5 + A.balH * 0.5) - (R.balL * 0.5 + R.balH * 0.5), -1, 1),            // − sottosterzo · + sovrasterzo
    stab: clamp(1 - su.stab, 0, 1),
    grip: su.lat * Math.pow((su.tyre.grip[0] + su.tyre.grip[1] + su.tyre.grip[2] + su.tyre.grip[3]) / 4, 1) * (1 + 0.5 * su.dfK),
    top: Lr.vmaxKmh ? Ls.vmaxKmh - Lr.vmaxKmh : 0,
    tyre: wAvg, tyreT: dev, tyT, win,
    cool: Math.min(su.coolB, su.coolPU),
    dfPct: (A.CL / R.CL - 1) * 100, dragPct: (A.CD / R.CD - 1) * 100,
    aeroBal: A.sF * 100, rake: v.rhR - v.rhF, bot: A.bot, dB: A.dB, bOpt: A.bOpt, lockF: su.lockF, lockR: su.lockR
  };
  const warns = [];
  const W = (lv, it, en) => warns.push({ lv, t: S.lang === 'en' ? en : it });
  if (A.bot > 0.3) W(2, 'Altezza da terra troppo bassa: il fondo toccherà su dossi e cordoli (perdita di carico, instabilità).', 'Ride height too low: the floor will bottom out on bumps and kerbs (downforce loss, instability).');
  if (A.dB > 1.5) W(1, 'Brake bias troppo avanti per questo assetto: rischio di bloccaggi anteriori.', 'Brake bias too far forward for this set-up: front lock-up risk.');
  if (A.dB < -1.8) W(1, 'Brake bias troppo dietro: la coda tende a scomporsi in frenata.', 'Brake bias too far back: the rear may step out under braking.');
  if (su.coolB < 0.86) W(1, 'Raffreddamento freni scarso per meteo e circuito: rischio di fading.', 'Brake cooling too low for weather and track: fade risk.');
  if (su.coolPU < 0.86) W(1, 'Raffreddamento della power unit scarso: con caldo e spinta la potenza verrà ridotta.', 'Power-unit cooling too low: in the heat and under push the power will be cut.');
  if (wAvg > 1.12 && ctx.wearW > 0) W(1, 'Il setup consuma le gomme molto di più del consigliato (' + Math.round((wAvg - 1) * 100) + '%).', 'This set-up wears tyres much more than the recommended one (' + Math.round((wAvg - 1) * 100) + '%).');
  const tMin = Math.min.apply(null, tyT), tMax = Math.max.apply(null, tyT);
  if (tMin < win[0] - 10 || tMax > win[1] + 5) W(1, 'Le gomme lavoreranno fuori finestra termica (' + (tMax > win[1] + 5 ? 'troppo calde: più usura' : 'troppo fredde: meno aderenza') + ').', 'Tyres will run outside their temperature window (' + (tMax > win[1] + 5 ? 'too hot: more wear' : 'too cold: less grip') + ').');
  if (A.stab > 0.45) W(2, 'Macchina molto instabile: attenzione a toe, molle, ammortizzatori e altezza.', 'Very unstable car: check toe, springs, dampers and ride height.');
  if (ind.bal > 0.4) W(1, 'Forte sovrasterzo: la coda scapperà in curva.', 'Strong oversteer: the rear will step out in corners.');
  if (ind.bal < -0.4) W(1, 'Forte sottosterzo: il muso allargherà in curva.', 'Strong understeer: the nose will run wide in corners.');
  if (0.36 * A.depK - 0.46 * A.harvK > 0.05) W(1, 'Erogazione alta e recupero basso: la batteria si scaricherà prima di fine gara.', 'High deployment with low recovery: the battery will run flat before the end of the race.');
  if (ctx.fuel) {
    if (v.fu < ctx.fuel.need - 0.25) W(v.fu < ctx.fuel.need * 0.93 ? 2 : 1, 'Carburante sotto il fabbisogno standard: dovrai usare la modalità RISPARMIA.', 'Fuel below the standard need: you will have to use SAVE mode.');
    if (v.fu > ctx.fuel.need + 8) W(0, 'Molto carburante in più: più peso, auto più lenta.', 'Much extra fuel: more weight, a slower car.');
  }
  return { su, suRef, lapR: Lr.t, lapS: Ls.t, delta: Ls.t - Lr.t, phase: { curve: ph[0], str: ph[1], brake: ph[2], trac: ph[3] }, ind, warns, A, R, vmax: Ls.vmaxKmh, vmaxR: Lr.vmaxKmh };
};
S.diffList = (v, rec) => P.filter(p => v[p.k] !== rec[p.k] && p.k !== 'fu' || (p.k === 'fu' && Math.abs(v.fu - rec.fu) > 0.01)).map(p => ({ k: p.k, from: rec[p.k], to: v[p.k] }));

/* stima del giro di gara per l'interfaccia: mescola, usura attesa e giro di sosta */
S.stint = (v, ctx, ev) => {
  const T = window.Tyres; if (!T) return null;
  const cmp = ['S', 'M', 'H'][v.cmp | 0], life = T.lifeLaps(cmp, ctx.tr.sev) / Math.max(0.5, ev ? ev.ind.tyre : 1);
  const lim = ctx.mode === 'sprint' ? Infinity : life * 0.9;
  return { cmp, life, lapsToLimit: lim, stop: isFinite(lim) && lim < ctx.laps ? Math.max(1, Math.round(lim)) : null };
};
})();
