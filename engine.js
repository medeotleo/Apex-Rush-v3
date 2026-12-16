'use strict';
/* ----------------------------------------------------------------------------------------------
   engine.js — suono dei motori con campioni reali.

   Ogni scuderia ha il motore del suo fornitore (campioni ricavati da video onboard, vedi
   tools/engine_audio/make_engines.py):
     Red Bull Ford : Red Bull, RB Racing        Ferrari : Ferrari, Haas, Cadillac
     Mercedes      : Mercedes, McLaren, Williams, Alpine
     Audi          : Audi                       Honda   : Aston Martin
   (nel gioco le scuderie hanno chiavi proprie: vedi ENGINE_OF)

   Come suona:
   - ogni motore e' un set di loop a giri costanti (da 4.000 a 13.100 giri/min). A ogni istante si usano i due loop piu'
     vicini ai giri attuali dell'auto (che dipendono da marcia e velocita'), intonati con playbackRate = giri / giri del loop
     e mescolati con dissolvenza a potenza costante: cosi' ogni marcia sale e scende di tono come nelle registrazioni.
   - gas sollevato: piu' piano e piu' scuro. Cambio marcia: breve stacco del suono (taglio di coppia) e giri che crollano.
   - la voce del giocatore e' in primo piano; le 4 auto piu' vicine hanno la loro voce, piu' flebile con la distanza,
     spostata a sinistra/destra e con l'effetto Doppler quando passano.
   - se i campioni non sono ancora caricati (o il browser non li regge) frame() restituisce false e il gioco usa il
     vecchio motore sintetico.
---------------------------------------------------------------------------------------------- */
const EngSnd = (() => {
  const URL = 'assets/audio/engines/';
  const ENGINE_OF = { falcon: 'redbull', zephyr: 'redbull', mistral: 'ferrari', obsidian: 'ferrari', orion: 'ferrari',
                      ember: 'mercedes', cobalt: 'mercedes', solaris: 'mercedes', titan: 'mercedes', vortex: 'audi', aurora: 'honda' };
  let nearVol = 0.5;                                                         // volume delle auto vicine a distanza 0: 0..1 (1 = come il motore del giocatore)
  function setNear(n) { n = +n; nearVol = clamp(isFinite(n) ? n / 10 : 0.5, 0, 1); }
  const MAX_AI = 4, RANGE = 640, BUS_VOL = 1.15;           // portata (unita' di gioco), volume del vicino a distanza 0, volume generale
  const KMH = 0.58, SOUND_SPEED = 343;
  const LAW = [[3500, 0.42], [5000, 0.5], [6800, 0.6], [8500, 0.75], [10500, 0.95], [12000, 1.0], [13300, 0.95]];   // volume per giri (misurato nei video)
  const E = {};                       // nome motore -> { state: 'new'|'loading'|'ready'|'fail', loops: [{ rpm, buf }] }
  let ctx = null, bus = null, man = null, voices = null, accT = 0, busT = 0, dbg = null;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const law = r => { if (r <= LAW[0][0]) return LAW[0][1]; for (let i = 1; i < LAW.length; i++) if (r <= LAW[i][0]) return lerp(LAW[i - 1][1], LAW[i][1], (r - LAW[i - 1][0]) / (LAW[i][0] - LAW[i - 1][0])); return LAW[LAW.length - 1][1]; };
  const engineOf = c => (c && c.team && ENGINE_OF[c.team.key]) || 'mercedes';

  /* ----------------------------- caricamento ----------------------------- */
  function parseWav(ab) {                                                 // WAV PCM 16 bit mono (letto a mano: nessun ricampionamento)
    const dv = new DataView(ab); let p = 12;
    while (p + 8 <= dv.byteLength) {
      const id = String.fromCharCode(dv.getUint8(p), dv.getUint8(p + 1), dv.getUint8(p + 2), dv.getUint8(p + 3)), sz = dv.getUint32(p + 4, true);
      if (id === 'data') return new Int16Array(ab.slice(p + 8, p + 8 + Math.min(sz, dv.byteLength - p - 8)));
      p += 8 + sz + (sz & 1);
    }
    return null;
  }
  function loadEngine(name) {
    const e = E[name] || (E[name] = { state: 'new', loops: [] });
    if (e.state !== 'new' || !man || !man.engines[name]) return;
    e.state = 'loading';
    const m = man.engines[name];
    fetch(URL + m.file).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(ab => {
      const pcm = parseWav(ab); if (!pcm) throw new Error('wav');
      e.loops = m.loops.map(l => {
        const b = ctx.createBuffer(1, l.n, man.sr), d = b.getChannelData(0);
        for (let i = 0; i < l.n; i++) d[i] = pcm[l.o + i] / 32768;
        return { rpm: l.rpm, buf: b };
      }).sort((a, b) => a.rpm - b.rpm);
      e.state = 'ready';
    }).catch(() => { e.state = 'fail'; });
  }
  function init(c) {                                                       // chiamato da Snd.init (dentro un gesto dell'utente)
    if (ctx || !c) return;
    ctx = c;
    try {
      bus = ctx.createGain(); bus.gain.value = 0;
      const comp = ctx.createDynamicsCompressor();                          // con 5 motori insieme evita che il picco saturi
      comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = 0.006; comp.release.value = 0.2;
      bus.connect(comp); comp.connect(ctx.destination);
      fetch(URL + 'engines.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => { man = j; Object.keys(j.engines).forEach(loadEngine); }).catch(() => { man = null; });
    } catch (e) { ctx = null; }
  }
  const ready = name => !!(E[name] && E[name].state === 'ready');
  // se il motore del giocatore e' pronto si usa la voce a campioni (e il sintetico tace); gli altri motori si aggiungono man mano che arrivano
  function playerReady(P) { return !!ctx && !!bus && ready(engineOf(P)); }

  /* ----------------------------- voci ----------------------------- */
  function makeVoice(c, dest) {
    const v = { car: null, eng: null, slots: new Map(), dop: 1, vol: 0, off: 0 };
    v.mix = c.createGain(); v.lp = c.createBiquadFilter(); v.lp.type = 'lowpass'; v.lp.frequency.value = 12000; v.lp.Q.value = 0.4;
    v.vg = c.createGain(); v.vg.gain.value = 0;
    v.pan = c.createStereoPanner ? c.createStereoPanner() : null;
    v.mix.connect(v.lp); v.lp.connect(v.vg);
    if (v.pan) { v.vg.connect(v.pan); v.pan.connect(dest); } else v.vg.connect(dest);
    return v;
  }
  function closeSlot(v, s, now) {
    try { s.g.gain.setTargetAtTime(0, now, 0.012); s.src.stop(now + 0.09); } catch (e) {}
    v.slots.delete(s.idx);
  }
  function closeAll(v, now) { for (const s of Array.from(v.slots.values())) closeSlot(v, s, now); }
  function openSlot(c, v, loop, idx, rate, now) {
    const src = c.createBufferSource(); src.buffer = loop.buf; src.loop = true; src.playbackRate.value = rate;
    const g = c.createGain(); g.gain.value = 0; src.connect(g); g.connect(v.mix);
    src.start(now, Math.random() * loop.buf.duration);                    // inizio a caso: due auto con lo stesso motore non restano in fase
    const s = { src, g, idx }; v.slots.set(idx, s); return s;
  }
  // rpm: giri; load 0..1 (gas); vol: volume della voce; pan -1..1; lpMul: scurimento per distanza; k: costante di tempo
  function drive(c, v, eng, rpm, load, vol, pan, lpMul, dop, shiftK, now, k) {
    const L = eng.loops, n = L.length; if (!n) return;
    let i, u;
    if (rpm <= L[0].rpm) { i = 0; u = 0; }
    else if (rpm >= L[n - 1].rpm) { i = n - 1; u = 0; }
    else { i = 0; while (i < n - 2 && rpm > L[i + 1].rpm) i++; u = Math.log(rpm / L[i].rpm) / Math.log(L[i + 1].rpm / L[i].rpm); }
    const want = u > 0.002 ? [i, i + 1] : [i];
    for (const s of Array.from(v.slots.values())) if (!want.includes(s.idx)) closeSlot(v, s, now);
    const w = u > 0.002 ? [Math.cos(u * Math.PI / 2), Math.sin(u * Math.PI / 2)] : [1];
    for (let j = 0; j < want.length; j++) {
      const idx = want[j], rate = clamp(rpm / L[idx].rpm * dop, 0.3, 2.6);
      let s = v.slots.get(idx);
      if (!s) s = openSlot(c, v, L[idx], idx, rate, now);
      else s.src.playbackRate.setTargetAtTime(rate, now, k);
      s.g.gain.setTargetAtTime(w[j], now, k);
    }
    const g = law(rpm) * (0.5 + 0.5 * load) * shiftK * vol;
    v.vg.gain.setTargetAtTime(g, now, k);
    v.lp.frequency.setTargetAtTime(clamp((2800 + 10200 * load) * lpMul, 600, 15000), now, 0.06);
    if (v.pan) v.pan.pan.setTargetAtTime(pan, now, 0.05);
  }
  function shiftFactor(car) {                                              // stacco di coppia al cambio marcia
    if (!(car.shiftT > 0)) return 1;
    const el = clamp(0.35 - car.shiftT, 0, 0.35);
    return el < 0.09 ? 0.42 + 0.58 * (el / 0.09) : 1;
  }

  /* ----------------------------- ciclo di gioco ----------------------------- */
  // active: i motori devono suonare; ritorna true se la voce del giocatore e' a campioni (quindi il sintetico deve tacere)
  function frame(dt, G, P, active) {
    if (!ctx || !bus || !P) return false;
    const now = ctx.currentTime;
    const on = active && window.Snd && Snd.on;
    if (!voices) { voices = []; for (let j = 0; j <= MAX_AI; j++) voices.push(makeVoice(ctx, bus)); }
    const duck = (window.Snd && Snd.duck) || 1;
    const pe = E[engineOf(P)], pr = !!(pe && pe.state === 'ready');
    if (!on) {                                                               // fermo: dopo aver abbassato il volume si liberano le sorgenti
      bus.gain.setTargetAtTime(0, now, 0.05);
      busT += dt;
      if (busT > 0.45) for (const v of voices) if (v.slots.size) { closeAll(v, now); v.car = null; }
      return pr;
    }
    busT = 0; accT += dt;
    if (accT < 0.033 && !dbg) return pr;                                     // i parametri si aggiornano a ~30 Hz
    const step = Math.min(accT, 0.1); accT = 0; const k = 0.045;
    bus.gain.setTargetAtTime(BUS_VOL * duck * (window.Snd && Snd.vol ? Snd.vol.eng : 1), now, 0.12);
    // giocatore
    const pv = voices[0];
    if (pr) {
      if (pv.eng !== pe) { closeAll(pv, now); pv.eng = pe; }
      const dead = P.wreck || P.retired;
      drive(ctx, pv, pe, Math.max(P.rpm || 0, 3600), clamp(P.input.throttle || 0, 0, 1), dead ? 0 : 1, 0, 1, 1, shiftFactor(P), now, k);
    }
    // auto vicine
    const cand = [];
    if (G && G.cars) for (const c of G.cars) {
      if (c === P || c.retired || c.wreck || !c.team) continue;
      const dx = c.x - P.x, dy = c.y - P.y, d = Math.hypot(dx, dy);
      if (d < RANGE && ready(engineOf(c))) cand.push({ c, d, dx, dy });
    }
    cand.sort((a, b) => a.d - b.d); cand.length = Math.min(cand.length, MAX_AI);
    const chosen = new Set(cand.map(x => x.c));
    for (let j = 1; j < voices.length; j++) {
      const v = voices[j];
      if (v.car && !chosen.has(v.car)) { v.vg.gain.setTargetAtTime(0, now, 0.05); v.car = null; v.free = now; }
      if (!v.car && v.slots.size && now - (v.free || 0) > 0.4) closeAll(v, now);
    }
    for (const x of cand) {
      let v = voices.find((q, j) => j > 0 && q.car === x.c);
      if (!v) {
        v = voices.find((q, j) => j > 0 && !q.car);
        if (!v) continue;
        closeAll(v, now); v.car = x.c; v.eng = E[engineOf(x.c)]; v.dop = 1;
      }
      const c = x.c, d = Math.max(x.d, 1);
      const rad = ((c.vx - P.vx) * x.dx + (c.vy - P.vy) * x.dy) / d;       // velocita' radiale (>0: si allontana), unita'/s
      const dopT = clamp(1 / (1 + rad * KMH / 3.6 / SOUND_SPEED), 0.88, 1.12);
      v.dop += (dopT - v.dop) * Math.min(1, step * 9);
      const near = Math.pow(clamp(1 - d / RANGE, 0, 1), 1.5);
      drive(ctx, v, v.eng, Math.max(c.rpm || 0, 3600), clamp((c.input && c.input.throttle) || 0, 0, 1), nearVol * near, d < 45 ? 0 : clamp(x.dx / 300, -1, 1) * 0.85, 1 / (1 + d / 260), v.dop, shiftFactor(c), now, k);
    }
    return pr;
  }
  /* Schermata iniziale: i motori della gara di sfondo, sentiti dalla camera (non c'e' un'auto del giocatore).
     L = { x, y, vx, vy, rot, z, hw }: posizione e velocita' della camera (unita' di gioco), rotazione, zoom e mezza larghezza dello schermo (px).
     Le 5 voci vanno alle auto piu' vicine alla camera; panning = posizione sullo schermo; effetto Doppler fisico (343 m/s) sulla velocita' radiale
     fra auto e camera: con la camera ferma a bordo pista il tono sale in avvicinamento e scende di colpo al passaggio. */
  const DEMO_RANGE = 760, DEMO_VOL = 0.74;
  let dAcc = 0, demoBusy = false;
  function frameDemo(dt, G, L, active) {
    if (!ctx || !bus || !L || !G || !G.cars) { demoBusy = false; return; }
    const now = ctx.currentTime;
    const on = active && window.Snd && Snd.on;
    if (!voices) { voices = []; for (let j = 0; j <= MAX_AI; j++) voices.push(makeVoice(ctx, bus)); }
    if (!on) {
      bus.gain.setTargetAtTime(0, now, 0.05); busT += dt; demoBusy = false;
      if (busT > 0.45) for (const v of voices) if (v.slots.size) { closeAll(v, now); v.car = null; }
      return;
    }
    busT = 0; dAcc += dt;
    if (dAcc < 0.033) return;
    const step = Math.min(dAcc, 0.1); dAcc = 0; const k = 0.04;
    bus.gain.setTargetAtTime(BUS_VOL * (window.Snd && Snd.vol ? Snd.vol.eng : 1), now, 0.3);
    const cr = Math.cos(L.rot || 0), sr = Math.sin(L.rot || 0), cand = [];
    for (const c of G.cars) {
      if (c.retired || c.wreck || !c.team || !ready(engineOf(c))) continue;
      const dx = c.x - L.x, dy = c.y - L.y, d = Math.hypot(dx, dy);
      if (d < DEMO_RANGE) cand.push({ c, d, dx, dy });
    }
    cand.sort((a, b) => a.d - b.d); cand.length = Math.min(cand.length, voices.length);
    const chosen = new Set(cand.map(x => x.c));
    for (const v of voices) {
      if (v.car && !chosen.has(v.car)) { v.vg.gain.setTargetAtTime(0, now, 0.06); v.car = null; v.free = now; }
      if (!v.car && v.slots.size && now - (v.free || 0) > 0.5) closeAll(v, now);
    }
    let busy = false;
    for (const x of cand) {
      let v = voices.find(q => q.car === x.c);
      if (!v) { v = voices.find(q => !q.car); if (!v) continue; closeAll(v, now); v.car = x.c; v.eng = E[engineOf(x.c)]; v.dop = 1; }
      const c = x.c, d = Math.max(x.d, 1);
      const rad = ((c.vx - (L.vx || 0)) * x.dx + (c.vy - (L.vy || 0)) * x.dy) / d;     // >0: l'auto si allontana (unita'/s)
      const dopT = clamp(1 / (1 + rad * KMH / 3.6 / SOUND_SPEED), 0.7, 1.4);
      v.dop += (dopT - v.dop) * Math.min(1, step * 14);
      const near = Math.pow(clamp(1 - d / DEMO_RANGE, 0, 1), 1.25);
      const sx = (cr * x.dx - sr * x.dy) * (L.z || 1);                                  // posizione sullo schermo (px dal centro)
      drive(ctx, v, v.eng, Math.max(c.rpm || 0, 3600), clamp((c.input && c.input.throttle) || 0, 0, 1), DEMO_VOL * near, clamp(sx / Math.max(1, L.hw || 360), -1, 1) * 0.9, 1 / (1 + d / 520), v.dop, shiftFactor(c), now, k);
      busy = true;
    }
    demoBusy = busy;
  }
  function silence() {
    demoBusy = false;
    if (!ctx || !bus) return; const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now); bus.gain.setTargetAtTime(0, now, 0.03); busT = 1;
    if (voices) for (const v of voices) closeAll(v, now + 0.08);              // le sorgenti si fermano dopo la dissolvenza; alla ripresa si riaprono da sole
  }
  // solo per i test: renderizza una voce su un contesto offline con una traiettoria di giri
  const _t = { get nearVol() { return nearVol; }, E, LAW, law, makeVoice, drive, closeAll, setCtx(c, b) { ctx = c; bus = b; }, parseWav, get voices() { return voices; }, get ctx() { return ctx; }, get man() { return man; }, set dbg(v) { dbg = v; } };
  return { init, frame, frameDemo, get demoBusy() { return demoBusy; }, silence, setNear, ready, playerReady, engineOf, ENGINE_OF, _t };
})();
window.EngSnd = EngSnd;
