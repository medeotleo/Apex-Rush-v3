/* =====================================================================
   saves.js — gestione dei salvataggi: TRE sistemi indipendenti
   ---------------------------------------------------------------------
   A · CARRIERA: 10 slot (chiavi apex.cs.1 … apex.cs.10). Ogni slot contiene l'istantanea della carriera (campionato, scuderia, numero,
       stagione, round, scelte della prova libera, opzioni di gara) con data e ora. Si carica da qualsiasi slot e si salva in QUALSIASI
       slot, anche occupato da un'altra carriera: lo slot occupato chiede sempre la conferma (nessuna sovrascrittura automatica).
   B · SETUP PERMANENTI: 5 slot (apex.ps.1 … apex.ps.5) con nome scelto dal giocatore, vettura/scuderia e data; valgono per tutti i GP.
   C · SETUP DEL GP CORRENTE: uno per circuito (apex.setup.<id>, vedi garage.js); non usa mai gli slot B e non li sovrascrive.
   La carriera e i setup non si mescolano mai: l'istantanea della carriera non contiene nessun setup.
   Qui ci sono lo storage e la schermata a slot (la stessa per carriera e setup); game.js e garage.js forniscono i dati e applicano i caricamenti.
   ===================================================================== */
(function () {
'use strict';
const NC = 10, NS = 5, NAME_MAX = 20;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KC = i => 'apex.cs.' + i, KP = i => 'apex.ps.' + i, KSYNC = 'apex.cs.sync';
const rd = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const wr = (k, v) => { try { const s = JSON.stringify(v); localStorage.setItem(k, s); return localStorage.getItem(k) === s; } catch (e) { return false; } };   // true solo se il dato è davvero stato scritto
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h >>> 0); };
const fmtDate = ts => { try { return new Date(ts).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
let A = null;                                  // api fornita da game.js
let ui = null;                                 // stato della schermata a slot aperta

const Saves = window.Saves = { NC, NS, NAME_MAX };

/* ------------------------------------------------------------------ A · carriera */
const okCareer = j => !!(j && j.v === 1 && j.meta && j.data && j.data.champ);
Saves.career = {
  read(i) { const j = rd(KC(i)); return okCareer(j) ? j : null; },
  list() { const a = []; for (let i = 1; i <= NC; i++) a.push(Saves.career.read(i)); return a; },
  liveHash() { return hash(JSON.stringify(A.career.snapshot().data.champ)); },
  // c'è qualcosa da perdere? Vero se la carriera attiva ha una scuderia/giri e non coincide con l'ultimo salvataggio o caricamento
  dirty() { try { return A.career.hasProgress() && localStorage.getItem(KSYNC) !== Saves.career.liveHash(); } catch (e) { return false; } },
  markSynced() { try { localStorage.setItem(KSYNC, Saves.career.liveHash()); } catch (e) {} },
  save(i) {
    if (!(i >= 1 && i <= NC)) return false;
    const snap = A.career.snapshot(); snap.savedAt = Date.now();
    if (!wr(KC(i), snap)) return false;
    Saves.career.markSynced(); return true;
  },
  load(i) {
    const j = Saves.career.read(i); if (!j) return false;
    if (!A.career.apply(j.data)) return false;
    Saves.career.markSynced(); return true;
  }
};

/* ------------------------------------------------------------------ B · setup permanenti */
const okSetup = j => !!(j && j.v === 1 && j.vals && typeof j.vals === 'object');
Saves.setups = {
  read(i) { const j = rd(KP(i)); return okSetup(j) ? j : null; },
  list() { const a = []; for (let i = 1; i <= NS; i++) a.push(Saves.setups.read(i)); return a; },
  save(i, name, vals) {
    if (!(i >= 1 && i <= NS)) return false;
    const t = A.setup.info(), nm = cleanName(name) || ('Setup ' + i), clean = {};
    for (const k in vals) if (typeof vals[k] === 'number' && isFinite(vals[k])) clean[k] = vals[k];
    return wr(KP(i), { v: 1, name: nm, savedAt: Date.now(), team: t.name, color: t.color, num: t.num, track: t.track, vals: clean });
  },
  load(i) { const j = Saves.setups.read(i); if (!j) return null; return A.setup.apply(Object.assign({}, j.vals)); }
};
const cleanName = s => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

/* ------------------------------------------------------------------ interfaccia */
function build() {
  if ($('slots')) return;
  const html =
    '<section id="slots" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="slTitle">' +
      '<div class="sl-wrap">' +
        '<div class="sl-head"><h2 id="slTitle"></h2><div class="seg sl-mode" id="slMode"><button type="button" data-m="load">LOAD</button><button type="button" data-m="save">SAVE</button></div>' +
        '<button id="slClose" class="sx" type="button" aria-label="Close"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg></button></div>' +
        '<p class="sl-msg" id="slMsg" aria-live="polite"></p>' +
        '<div class="sl-grid" id="slGrid"></div>' +
      '</div>' +
    '</section>' +
    '<section id="nmpick" class="overlay hidden" role="dialog" aria-modal="true">' +
      '<div class="panel small"><h2 id="nmTitle">Name your setup</h2><p class="cftext" id="nmText"></p>' +
        '<input id="nmInput" type="text" maxlength="' + NAME_MAX + '" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Setup name">' +
        '<p class="np-err" id="nmErr" aria-live="polite"></p>' +
        '<button id="nmOk" class="big" type="button">SAVE</button><button id="nmNo" class="ghost" type="button">CANCEL</button></div>' +
    '</section>';
  const anchor = $('confirm');
  if (anchor) anchor.insertAdjacentHTML('beforebegin', html); else document.body.insertAdjacentHTML('beforeend', html);
  $('slClose').addEventListener('click', closeSlots);
  $('slMode').addEventListener('click', e => { const b = e.target.closest('button'); if (b && ui && ui.kind === 'career') { ui.mode = b.dataset.m; msg(''); render(); } });
  $('slGrid').addEventListener('click', e => { const c = e.target.closest('.sl-card'); if (c && ui) pick(+c.dataset.i); });
  $('nmOk').addEventListener('click', () => nameDone(true)); $('nmNo').addEventListener('click', () => nameDone(false));
  $('nmInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); nameDone(true); } else if (e.key === 'Escape') { e.preventDefault(); nameDone(false); } });
}
const msg = (t, cls) => { const m = $('slMsg'); if (!m) return; m.textContent = t || ''; m.className = 'sl-msg' + (cls ? ' ' + cls : ''); };

/* kind: 'career' | 'setup'; mode: 'load' | 'save' (per la carriera si cambia con l'interruttore, per i setup è fissa);
   o.onDone(): chiamata dopo un caricamento riuscito (il chiamante decide dove andare) */
Saves.open = function (kind, mode, o) {
  if (!A) return; build(); o = o || {};
  ui = { kind, mode: mode === 'save' ? 'save' : 'load', onDone: o.onDone || null, onClose: o.onClose || null, flash: 0 };
  $('slots').classList.remove('hidden'); $('slots').classList.toggle('is-setup', kind === 'setup');
  $('slMode').classList.toggle('hidden', kind !== 'career');
  msg(''); render();
};
function closeSlots() { if (!ui) return; const f = ui.onClose; ui = null; $('slots').classList.add('hidden'); if (f) f(); }
Saves.close = closeSlots;
Saves.isOpen = () => !!ui;

function cardHTML(i, j) {
  const num = '<span class="sl-no">' + (ui.kind === 'career' ? 'SLOT ' : 'SETUP ') + i + '</span>';
  if (!j) return '<button type="button" class="sl-card empty" data-i="' + i + '">' + num + '<b class="sl-empty">EMPTY SLOT</b><small>' + (ui.mode === 'save' ? 'Tap to save here' : 'Nothing saved') + '</small></button>';
  if (ui.kind === 'career') {
    const m = j.meta, col = m.color || '#888';
    const prog = m.team ? 'Season ' + m.season + ' · Round ' + m.done + '/' + m.total : 'New career · no team yet';
    const sub = m.team ? m.pts + ' pts' + (m.rank ? ' · P' + m.rank : '') : 'Season ' + m.season;
    return '<button type="button" class="sl-card' + (ui.flash === i ? ' flash' : '') + '" data-i="' + i + '" style="--tc:' + esc(col) + '">' + num +
      '<b class="sl-name"><i></i>' + esc(m.short || m.team || 'No team yet') + (m.num != null ? ' <em>#' + esc(m.num) + '</em>' : '') + '</b>' +
      '<span class="sl-l2">' + esc(prog) + '</span><span class="sl-l3">' + esc(sub) + '</span><small>' + esc(fmtDate(j.savedAt)) + '</small></button>';
  }
  return '<button type="button" class="sl-card' + (ui.flash === i ? ' flash' : '') + '" data-i="' + i + '" style="--tc:' + esc(j.color || '#888') + '">' + num +
    '<b class="sl-name"><i></i>' + esc(j.name) + '</b><span class="sl-l2">' + esc(j.team || '') + (j.num != null ? ' · #' + esc(j.num) : '') + '</span>' +
    '<span class="sl-l3">' + esc(j.track || '') + '</span><small>' + esc(fmtDate(j.savedAt)) + '</small></button>';
}
function render() {
  if (!ui) return;
  const career = ui.kind === 'career', list = career ? Saves.career.list() : Saves.setups.list();
  $('slTitle').textContent = career ? (ui.mode === 'save' ? 'SAVE GAME' : 'LOAD GAME') : (ui.mode === 'save' ? 'SAVE SETUP' : 'LOAD SETUP');
  document.querySelectorAll('#slMode button').forEach(b => { const on = b.dataset.m === ui.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('slGrid').innerHTML = list.map((j, k) => cardHTML(k + 1, j)).join('');
  $('slGrid').className = 'sl-grid' + (career ? ' n10' : ' n5');
  if (!$('slMsg').textContent) msg(career ? (ui.mode === 'save' ? 'Choose the slot where you want to save your current game.' : 'Choose a saved game to load.')
    : (ui.mode === 'save' ? 'Choose the slot where you want to save this setup.' : 'Choose a saved setup to load. It replaces the values in the BOX.'));
}

function pick(i) {
  if (!ui) return;
  const career = ui.kind === 'career', j = career ? Saves.career.read(i) : Saves.setups.read(i);
  if (ui.mode === 'load') {
    if (!j) { msg('Slot ' + i + ' is empty.', 'warn'); A.tick && A.tick(); return; }
    if (career) {
      const go = () => {
        if (!Saves.career.load(i)) { msg('This save could not be loaded.', 'bad'); return; }
        const f = ui.onDone; A.toast('Game loaded from slot ' + i); closeSlots(); if (f) f(j);
      };
      if (Saves.career.dirty()) A.confirm('LOAD THIS GAME?', 'Your current game has progress that is not saved in any slot. Loading slot ' + i + ' will replace it. Your other save slots are not touched.', 'YES – LOAD', 'NO – CANCEL', go);
      else go();
    } else {
      const r = Saves.setups.load(i);
      if (!r) { msg('This setup could not be loaded.', 'bad'); return; }
      const f = ui.onDone; A.toast('Setup "' + j.name + '" loaded' + (r.clamped ? ' (some values adjusted to this circuit)' : '')); closeSlots(); if (f) f(j);
    }
    return;
  }
  // salvataggio: slot vuoto = subito; slot occupato = avviso obbligatorio, "NO" non tocca nulla
  const doSave = () => {
    if (career) {
      if (!Saves.career.save(i)) { msg('Could not save: the device storage is full or blocked.', 'bad'); return; }
      const s = Saves.career.read(i), m = s.meta;
      ui.flash = i; msg('✓ Saved in slot ' + i + ' — ' + (m.team || 'new career') + ' · ' + (m.team ? 'Season ' + m.season + ', round ' + m.done + '/' + m.total : 'no team yet') + ' · ' + fmtDate(s.savedAt), 'ok');
      A.toast('Game saved in slot ' + i); render();
    } else askName(i, j ? j.name : '', nm => {
      if (!Saves.setups.save(i, nm, A.setup.get())) { msg('Could not save: the device storage is full or blocked.', 'bad'); return; }
      ui.flash = i; const s = Saves.setups.read(i); msg('✓ Setup "' + s.name + '" saved in slot ' + i + ' — ' + fmtDate(s.savedAt), 'ok');
      A.toast('Setup saved in slot ' + i); render();
    });
  };
  if (!j) { doSave(); return; }
  if (career) A.confirm('WARNING: OVERWRITE EXISTING SAVE', 'If you save your current game in this slot, the previous saved game will be permanently deleted and replaced with your new save.\n\nAre you sure you want to continue?', 'YES – OVERWRITE SAVE', 'NO – CANCEL', doSave, true);
  else A.confirm('WARNING: OVERWRITE EXISTING SETUP', 'If you save in this slot, the setup "' + j.name + '" will be permanently deleted and replaced with the current configuration.\n\nAre you sure you want to continue?', 'YES – OVERWRITE SETUP', 'NO – CANCEL', doSave, true);
}

/* nome del setup: finestra con campo di testo; il nome è obbligatorio per salvare (vuoto = nome predefinito del solo numero di slot) */
let nameCb = null;
function askName(i, prev, cb) {
  nameCb = cb; $('nmTitle').textContent = 'Name your setup'; $('nmText').textContent = 'Slot ' + i + ' · up to ' + NAME_MAX + ' characters.';
  const inp = $('nmInput'); inp.value = prev || ''; inp.placeholder = 'Setup ' + i; $('nmErr').textContent = '';
  $('nmpick').classList.remove('hidden'); setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) {} }, 60);
}
function nameDone(ok) {
  const cb = nameCb; if (!cb) return;
  if (!ok) { nameCb = null; $('nmpick').classList.add('hidden'); return; }
  const n = cleanName($('nmInput').value);
  nameCb = null; $('nmpick').classList.add('hidden'); cb(n);
}

Saves.init = api => { A = api; build(); };
})();
