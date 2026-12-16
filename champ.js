/* =====================================================================
   champ.js — campionato piloti e costruttori di Apex Rush
   ---------------------------------------------------------------------
   Ogni gara conclusa (o interrotta dal ritiro del giocatore) è un ROUND della stagione: i punti si assegnano secondo la tabella
   del Gran Premio (25-18-15-12-10-8-6-4-2-1, nessun punto per il giro veloce) oppure della gara breve da 5 giri (8-7-6-5-4-3-2-1,
   come la Sprint). Se la gara termina prima della distanza (il giocatore si ritira) valgono le tabelle ridotte del regolamento:
   leader oltre il 75% → punti pieni; 50-75% → 19-14-12-9-8-6-5-3-2-1; 25-50% → 13-9-8-6-5-3-2-1; sotto il 25% → 6-4-3-2-1;
   meno di 2 giri → round non valido. Per la Sprint si applicano gli stessi scaglioni come frazione della tabella (×0,75 / ×0,5 / ×0,25).
   I risultati restano salvati nel browser (chiave apex.champ) fra una gara e l'altra; «Nuova stagione» azzera la classifica.
   Piloti: ogni scuderia ha una sola vettura in griglia, quindi il pilota IA è identificato dal numero e dalla scuderia; il giocatore
   è «TU» e conserva i suoi punti anche se cambia vettura, mentre i punti COSTRUTTORI restano alla scuderia di cui guida la macchina.
   Spareggio come in F1: più vittorie, poi più secondi posti, e così via.
   ===================================================================== */
(function () {
'use strict';
const KEY = 'champ';
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem('apex.' + k); localStorage.setItem('apex.' + k, v); } catch (e) {} return null; };
const TEAMS = () => window.APEX_TEAMS || [];
const TRACKS = () => window.APEX_TRACKS || [];

const CFG = {
  gp: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1],
  sprint: [8, 7, 6, 5, 4, 3, 2, 1],
  // gara non conclusa: frazione di distanza del leader → tabella GP ridotta e moltiplicatore per la Sprint
  part: [{ f: 0.75, gp: null, m: 1 }, { f: 0.5, gp: [19, 14, 12, 9, 8, 6, 5, 3, 2, 1], m: 0.75 }, { f: 0.25, gp: [13, 9, 8, 6, 5, 3, 2, 1], m: 0.5 }, { f: 0, gp: [6, 4, 3, 2, 1], m: 0.25 }],
  minLaps: 2,
  maxRounds: 200
};

const blank = () => ({ v: 1, season: 1, rounds: [], seen: '', team: null, num: null });
let D = blank();

