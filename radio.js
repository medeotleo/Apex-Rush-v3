/* =====================================================================
   radio.js — comunicazioni radio e avvisi (pop-up) in stile Formula 1
   ---------------------------------------------------------------------
   Radio : voce dell'ingegnere di pista (pacchetto pre-registrato Kokoro EN-GB con filtro
           radio, ricomposto al volo; Web Speech API come riserva) + effetto radio
           generato con WebAudio: "squelch" di apertura canale, soffio e
           crepitii mentre parla, "roger beep" in chiusura. Il motore viene
           abbassato (ducking) mentre la radio parla, senza coprirlo.
           OGNI trasmissione radio si apre con la clip di riferimento fornita
           (assets/audio/radio_open_orig.wav: estratto identico, campione per campione,
           dell'audio del video originale: soffio di canale + tre beep). Nessun filtro,
           nessun guadagno, nessuna alternativa sintetica: prima suona la clip, poi la voce,
           poi la chiusura del canale.
           NOTA: il browser non permette di filtrare l'audio della sintesi
           vocale, quindi l'effetto radio è costruito attorno alla voce
           (rumore di canale, click, beep, voce con tono basso e ritmo serrato).
           La sintesi vocale va "sbloccata" da un gesto dell'utente (iOS/Chrome).
   Comms : coda di pop-up discreti, colorati per gravità, senza ripetizioni
           né sovrapposizioni; ogni pop-up con voce parte INSIEME alla radio.
   ===================================================================== */
(function () {
'use strict';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const LANG = 'en';   // game is English-only
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem('apex.' + k); localStorage.setItem('apex.' + k, v); } catch (e) {} return null; };

