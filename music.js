/* Musica dei menu: assets/audio/theme.mp3 (MP3 128 kbps, riproducibile ovunque), in loop senza stacco (la coda è già sfumata nell'inizio).
   Suona solo quando il gioco è nel menu (HOME, F1 CHAMPIONSHIP, PROVA LIBERA, BOX e pre-gara) e solo se l'audio e la musica sono attivi: appena parte la qualifica,
   una gara, la gara di prova o il giro libero sfuma e si ferma; tornando al menu riparte da dove era. Il volume passa da un GainNode (su iPhone element.volume non funziona).
   Il browser fa partire l'audio solo dopo un tocco: finché non c'è, la musica aspetta e parte al primo tocco/tasto. */
const Music = (() => {
  const LEVEL = 0.8;                                   // volume a regime (0..1)
  let el = null, gain = null, routed = false, want = false, pauseT = 0, lastTry = 0;
  const KEY = 'apex.music';
  let on = (() => { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } })();

  function build() {
    if (el) return;
    el = document.createElement('audio');
    el.loop = true; el.preload = 'auto'; el.setAttribute('playsinline', '');
    el.src = 'assets/audio/theme.mp3';
    el.volume = 1;
  }
  function route() {                                   // collega l'elemento al contesto audio del gioco (volume e dissolvenze)
    if (routed || !window.Snd) return;
    try { Snd.init(); } catch (e) {}
    const c = Snd.ctx; if (!c) return;
    try {
      const src = c.createMediaElementSource(el);
      gain = c.createGain(); gain.gain.value = 0;
      src.connect(gain); gain.connect(c.destination);
      routed = true;
    } catch (e) { routed = false; }
  }
  const vol = () => (window.Snd && Snd.vol ? Snd.vol.music : 1);          // volume della musica scelto nelle Impostazioni (0..1)
  let bedF = 1;                                       // fattore di «sottofondo»: <1 quando sopra c'è altro da sentire (motori della gara di sfondo nel titolo)
  function setLevel(v, tc) {
    if (routed && gain) { const t = Snd.ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(v, t, tc); }
    else if (el) el.volume = Math.max(0, Math.min(1, v));
  }
  function play() {
    build(); route();
    if (window.Snd) Snd.resume();
    clearTimeout(pauseT);
    setLevel(LEVEL * vol() * bedF, 0.45);
    if (el.paused) { lastTry = performance.now(); const p = el.play(); if (p && p.catch) p.catch(() => {}); }
  }
  function stop() {
    if (!el) return;
    setLevel(0, 0.09);
    clearTimeout(pauseT);
    pauseT = setTimeout(() => { if (!want && el && !el.paused) el.pause(); }, 600);
  }
  // chiamata a ogni frame: w = «adesso deve suonare» (menu + audio attivo); le transizioni partono solo al cambio
  function sync(w) {
    w = !!w && on && !document.hidden;
    if (w === want) {
      if (w && el && el.paused && performance.now() - lastTry > 1500 && userGesture) play();   // il browser aveva rifiutato: riprova ogni tanto, ma solo dopo un tocco
      return;
    }
    want = w;
    if (w) { if (userGesture) play(); } else stop();
  }
  let userGesture = false;
  function gesture() { userGesture = true; if (want) play(); }
  for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(ev, gesture, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { want = false; stop(); } });
  return {
    sync,
    refresh() { if (want && el && !el.paused) setLevel(LEVEL * vol() * bedF, 0.08); },
    bed(f) { if (f === bedF) return; bedF = f; if (want && el && !el.paused) setLevel(LEVEL * vol() * bedF, 0.7); },
    get on() { return on; },
    setOn(v) { on = !!v; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {} if (!on) { want = false; stop(); } },
    get playing() { return !!el && !el.paused; },
    get level() { return routed && gain ? gain.gain.value : el ? el.volume : 0; },
    get el() { return el; }
  };
})();
window.Music = Music;