const Champ = window.Champ = {
  cfg: CFG,
  get data() { return D; },
  load() {
    try { const j = JSON.parse(store(KEY) || 'null'); if (j && j.v === 1 && Array.isArray(j.rounds)) { D = j; if (!('team' in D)) D.team = null; if (!('num' in D)) D.num = null; } else D = blank(); } catch (e) { D = blank(); }
    return D;
  },
  save() { store(KEY, JSON.stringify(D)); },
  reset() { const s = D.season + 1; D = blank(); D.season = s; this.save(); },        // nuova stagione: si sceglie di nuovo la scuderia
  wipe() { D = blank(); this.save(); },
  // carica una stagione salvata in uno slot carriera (oggetto come D); restituisce false se non è valido
  restore(o) {
    if (!o || o.v !== 1 || !Array.isArray(o.rounds)) return false;
    D = JSON.parse(JSON.stringify(o)); if (!('team' in D)) D.team = null; if (!('num' in D)) D.num = null; if (!D.season) D.season = 1;
    this.save(); return true;
  },

  /* Stagione: il calendario è l'elenco dei circuiti in programma (quelli non cancellati), nell'ordine dei round. La scuderia si sceglie
     all'inizio della stagione e resta quella fino al titolo: non cambia in Prova libera e non si compra. */
  cal() { return TRACKS().filter(t => !t.cancelled).map(t => t.id); },
  setTeam(key) { if (TEAMS().some(t => t.key === key)) { D.team = key; this.save(); return true; } return false; },
  setNum(n) { D.num = n && Number.isInteger(n.p) && Number.isInteger(n.m) ? { p: n.p, m: n.m } : null; this.save(); },   // numeri della stagione: p = il tuo, m = compagno di squadra
  teamIdx() { const i = TEAMS().findIndex(t => t.key === D.team); return i; },                // -1 = scuderia non ancora scelta
  hasSeason() { return this.teamIdx() >= 0; },
  done() { const ids = new Set(D.rounds.map(r => r.id)); return this.cal().filter(id => ids.has(id)); },
  next() { const ids = new Set(D.rounds.map(r => r.id)); const n = this.cal().find(id => !ids.has(id)); return n == null ? null : n; },
  complete() { return this.hasSeason() && this.next() == null; },
  round() { return this.done().length + 1; },
  // round già disputato su quel circuito: { n, p (posizione del giocatore), pts, dnf }
  resultAt(id) {
    const r = D.rounds.find(x => x.id === id); if (!r) return null;
    const me = r.res.find(x => x.y); return { n: r.n, p: me ? me.p : 0, pts: me ? me.pts : 0, dnf: me ? !!me.dnf : false };
  },

  // tabella punti per tipo di gara ('gp' | 'sprint') e distanza percorsa dal leader (0..1)
  table(kind, frac) {
    const p = CFG.part.find(x => frac >= x.f) || CFG.part[CFG.part.length - 1];
    if (kind === 'sprint') return CFG.sprint.map(v => Math.floor(v * p.m));
    return p.gp || CFG.gp;
  },

  /* info = { uid, id, kind, laps, done (giri del leader), diff, grid:[team…], order:[{ t, you, retired }…] in ordine di classifica, pole, me (scuderia del giocatore) }
     Restituisce { round, mine, rank, rankBefore } oppure null (round non valido / già registrato) */
  record(info) {
    if (!info || !info.order || !info.order.length) return null;
    if (info.uid && D.seen === info.uid) return null;
    if (this.complete()) return null;                                  // stagione conclusa: nessun round in più
    if (info.done < CFG.minLaps && info.done < info.laps) return null;
    const frac = Math.min(1, info.done / Math.max(1, info.laps)), tbl = this.table(info.kind, frac);
    const before = this.standings(info.me);
    const res = info.order.map((o, k) => ({ t: o.t, y: o.you ? 1 : 0, p: k + 1, dnf: o.retired ? 1 : 0, pts: !o.retired && k < tbl.length ? tbl[k] : 0, g: info.grid ? info.grid.indexOf(o.t) + 1 : 0 }));
    const tr = TRACKS().find(t => t.id === info.id);
    const round = { n: D.rounds.length + 1, id: info.id, tn: tr ? tr.gp : String(info.id), kind: info.kind, laps: info.laps, done: Math.round(info.done * 10) / 10, f: frac, tbl: frac >= 0.75 ? 'full' : frac >= 0.5 ? '3/4' : frac >= 0.25 ? '1/2' : '1/4', diff: info.diff, pole: info.pole != null ? info.pole : null, res };
    D.rounds.push(round); if (D.rounds.length > CFG.maxRounds) D.rounds.shift();
    D.seen = info.uid || ''; this.save();
    const after = this.standings(info.me);
    const me = res.find(r => r.y);
    const rk = (S) => { const i = S.drivers.findIndex(d => d.you); return i < 0 ? 0 : i + 1; };
    return { round, mine: me || null, rank: rk(after), rankBefore: before.rounds ? rk(before) : 0, pts: me ? me.pts : 0, total: (after.drivers.find(d => d.you) || {}).pts || 0 };
  },

  // classifiche: piloti e costruttori con punti, vittorie, podi, gare, ritiri; spareggio per miglior piazzamento.
  // pt = scuderia attuale del giocatore (il suo pilota IA non corre: compare solo se ha già gareggiato)
  standings(pt) {
    const dr = new Map(), tm = new Map(), T = TEAMS();
    const mk = (key, extra) => Object.assign({ key, pts: 0, w: 0, p: 0, r: 0, dnf: 0, poles: 0, pc: new Array(T.length * 2 + 2).fill(0), per: [] }, extra);
    D.rounds.forEach((rd, ri) => {
      for (const x of rd.res) {
        const nT = T.length, bt = x.t % nT, dk = x.y ? 'you' : 'a' + x.t, tk = 't' + bt;
        if (!dr.has(dk)) dr.set(dk, mk(dk, { you: !!x.y })); if (!tm.has(tk)) tm.set(tk, mk(tk, {}));
        const d = dr.get(dk), t = tm.get(tk);
        d.t = x.t; t.t = bt;
        for (const e of [d, t]) { e.pts += x.pts; e.r++; if (x.p === 1 && !x.dnf) e.w++; if (x.p <= 3 && !x.dnf) e.p++; if (x.dnf) e.dnf++; if (!x.dnf) e.pc[x.p]++; if (rd.pole === x.t) e.poles++; }
        d.per[ri] = x;
      }
    });
    T.forEach((tt, i) => { if (!tm.has('t' + i)) tm.set('t' + i, mk('t' + i, { t: i })); });
    for (let e = 0; e < T.length * 2; e++) if (!dr.has('a' + e) && e !== pt) dr.set('a' + e, mk('a' + e, { t: e }));          // 22 vetture: le prime 11 sono le vetture del menu, le altre 11 i compagni di squadra
    if (!dr.has('you')) dr.set('you', mk('you', { you: true, t: pt != null ? pt : -1 }));
    const cmpPc = (a, b) => { for (let k = 2; k < a.pc.length; k++) if (a.pc[k] !== b.pc[k]) return b.pc[k] - a.pc[k]; return 0; };
    const cmp = (a, b) => b.pts - a.pts || b.w - a.w || cmpPc(a, b) || (a.you ? -1 : b.you ? 1 : a.t - b.t);
    return { drivers: [...dr.values()].sort(cmp), teams: [...tm.values()].sort(cmp), rounds: D.rounds.length };
  },
  // nome mostrato: pilota IA = #numero e scuderia breve; giocatore = TU
  label(d, lang) {
    const T = TEAMS();
    if (d.you) return lang === 'en' ? 'YOU' : 'TU';
    const t = T[d.t % T.length]; return t ? t.short : '?';
  }
};
Champ.load();
})();
