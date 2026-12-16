/* =====================================================================
   garage.js — SCHERMATA PRE-GARA e BOX (interfaccia; il file si chiama ancora garage.js)
   ---------------------------------------------------------------------
   Sequenza obbligatoria:  PRE-GARA → BOX → MODIFICA SETUP → CONFERMA SETUP → RACE → GARA.
   Il pulsante RACE è bloccato finché il setup non è confermato; se lo si tocca porta al garage.
   Il modello (parametri, effetti, stima del giro, setup consigliato) è in setup.js; qui c'è solo l'interfaccia e la
   memoria del setup di ogni circuito (localStorage «apex.setup.<id>»). Il setup confermato vale per UNA gara:
   dopo la partenza va riconfermato (i valori restano quelli scelti, il gioco non li cambia mai da solo).
   game.js collega il risultato alla fisica (stepCar, Sys.step, Tyres.step) in Garage.take() → G.su.
   ===================================================================== */
(function () {
'use strict';
const S = window.Setup; if (!S) return;
const Garage = window.Garage = {};
let A = null;                                  // api fornita da game.js
const st = { id: 0, ctx: null, ctxKey: '', rec: null, vals: null, saved: null, open0: null, conf: null, tab: 'aero', focus: null, fromPre: false, built: false, wxSeed: {}, wx: {}, ev: null, raf: 0 };
const $ = id => document.getElementById(id);
const T = (it, en) => (A && A.lang === 'en' ? en : it);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const f1 = (x, d) => (+x).toFixed(d == null ? 1 : d).replace('-', '−');
const sg = (x, d) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(d == null ? 2 : d);

/* ------------------------------------------------------------------ contesto e valori */
function weatherFor(def) {
  const seed = st.wxSeed[def.id] || (st.wxSeed[def.id] = ((Date.now() ^ (def.id * 7919)) & 0x7fffffff) || 1);
  const key = def.id + ':' + seed;
  return st.wx[key] || (st.wx[key] = S.weather(def, seed));
}
function ctxFor(def) {
  const rc = A.race(def), wx = weatherFor(def), sev = A.sev(def.id), F = A.fuelCfg(), ts = A.teamStats();
  const kgLap = F.kgPerKm * def.km, need = Math.min(F.cap, rc.laps * kgLap * F.margin + F.reserve), min = Math.min(need, rc.laps * kgLap * 0.8 + 0.3);
  const key = [def.id, window.Tyres && Tyres.model, wx.air, wx.track, rc.mode, rc.laps, ts.acc.toFixed(3), ts.h.toFixed(3), ts.vmax.toFixed(3)].join('|');
  if (st.ctx && st.ctxKey === key) return st.ctx;
  const ctx = S.makeCtx({ def, sev, wx, prof: S.profile(def), mode: rc.mode, laps: rc.laps, team: { accMul: ts.acc, hMul: ts.h, vStat: ts.vmax },
    fuel: { need, min, max: F.cap, kgLap, laps: rc.laps } });
  ctx.def = def;
  st.ctx = ctx; st.ctxKey = key; st.rec = S.recommend(ctx);
  st.rec.fu = +(Math.ceil(need * 2) / 2).toFixed(1);                       // consigliato: il fabbisogno standard (con margine), arrotondato per eccesso a 0,5 kg
  return ctx;
}
function bounds(k) { const p = S.def(k), c = st.ctx; if (k === 'fu' && c && c.fuel) return { min: Math.ceil(c.fuel.min * 2) / 2, max: c.fuel.max }; return { min: p.min, max: p.max }; }
function cl(k, x) { const p = S.def(k), b = bounds(k); x = clamp(+x, b.min, b.max); if (p.step) x = b.min + Math.round((x - b.min) / p.step) * p.step; return +x.toFixed(p.dec != null ? p.dec : 0); }
function readSaved(id) { try { const j = A.store('setup.' + id); return j ? JSON.parse(j) : null; } catch (e) { return null; } }
function setTrack(def) {
  const ctx = ctxFor(def);
  if (st.id !== def.id) { st.conf = null; }
  st.id = def.id;
  const sv = readSaved(def.id), v = Object.assign({}, st.rec);
  if (sv) for (const k in v) if (sv[k] != null && isFinite(sv[k])) v[k] = cl(k, sv[k]);
  if (A.startCmp != null) { /* la mescola di partenza salvata nel gioco ha la precedenza solo se non c'è un setup salvato */ }
  st.vals = v; st.saved = sv ? Object.assign({}, v) : null; st.open0 = Object.assign({}, v);
  return ctx;
}
const same = (a, b) => { for (const p of S.PARAMS) if (Math.abs((a[p.k] || 0) - (b[p.k] || 0)) > 1e-6) return false; return true; };
const evalNow = () => (st.ev = S.evaluate(st.vals, st.ctx, st.rec));
const confirmed = () => !!(st.conf && st.conf.id === st.id && st.conf.key === st.ctxKey && same(st.conf.vals, st.vals));

/* ------------------------------------------------------------------ formati */
const fv = (k, x) => { S.lang = A.lang; return S.fmt(k, x); };

/* ------------------------------------------------------------------ BOX (scheda del menu) */
function buildShell() {
  if (st.built) return; st.built = true;
  const root = $('tabGarage'); S.lang = A.lang;
  root.innerHTML =
    '<div class="gr-head"><button class="gr-nav" id="grPrev" type="button" aria-label="‹">‹</button>' +
    '<div class="gr-title"><b id="grTrack"></b><span class="gr-ctx" id="grCtx"></span><small id="grSub"></small></div>' +
    '<button class="gr-nav" id="grNext" type="button" aria-label="›">›</button><div class="gr-status" id="grStatus"></div>' +
    '<div class="gr-actions" id="grActions"><button id="grReset" type="button" class="gb">' + T('Ripristina', 'Restore') + '</button><button id="grRec" type="button" class="gb">' + T('Consigliato', 'Recommended') + '</button><span class="gr-sep" aria-hidden="true"></span><button id="grLoad" type="button" class="gb">LOAD SETUP</button><button id="grSlot" type="button" class="gb">SAVE</button><button id="grSave" type="button" class="gb gp">SAVE SETUP FOR THIS GP</button><button id="grOk" type="button" class="gb go">CONFERMA SETUP</button></div></div>' +
    '<div class="gr-main"><nav class="gr-tabs" id="grTabs" role="tablist"></nav><div class="gr-list" id="grList"></div><aside class="gr-side" id="grSide"></aside></div>';
  $('grTabs').innerHTML = S.TABS.map(t => '<button type="button" role="tab" data-t="' + t.id + '">' + S.txt(t.n) + '</button>').join('');
  $('grTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.tab = b.dataset.t; st.focus = null; renderTabs(); renderList(); });
  $('grPrev').addEventListener('click', () => stepTrack(-1));
  $('grNext').addEventListener('click', () => stepTrack(1));
  const L = $('grList');
  L.addEventListener('input', e => { const r = e.target.closest('input[type=range]'); if (!r) return; setVal(r.closest('.gr-row').dataset.k, +r.value, true); });
  // trascinamento dello slider gestito qui (non dal controllo nativo): col dito su iPhone il pallino segue il movimento orizzontale
  const TH = 26;
  let drag = null;
  const sliderVal = (sl, x) => {
    const r = sl.querySelector('input'), bb = r.getBoundingClientRect();
    const f = clamp((x - bb.left - TH / 2) / Math.max(1, bb.width - TH), 0, 1), mn = +r.min, mx = +r.max, stp = +r.step || 1;
    return clamp(Math.round((mn + f * (mx - mn) - mn) / stp) * stp + mn, mn, mx);
  };
  const dragTo = e => { if (drag) setVal(drag.k, sliderVal(drag.sl, e.clientX), true); };
  L.addEventListener('pointerdown', e => {
    const sl = e.target.closest('.gr-sl'); if (!sl || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const row = sl.closest('.gr-row'); drag = { sl, row, k: row.dataset.k };
    row.classList.add('drag');
    try { sl.setPointerCapture(e.pointerId); } catch (_) {}
    dragTo(e); e.preventDefault();
  });
  L.addEventListener('pointermove', e => { if (drag) { dragTo(e); e.preventDefault(); } });
  const dragEnd = () => { if (!drag) return; drag.row.classList.remove('drag'); drag = null; };
  L.addEventListener('pointerup', dragEnd); L.addEventListener('pointercancel', dragEnd); L.addEventListener('lostpointercapture', dragEnd);
  L.addEventListener('click', e => {
    if (e.target.closest('.gr-sl')) return;
    const sb = e.target.closest('.gr-s'), ob = e.target.closest('.gr-o'), row = e.target.closest('.gr-row');
    if (sb) { nudge(row.dataset.k, +sb.dataset.d); return; }
    if (ob) { setVal(row.dataset.k, +ob.dataset.v, false); return; }
    if (row) focusRow(row.dataset.k);
  });
  // tenendo premuto − / + il valore scorre
  let hold = 0, holdT = 0;
  L.addEventListener('pointerdown', e => {
    const sb = e.target.closest('.gr-s'); if (!sb) return;
    const k = sb.closest('.gr-row').dataset.k, d = +sb.dataset.d; let n = 0;
    clearTimeout(holdT); clearInterval(hold);
    holdT = setTimeout(() => { hold = setInterval(() => { nudge(k, d * (++n > 12 ? 4 : 1)); }, 90); }, 420);
    e.preventDefault();
  });
  const stop = () => { clearTimeout(holdT); clearInterval(hold); };
  window.addEventListener('pointerup', stop); window.addEventListener('pointercancel', stop); L.addEventListener('pointerleave', stop);
  $('grReset').addEventListener('click', actReset); $('grRec').addEventListener('click', actRec); $('grSave').addEventListener('click', actSave); $('grOk').addEventListener('click', actConfirm);
  $('grLoad').addEventListener('click', () => Saves.open('setup', 'load'));
  $('grSlot').addEventListener('click', () => Saves.open('setup', 'save'));
}
function stepTrack(d) {
  const T0 = A.tracks(), i = T0.findIndex(t => t.id === st.id), j = clamp(i + d, 0, T0.length - 1); if (j === i) return;
  A.selectTrack(T0[j].id); Garage.showTab();
}
function renderTabs() { document.querySelectorAll('#grTabs button').forEach(b => { const on = b.dataset.t === st.tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); }
function rowHTML(p) {
  const k = p.k, v = st.vals[k], b = bounds(k), rec = st.rec[k];
  const nm = S.txt(p.n), recTxt = T('cons. ', 'rec. ') + fv(k, rec);
  let ctl;
  if (p.t === 's') {
    ctl = '<div class="gr-seg">' + p.o.map((o, i) => '<button type="button" class="gr-o' + (i === v ? ' on' : '') + (i === rec ? ' rc' : '') + '" data-v="' + i + '">' + S.txt(o) + '</button>').join('') + '</div>';
  } else {
    const rp = clamp((rec - b.min) / (b.max - b.min), 0, 1) * 100;
    ctl = '<button type="button" class="gr-s" data-d="-1" aria-label="−">−</button><div class="gr-sl"><input type="range" min="' + b.min + '" max="' + b.max + '" step="' + p.step + '" value="' + v + '" aria-label="' + nm + '"><i class="gr-tick" style="--p:' + (rp / 100).toFixed(3) + '"></i></div><button type="button" class="gr-s" data-d="1" aria-label="+">+</button>';
  }
  const desc = (p.d && st.focus === k) ? '<div class="gr-d">' + S.txt(p.d) + '</div>' : '';
  return '<div class="gr-row' + (p.t === 's' ? ' sel' : '') + (st.focus === k ? ' foc' : '') + (Math.abs(v - rec) > 1e-6 ? ' chg' : '') + '" data-k="' + k + '">' +
    '<div class="gr-n"><b>' + nm + '</b><small>' + recTxt + '</small></div><div class="gr-c">' + ctl + '</div>' + (p.t === 's' ? '' : '<div class="gr-v"><b>' + fv(k, v) + '</b></div>') + desc + '</div>';
}
function renderList() {
  const list = S.PARAMS.filter(p => p.tab === st.tab);
  const L = $('grList');
  let html = '';
  if (st.tab === 'tyre') html += '<div class="gr-note">' + T('Pressioni di partenza, una per gomma. L\'ideale scende con il caldo e cambia con la mescola; ogni gomma ha la sua temperatura, usura e aderenza.', 'Starting pressure, one per tyre. The ideal drops with heat and changes with compound; each tyre has its own temperature, wear and grip.') + '</div>';
  if (st.tab === 'pu') html += '<div class="gr-note">' + T('Controlli di trazione e ABS sono vietati dal regolamento 2026: non sono disponibili. Restano mappe, differenziale e freno motore.', 'Traction control and ABS are banned by the 2026 rules: not available. Maps, differential and engine braking remain.') + '</div>';
  if (st.tab === 'fuel') html += '<div class="gr-note" id="grFuelNote"></div>';
  html += list.map(rowHTML).join('');
  L.innerHTML = html;
  L.scrollTop = 0;
  renderSide();
}
function focusRow(k) {
  if (st.focus === k) return;
  st.focus = k; const L = $('grList'), top = L.scrollTop;
  renderList(); L.scrollTop = top;
  const r = L.querySelector('.gr-row[data-k="' + k + '"]'); if (r && r.offsetTop + r.offsetHeight > L.scrollTop + L.clientHeight) L.scrollTop = r.offsetTop + r.offsetHeight - L.clientHeight + 4;
}
function nudge(k, d) { const p = S.def(k); setVal(k, st.vals[k] + d * p.step, false); }
function setVal(k, x, fromSlider) {
  const nv = cl(k, x); if (nv === st.vals[k]) { if (!fromSlider) return; }
  st.vals[k] = nv;
  if (k === 'cmp' || k === 'ns' || k === 'c2' || k === 'c3') cmpRules(k);
  if (st.conf) st.conf = null;                          // ogni modifica toglie la conferma: bisogna riconfermare
  const row = $('grList').querySelector('.gr-row[data-k="' + k + '"]');
  if (row) {
    const p = S.def(k);
    row.classList.toggle('chg', Math.abs(nv - st.rec[k]) > 1e-6);
    const vb = row.querySelector('.gr-v b'); if (vb) vb.textContent = fv(k, nv);
    const r = row.querySelector('input[type=range]'); if (r && +r.value !== nv) r.value = nv;
    if (p.t === 's') row.querySelectorAll('.gr-o').forEach((b, i) => b.classList.toggle('on', i === nv));
  }
  if (fromSlider) { /* il focus resta dov'è: evitare di ricostruire la lista mentre si trascina */ }
  scheduleSide();
}
// regola delle due mescole: nelle gare con usura (≥ metà gara) il piano deve usarne almeno due diverse
function cmpRules(k) {
  const v = st.vals;
  if (k === 'ns' && v.ns > 0 && v.c2 === v.cmp) v.c2 = (v.cmp + 2) % 3;
  if (v.ns === 2 && v.c3 === v.c2 && v.c3 === v.cmp) v.c3 = (v.c2 + 1) % 3;
  if (k === 'cmp' && v.ns > 0 && v.c2 === v.cmp) v.c2 = (v.cmp + 2) % 3;
  if (st.tab === 'fuel' || k === 'cmp') { for (const c of ['c2', 'c3']) { const r = $('grList').querySelector('.gr-row[data-k="' + c + '"]'); if (r) r.querySelectorAll('.gr-o').forEach((b, i) => b.classList.toggle('on', i === v[c])); } }
}
function scheduleSide() { if (st.raf) return; st.raf = requestAnimationFrame(() => { st.raf = 0; renderSide(); }); }

/* ------------------------------------------------------------------ pannello laterale: stima, indicatori, avvisi, riepilogo */
function bar(label, v, lo, hi, txt, cls, mid) {            // barra con ago: v tra lo e hi; mid = posizione del "centro" (0..1)
  const x = clamp((v - lo) / (hi - lo), 0.03, 0.97) * 100, m = mid != null ? mid * 100 : 50;
  return '<div class="ib"><span>' + label + '</span><div class="bar"><u style="left:' + m + '%"></u><i class="' + (cls || '') + '" style="left:' + x.toFixed(1) + '%"></i></div><b class="' + (cls || '') + '">' + txt + '</b></div>';
}
function renderSide() {
  const el = $('grSide'); if (!el || !st.ctx) return;
  const ev = evalNow(), I = ev.ind, ph = ev.phase, v = st.vals, ctx = st.ctx;
  const d = ev.delta, cc = d < -0.004 ? 'up' : d > 0.004 ? 'dn' : '';
  const scale = A.lapScale(ctx), ft = x => A.fmtTime(x * scale);
  const chip = (n, x) => '<div class="chip ' + (x < -0.004 ? 'up' : x > 0.004 ? 'dn' : '') + '"><small>' + n + '</small><b>' + sg(x, 2) + '</b></div>';
  const bal = I.bal, balTxt = Math.abs(bal) < 0.06 ? T('neutro', 'neutral') : bal < 0 ? T('sottosterzo', 'understeer') : T('sovrasterzo', 'oversteer');
  const tcls = x => x < 0.3 ? 'bad' : x < 0.6 ? 'warn' : '';
  const gp = (I.grip - 1) * 100, tp = I.top, wr = (I.tyre - 1) * 100, cool = I.cool;
  const wxs = ctx.wx; let h = '<div class="gs-wx">' + T('Aria ', 'Air ') + wxs.air + '° · ' + T('asfalto ', 'track ') + wxs.track + '° · ' + T('asciutto', 'dry') + ' · ' + T('vento ', 'wind ') + wxs.wind + ' km/h · ' + ctx.laps + ' ' + T('giri', 'laps') + '</div><div class="gs-lap"><small>' + T('GIRO STIMATO · GOMME NUOVE', 'ESTIMATED LAP · NEW TYRES') + '</small><b>' + ft(ev.lapS) + '</b><em class="' + cc + '">' + sg(d, 3) + ' s</em><small>' + T('consigliato ', 'recommended ') + ft(ev.lapR) + '</small></div>';
  h += '<div class="gs-ph">' + chip(T('CURVE', 'CORNERS'), ph.curve) + chip(T('RETTILINEI', 'STRAIGHTS'), ph.str) + chip(T('FRENATA', 'BRAKING'), ph.brake) + chip(T('TRAZIONE', 'TRACTION'), ph.trac) + '</div>';
  h += '<div class="gs-ind">' +
    bar(T('Sotto ⟷ Sovrasterzo', 'Under ⟷ Oversteer'), bal, -1, 1, balTxt, Math.abs(bal) > 0.4 ? 'warn' : '') +
    bar(T('Stabilità', 'Stability'), I.stab, 0, 1, Math.round(I.stab * 100) + '%', tcls(I.stab), 1) +
    bar(T('Aderenza in curva', 'Cornering grip'), gp, -10, 10, sg(gp, 1) + '%', gp < -3 ? 'warn' : gp > 1 ? 'up' : '') +
    bar(T('Velocità rettilineo', 'Straight speed'), tp, -20, 20, sg(tp, 0) + ' km/h', tp > 2 ? 'up' : tp < -6 ? 'warn' : '') +
    bar(T('Gestione gomme', 'Tyre management'), -wr, -25, 25, (wr <= 0 ? '' : '+') + f1(wr, 0) + '% ' + T('usura', 'wear'), wr > 12 ? 'warn' : wr < -3 ? 'up' : '') +
    bar(T('Raffreddamento', 'Cooling'), (cool - 1) * 100, -30, 30, sg((cool - 1) * 100, 0) + '%', cool < 0.88 ? 'warn' : '') + '</div>';
  // gomme una per una: scostamento di temperatura (°C) e usura rispetto al consigliato
  const tn = ['AS', 'AD', 'PS', 'PD'], su = ev.su.tyre, win = ev.ind.win, band = t => (t < win[0] - 10 ? 'cold' : t < win[0] ? 'low' : t > win[1] + 10 ? 'hot2' : t > win[1] ? 'hot' : 'ok');
  h += '<div class="gs-tyres"><small>' + T('GOMME · TEMP. MEDIA PREVISTA (°C) E USURA VS CONSIGLIATO', 'TYRES · EXPECTED MEAN TEMP (°C) AND WEAR VS RECOMMENDED') + '</small><div>' +
    tn.map((n, i) => '<div class="tc t-' + band(ev.ind.tyT[i]) + '"><small>' + (A.lang === 'en' ? ['FL', 'FR', 'RL', 'RR'][i] : n) + '</small><b>' + Math.round(ev.ind.tyT[i]) + '°</b><u>' + (su.wear[i] >= 1 ? '+' : '−') + Math.abs(Math.round((su.wear[i] - 1) * 100)) + '%</u></div>').join('') + '</div>' +
    '<small class="tw">' + T('Finestra ', 'Window ') + Math.round(win[0]) + '–' + Math.round(win[1]) + '° · ' + ['SOFT', 'MEDIUM', 'HARD'][v.cmp | 0] + '</small></div>';
  // avvisi
  if (ev.warns.length) h += '<div class="gs-warn">' + ev.warns.map(w => '<p class="w' + w.lv + '">' + w.t + '</p>').join('') + '</div>';
  // riepilogo delle modifiche
  const diff = S.diffList(v, st.rec);
  h += '<div class="gs-chg"><small>' + T('RIEPILOGO MODIFICHE', 'CHANGES') + ' (' + diff.length + ')</small>' +
    (diff.length ? diff.slice(0, 40).map(x => '<p><span>' + S.txt(S.def(x.k).n) + '</span><b>' + fv(x.k, x.from) + ' → ' + fv(x.k, x.to) + '</b></p>').join('') : '<p class="none">' + T('Nessuna: è il setup consigliato.', 'None: this is the recommended set-up.') + '</p>') + '</div>';
  el.innerHTML = h;
  renderStatus();
  const fn = $('grFuelNote'); if (fn) fn.innerHTML = fuelNote(ev);
}
function fuelNote(ev) {
  const c = st.ctx, f = c.fuel, v = st.vals, cover = v.fu / f.kgLap, stint = S.stint(v, c, ev);
  let h = T('Carburante: ', 'Fuel: ') + '<b>' + f1(v.fu, 1) + ' kg</b> · ' + T('copre ', 'covers ') + '<b>' + f1(cover, 1) + '</b> ' + T('giri a consumo standard su ', 'laps at standard use out of ') + c.laps + ' (' + T('margine ', 'margin ') + sg(cover - c.laps, 1) + ')';
  if (stint) h += '<br>' + T('Mescola ', 'Compound ') + '<b>' + stint.cmp + '</b>: ' + (c.mode === 'sprint' ? T('5 giri, usura disattivata.', '5 laps, wear is off.') : T('dura ~', 'lasts ~') + '<b>' + f1(stint.life, 1) + '</b> ' + T('giri', 'laps') + (stint.stop ? ' · ' + T('sosta consigliata verso il giro ', 'suggested stop around lap ') + '<b>' + stint.stop + '</b>' : ' · ' + T('nessuna sosta necessaria', 'no stop needed')));
  return h;
}
function renderStatus() {
  const ok = confirmed(), el = $('grStatus'); if (!el) return;
  el.className = 'gr-status' + (ok ? ' ok' : '');
  el.textContent = ok ? T('SETUP CONFERMATO', 'SET-UP CONFIRMED') : T('NON CONFERMATO', 'NOT CONFIRMED');
  const oc = $('grOk'); if (oc) { oc.classList.toggle('done', ok); oc.textContent = ok ? T('CONFERMATO ✓', 'CONFIRMED ✓') : T('CONFERMA SETUP', 'CONFIRM SET-UP'); }
  const wr = $('grReset'); if (wr) wr.disabled = false;
  if (Garage.onChange) Garage.onChange(ok);
}
Garage.showTab = function () {
  if (!A) return; buildShell();
  const def = A.trackById(A.selectedId()); const ctx = setTrack(def);
  const wx = ctx.wx;
  $('grTrack').textContent = def.gp;
  $('grCtx').textContent = A.ctxLabel ? A.ctxLabel() : '';
  $('grSub').textContent = (A.ctxLabel ? A.ctxLabel() + ' · ' : '') + def.circuit + ' · ' + T('aria ', 'air ') + wx.air + '° · ' + T('asfalto ', 'track ') + wx.track + '° · ' + T('asciutto', 'dry') + ' · ' + ctx.laps + ' ' + T('giri', 'laps');
  renderTabs(); renderList();
};
/* azioni */
function actReset() { st.vals = Object.assign({}, st.saved || st.rec); st.conf = null; st.focus = null; renderList(); A.toast(T('Setup ripristinato' + (st.saved ? ' all\'ultimo salvato' : ' al consigliato'), 'Set-up restored' + (st.saved ? ' to the last saved' : ' to the recommended'))); }
function actRec() { st.vals = Object.assign({}, st.rec); st.conf = null; st.focus = null; renderList(); A.toast(T('Setup consigliato caricato: puoi modificarlo', 'Recommended set-up loaded: you can edit it')); }
function persist() { try { A.store('setup.' + st.id, JSON.stringify(st.vals)); } catch (e) { /* ok */ } st.saved = Object.assign({}, st.vals); }
// SAVE SETUP FOR THIS GP: salva subito il setup del Gran Premio (sistema C, apex.setup.<circuito>): niente schermata, niente slot, nessuna domanda; ripremuto lo aggiorna.
// Non tocca mai i 5 slot permanenti (apex.ps.*) né la carriera.
function actSave() { persist(); A.toast('Setup saved for ' + A.trackById(st.id).gp); renderStatus(); }
// usati dagli slot permanenti (saves.js): leggono e applicano TUTTI i parametri del setup in corso
Garage.getVals = () => Object.assign({}, st.vals);
Garage.applyVals = vals => {
  let clamped = false; const v = Object.assign({}, st.vals);
  for (const p of S.PARAMS) { const k = p.k; if (vals[k] != null && isFinite(vals[k])) { const x = cl(k, vals[k]); if (Math.abs(x - vals[k]) > 1e-6) clamped = true; v[k] = x; } }
  st.vals = v; st.conf = null; st.focus = null; renderList(); renderStatus();
  return { clamped, vals: Object.assign({}, v) };
};
function actConfirm() {
  persist();
  st.conf = { id: st.id, key: st.ctxKey, vals: Object.assign({}, st.vals) };
  renderStatus(); A.toast(T('Setup confermato: ora puoi premere RACE', 'Set-up confirmed: you can now press RACE'));
  if (st.fromPre || A.preWanted()) { st.fromPre = false; setTimeout(() => A.backToPre(), 260); }
}

/* ------------------------------------------------------------------ PRE-GARA (overlay) */
let prBuilt = false;
function buildPre() {
  if (prBuilt) return; prBuilt = true;
  $('prGarage').addEventListener('click', () => { closePre(); st.fromPre = true; A.openGarageTab(); });
  $('prRace').addEventListener('click', () => {
    if (!confirmed()) { A.toast(T('Prima di iniziare la gara, vai nel BOX e conferma il setup', 'Before the race, go to the BOX and confirm the set-up')); closePre(); st.fromPre = true; A.openGarageTab(); return; }
    closePre(); A.launch();
  });
  $('prBack').addEventListener('click', closePre);
}
function closePre() { $('prerace').classList.add('hidden'); st.preOpen = false; }
Garage.openPre = function () {
  buildPre();
  const def = A.trackById(A.selectedId()), ctx = setTrack(def);          // il setup salvato del circuito viene ricaricato; la conferma resta valida solo se identico
  S.lang = A.lang; evalNow(); st.preOpen = true;
  const wx = ctx.wx, rc = A.race(def), ok = confirmed(), ev = st.ev;
  $('prGp').textContent = def.gp; $('prCirc').textContent = def.circuit + ' · ' + def.city;
  $('prSess').textContent = (rc.mode === 'sprint' ? T('GARA BREVE', 'SPRINT') : rc.mode === 'half' ? T('MEZZA GARA', 'HALF RACE') : T('GARA COMPLETA', 'FULL RACE')) + ' · ' + rc.laps + ' ' + T('GIRI', 'LAPS');
  $('prSvg').innerHTML = A.trackSVG(def).replace('class="shape"', 'class="pr-shape"');
  const sevN = { bassa: T('bassa', 'low'), media: T('media', 'medium'), alta: T('alta', 'high') }[A.sev(def.id)];
  const kv = (a, b) => '<dt>' + a + '</dt><dd>' + b + '</dd>';
  $('prKv').innerHTML = kv(T('Lunghezza', 'Length'), def.km.toFixed(3) + ' km') + kv(T('Distanza', 'Distance'), (def.km * rc.laps).toFixed(1) + ' km') + kv(T('Sessioni', 'Sessions'), T('Qualifiche + Gara', 'Qualifying + Race')) + kv(T('Usura gomme', 'Tyre wear'), sevN + (rc.mode === 'sprint' ? T(' (off)', ' (off)') : ''));
  $('prWx').innerHTML = '<div class="wxi">' + wxIcon(wx.sky) + '<b>' + S.txt(S.SKY[wx.sky]) + '</b></div><dl class="pp-kv">' +
    kv(T('Aria', 'Air'), wx.air + ' °C') + kv(T('Asfalto', 'Track'), wx.track + ' °C') + kv(T('Pista', 'Surface'), T('Asciutta', 'Dry')) + kv(T('Pioggia', 'Rain'), '0%') + kv(T('Umidità', 'Humidity'), wx.hum + '%') + kv(T('Vento', 'Wind'), wx.wind + ' km/h') + '</dl>';
  const t = A.teamInfo();
  const nChg = S.diffList(st.vals, st.rec).length, sc = A.lapScale(ctx);
  $('prCar').innerHTML = '<div class="carn"><i style="background:' + t.body + '"></i><b>' + t.name + '</b><span>#' + t.num + '</span></div><dl class="pp-kv">' +
    kv(T('Velocità', 'Speed'), stars(t.spd)) + kv(T('Accelerazione', 'Accel.'), stars(t.acc)) + kv(T('Aderenza', 'Grip'), stars(t.grip)) +
    kv(T('Mescola', 'Compound'), ['SOFT', 'MEDIUM', 'HARD'][st.vals.cmp]) + kv(T('Carburante', 'Fuel'), f1(st.vals.fu, 1) + ' kg') +
    kv(T('Giro stimato', 'Est. lap'), A.fmtTime(ev.lapS * sc) + (ok ? ' (' + sg(ev.delta, 2) + ')' : '')) + '</dl>' +
    '<div class="sst ' + (ok ? 'ok' : 'no') + '">' + (ok ? T('SETUP CONFERMATO', 'SET-UP CONFIRMED') + ' · ' + nChg + ' ' + T('modifiche', 'changes') : T('SETUP NON CONFERMATO', 'SET-UP NOT CONFIRMED')) + '</div>';
  $('prMsg').textContent = ok ? T('Setup pronto. Premi RACE per iniziare le qualifiche e la gara.', 'Set-up ready. Press RACE to start qualifying and the race.') : T('Prima di iniziare la gara, vai nel BOX e prepara il setup della monoposto.', 'Before starting the race, go to the BOX and prepare the car set-up.');
  $('prMsg').classList.toggle('ok', ok);
  const rb = $('prRace'); rb.classList.toggle('off', !ok); rb.setAttribute('aria-disabled', ok ? 'false' : 'true'); rb.textContent = tr2('race');
  const gb = $('prGarage'); gb.classList.toggle('hl', !ok); gb.textContent = 'BOX';
  $('prerace').classList.remove('hidden');
  fitPre(); setTimeout(fitPre, 250); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitPre);
};
/* la scheda pre-gara deve stare per intero nello schermo (con il carattere vero le righe sono più alte e su un telefono in orizzontale i pulsanti finivano tagliati): se non ci sta, la si rimpicciolisce */
function fitPre() {
  const ov = $('prerace'), pr = ov && ov.querySelector('.pr'); if (!pr || ov.classList.contains('hidden')) return;
  pr.style.zoom = ''; pr.style.maxHeight = 'none';
  const cs = getComputedStyle(ov), avail = ov.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
  if (!(avail > 40)) { pr.style.maxHeight = ''; return; }
  const H = pr.getBoundingClientRect().height;
  if (H <= avail + 0.5) { pr.style.maxHeight = ''; return; }
  let k = Math.max(0.5, avail / H); pr.style.zoom = k.toFixed(3);
  for (let i = 0; i < 2; i++) { const h = pr.getBoundingClientRect().height; if (h <= avail + 0.5 || k <= 0.5) break; k = Math.max(0.5, k * avail / h); pr.style.zoom = k.toFixed(3); }
}
addEventListener('resize', () => { if (st.preOpen) fitPre(); });
addEventListener('orientationchange', () => { setTimeout(() => { if (st.preOpen) fitPre(); }, 300); });
const tr2 = k => (A.tr ? A.tr(k) : k.toUpperCase());
const stars = n => { n = clamp(Math.round(n || 0), 0, 10); return '<span class="stars">' + '■'.repeat(Math.ceil(n / 2)) + '<u>' + '■'.repeat(5 - Math.ceil(n / 2)) + '</u></span>'; };
function wxIcon(sky) {
  const sun = '<circle cx="14" cy="14" r="6" fill="#ffd23f"/><g stroke="#ffd23f" stroke-width="2" stroke-linecap="round"><path d="M14 2v3M14 23v3M2 14h3M23 14h3M5.5 5.5l2 2M20.5 20.5l2 2M5.5 22.5l2-2M20.5 7.5l2-2"/></g>';
  const cloud = '<path d="M9 24a5 5 0 0 1-.6-9.96A7 7 0 0 1 22 12.5 5.2 5.2 0 0 1 21 24z" fill="#cfd8df"/>';
  const moon = '<path d="M20 5a9 9 0 1 0 5 15 7.5 7.5 0 0 1-5-15z" fill="#e8eef4"/>';
  return '<svg viewBox="0 0 30 28" width="34" height="32" aria-hidden="true">' + (sky === 'sunny' ? sun : sky === 'night' ? moon : sky === 'part' ? '<g transform="translate(-3,-4) scale(.8)">' + sun + '</g><g transform="translate(5,5) scale(.8)">' + cloud + '</g>' : cloud) + '</svg>';
}

/* ------------------------------------------------------------------ interfaccia verso game.js */
Garage.init = api => { A = api; S.lang = A.lang; };
Garage.isConfirmed = () => !!A && st.preOpen !== undefined && confirmed();
Garage.state = () => st;
Garage.preOpen = () => !!st.preOpen;
Garage.closePre = closePre;
Garage.gotoPre = () => { Garage.openPre(); };
/* a inizio gara: restituisce il setup da applicare alla fisica e consuma la conferma (vale per UNA gara). Senza conferma (test, avvio rapido) = setup consigliato. */
Garage.take = function (def) {
  if (!A) return null;
  const ctx = (st.id === def.id && st.ctx && ctxFor(def) === st.ctx) ? st.ctx : ctxFor(def);
  const ok = st.id === def.id && confirmed();
  const vals = ok ? Object.assign({}, st.vals) : Object.assign({}, st.rec);
  const rec = st.rec, Araw = S.raw(vals, ctx), Rraw = S.raw(rec, ctx), su = S.rel(Araw, Rraw, ctx.refRaw);
  const out = { vals, su, wx: ctx.wx, rec, ctx, confirmed: ok };
  if (ok) { st.conf = null; }                                            // consumata: per la gara successiva serve una nuova conferma
  st.wxSeed[def.id] = 0; delete st.wxSeed[def.id];                       // nuova gara = nuovo meteo
  return out;
};
/* solo per i test automatici: imposta alcuni valori (sul circuito scelto), li salva e li conferma come farebbe CONFERMA SETUP */
Garage.debugSet = function (patch, id) {
  const def = A.trackById(id || A.selectedId()); if (id) A.selectTrack(id);
  st.wxSeed[def.id] = (patch && patch.__seed) || 4242;                 // meteo fisso: confronti ripetibili
  setTrack(def);
  for (const k in (patch || {})) if (k !== '__seed') st.vals[k] = cl(k, patch[k]);
  st.conf = { id: st.id, key: st.ctxKey, vals: Object.assign({}, st.vals) };
  return Object.assign({}, st.vals);
};
Garage.rebuild = () => { st.built = false; if ($('tabGarage')) buildShell(); };
})();