/* ----------------------------- testi: pop-up + voce ----------------------------- */
// sev: info (azzurro) · ok (verde) · warn (ambra) · crit (rosso).  voice: chiave in LINES.  cool: secondi prima di poter ripetere.
const MSG = {
  pitWindow: { sev: 'crit', prio: 3, life: 7.5, cool: 45, advice: true, voice: 'pitNow',
    it: ['PIT WINDOW OPEN', 'Usura {w}%: consigliato rientro ai box. Uscita in P{p}.'], en: ['PIT WINDOW OPEN', 'Wear {w}%: box recommended. You rejoin P{p}.'] },
  wearWarn: { sev: 'warn', prio: 1, life: 5, cool: 90, advice: true, voice: 'wear',
    it: ['USURA ELEVATA', 'Gomme al {w}%, restano ~{nl}: pianifica la sosta.'], en: ['HIGH TYRE WEAR', 'Tyres at {w}%, ~{nl} left: plan your stop.'] },
  tempHigh: { sev: 'warn', prio: 2, life: 5, cool: 60, advice: true, voice: 'hot',
    it: ['GOMME TROPPO CALDE', 'Alleggerisci frenate e uscite di curva.'], en: ['TYRES TOO HOT', 'Ease off the brakes and corner exits.'] },
  tempCrit: { sev: 'crit', prio: 3, life: 6, cool: 45, advice: true, voice: 'hotCrit',
    it: ['TEMPERATURA CRITICA', 'Degrado termico: rischio di cedimento.'], en: ['CRITICAL TEMPERATURE', 'Thermal degradation: failure risk.'] },
  tempLow: { sev: 'info', prio: 1, life: 5, cool: 90, advice: true, voice: 'cold',
    it: ['GOMME FREDDE', 'Poco grip: scalda gli pneumatici con più ritmo.'], en: ['TYRES COLD', 'Low grip: push to build temperature.'] },
  degAccel: { sev: 'warn', prio: 1, life: 4.5, cool: 90, voice: null,
    it: ['DEGRADO ACCELERATO', 'Surriscaldamento: le gomme si consumano più in fretta.'], en: ['ACCELERATED DEGRADATION', 'Overheating: tyres are wearing faster.'] },
  gripLoss: { sev: 'warn', prio: 2, life: 5, cool: 80, advice: true, voice: 'grip',
    it: ['PERDITA DI GRIP', 'La monoposto scivola: valuta la sosta.'], en: ['GRIP LOSS', 'The car is sliding: consider a stop.'] },
  gripBad: { sev: 'crit', prio: 3, life: 6, cool: 60, advice: true, voice: 'pitNow',
    it: ['GRIP CRITICO', 'Aderenza molto bassa: rientra ai box.'], en: ['CRITICAL GRIP', 'Very low grip: box now.'] },
  tempWheel: { sev: 'warn', prio: 3, life: 6, cool: 20, advice: true, voice: 'wheelHot',
    it: ['TEMPERATURA ANOMALA', 'Gomma {wheel} troppo calda: alleggerisci la guida.'], en: ['ABNORMAL TEMPERATURE', 'The {wheel} tyre is overheating.'] },
  damage: { sev: 'crit', prio: 4, life: 7, cool: 30, voice: 'damage',
    it: ['GOMMA DANNEGGIATA', 'Una gomma sta cedendo: tieni la macchina sotto controllo.'], en: ['DAMAGED TYRE', 'A tyre is failing: keep the car under control.'] },
  puncture: { sev: 'crit', prio: 5, life: 7, cool: 0, voice: 'puncture',
    it: ['FORATURA', 'Perdiamo pressione sulla gomma {wheel}.'], en: ['PUNCTURE', 'Losing pressure on the {wheel} tyre.'] },
  retire: { sev: 'crit', prio: 6, life: 7, cool: 0, voice: 'retire',
    it: ['RITIRO', 'La macchina non può più proseguire.'], en: ['RETIRE', 'The car cannot continue.'] },
  pitConfirm: { sev: 'info', prio: 3, life: 4.5, cool: 0, voice: 'pitConfirm',
    it: ['BOX CONFERMATO', 'Rientro al prossimo passaggio · mescola {cmp}.'], en: ['BOX CONFIRMED', 'Pitting next time round · {cmp} tyres.'] },
  pitCancel: { sev: 'info', prio: 3, life: 3.5, cool: 0, voice: 'pitCancel',
    it: ['BOX ANNULLATO', 'Restiamo in pista.'], en: ['BOX CANCELLED', 'Staying out.'] },
  pitLimiter: { sev: 'info', prio: 3, life: 4, cool: 0, voice: 'pitEnter',
    it: ['PIT LANE', 'Limitatore {kmh} km/h · mescola {cmp} confermata · fermata automatica al tuo box.'], en: ['PIT LANE', '{kmh} km/h limiter · {cmp} tyres confirmed · automatic stop at your box.'] },
  pitMissed: { sev: 'warn', prio: 3, life: 4.5, cool: 0, advice: true, voice: 'pitMissed',
    it: ['TROPPO TARDI', 'Non facciamo in tempo: box al prossimo giro.'], en: ['TOO LATE', 'We cannot make it: box next lap.'] },
  pitDone: { sev: 'ok', prio: 3, life: 5, cool: 0, voice: 'pitDone',
    it: ['PIT STOP COMPLETATO', 'Mescola {cmp} montata · sosta {t} s.'], en: ['PIT STOP COMPLETE', '{cmp} tyres fitted · stop {t} s.'] },
  warmup: { sev: 'info', prio: 1, life: 4, cool: 10, voice: null,
    it: ['GOMME NUOVE', 'Ancora fredde: scaldale con progressione.'], en: ['NEW TYRES', 'Still cold: build heat gradually.'] },
  lastLap: { sev: 'info', prio: 2, life: 3.5, cool: 20, advice: true, voice: 'lastLap',
    it: ['ULTIMO GIRO', 'Sosta non disponibile.'], en: ['FINAL LAP', 'Pit stop not available.'] },
  rule: { sev: 'warn', prio: 2, life: 5, cool: 60, advice: true, voice: 'rule',
    it: ['DUE MESCOLE', 'Regola: serve almeno una sosta con mescola diversa.'], en: ['TWO COMPOUNDS', 'Rule: one stop on a different compound is required.'] },
  pitBusy: { sev: 'info', prio: 1, life: 3, cool: 6, voice: null,
    it: ['BOX', 'Sosta già in corso.'], en: ['PIT', 'Stop already in progress.'] },
  // ---- direzione gara: Safety Car, VSC, bandiere, penalità (game.js → sezione DIREZIONE GARA) ----
  scOn: { sev: 'crit', prio: 6, life: 7, cool: 0, voice: 'scOn',
    it: ['SAFETY CAR', 'Safety Car in pista: velocità controllata, niente sorpassi. Corsia box aperta.'], en: ['SAFETY CAR', 'Safety Car deployed: controlled speed, no overtaking. Pit lane open.'] },
  scBox: { sev: 'ok', prio: 4, life: 8, cool: 0, advice: true, voice: 'scBox',
    it: ['SAFETY CAR · BOX CONVENIENTE', 'Fermarsi ora costa circa {gain} s in meno. Premi BOX per montare {cmp}.'], en: ['SAFETY CAR · BOX NOW', 'Stopping now costs about {gain} s less. Press BOX for {cmp} tyres.'] },
  scIn: { sev: 'warn', prio: 5, life: 6, cool: 0, voice: 'scIn',
    it: ['SAFETY CAR IN', 'La Safety Car rientra ai box: ripartenza al traguardo, niente sorpassi prima.'], en: ['SAFETY CAR IN', 'Safety Car coming in: restart at the line, no overtaking before it.'] },
  scGreen: { sev: 'ok', prio: 5, life: 5, cool: 0, voice: 'scGreen',
    it: ['VIA LIBERA', 'Gara ripresa: bandiera verde, puoi attaccare.'], en: ['GREEN FLAG', 'Racing resumed: you can attack.'] },
  vscOn: { sev: 'crit', prio: 6, life: 6.5, cool: 0, voice: 'vscOn',
    it: ['VIRTUAL SAFETY CAR', 'VSC: tieni il delta positivo, distacchi invariati. Corsia box aperta.'], en: ['VIRTUAL SAFETY CAR', 'VSC: keep the delta positive, gaps stay. Pit lane open.'] },
  vscEnd: { sev: 'warn', prio: 5, life: 5, cool: 0, voice: 'vscEnd',
    it: ['VSC IN TERMINE', 'Tra pochi secondi si riparte: prepara il ritmo.'], en: ['VSC ENDING', 'Racing restarts in a few seconds: get ready.'] },
  vscGreen: { sev: 'ok', prio: 5, life: 4, cool: 0, voice: 'vscGreen',
    it: ['VSC TERMINATA', 'Via libera, spingi!'], en: ['VSC OVER', 'Green, push!'] },
  vscDelta: { sev: 'warn', prio: 4, life: 4, cool: 12, voice: 'vscDelta',
    it: ['DELTA NEGATIVO', 'Sei sotto il tempo minimo VSC: rallenta o arriva la penalità.'], en: ['NEGATIVE DELTA', 'Below the VSC minimum time: slow down or a penalty follows.'] },
  scSpeed: { sev: 'warn', prio: 4, life: 4, cool: 10, voice: 'scSpeed',
    it: ['TROPPO VELOCE', 'Resta sotto il limite della Safety Car, o arriva la penalità.'], en: ['TOO FAST', 'Stay under the Safety Car limit or a penalty follows.'] },
  yellow: { sev: 'warn', prio: 4, life: 4.5, cool: 0, voice: 'yellow',
    it: ['BANDIERA GIALLA', 'Settore {sec}: pericolo a bordo pista. Niente sorpassi, rallenta.'], en: ['YELLOW FLAG', 'Sector {sec}: hazard beside the track. No overtaking, slow down.'] },
  yellow2: { sev: 'crit', prio: 5, life: 5, cool: 0, voice: 'yellow2',
    it: ['DOPPIA GIALLA', 'Settore {sec}: pericolo sulla pista. Rallenta molto, sii pronto a fermarti.'], en: ['DOUBLE YELLOW', 'Sector {sec}: hazard on the track. Slow right down, be ready to stop.'] },
  yellowClear: { sev: 'ok', prio: 3, life: 3.5, cool: 0, voice: 'yellowClear',
    it: ['GIALLA RIMOSSA', 'Pista libera: puoi tornare a spingere.'], en: ['YELLOW CLEARED', 'Track clear: back to full pace.'] },
  penalty: { sev: 'crit', prio: 5, life: 7.5, cool: 0, voice: 'penalty',
    it: ['PENALITÀ +{s} s', '{why}. Scontala ai box (a bandiera verde) oppure sarà aggiunta al tempo finale.'], en: ['PENALTY +{s} s', '{why}. Serve it in the pits (under green) or it is added to your final time.'] },
  penServe: { sev: 'info', prio: 3, life: 5, cool: 0, voice: 'penServe',
    it: ['SCONTO PENALITÀ', 'Resta fermo {s} s: poi cambio gomme.'], en: ['SERVING PENALTY', 'Stay still for {s} s: tyre change after.'] },
  penServed: { sev: 'ok', prio: 3, life: 3.5, cool: 0, voice: 'penServed',
    it: ['PENALITÀ SCONTATA', 'Siamo a posto: via libera.'], en: ['PENALTY SERVED', 'All clear: go, go.'] },
  trackLimits: { sev: 'warn', prio: 3, life: 5, cool: 0, voice: 'trackLimits',
    it: ['LIMITI DI PISTA', 'Avviso {n} di 3: giro cancellato. Alla terza arrivano 5 secondi.'], en: ['TRACK LIMITS', 'Warning {n} of 3: lap deleted. A third one costs 5 seconds.'] },
  blue: { sev: 'info', prio: 4, life: 4.5, cool: 8, voice: 'blue',
    it: ['BANDIERA BLU', '{who} ti sta doppiando: lascia passare.'], en: ['BLUE FLAG', '{who} is lapping you: let them through.'] },
  blueIgn: { sev: 'warn', prio: 4, life: 5, cool: 0, voice: 'blueIgn',
    it: ['BLU IGNORATA', 'Segnalazione {n} di 3: alla terza, 5 secondi di penalità.'], en: ['BLUE IGNORED', 'Warning {n} of 3: the third one is a 5 second penalty.'] },
  fuelLow: { sev: 'warn', prio: 2, life: 6, cool: 120, advice: true, voice: 'fuelLow',
    it: ['CARBURANTE GIUSTO', 'Margine {m} giri: tieni STANDARD o RISPARMIA, niente spinte.'], en: ['FUEL TIGHT', 'Margin {m} laps: stay on STANDARD or SAVE, no pushing.'] },
  fuelCrit: { sev: 'crit', prio: 3, life: 7, cool: 50, advice: true, voice: 'fuelCrit',
    it: ['CARBURANTE INSUFFICIENTE', 'Così non arrivi: consuma il {p}% in meno. Passa a RISPARMIA.'], en: ['NOT ENOUGH FUEL', 'You will not make it: use {p}% less. Switch to SAVE.'] },
  fuelEmpty: { sev: 'crit', prio: 5, life: 6, cool: 0, voice: 'fuelEmpty',
    it: ['SERBATOIO VUOTO', 'Niente potenza: porta la macchina al traguardo come puoi.'], en: ['TANK EMPTY', 'No power: nurse the car to the finish.'] },
  batLow: { sev: 'warn', prio: 1, life: 4.5, cool: 60, voice: 'batLow',
    it: ['BATTERIA SCARICA', '{p}%: frena e solleva per ricaricare. Overtake non disponibile.'], en: ['BATTERY LOW', '{p}%: brake and lift to recharge. Overtake unavailable.'] },
  otReady: { sev: 'info', prio: 2, life: 4.5, cool: 40, voice: 'otReady',
    it: ['OVERTAKE PRONTO', '{who} a {gap} s, batteria {p}%. Premi OT.'], en: ['OVERTAKE READY', '{who} is {gap} s ahead, battery {p}%. Press OT.'] },
  otOn: { sev: 'ok', prio: 2, life: 3, cool: 0, voice: 'otOn',
    it: ['OVERTAKE ATTIVO', 'Energia extra: la batteria si scarica in fretta.'], en: ['OVERTAKE ON', 'Extra energy: the battery drains fast.'] },
  otEnd: { sev: 'info', prio: 1, life: 3.5, cool: 0, voice: 'otEnd',
    it: ['OVERTAKE FINITO', '{r} Batteria al {p}%.'], en: ['OVERTAKE OVER', '{r} Battery at {p}%.'] },
  modePush: { sev: 'ok', prio: 1, life: 3, cool: 0, voice: 'modePush',
    it: ['MOTORE: SPINGI', 'Più potenza: consumo, gomme posteriori e batteria sotto pressione.'], en: ['ENGINE: PUSH', 'More power: fuel, rear tyres and battery under pressure.'] },
  modeStd: { sev: 'info', prio: 1, life: 3, cool: 0, voice: 'modeStd',
    it: ['MOTORE: STANDARD', 'Ritmo equilibrato.'], en: ['ENGINE: STANDARD', 'Balanced pace.'] },
  modeSave: { sev: 'info', prio: 1, life: 3, cool: 0, voice: 'modeSave',
    it: ['MOTORE: RISPARMIA', 'Meno potenza, meno consumo, la batteria si ricarica di più.'], en: ['ENGINE: SAVE', 'Less power, less fuel, the battery charges more.'] },
  brakeHot: { sev: 'warn', prio: 2, life: 5, cool: 50, advice: true, voice: 'brakeHot',
    it: ['FRENI TROPPO CALDI', '{t}°C: rischi il fading. Frena prima e usa il freno motore.'], en: ['BRAKES TOO HOT', '{t}°C: fade risk. Brake earlier and use engine braking.'] },
  puHot: { sev: 'warn', prio: 2, life: 5, cool: 70, advice: true, voice: 'puHot',
    it: ['POWER UNIT TROPPO CALDA', '{t}°C: la potenza viene ridotta. Alza il piede o passa a RISPARMIA.'], en: ['POWER UNIT TOO HOT', '{t}°C: power is being cut. Lift or switch to SAVE.'] },
  lockF: { sev: 'warn', prio: 2, life: 4, cool: 25, voice: 'lockF',
    it: ['BLOCCAGGIO ANTERIORE', 'Brake bias troppo avanti per questo assetto: macchia sulle gomme.'], en: ['FRONT LOCK-UP', 'Brake bias too far forward for this set-up: flat spot on the tyres.'] },
  lockR: { sev: 'warn', prio: 2, life: 4, cool: 25, voice: 'lockR',
    it: ['INSTABILE IN FRENATA', 'Il retrotreno si è bloccato: sposta il brake bias in avanti.'], en: ['UNSTABLE ON BRAKING', 'The rear locked: move the brake bias forward.'] },
  brakeCold: { sev: 'info', prio: 1, life: 5, cool: 90, voice: 'brakeCold',
    it: ['FRENI FREDDI', 'Mordono meno: frena un po\' prima finché non si scaldano.'], en: ['COLD BRAKES', 'Less bite: brake a little earlier until they warm up.'] },
  wingHit: { sev: 'warn', prio: 3, life: 5, cool: 6, voice: 'wingHit',
    it: ['ALA DANNEGGIATA', 'Danno {p}%: meno carico davanti, più sottosterzo.'], en: ['WING DAMAGED', 'Damage {p}%: less front downforce, more understeer.'] },
  wingBig: { sev: 'crit', prio: 4, life: 7, cool: 8, advice: true, voice: 'wingBig',
    it: ['ALA MOLTO DANNEGGIATA', 'Danno {p}%: conviene cambiarla. Premi BOX e scegli ALA.'], en: ['WING BADLY DAMAGED', 'Damage {p}%: worth changing. Press BOX and pick WING.'] },
  wingBox: { sev: 'warn', prio: 3, life: 6, cool: 90, advice: true, voice: 'wingBox',
    it: ['CAMBIA L\'ALA', 'Danno {p}%: perdi carico e velocità in curva. Box, cambio ala.'], en: ['CHANGE THE WING', 'Damage {p}%: you are losing downforce and corner speed. Box for a new wing.'] },
  wingDone: { sev: 'ok', prio: 3, life: 3.5, cool: 0, voice: 'wingDone',
    it: ['ALA SOSTITUITA', 'Ala nuova: carico ripristinato.'], en: ['WING CHANGED', 'New wing: downforce restored.'] },
  /* ---- strategia e distacchi (strat.js): tutti calcolati su tempi veri, mai casuali ---- */
  rivalPit: { sev: 'info', prio: 2, life: 5.5, cool: 8, voice: 'rivalPit',
    it: ['{r} AI BOX', 'Monta la {c}. Se rientri adesso, esci in P{p}.'], en: ['{r} PITS', 'Fitting {c}. If you stop now, you rejoin P{p}.'] },
  underOk: { sev: 'ok', prio: 3, life: 7, cool: 35, advice: true, voice: 'underOk',
    it: ['UNDERCUT SU {r}', 'Distacco {g} s: con la sosta ora lo battiamo di circa {m} s. Rientro in P{p}.'], en: ['UNDERCUT ON {r}', 'Gap {g} s: stopping now beats them by about {m} s. You rejoin P{p}.'] },
  overOk: { sev: 'info', prio: 3, life: 6.5, cool: 40, voice: 'overOk',
    it: ['OVERCUT POSSIBILE', 'Restando fuori {kl} superiamo {r} di {m} s dopo la sosta.'], en: ['OVERCUT POSSIBLE', 'Staying out {kl} puts us ahead of {r} by {m} s after the stop.'] },
  threatU: { sev: 'warn', prio: 3, life: 6.5, cool: 45, voice: 'threatU',
    it: ['MINACCIA STRATEGICA', '{r} è a {g} s e può farci l\'undercut: ~{x} s a giro con gomme nuove.'], en: ['STRATEGIC THREAT', '{r} is {g} s behind and can undercut us: ~{x} s per lap on new tyres.'] },
  coverNow: { sev: 'warn', prio: 4, life: 6.5, cool: 30, advice: true, voice: 'coverNow',
    it: ['COPRI {r}', '{r} ha fermato: box adesso e usciamo ancora davanti, a {g} s.'], en: ['COVER {r}', '{r} has stopped: box now and we rejoin ahead, {g} s clear.'] },
  winOpen: { sev: 'info', prio: 2, life: 6.5, cool: 60, advice: true, voice: 'winOpen',
    it: ['FINESTRA BOX', 'Tra {a} e {b} giri, ottimo fra {n}. Un giro in più costa ~{x} s.'], en: ['PIT WINDOW', 'Between {a} and {b} laps, best in {n}. One more lap costs ~{x} s.'] },
  closing: { sev: 'warn', prio: 2, life: 5, cool: 55, voice: 'closing',
    it: ['{r} IN RIMONTA', 'Recupera {x} s a giro, è a {g} s: contatto fra ~{nl}.'], en: ['{r} CLOSING', 'Gaining {x} s per lap, {g} s behind: contact in ~{nl}.'] },
  chasing: { sev: 'info', prio: 1, life: 4.5, cool: 70, voice: 'chasing',
    it: ['RECUPERO SU {r}', 'Stiamo guadagnando {x} s a giro, distacco {g} s.'], en: ['CATCHING {r}', 'Gaining {x} s per lap, gap {g} s.'] },
  gapAhead: { sev: 'info', prio: 1, life: 3.5, cool: 40, voice: 'gapAhead',
    it: ['DISTACCO DAVANTI', '{r} a {g} s.'], en: ['GAP AHEAD', '{r} {g} s ahead.'] },
  gapBehind: { sev: 'info', prio: 1, life: 3.5, cool: 40, voice: 'gapBehind',
    it: ['DISTACCO DIETRO', '{r} a {g} s.'], en: ['GAP BEHIND', '{r} {g} s behind.'] },
  // ---- qualifiche (giro lanciato) ----
  qGo: { sev: 'info', prio: 2, life: 5, cool: 0, voice: 'qGo',
    it: ['GIRO LANCIATO', 'Gomme {cmp} in temperatura, pista libera: spingi.'], en: ['FLYING LAP', '{cmp} tyres up to temperature, track clear: push.'] },
  qSecUp: { sev: 'ok', prio: 2, life: 3.4, cool: 0, voice: 'qSecUp',
    it: ['SETTORE {n}', '{d} s {rf}.'], en: ['SECTOR {n}', '{d} s {rf}.'] },
  qSecDn: { sev: 'warn', prio: 2, life: 3.4, cool: 0, voice: 'qSecDn',
    it: ['SETTORE {n}', '{d} s {rf}.'], en: ['SECTOR {n}', '{d} s {rf}.'] },
  qLap: { sev: 'info', prio: 3, life: 7, cool: 0, voice: 'qLap',
    it: ['TEMPO {t}', 'P{p} provvisorio, {g} s dalla pole.'], en: ['TIME {t}', 'P{p} provisional, {g} s off pole.'] },
  qPole: { sev: 'ok', prio: 4, life: 7.5, cool: 0, voice: 'qPole',
    it: ['POLE PROVVISORIA', '{t}: davanti di {g} s su {rn}.'], en: ['PROVISIONAL POLE', '{t}: {g} s clear of {rn}.'] },
  qBad: { sev: 'crit', prio: 4, life: 6, cool: 0, voice: 'qBad',
    it: ['TEMPO CANCELLATO', 'Limiti di pista superati: questo giro non vale.'], en: ['LAP DELETED', 'Track limits exceeded: this lap does not count.'] },
  qNone: { sev: 'warn', prio: 3, life: 6, cool: 0, voice: 'qNone',
    it: ['NESSUN TEMPO', 'Senza un giro valido partirai ultimo.'], en: ['NO TIME SET', 'Without a valid lap you start last.'] },
  gridPole: { sev: 'ok', prio: 3, life: 6.5, cool: 0, voice: 'gridPole',
    it: ['PARTI DALLA POLE', 'Prima fila, davanti a tutti: pensa alla partenza.'], en: ['STARTING FROM POLE', 'Front of the grid: focus on the start.'] },
  gridPos: { sev: 'info', prio: 3, life: 6.5, cool: 0, voice: 'gridPos',
    it: ['PARTI {p}º', 'Davanti a te {rn}, dietro {rb}.'], en: ['STARTING P{p}', '{rn} ahead, {rb} behind.'] }
};

// frasi dell'ingegnere (più varianti: se ne sceglie una a rotazione)
const LINES = {
  it: {
    pitNow: ['Box, box! Gomme al {w} per cento. Se fermiamo adesso usciamo in posizione {p}.', 'Box, box! Dobbiamo cambiare le gomme.', 'Box, box! Le gomme stanno perdendo prestazione. Rientra ai box al prossimo giro.', 'Box, box, box! Il passo sta calando troppo. Rientra al prossimo giro.'],
    wear: ['Le gomme sono al {w} per cento, restano circa {nl}. Gestiscile, prepariamo la sosta.', 'Occhio al consumo: {w} per cento, circa {nl} di vita.'],
    hot: ['Attenzione, le gomme sono troppo calde. Alleggerisci in frenata e in uscita di curva.', 'Stai surriscaldando le gomme. Gestisci la temperatura.'],
    hotCrit: ['Temperature critiche sulle gomme! Rallenta, o rischiamo il cedimento.'],
    cold: ['Le gomme sono fredde. Spingi di più per portarle in temperatura.', 'Gomme ancora fredde, serve più ritmo per scaldarle.'],
    grip: ['Stai perdendo molto grip. Valuta di rientrare ai box.', 'Il grip sta calando, pensiamo alla sosta.'],
    wheelHot: ['Attenzione, vediamo temperature anomale sulla gomma {wheel}.'],
    damage: ['Abbiamo una gomma danneggiata. Cerca di tenere la macchina sotto controllo.'],
    puncture: ['Attenzione! Abbiamo una foratura. Stiamo perdendo pressione.'],
    retire: ['La macchina non è più in condizioni di proseguire. Dobbiamo ritirarci.'],
    pitConfirm: ['Ricevuto. Rientriamo al prossimo giro, ti montiamo la mescola {cmp}.', 'Ok, strategia confermata: box al prossimo giro, mescola {cmp}.'],
    pitCancel: ['Ricevuto, restiamo fuori. Strategia cambiata.'],
    pitEnter: ['Limitatore inserito. Fermati nel tuo box.'],
    pitMissed: ['Troppo veloce, non facciamo in tempo. Box al prossimo giro.'],
    pitDone: ['Mescola {cmp} montata. Via libera, via libera! Spingi!', 'Pit stop completato, mescola {cmp}. Via libera, spingi!'],
    lastLap: ['Ultimo giro, niente sosta. Porta a casa la gara.'],
    rule: ['Ricorda, devi usare due mescole diverse prima del traguardo.'],
    scOn: ['Safety car, safety car! Rallenta e resta dietro la safety car, niente sorpassi.', 'Safety car in pista. Velocità controllata, colonna ordinata, nessun sorpasso.'],
    scBox: ['Safety car: fermarsi adesso costa molto meno. Se vuoi, box ora, mescola {cmp}.', 'La sosta sotto safety car è conveniente, circa {gain} secondi in meno. Box, mescola {cmp}.'],
    scIn: ['La safety car rientra ai box. Ripartenza al traguardo, resta in colonna fino alla linea.', 'Safety car in questo giro. Niente sorpassi fino al traguardo, poi si riparte.'],
    scGreen: ['Verde, verde, verde! Si riparte, spingi!', 'Via libera, si corre! Attacca.'],
    vscOn: ['Virtual safety car. Tieni il delta positivo, i distacchi restano questi.', 'Virtual safety car, virtual safety car. Controlla il delta e non scendere sotto il tempo minimo.'],
    vscEnd: ['Virtual safety car in terminazione. Tra poco si riparte, preparati.'],
    vscGreen: ['Virtual safety car finita. Via libera, spingi!'],
    vscDelta: ['Attenzione, delta negativo! Rallenta, rischiamo la penalità.'],
    scSpeed: ['Sei troppo veloce per la safety car. Rallenta, rischi una penalità.'],
    yellow: ['Bandiera gialla nel settore {sec}. Niente sorpassi, rallenta.', 'Gialla nel settore {sec}, occhio al pericolo a bordo pista.'],
    yellow2: ['Doppia gialla nel settore {sec}! Rallenta molto, sii pronto a fermarti.', 'Doppia gialla, doppia gialla! Auto ferma in pista nel settore {sec}.'],
    yellowClear: ['Gialla rimossa, pista libera. Torna a spingere.'],
    penalty: ['Penalità di {s} secondi. {why}. La puoi scontare ai box oppure sarà aggiunta al tempo.', 'Ti hanno dato {s} secondi di penalità: {why}.'],
    penServe: ['Scontiamo la penalità: resta fermo {s} secondi, poi montiamo le gomme.'],
    penServed: ['Penalità scontata. Via libera, spingi!'],
    trackLimits: ['Limiti di pista, avviso {n} di 3. Giro cancellato, attento.', 'Sei fuori dai limiti, avviso {n}. Alla terza sono cinque secondi.'],
    blue: ['Bandiera blu: {who} ti sta doppiando. Lascia passare.', 'Blu, blu! Arriva {who}, fatti da parte.'],
    blueIgn: ['Hai ignorato la bandiera blu. Segnalazione {n} di 3, lascia passare!'],
    fuelLow: ['Carburante giusto: margine {m} giri. Tieni standard o risparmia, niente spinte.', 'Attenzione al carburante, il margine è di {m} giri. Gestisci.'],
    fuelCrit: ['Così non arrivi al traguardo. Devi consumare il {p} per cento in meno: modalità risparmio.', 'Carburante insufficiente. Risparmio subito, il {p} per cento in meno.'],
    fuelEmpty: ['Serbatoio vuoto! Non c\'è più potenza, porta la macchina al traguardo.'],
    batLow: ['Batteria scarica al {p} per cento. Frena forte e solleva per ricaricare.', 'Batteria quasi a zero: niente overtake finché non si ricarica.'],
    otReady: ['{who} è a {gap} secondi. Overtake disponibile, batteria al {p} per cento.', 'Hai {who} davanti a {gap} secondi: puoi usare l\'overtake.'],
    otOn: ['Overtake attivo! Sfrutta l\'energia extra.', 'Overtake inserito, vai!'],
    otEnd: ['Overtake finito. {r} Batteria al {p} per cento.'],
    modePush: ['Ricevuto, modalità spingi. Occhio a consumi e gomme.', 'Spingi inserito, più potenza.'],
    modeStd: ['Ricevuto, modalità standard.', 'Motore in standard.'],
    modeSave: ['Ricevuto, modalità risparmio.', 'Risparmio inserito: meno consumo, più ricarica.'],
    brakeHot: ['Freni troppo caldi, {t} gradi. Frena prima e usa il freno motore.', 'Attenzione ai freni, {t} gradi: rischio fading.'],
    brakeCold: ['Freni freddi: frena un po\' prima finché non si scaldano.'],
    puHot: ['La power unit è troppo calda, {t} gradi: stiamo riducendo la potenza. Alza il piede.', 'Temperature motore alte, {t} gradi. Passa a risparmio.'],
    lockF: ['Bloccaggio all\'anteriore! Il brake bias è troppo avanti.', 'Hai bloccato le anteriori. Sposta il bias indietro.'],
    lockR: ['Il posteriore si è bloccato! Sposta il brake bias in avanti.', 'Coda instabile in frenata: bias più avanti.'],
    wingHit: ['Contatto! Ala danneggiata al {p} per cento: meno carico davanti.', 'Hai danneggiato l\'ala, {p} per cento. Sottosterzo in arrivo.'],
    wingBig: ['Ala molto danneggiata, {p} per cento. Conviene fermarsi: box e cambio ala.', 'Danno serio all\'ala, il {p} per cento. Box per cambiarla.'],
    wingBox: ['L\'ala è danneggiata al {p} per cento: perdi carico in curva. Box, cambio ala.', 'Cambiamo l\'ala? Danno al {p} per cento, perdi tempo ogni giro.'],
    rivalPit: ['{rn} è entrato ai box e monta la {c}. Se rientriamo adesso, usciamo in posizione {p}.', '{rn} ai box con gomme {c}. Fermandoci ora rientreremmo in posizione {p}.'],
    underOk: ['Siamo a {g} secondi da {rn}. Se rientriamo adesso, con le gomme nuove li battiamo di circa {m} secondi. Valuta l\'undercut.', 'Undercut possibile su {rn}: con gomme nuove abbiamo circa {m} secondi di passo in più. Box quando vuoi, rientriamo in posizione {p}.', 'Con gomme nuove andiamo più forte di {rn}: fermandoci ora li superiamo con {m} secondi di margine.'],
    overOk: ['Le nostre gomme reggono ancora. Restando fuori {kl} superiamo {rn} di circa {m} secondi dopo la sosta.', 'Overcut possibile: {rn} ha già fermato, noi allunghiamo per {kl} e guadagniamo {m} secondi.'],
    threatU: ['{rn} è a {g} secondi e può provare l\'undercut: con gomme nuove guadagna circa {x} secondi a giro. Teniamoci pronti a coprire.', 'Attenzione a {rn}, a {g} secondi: se rientra prima di noi rischia di passarci. Se si ferma, copriamo.'],
    coverNow: ['{rn} ha fermato! Box adesso, usciamo ancora davanti a lui, a {g} secondi.', 'Box, box! Copriamo {rn}: se aspettiamo un altro giro ci passa.'],
    winOpen: ['Finestra di sosta aperta: tra {a} e {b} giri, il momento migliore fra {n}. Un giro in più costa circa {x} secondi.', 'La finestra per i box è aperta. Ideale entro {n} giri: ogni giro in più ci costa circa {x} secondi.'],
    closing: ['{rn} è in rimonta: recupera {x} secondi a giro, ora è a {g} secondi. Contatto fra circa {nl}.', 'Dietro di noi {rn} ha più passo, {x} secondi a giro. È a {g} secondi.', 'Occhio a {rn}: ci riprende di {x} secondi a giro, distacco {g} secondi.'],
    chasing: ['Stiamo recuperando su {rn}: {x} secondi a giro, distacco {g} secondi.', 'Buon ritmo, {rn} è a {g} secondi e lo riprendiamo di {x} secondi a giro.'],
    gapAhead: ['Davanti a noi {rn}, distacco {g} secondi.', '{rn} è a {g} secondi davanti.', 'Distacco da {rn} davanti: {g} secondi.'],
    gapBehind: ['Dietro di noi {rn}, {g} secondi.', '{rn} è a {g} secondi dietro.', 'Distacco da {rn} dietro: {g} secondi.'],
    qGo: ['Giro lanciato. Gomme {cmp} in temperatura, pista libera. Spingi!', 'Via con il giro buono. Le gomme sono pronte, tutto per questo giro.', 'Pista libera, gomme {cmp} a posto. Dai, tutto quello che hai.'],
    qSecUp: ['Settore {n}, avanti di {w} {rf}.', 'Settore {n} positivo, {w} {rf}.', 'Sei davanti nel settore {n}: {w} {rf}.'],
    qSecDn: ['Settore {n}, indietro di {w} {rf}.', 'Settore {n} in ritardo, {w} {rf}. Recupera dove puoi.', 'Perdiamo {w} nel settore {n} {rf}.'],
    qLap: ['Tempo {ts}. Sei {p}º provvisorio, a {g} secondi dalla pole.', 'Giro chiuso in {ts}. Per ora sei {p}º, {g} dalla pole.'],
    qPole: ['Pole provvisoria! {ts}, {g} secondi su {rn}. Bravissimo.', 'Sei primo! {ts}, vantaggio di {g} secondi su {rn}.'],
    qBad: ['Tempo cancellato, hai superato i limiti di pista.', 'Giro cancellato per i limiti di pista. Peccato.'],
    qNone: ['Nessun tempo valido: se non riprovi partiamo ultimi.'],
    gridPole: ['Partiamo dalla pole position. Concentrati sulla partenza.', 'Pole position! Prima fila, ora conta la partenza.'],
    gridPos: ['Partiamo in posizione {p}. Davanti a noi {rn}, dietro {rb}.', 'Griglia: {p}º posto. Davanti {rn}, dietro {rb}.'],
    wingDone: ['Ala nuova montata. Carico ripristinato, via!', 'Ala sostituita, sei a posto.']
  },
  en: {
    pitNow: ['Box, box! Tyres at {w} percent. If we stop now we rejoin in position {p}.', "Box, box! We need to change the tires.", 'Box, box! The tyres are losing performance. Box this lap.', 'Box, box, box! Pace is dropping too much. Come in next lap.'],
    wear: ['Tyres are at {w} percent, about {nl} left. Manage them, we prepare the stop.', 'Watch the wear: {w} percent, roughly {nl} of life.'],
    hot: ['Careful, tyres are too hot. Ease off on the brakes and corner exits.', 'You are overheating the tyres. Manage the temperature.'],
    hotCrit: ['Critical tyre temperatures! Slow down or we risk a failure.'],
    cold: ['Tyres are cold. Push harder to bring them up to temperature.', 'Still cold, we need more pace to warm them.'],
    grip: ['You are losing a lot of grip. Consider boxing.', 'Grip is dropping, let us think about the stop.'],
    wheelHot: ["Warning, we're seeing abnormal temperatures on the {wheel}."],
    damage: ["We've got a damaged tire. Try to keep the car under control."],
    puncture: ["Warning! We've got a puncture. We're losing pressure."],
    retire: ["The car is no longer in a condition to continue. We need to retire."],
    pitConfirm: ['Copy. Box next lap, we will put the {cmp} tyres on.', 'Okay, strategy confirmed: box next lap, {cmp} tyres.'],
    pitCancel: ['Copy, we stay out. Strategy changed.'],
    pitEnter: ['Limiter on. Stop at your box.'],
    pitMissed: ['Too fast, we cannot make it. Box next lap.'],
    pitDone: ['{cmp} tyres on. Clear, clear! Push!', 'Pit stop complete, {cmp} tyres. Go, go, push!'],
    lastLap: ['Final lap, no stop. Bring it home.'],
    rule: ['Remember, you must use two different compounds before the finish.'],
    scOn: ['Safety car, safety car! Slow down and stay behind it, no overtaking.', 'Safety car deployed. Controlled speed, stay in line, no overtaking.'],
    scBox: ['Safety car: stopping now costs far less. If you want, box now, {cmp} tyres.', 'A stop under the safety car is cheap, about {gain} seconds less. Box, {cmp} tyres.'],
    scIn: ['Safety car is coming in. Restart at the line, stay in formation until then.', 'Safety car in this lap. No overtaking until the line, then we go.'],
    scGreen: ['Green, green, green! We are racing, push!', 'Go, go! Racing again, attack.'],
    vscOn: ['Virtual safety car. Keep the delta positive, gaps stay as they are.', 'Virtual safety car, virtual safety car. Watch the delta and stay above the minimum time.'],
    vscEnd: ['Virtual safety car ending. We restart soon, get ready.'],
    vscGreen: ['Virtual safety car is over. Green, push!'],
    vscDelta: ['Careful, negative delta! Slow down or we risk a penalty.'],
    scSpeed: ['You are too fast for the safety car. Slow down, you risk a penalty.'],
    yellow: ['Yellow flag in sector {sec}. No overtaking, slow down.', 'Yellow in sector {sec}, watch the hazard beside the track.'],
    yellow2: ['Double yellow in sector {sec}! Slow right down, be ready to stop.', 'Double yellow, double yellow! Car stopped on track in sector {sec}.'],
    yellowClear: ['Yellow cleared, track is clear. Back to full pace.'],
    penalty: ['{s} second penalty. {why}. You can serve it in the pits or it is added to your time.', 'They gave you a {s} second penalty: {why}.'],
    penServe: ['Serving the penalty: stay still for {s} seconds, then we change the tyres.'],
    penServed: ['Penalty served. Go, go, push!'],
    trackLimits: ['Track limits, warning {n} of 3. Lap deleted, careful.', 'You are outside the limits, warning {n}. A third one is five seconds.'],
    blue: ['Blue flag: {who} is lapping you. Let them through.', 'Blue, blue! {who} is coming, move over.'],
    blueIgn: ['You ignored the blue flag. Warning {n} of 3, let them through!'],
    fuelLow: ['Fuel is tight: margin {m} laps. Stay on standard or save, no pushing.', 'Watch the fuel, the margin is {m} laps. Manage it.'],
    fuelCrit: ['You will not make the finish. Use {p} percent less: save mode.', 'Not enough fuel. Save now, {p} percent less.'],
    fuelEmpty: ['Tank empty! No power left, nurse it to the finish.'],
    batLow: ['Battery low at {p} percent. Brake hard and lift to recharge.', 'Battery nearly flat: no overtake until it recharges.'],
    otReady: ['{who} is {gap} seconds ahead. Overtake available, battery {p} percent.', 'You have {who} {gap} seconds ahead: overtake is yours to use.'],
    otOn: ['Overtake on! Use the extra energy.', 'Overtake engaged, go!'],
    otEnd: ['Overtake over. {r} Battery at {p} percent.'],
    modePush: ['Copy, push mode. Mind the fuel and tyres.', 'Push engaged, more power.'],
    modeStd: ['Copy, standard mode.', 'Engine on standard.'],
    modeSave: ['Copy, save mode.', 'Save engaged: less fuel, more recharge.'],
    brakeHot: ['Brakes too hot, {t} degrees. Brake earlier and use engine braking.', 'Watch the brakes, {t} degrees: fade risk.'],
    brakeCold: ['Cold brakes: brake a little earlier until they warm up.'],
    puHot: ['Power unit too hot, {t} degrees: we are cutting power. Lift off.', 'Engine temperatures high, {t} degrees. Switch to save.'],
    lockF: ['Front lock-up! The brake bias is too far forward.', 'You locked the fronts. Move the bias back.'],
    lockR: ['The rear locked! Move the brake bias forward.', 'Unstable rear under braking: bias forward.'],
    wingHit: ['Contact! Wing damaged {p} percent: less front downforce.', 'You damaged the wing, {p} percent. Expect understeer.'],
    wingBig: ['Wing badly damaged, {p} percent. Worth stopping: box for a new wing.', 'Serious wing damage, {p} percent. Box to change it.'],
    wingBox: ['The wing is damaged {p} percent: you lose downforce in corners. Box for a new wing.', 'Shall we change the wing? {p} percent damage, you lose time every lap.'],
    rivalPit: ['{rn} is in the pits fitting {c}. If we stop now we rejoin in position {p}.', '{rn} pits for {c}. Stopping now would put us in position {p}.'],
    underOk: ['We are {g} seconds behind {rn}. If we stop now, new tyres beat them by about {m} seconds. Consider the undercut.', 'Undercut is on against {rn}: new tyres give us about {m} seconds of pace. Box when you are ready, we rejoin in position {p}.', 'On new tyres we are quicker than {rn}: stopping now puts us ahead with {m} seconds in hand.'],
    overOk: ['Our tyres are holding. Staying out {kl} puts us ahead of {rn} by about {m} seconds after the stop.', 'Overcut is possible: {rn} has stopped, we extend for {kl} and gain {m} seconds.'],
    threatU: ['{rn} is {g} seconds behind and can try the undercut: on new tyres he gains about {x} seconds a lap. Be ready to cover.', 'Watch {rn}, {g} seconds back: if he stops before us he can pass us. If he boxes, we cover.'],
    coverNow: ['{rn} has stopped! Box now, we still rejoin ahead of him, {g} seconds clear.', 'Box, box! Cover {rn}: another lap and he is past.'],
    winOpen: ['Pit window is open: between {a} and {b} laps, best in {n}. One more lap costs about {x} seconds.', 'The pit window is open. Ideal within {n} laps: every extra lap costs us about {x} seconds.'],
    closing: ['{rn} is closing: gaining {x} seconds a lap, now {g} seconds behind. Contact in about {nl}.', 'Behind us {rn} has more pace, {x} seconds a lap. He is {g} seconds back.', 'Watch {rn}: he gains {x} seconds a lap, gap {g} seconds.'],
    chasing: ['We are catching {rn}: {x} seconds a lap, gap {g} seconds.', 'Good pace, {rn} is {g} seconds ahead and we take {x} seconds a lap off him.'],
    gapAhead: ['Ahead of us {rn}, gap {g} seconds.', '{rn} is {g} seconds ahead.', 'Gap to {rn} ahead: {g} seconds.'],
    gapBehind: ['Behind us {rn}, {g} seconds.', '{rn} is {g} seconds behind.', 'Gap to {rn} behind: {g} seconds.'],
    qGo: ['Flying lap, {cmp} tyres up to temperature, track clear. Push!', 'Starting the hot lap. Tyres are ready, everything on this one.', 'Clear track, {cmp} tyres in the window. Give it all.'],
    qSecUp: ['Sector {n}, up {w} {rf}.', 'Sector {n} is good, {w} {rf}.', 'You are ahead in sector {n}: {w} {rf}.'],
    qSecDn: ['Sector {n}, down {w} {rf}.', 'Sector {n} is slower, {w} {rf}. Get it back where you can.', 'We are losing {w} in sector {n} {rf}.'],
    qLap: ['Time {ts}. You are P{p} provisional, {g} seconds off pole.', 'Lap done in {ts}. For now P{p}, {g} off pole.'],
    qPole: ['Provisional pole! {ts}, {g} seconds clear of {rn}. Brilliant.', 'You are P1! {ts}, {g} seconds ahead of {rn}.'],
    qBad: ['Lap deleted, you exceeded track limits.', 'Lap deleted for track limits. Unlucky.'],
    qNone: ['No valid time: if you do not go again we start last.'],
    gridPole: ['We start from pole position. Focus on the start.', 'Pole position! Front of the grid, now the start matters.'],
    gridPos: ['We start P{p}. {rn} ahead, {rb} behind.', 'Grid slot {p}. {rn} ahead of us, {rb} behind.'],
    wingDone: ['New wing fitted. Downforce restored, go!', 'Wing changed, you are good.']
  }
};
const fill = (t, o) => { const s = o ? t.replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m)) : t; return s.charAt(0).toUpperCase() + s.slice(1); };

/* ----------------------------- VOCE REGISTRATA (Kokoro EN-GB + filtro radio) ----------------------------- */
// Il browser non permette di filtrare la sintesi vocale: la voce dell'ingegnere è quindi pre-registrata (rete neurale Kokoro, voce
// maschile britannica) con il filtro radio già applicato. Ogni messaggio è una sequenza di FRASI INTERE, ciascuna registrata con
// tutti i valori che può contenere ("Tyres at sixty-two percent.", "Ferrari is in the pits, fitting soft tyres."): dentro una frase
// la voce non viene mai tagliata, le giunture cadono solo fra frasi, dove una pausa è naturale. Il pacchetto
// (assets/audio/radio_en.json + radio_en.wav) è un normale WAV IMA ADPCM 8 kHz con tutte le frasi in fila, decodificato a mano:
// nessuna dipendenza dai codec del telefono. Se il pacchetto manca o una frase contiene un valore che non sa pronunciare
// (fuori dai valori registrati), quella frase passa alla sintesi vocale del browser come prima.
const PACK_URL = 'assets/audio/radio_en', PACK_GAIN = 1.1;
// bus della voce: tutto ciò che esce dalla radio (frasi, click, fruscio) passa da un unico GainNode con il volume "Radio" delle Impostazioni
const VB = c => { if (!c.__vb) { const g = c.createGain(); g.gain.value = (window.Snd && Snd.vol ? Snd.vol.voice : 1); g.connect(c.destination); c.__vb = g; } return c.__vb; };
const ADPCM_STEP = [7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767];
const ADPCM_IDX = [-1, -1, -1, -1, 2, 4, 6, 8];
// valore del gioco → chiave del valore registrato (null = fuori dai valori registrati). Devono coincidere con DOM di tools/radio_voice/voice_script.py
const num = v => { const x = parseFloat(String(v).replace(',', '.').replace(/^[−-]/, '')); return isFinite(x) ? x : null; };
const intIn = (a, b) => v => { const x = num(v); if (x == null) return null; const r = Math.round(x); return r >= a && r <= b ? String(r) : null; };
const dec1 = (lo, hi) => v => { const x = num(v); if (x == null || x > hi + 0.05) return null; const r = Math.max(lo, Math.round(x * 10) / 10); return r <= hi + 1e-9 ? r.toFixed(1) : null; };
const tsParts = v => {                                       // «1 minuto e 23,45 secondi» / «1 minute 23.45 seconds»
  const m = /^(\d+)\s+[^\d\s]+(?:\s+e)?\s+([\d.,]+)\s+\S+$/.exec(String(v).trim()); if (!m) return null;
  const secs = parseFloat(m[2].replace(',', '.')); if (!isFinite(secs)) return null;
  const whole = Math.floor(secs), hh = Math.round((secs - whole) * 100); return hh > 99 ? null : { m: +m[1], s: whole, hh };
};
const CANON = {
  pos: intIn(1, 22), w: intIn(55, 100), pct: intIn(1, 100), bat12: intIn(0, 12), fuel: intIn(1, 50), gain: intIn(1, 30), n12: intIn(1, 2),
  pen: v => { const x = num(v); return [5, 10, 15, 20, 25, 30].indexOf(Math.round(x)) >= 0 && x != null ? String(Math.round(x)) : null; },
  sec: v => { const m = /(\d)/.exec(String(v)); return m && +m[1] >= 1 && +m[1] <= 3 ? m[1] : null; },
  nl: v => { const m = /^\s*(\d+)/.exec(String(v)); return m && +m[1] >= 1 && +m[1] <= 20 ? String(+m[1]) : null; },
  tb: v => { const x = num(v); if (x == null) return null; const r = Math.round(x / 10) * 10; return r >= 880 && r <= 1200 ? String(r) : null; },
  tpu: intIn(105, 130),
  gap: v => { const x = num(v); if (x == null) return null; if (x < 9.95) return dec1(0.1, 9.9)(x); const r = Math.round(x); return r >= 10 && r <= 30 ? String(r) : null; },
  mrg: dec1(0.1, 5.0), x: dec1(0.1, 3.0), fm: dec1(0, 0.6),
  delta: v => { const x = num(v); if (x == null) return null; if (x < 0.505) return Math.max(0.01, Math.round(x * 100) / 100).toFixed(2); if (x < 0.55) return '0.50'; return x < 2.05 ? dec1(0.6, 2.0)(x) : null; },
  lt: v => { const t = tsParts(v); return t && t.m >= 1 && t.m <= 2 && t.s <= 59 ? t.m + ':' + (t.s < 10 ? '0' : '') + t.s : null; },
  hh: v => { const t = tsParts(v); return t ? (t.hh < 10 ? '0' : '') + t.hh : null; }
};
const Pack = {
  state: 'idle', man: null, bin: null, bufs: {}, ctxRef: null, CANON,
  load() {
    if (this.state === 'loading' || this.state === 'ready') return;                    // 'failed' = riprova (ogni trasmissione ne tenta una, al massimo ogni 6 s)
    if (this.state === 'failed' && Date.now() - this.failAt < 6000) return; this.state = 'loading';
    const ok = r => { if (!r.ok) throw new Error('http ' + r.status); return r; };
    Promise.all([fetch(PACK_URL + '.json').then(ok).then(r => r.json()), fetch(PACK_URL + '.wav').then(ok).then(r => r.arrayBuffer())]).then(([m, b]) => {
      const dv = new DataView(b); let pos = 12, start = -1, size = 0;                   // blocco 'data' del WAV
      while (pos + 8 <= b.byteLength) {
        const id = String.fromCharCode(dv.getUint8(pos), dv.getUint8(pos + 1), dv.getUint8(pos + 2), dv.getUint8(pos + 3)), sz = dv.getUint32(pos + 4, true);
        if (id === 'data') { start = pos + 8; size = Math.min(sz, b.byteLength - start); break; }
        pos += 8 + sz + (sz & 1);
      }
      if (start < 0 || dv.getUint16(20, true) !== 0x11 || m.v !== 2) throw new Error('wav non valido');
      const bin = new Uint8Array(b, start, size); let end = 0; for (const k in m.clips) end = Math.max(end, m.clips[k][0] + Math.ceil(m.clips[k][1] / m.spb) * m.blk);
      if (bin.length < end) throw new Error('pacchetto incompleto');
      this.man = m; this.bin = bin; this.state = 'ready';
    }).catch(() => { this.state = 'failed'; this.failAt = Date.now(); this.tries = (this.tries || 0) + 1; if (this.tries <= 4) setTimeout(() => this.load(), 6500 * this.tries); });   // rete lenta o interrotta: nuovi tentativi, mai la voce robotica per sempre
  },
  // un valore del gioco → chiave canonica per il dominio `d`
  canon(d, name, vars) {
    const v = vars && vars[name]; const V = this.man.vals;
    if (d === 'team') { const k = v != null && V.names[String(v).trim().toLowerCase()]; return k || null; }
    if (d === 'cmp') { const k = v != null && V.cmp[String(v).trim().toLowerCase()]; return k || null; }
    if (d === 'wheel') { const k = v != null && V.wheel[String(v).trim().toLowerCase()]; return k || null; }
    if (d === 'why') { const k = v != null && V.why[String(v).trim().toLowerCase()]; return k || null; }
    if (d === 'rf') { const k = v != null && V.rf[String(v).trim().toLowerCase()]; return k || null; }
    if (d === 'otr') { if (v == null || String(v).trim() === '') return ''; const k = V.otr[String(v).trim().toLowerCase()]; return k || null; }
    return v == null ? null : (CANON[d] ? CANON[d](v) : null);
  },
  // frase (chiave + variante + valori) → elenco ordinato di clip (stringhe) e pause (ms); null se qualcosa non è pronunciabile
  plan(spec) {
    if (this.state !== 'ready' || !spec) return null;
    const m = this.man, prog = m.tpl[spec.key] && m.tpl[spec.key][spec.n]; if (!prog) return null;
    const out = [];
    for (const it of prog) {
      if (typeof it === 'number') { out.push(it); continue; }
      if (typeof it === 'string') { out.push(it); continue; }
      const g = m.groups[it[0]]; if (!g) return null;
      const ks = []; let skip = false;
      for (let i = 0; i < g.d.length; i++) { const k = this.canon(g.d[i], it[i + 1], spec.vars); if (k == null) return null; if (k === '') skip = true; ks.push(k); }
      if (skip) { if (out.length && typeof out[out.length - 1] === 'number') out.pop(); continue; }       // valore assente (es. motivo di fine overtake): niente frase e niente pausa
      out.push(it[0] + '|' + ks.join('|'));
    }
    while (out.length && typeof out[out.length - 1] === 'number') out.pop();
    return out.every(x => typeof x === 'number' || m.clips[x]) && out.some(x => typeof x === 'string') ? out : null;
  },
  // clip → AudioBuffer alla frequenza del contesto (decodifica IMA ADPCM + interpolazione cubica), con cache
  buf(ctx, id) {
    if (this.ctxRef !== ctx) { this.ctxRef = ctx; this.bufs = {}; }
    let b = this.bufs[id]; if (b) return b;
    const m = this.man, e = m.clips[id]; if (!e) return null;
    const n = e[1], blk = m.blk, spb = m.spb, nb = Math.ceil(n / spb), bin = this.bin, x = new Float32Array(nb * spb);
    for (let k = 0; k < nb; k++) {
      let o = e[0] + k * blk, pred = (bin[o] | (bin[o + 1] << 8)) << 16 >> 16, idx = Math.min(88, bin[o + 2]), q = k * spb; x[q++] = pred / 32768; o += 4;
      for (let i = 4; i < blk; i++, o++) {
        const byte = bin[o];
        for (let h = 0; h < 2; h++) {
          const c = h ? byte >> 4 : byte & 15, step = ADPCM_STEP[idx]; let vp = step >> 3;
          if (c & 4) vp += step; if (c & 2) vp += step >> 1; if (c & 1) vp += step >> 2;
          pred += (c & 8) ? -vp : vp; pred = pred > 32767 ? 32767 : pred < -32768 ? -32768 : pred;
          idx += ADPCM_IDX[c & 7]; idx = idx < 0 ? 0 : idx > 88 ? 88 : idx; x[q++] = pred / 32768;
        }
      }
    }
    const sr0 = m.sr, sr = ctx.sampleRate, len = Math.max(1, Math.round(n * sr / sr0)), kk = sr0 / sr;
    b = ctx.createBuffer(1, len, sr); const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const p = i * kk, i1 = Math.floor(p), f = p - i1;
      const y0 = x[Math.max(0, i1 - 1)], y1 = x[Math.min(n - 1, i1)], y2 = x[Math.min(n - 1, i1 + 1)], y3 = x[Math.min(n - 1, i1 + 2)];
      d[i] = y1 + 0.5 * f * (y2 - y0 + f * (2 * y0 - 5 * y1 + 4 * y2 - y3 + f * (3 * (y1 - y2) + y3 - y0)));
    }
    return (this.bufs[id] = b);
  },
  // programma frasi e pause una dopo l'altra; ritorna { g, srcs, dur } oppure null
  schedule(ctx, plan) {
    const items = []; for (const it of plan) { if (typeof it === 'number') items.push(it / 1000); else { const b = this.buf(ctx, it); if (!b) return null; items.push(b); } }
    const g = ctx.createGain(); g.gain.value = PACK_GAIN; g.connect(VB(ctx));
    const t0 = ctx.currentTime + 0.03, srcs = []; let t = t0;
    for (const b of items) {
      if (typeof b === 'number') { t += b; continue; }
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(g); s.start(t); srcs.push(s); t += b.duration;
    }
    return { g, srcs, dur: t - ctx.currentTime };
  }
};

/* ----------------------------- RADIO ----------------------------- */
const CLIP_URL ='assets/audio/radio_open_orig.wav', CLIP_DUR = 0.71;      // nome nuovo: nessuna copia vecchia del file può restare nella cache del telefono
const Radio = window.Radio = {
  on: store('radio') !== '0', speaking: false, busyPrio: 0, log: [], voice: null, _n: {}, _tm: 0, _hissOn: false,
  unlocked: false, clip: null, clipState: 'idle', _u: null, _id: 0, _q: [], _cur: null, fails: 0, lastDelay: 0.23, _specs: new Map(), _seq: null, _hissLvl: 0.012,
  setOn(v) { this.on = !!v; store('radio', v ? '1' : '0'); if (!v) this.stop(); },
  setVol() { const c = window.Snd && Snd.ctx; if (c && c.__vb) c.__vb.gain.setTargetAtTime(Snd.vol.voice, c.currentTime, 0.03); },
  supported() { return typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined'; },
  pickVoice() {
    if (!this.supported()) return null;
    let vs = []; try { vs = speechSynthesis.getVoices() || []; } catch (e) {}
    const lang = LANG === 'it' ? 'it' : 'en';
    const mine = vs.filter(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith(lang));
    const prefer = mine.find(v => /luca|google|male|uomo|daniel|alex|george|david/i.test(v.name)) || mine[0] || null;
    this.voice = prefer; return prefer;
  },
  // ---- sblocco della sintesi vocale: iOS e Chrome accettano la prima speak() solo dentro un gesto dell'utente ----
  unlock() {
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) {}
    if (this._el && !this._elOk) {                                     // sblocca anche l'<audio> di riserva: un play muto dentro il gesto
      this._elOk = true; const el = this._el;
      try { el.muted = true; const pr = el.play(); const back = () => { try { el.pause(); el.currentTime = 0; } catch (e) {} el.muted = false; };
        if (pr && pr.then) pr.then(back).catch(() => { el.muted = false; this._elOk = false; }); else back(); } catch (e) { el.muted = false; this._elOk = false; }
    }
    if (this.unlocked || !this.supported()) return;
    try {
      const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.rate = 2;
      u.onend = u.onerror = () => {};
      this._uu = u; speechSynthesis.speak(u); this.unlocked = true;
    } catch (e) {}
  },
  // ---- clip di apertura canale: il file originale fornito, riprodotto identico ----
  // Il file viene scaricato subito (prefetch) e decodificato appena esiste l'AudioContext; se la decodifica tardasse,
  // lo stesso identico file parte da un elemento <audio>: in nessun caso viene usato un suono diverso.
  prefetchClip() {
    if (this._pre) return; this._pre = true;
    try { this._el = new Audio(CLIP_URL); this._el.preload = 'auto'; this._el.load(); } catch (e) { this._el = null; }
    fetch(CLIP_URL).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
      .then(ab => { this._raw = ab; this.loadClip(); }).catch(() => { this._pre = false; });
  },
  loadClip() {
    const c = window.Snd && Snd.ctx;
    if (!this._raw) { this.prefetchClip(); return; }
    if (!c || this.clip || this.clipState === 'loading' || (this.clipTries || 0) >= 4) return;
    this.clipState = 'loading'; this.clipTries = (this.clipTries || 0) + 1;
    const dec = ab => new Promise((ok, ko) => { const p = c.decodeAudioData(ab, ok, ko); if (p && p.catch) p.catch(ko); });
    dec(this._raw.slice(0)).then(buf => { this.clip = buf; this.clipState = 'ready'; }).catch(() => { this.clipState = 'failed'; });
  },
  // riproduce la clip tale e quale (nessun filtro, guadagno 1); ritorna la durata in secondi, 0 se non è partita
  playClip() {
    this.stopClip();
    const c = this._ctx();
    const live = c && c.state === 'running';
    if (c && !live) { try { c.resume(); } catch (e) {} }               // iOS: dopo una telefonata, Siri o in background il contesto va ripreso
    if (c && this.clip && live) {
      const s = c.createBufferSource(); s.buffer = this.clip; s.connect(VB(c)); s.start(c.currentTime); this._clipSrc = s;
      this.clipPlays = (this.clipPlays || 0) + 1; return this.clip.duration;
    }
    if (this._el && window.Snd && Snd.on) {
      try { this._el.muted = false; this._el.currentTime = 0; const pr = this._el.play(); if (pr && pr.catch) pr.catch(() => {}); this.clipPlays = (this.clipPlays || 0) + 1; this.clipViaEl = (this.clipViaEl || 0) + 1;
        return this._el.duration > 0 && isFinite(this._el.duration) ? this._el.duration : CLIP_DUR; } catch (e) {}
    }
    return 0;
  },
  stopClip() {
    if (this._clipSrc) { try { this._clipSrc.stop(); } catch (e) {} this._clipSrc = null; }
    if (this._el) { try { this._el.pause(); } catch (e) {} }
  },
  // ---- effetto radio (WebAudio): clic di apertura, soffio, beep di chiusura ----
  _ctx() { return window.Snd && Snd.ctx && Snd.on ? Snd.ctx : null; },
  _noise(ctx) { return Snd.noiseBuf || null; },
  squelch(open) {
    const c = this._ctx(), nb = c && this._noise(c); if (!c || !nb) return;
    const t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = nb;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = open ? 1900 : 1500; bp.Q.value = 0.9;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(open ? 0.10 : 0.07, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + (open ? 0.11 : 0.09));
    s.connect(bp).connect(g).connect(VB(c)); s.start(t); s.stop(t + 0.16);
    if (!open) {                                   // "roger beep" di chiusura
      const o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; o.frequency.value = 1320;
      og.gain.setValueAtTime(0, t + 0.07); og.gain.linearRampToValueAtTime(0.045, t + 0.085); og.gain.exponentialRampToValueAtTime(0.0005, t + 0.2);
      o.connect(og).connect(VB(c)); o.start(t + 0.07); o.stop(t + 0.22);
    }
  },
  hiss(on) {
    const c = this._ctx(), nb = c && this._noise(c);
    if (!c || !nb) return;
    if (on && !this._hissNode) {
      const s = c.createBufferSource(); s.buffer = nb; s.loop = true;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600;
      const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(this._hissLvl, c.currentTime, 0.04);
      s.connect(hp).connect(lp).connect(g).connect(VB(c)); s.start();
      this._hissNode = { s, g };
    } else if (!on && this._hissNode) {
      const { s, g } = this._hissNode; this._hissNode = null;
      try { g.gain.setTargetAtTime(0, c.currentTime, 0.03); s.stop(c.currentTime + 0.2); } catch (e) {}
    }
  },
  crackle() {                                      // piccoli scoppiettii casuali durante il parlato
    const c = this._ctx(), nb = c && this._noise(c); if (!c || !nb || !this.speaking) return;
    const t = c.currentTime, s = c.createBufferSource(); s.buffer = nb;
    const g = c.createGain(); g.gain.setValueAtTime(0.035 * Math.random(), t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.03);
    s.connect(g).connect(VB(c)); s.start(t, Math.random() * 0.8); s.stop(t + 0.04);
    this._tm = setTimeout(() => this.crackle(), 90 + Math.random() * 380);
  },
  _duck(on) { if (window.Snd) Snd.duck = on ? 0.42 : 1; },
  // ---- parla ----
  // text: frase già completa; opts: { prio, advice, onStart(rec) } → true se la voce parte (subito o appena la radio è libera)
  // ogni messaggio (consiglio, conferma, avviso) si apre con la clip di riferimento originale: clip → voce → chiusura.
  // Priorità: un messaggio più importante interrompe quello in corso; uno pari o meno importante attende il suo turno (mai sovrapposti).
  say(text, opts) {
    opts = opts || {};
    const prio = opts.prio || 0;
    const rec = { text, t0: performance.now(), tStart: null, tEnd: null, voiced: false, advice: !!opts.advice, clip: false, queued: false, started: false, failed: false, prio, lead: 0.23, spec: this._specs.get(text) || null, pack: false };
    this.log.push(rec); if (this.log.length > 60) this.log.shift();
    const fireStart = () => { if (rec.tStart == null) { rec.tStart = performance.now(); if (opts.onStart) opts.onStart(rec); } };
    rec._fire = fireStart;
    this.prepare();
    const audible = this.on && window.Snd && Snd.on;
    if (!audible) { setTimeout(fireStart, 0); return false; }
    if (!this.supported() && !(rec.spec && Pack.state === 'ready' && this._ctx())) {      // né sintesi vocale né voce registrata: almeno il suono radio (mai un avviso muto)
      this._openSound(opts, rec); setTimeout(() => { fireStart(); this.squelch(false); }, Math.round(rec.lead * 1000) + 300); return false;
    }
    if (this.speaking) {
      if (prio > this.busyPrio || opts.interrupt) { const cur = this._cur; if (cur) { cur.interrupted = true; cur.tEnd = performance.now(); if (cur._fire) cur._fire(); } this.stop(true); }
      else { rec.queued = true; rec.voiced = true; rec.opts = opts; this._q.push(rec); this.lastDelay = 0.23; return true; }
    }
    this._start(text, opts, rec);
    return true;
  },
  // apertura canale: SEMPRE la clip originale, per qualunque messaggio; la voce parte quando la clip è finita
  _openSound(opts, rec) {
    const d = this.playClip();
    rec.clip = d > 0; rec.lead = (d || CLIP_DUR) + 0.04;
    this.lastDelay = rec.lead;
  },
  _start(text, opts, rec) {
    const id = ++this._id; this._cur = rec;
    this.busyPrio = opts.prio || 0; this.speaking = true; rec.voiced = true; rec.queued = false;
    this._duck(true);
    this._openSound(opts, rec);
    const lead = rec.lead;
    let plan = rec.spec && this._ctx() ? Pack.plan(rec.spec) : null;                     // voce registrata, se la frase si può ricomporre
    rec.pack = !!plan; this._hissLvl = plan ? 0.02 : 0.012;
    setTimeout(() => { if (id === this._id) this.hiss(true); }, lead * 1000);           // il soffio di fondo comincia solo dopo la clip, che resta pulita
    clearTimeout(this._tm); this._tm = setTimeout(() => { if (id === this._id) this.crackle(); }, lead * 1000 + 250);
    let started = false, ended = false, attempts = 0;
    const done = () => {
      if (ended) return; ended = true; rec.tEnd = performance.now();
      if (rec._fire) rec._fire();
      if (id !== this._id) return;                            // è già partito un altro messaggio
      this.speaking = false; this.busyPrio = 0; this._cur = null; this._seq = null; clearTimeout(this._tm); this.hiss(false); this.squelch(false);
      setTimeout(() => { if (!this.speaking) this._duck(false); }, 260);
      setTimeout(() => { if (!this.speaking) this._next(); }, 380);     // dopo il beep di chiusura, tocca al prossimo in coda
    };
    const speakNow = () => {
      if (id !== this._id || ended) return;
      attempts++;
      let u;
      try { u = new SpeechSynthesisUtterance(text); } catch (e) { rec.failed = true; done(); return; }
      const v = this.voice || this.pickVoice(); if (v) u.voice = v;
      u.lang = v ? v.lang : (LANG === 'it' ? 'it-IT' : 'en-GB'); u.rate = 1.14; u.pitch = 0.78; u.volume = Math.max(0, Math.min(1, (window.Snd && Snd.vol ? Snd.vol.voice * Snd.vol.master : 1)));
      u.onstart = () => { started = true; rec.started = true; if (rec._fire) rec._fire(); };
      u.onend = () => done();
      u.onerror = ev => {
        if (ev && (ev.error === 'interrupted' || ev.error === 'canceled')) return;          // generato dal nostro cancel(): la chiusura la decidono timer e onend
        if (ev && ev.error === 'not-allowed') { this.unlocked = false; rec.failed = true; this.fails++; }       // iOS/Chrome: serve un gesto dell'utente → si risblocca al prossimo tocco
        done();
      };
      this._u = u;                                            // riferimento forte: Chrome può scartare l'utterance e non emettere onend
      try { speechSynthesis.resume(); speechSynthesis.speak(u); } catch (e) { rec.failed = true; done(); return; }
      setTimeout(() => {                                      // se dopo ~1 s non è partita: riprova una volta
        if (id !== this._id || started || ended) return;
        if (rec._fire) rec._fire();                          // il testo non aspetta una voce che non parte
        if (attempts < 2) { try { speechSynthesis.cancel(); } catch (e) {} setTimeout(speakNow, 60); }
        else { rec.failed = true; this.fails++; this.unlocked = false; if (rec._fire) rec._fire(); done(); }
      }, 1100);
    };
    const playPack = () => {
      if (id !== this._id || ended) return;
      const c = this._ctx(); let seq = null;
      try { seq = c ? Pack.schedule(c, plan) : null; } catch (e) { seq = null; }
      if (!seq) { rec.pack = false; if (this.supported()) speakNow(); else { rec.failed = true; done(); } return; }
      this._seq = seq; started = true; rec.started = true; if (rec._fire) rec._fire();
      setTimeout(() => { if (id === this._id) done(); }, Math.round(seq.dur * 1000) + 160);          // a fine frase: beep di chiusura
    };
    setTimeout(() => {                                                          // dopo l'apertura canale; se nel frattempo il pacchetto vocale è arrivato, si usa la voce registrata
      if (!plan && rec.spec && this._ctx() && Pack.state === 'ready') { plan = Pack.plan(rec.spec); if (plan) { rec.pack = true; this._hissLvl = 0.02; } }
      (plan ? playPack : speakNow)();
    }, Math.round(lead * 1000));
    setTimeout(() => { if (!ended) done(); }, Math.round(lead * 1000) + Math.max(4500, text.length * 120 + 2500));
  },
  _next() {
    while (this._q.length) {
      this._q.sort((a, b) => b.prio - a.prio || a.t0 - b.t0);
      const r = this._q.shift();
      if (performance.now() - r.t0 > 9000) { r.dropped = 'stale'; r.voiced = false; if (r._fire) r._fire(); continue; }   // troppo vecchio: non ha più senso parlarci sopra
      this._start(r.text, r.opts, r); return;
    }
  },
  prepare() { this.unlock(); this.prefetchClip(); this.loadClip(); Pack.load(); },
  _stopSeq() {
    const q = this._seq; this._seq = null; if (!q) return;
    try { const c = q.g.context; q.g.gain.cancelScheduledValues(c.currentTime); q.g.gain.setTargetAtTime(0, c.currentTime, 0.012); } catch (e) {}
    setTimeout(() => { q.srcs.forEach(s => { try { s.stop(); } catch (e) {} }); try { q.g.disconnect(); } catch (e) {} }, 90);
  },
  stop(soft) {
    this._stopSeq();
    if (this.supported()) { try { speechSynthesis.cancel(); } catch (e) {} }
    clearTimeout(this._tm); this.hiss(false);
    if (!soft) {
      this.stopClip();
      this._id++; this.speaking = false; this.busyPrio = 0; this._cur = null; this._duck(false);
      this._q.forEach(r => { if (r._fire) r._fire(); }); this._q.length = 0;
    }
  },
  // frase per chiave, a rotazione fra le varianti
  line(key, vars) {
    const arr = (LINES[LANG] || LINES.en)[key]; if (!arr) return null;
    const n = this._n[key] = ((this._n[key] == null ? -1 : this._n[key]) + 1) % arr.length;
    const text = fill(arr[n], vars);
    this._specs.set(text, { key, n, vars: vars ? Object.assign({}, vars) : {} });         // chiave + variante + valori: servono per ricomporre la frase con la voce registrata
    if (this._specs.size > 40) this._specs.delete(this._specs.keys().next().value);
    return text;
  }
};
Radio.Pack = Pack;
Radio.prefetchClip();
addEventListener('load', () => setTimeout(() => Pack.load(), 500));                  // il pacchetto vocale (~5 MB) si scarica a pagina caricata, senza competere con le immagini
if (Radio.supported()) { try { speechSynthesis.onvoiceschanged = () => Radio.pickVoice(); Radio.pickVoice(); } catch (e) {} }
// ogni gesto dell'utente (tocco, tasto) sblocca la sintesi vocale e carica la clip radio; se la pagina torna in primo piano si ri-sblocca
['pointerdown', 'touchend', 'click', 'keydown'].forEach(ev => addEventListener(ev, () => Radio.prepare(), { capture: true, passive: true }));
document.addEventListener('visibilitychange', () => { if (!document.hidden) Radio.unlocked = false; });

/* ----------------------------- AVVISI (pop-up) ----------------------------- */
const SEV = { info: { c: '#4cc3ff', rank: 0 }, ok: { c: '#38e07b', rank: 0 }, warn: { c: '#ffb02e', rank: 1 }, crit: { c: '#ff4040', rank: 2 } };
const Comms = window.Comms = {
  t: 0, cur: [], queue: [], cool: {}, log: [],
  reset() { this.t = 0; this.cur.length = 0; this.queue.length = 0; this.cool = {}; this.log.length = 0; Radio.stop(); },
  drop(key) { this.cur = this.cur.filter(i => i.key !== key); this.queue = this.queue.filter(i => i.key !== key); },
  // key: chiave di MSG; vars: valori per {segnaposto}; opt: { cool, force, urgent, replace }
  push(key, vars, opt) {
    const m = MSG[key]; if (!m) return false;
    opt = opt || {};
    const cool = opt.cool != null ? opt.cool : m.cool;
    if (!opt.force && cool > 0 && this.cool[key] != null && this.t - this.cool[key] < cool) return false;
    if (opt.replace) { this.cur = this.cur.filter(i => i.key !== key); this.queue = this.queue.filter(i => i.key !== key); }      // nuova scelta: sostituisce il pop-up precedente (testo e voce sempre allineati)
    else if (this.cur.some(i => i.key === key) || this.queue.some(i => i.key === key)) return false;
    const tx = m[LANG] || m.en;
    const it = { key, sev: m.sev, prio: m.prio || 0, title: fill(tx[0], vars), text: fill(tx[1], vars), life: m.life || 5, age: 0, voice: m.voice, advice: !!m.advice, interrupt: !!opt.replace, vars, voiced: false };
    this.cool[key] = this.t;
    const mine = SEV[it.sev].rank;
    if (opt.urgent && this.cur.length >= 2) {            // evento in corso (scoppio, ritiro): prende subito il posto del messaggio meno importante
      let lo = 0; for (let i = 1; i < this.cur.length; i++) if (this.cur[i].prio < this.cur[lo].prio || (this.cur[i].prio === this.cur[lo].prio && this.cur[i].age > this.cur[lo].age)) lo = i;
      this.cur.splice(lo, 1);
    }
    if (it.sev !== 'crit' && !opt.replace && this.cur.length && this.t - (this.lastShow || -99) < 2.2) { if (this.queue.length < 2) this.queue.push(it); return false; }   // niente raffiche
    if (this.cur.length >= 2) {                        // pieno: sostituisce il meno grave solo se il nuovo è più grave
      let lo = 0; for (let i = 1; i < this.cur.length; i++) if (SEV[this.cur[i].sev].rank < SEV[this.cur[lo].sev].rank) lo = i;
      if (SEV[this.cur[lo].sev].rank < mine) this.cur.splice(lo, 1);
      else { if (this.queue.length < 2) this.queue.push(it); return false; }
    }
    this._show(it); return true;
  },
  _show(it) {
    it.shownAt = performance.now(); this.lastShow = this.t; this.cur.push(it);
    const rec = { key: it.key, shown: it.shownAt, voiceStart: null, voiced: false, text: it.text, sev: it.sev };
    this.log.push(rec); if (this.log.length > 80) this.log.shift();
    if (it.voice) {
      const line = Radio.line(it.voice, it.vars);
      if (line) {
        rec.line = line; rec.advice = !!it.advice;
        it.voiced = Radio.say(line, { prio: it.prio, advice: it.advice, interrupt: it.interrupt, onStart: r => { rec.voiceStart = r.tStart; rec.voiced = r.voiced; if (it.age < 0) it.age = 0; } });   // il pop-up compare ESATTAMENTE quando parte la voce
        rec.voiced = it.voiced; if (it.voiced && it.age >= 0) it.age = -60;
      }   // il pop-up compare insieme alla voce (clic radio ~190 ms + avvio sintesi)
    }
  },
  update(dt) {
    this.t += dt;
    for (let i = this.cur.length - 1; i >= 0; i--) { const it = this.cur[i]; it.age += dt; if (it.age > it.life) this.cur.splice(i, 1); }
    while (this.cur.length < 2 && this.queue.length && this.t - (this.lastShow || -99) >= 2.2) this._show(this.queue.shift());
  },
  // disegno sul canvas del gioco: in alto al centro, uno sopra l'altro, mai sovrapposti
  draw(ctx, W, H, u, y0, cx, wMax, yMax) {
    let y = y0;
    const w = Math.min(wMax || W - 20 * u, 292 * u), x = (cx != null ? cx : W / 2) - w / 2;
    for (const it of this.cur) {
      if (it.age < 0) continue;                       // in attesa della voce: non occupa spazio
      ctx.font = '500 ' + 10 * u + 'px "Formula1 Display", sans-serif';
      const maxW = w - 26 * u - (it.voiced ? 22 * u : 0), lines = [];
      { let cur = '';
        for (const word of it.text.split(' ')) { const t2 = cur ? cur + ' ' + word : word; if (ctx.measureText(t2).width > maxW && cur) { lines.push(cur); cur = word; } else cur = t2; }
        if (cur) lines.push(cur);
        if (lines.length > 2) { lines.length = 2; lines[1] = lines[1].replace(/\s+\S*$/, '') + '…'; } }
      const h = (lines.length > 1 ? 52 : 40) * u;
      if (yMax != null && y + h > yMax) break;                           // non c'è più posto sopra la plancia: gli altri aspettano (restano in coda finché durano)
      const sv = SEV[it.sev], a = clamp(Math.min(it.age / 0.22, (it.life - it.age) / 0.4), 0, 1), e = 1 - Math.pow(1 - clamp(it.age / 0.28, 0, 1), 3);
      ctx.save(); ctx.globalAlpha = a * 0.96; ctx.translate(0, (e - 1) * 14 * u);
      ctx.fillStyle = 'rgba(8,14,20,0.84)'; rr(ctx, x, y, w, h, 9 * u); ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = sv.c + 'aa'; ctx.stroke();
      ctx.fillStyle = sv.c; rr(ctx, x, y, 5 * u, h, 3 * u); ctx.fill();
      const pulse = it.sev === 'crit' && it.age < 3 ? 0.5 + 0.5 * Math.sin(it.age * 9) : 0;
      if (pulse) { ctx.fillStyle = 'rgba(255,60,60,' + (0.09 * pulse) + ')'; rr(ctx, x, y, w, h, 9 * u); ctx.fill(); }
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = '800 ' + 10.5 * u + 'px "Formula1 Display", sans-serif'; ctx.fillStyle = sv.c; ctx.fillText(it.title, x + 13 * u, y + 12 * u, w - 40 * u);
      ctx.font = '500 ' + 10 * u + 'px "Formula1 Display", sans-serif'; ctx.fillStyle = '#e8f1f6';
      lines.forEach((ln, q) => ctx.fillText(ln, x + 13 * u, y + (28 + q * 13) * u));
      if (it.voiced && Radio.speaking) {              // indicatore "radio in ascolto": barrette animate
        const bx = x + w - 20 * u;
        ctx.fillStyle = sv.c;
        for (let k = 0; k < 3; k++) { const bh = (4 + 7 * Math.abs(Math.sin(performance.now() / 120 + k * 1.7))) * u; ctx.fillRect(bx + k * 5 * u, y + h / 2 - bh / 2, 3 * u, bh); }
      }
      ctx.restore();
      y += h + 6 * u;
    }
    return y;
  }
};
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
Comms.MSG = MSG; Comms.LINES = LINES;
})();
