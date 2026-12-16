/* =====================================================================
   custom.js — scheda CUSTOM del menu: personalizza PILOTA, TUTA, CASCO e AUTO (tutto a cubetti, vedi vox.js / chargen.js / cargen.js).

   Dati: ST = look attivo (salvato nella carriera e in localStorage 'apex.cu.cur'), D = bozza su cui si lavora (Salva → ST = D, Annulla → D = ST).
     look = { v, on, pilot{gender,skin,skinAdj,face{preset,w,h,eye,sp,tilt,nw,nl,lip,brow,chin},eye,hair{style,tex,color},beard{style,color}},
              suit{tpl,cols[4],zc{part:hex},finish,paint{m,f}}, helmet{tpl,cols[3],zc,finish,visor{type,tint,refl},paint},
              car{ teamKey: {tpl,tc[3],tscope,segs{segId:{c,f}},paint,out{vox,n,spr}} } }
   'paint' = PNG dell'atlante (pittura a mano, alfa 0 = non dipinto). 'out' = dati pronti per giostra e gara: vox = PNG con un pixel RGBA per cubetto di superficie (ordine di CarGen.build()), n = numero cubetti, spr = sprite 221x84 della gara. Look v:2 (migrate() scarta i design v:1).
   Libreria di slot: localStorage 'apex.cu.lib' = { pilot:[], suit:[], helmet:[], car:[], full:[] }  (ognuno {id,name,t,data}).
   Il pilota si vede solo nella Home (con il casco ai piedi); l'auto personalizzata va in giostra e in gara (sprite della scuderia, entrambe le monoposto).
   ===================================================================== */
(function () {
'use strict';
const V = window.Vox, CG = window.CharGen, CA = window.CarGen, $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, clone = o => JSON.parse(JSON.stringify(o));
const KEY = 'apex.cu.cur', LIBK = 'apex.cu.lib';
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } } };
let O = { teams: [], teamIdx: () => 0, toast: () => {}, confirm: null, reload: () => {} };

/* ------------------------------ dati ------------------------------ */
const defSuit = () => ({ tpl: 'classic', cols: ['#d6241f', '#ffffff', '#1b1d22', '#2b2f36'], zc: {}, finish: 'satin', paint: { m: '', f: '' } });
const defHelmet = () => ({ tpl: 'center', cols: ['#d6241f', '#ffffff', '#1b1d22'], zc: {}, finish: 'gloss', visor: { type: 'smoke', tint: '#1c232b', refl: 1 }, paint: '' });
const defLook = () => ({ v: 2, on: false, pilot: CG.defPilot(), suit: defSuit(), helmet: defHelmet(), car: {} });
function norm(d) {
  const b = defLook(); if (!d || typeof d !== 'object') return b;
  const m = (a, c) => { for (const k in c) { if (c[k] && typeof c[k] === 'object' && !Array.isArray(c[k])) a[k] = m(a[k] && typeof a[k] === 'object' ? a[k] : {}, c[k]); else if (a[k] === undefined) a[k] = c[k]; } return a; };
  return m(d, b);
}
// v1 → v2: l'auto e il casco sono stati rifatti (nuovo modello): le vecchie livree dell'auto e la pittura del casco non combaciano più e vengono scartate
const migrate = d => { if (d && typeof d === 'object' && d.v === 1) { d.car = {}; if (d.helmet) { d.helmet.paint = ''; d.helmet.zc = {}; } d.v = 2; } return d; };
const loadLook = () => { try { return norm(migrate(JSON.parse(ls.get(KEY)))); } catch (e) { return defLook(); } };
let ST = loadLook(), D = clone(ST), changed = false;
const libLoad = () => { try { const l = JSON.parse(ls.get(LIBK)) || {}; ['pilot', 'suit', 'helmet', 'car', 'full'].forEach(k => { if (!Array.isArray(l[k])) l[k] = []; }); return l; } catch (e) { return { pilot: [], suit: [], helmet: [], car: [], full: [] }; } };
const libSave = l => ls.set(LIBK, JSON.stringify(l));
const getP = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
const setP = (o, p, v) => { const a = p.split('.'); let c = o; for (let i = 0; i < a.length - 1; i++) { if (c[a[i]] == null) c[a[i]] = {}; c = c[a[i]]; } c[a[a.length - 1]] = v; };

/* ------------------------------ pittura: array ⇄ PNG ------------------------------ */
function arrToURL(arr, W, H) {
  if (!arr) return ''; let any = false; for (let i = 3; i < arr.length; i += 4) if (arr[i]) { any = true; break; } if (!any) return '';
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H); im.data.set(arr); g.putImageData(im, 0, 0); return c.toDataURL('image/png');
}
function urlToArr(url) {
  return new Promise(res => {
    if (!url) { res(null); return; }
    const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); res({ a: new Uint8ClampedArray(g.getImageData(0, 0, c.width, c.height).data), W: c.width, H: c.height }); }; im.onerror = () => res(null); im.src = url;
  });
}
async function loadPaints(look) {
  const ps = { suit: { m: null, f: null }, helmet: null, car: {} };
  ps.suit.m = await urlToArr(look.suit.paint.m); ps.suit.f = await urlToArr(look.suit.paint.f); ps.helmet = await urlToArr(look.helmet.paint);
  for (const k in look.car) ps.car[k] = await urlToArr(look.car[k].paint);
  return ps;
}
const takePaint = (st, at) => (st && st.W === at.W && st.H === at.H) ? st.a : at.paint;     // pittura salvata, se le misure coincidono con l'atlante

/* ------------------------------ modelli ------------------------------ */
const TMP = [0, 0, 0];
function suitAtlas(s) { const cfg = CG.suitAtlasCfg(s); cfg.axis = { 2: 'u', 3: 'u', 4: 'u', 5: 'u' }; return new V.Atlas(s, cfg); }
function suitBase(at, s, suit) {
  for (let i = 0; i < s.n; i++) {
    const p = s.P[i]; if (!CG.isSuit(p)) continue;
    CG.suitBase(suit.tpl, suit.cols, p, s.X[i], s.Y[i], s.Z[i], TMP); if (suit.zc && suit.zc[p]) { const c = V.hex2rgb(suit.zc[p]); TMP[0] = c[0]; TMP[1] = c[1]; TMP[2] = c[2]; }
    at.setBaseVox(i, TMP[0], TMP[1], TMP[2]);
  }
}
function mkPilot(look, ps, env) {
  const r = CG.buildPilot(look.pilot), s = r.s, at = suitAtlas(s), gk = look.pilot.gender === 'f' ? 'f' : 'm';
  at.paint = takePaint(ps.suit[gk], at); ps.suit[gk] = { a: at.paint, W: at.W, H: at.H };
  suitBase(at, s, look.suit);
  const mesh = new V.Mesh(s, { size: 1, env, colorFn: (i, o) => { const p = s.P[i]; if (CG.isSuit(p)) at.rgb(i, o); else CG.partRGB(p, look.pilot, o); }, finishFn: i => CG.isSuit(s.P[i]) ? look.suit.finish : 'skin' });
  return { r, s, at, mesh, look };
}
let HM = null;
function helmAtlas(s) { const cfg = CG.helmetAtlasCfg(s); cfg.axis = { 2: 'u', 3: 'u', 4: 'u', 5: 'u' }; return new V.Atlas(s, cfg); }
function helmBase(at, s, h) {
  for (let i = 0; i < s.n; i++) {
    const p = s.P[i]; if (at.pix[i] < 0) continue;
    CG.helmetBase(h.tpl, h.cols, p, s.X[i], s.Y[i], s.Z[i], TMP); if (h.zc && h.zc[p]) { const c = V.hex2rgb(h.zc[p]); TMP[0] = c[0]; TMP[1] = c[1]; TMP[2] = c[2]; }
    at.setBaseVox(i, TMP[0], TMP[1], TMP[2]);
  }
}
function mkVisor(mesh, vz, env) {
  // la visiera è una superficie liscia che segue il profilo del guscio e copre l'apertura (settore frontale ±70° tra due altezze), appena fuori dai cubetti
  const G = CG.HGRID, PT = CG.PORT, NA = 44, NR = 8, pos = [], uvs = [], cols = [], idx = [];
  const reach = (th, z) => { let lo = 0, hi = 40; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (CG.helmetOuter(G.HCX + m * Math.sin(th), PT.cy + m * Math.cos(th), z)) lo = m; else hi = m; } return lo; };
  const thM = PT.th + 0.04;
  for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
    const u = i / NA * 2 - 1, th = u * thM, [lo, hi] = CG.portZ(th), z = hi + 0.5 - (hi - lo + 1) * j / NR, r = reach(th, z) + 0.75, x = G.HCX + r * Math.sin(th), y = PT.cy + r * Math.cos(th);
    const w = mesh.toWorld(x, y, z); pos.push(w.x, w.y, w.z); uvs.push((u + 1) / 2, j / NR);
    const hh = (((u * 150 + (1 - 2 * j / NR) * 110 + 210) % 360) + 360) % 360, c = V.hsv2rgb(hh, 0.45, 0.95); cols.push(c[0] / 255, c[1] / 255, c[2] / 255);
  }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const T = vz.type, tint = new THREE.Color(vz.tint || '#1c232b'), refl = clamp(vz.refl == null ? 1 : vz.refl, 0, 2.5);
  const o = { side: THREE.DoubleSide, transparent: true, depthWrite: false, roughness: 0.06, metalness: 0, envMap: env || null, envMapIntensity: refl, clearcoat: 1, clearcoatRoughness: 0.05, color: 0xffffff, opacity: 0.8 };
  const M = { silver: ['#d3d7dd', 1, 0.97], gold: ['#d9b24c', 1, 0.97], blue: ['#4375e4', 1, 0.96], red: ['#dc3a42', 1, 0.96] };
  if (T === 'clear') { o.color = tint.clone().lerp(new THREE.Color(0xffffff), 0.8).getHex(); o.opacity = 0.2; }
  else if (T === 'smoke') { o.color = tint.getHex(); o.opacity = 0.84; }
  else if (M[T]) { o.color = new THREE.Color(M[T][0]).getHex(); o.metalness = 1; o.roughness = 0.04; o.opacity = M[T][2]; }
  else if (T === 'iri') { o.vertexColors = true; o.metalness = 1; o.roughness = 0.05; o.opacity = 0.95; }
  else if (T === 'grad') { o.color = tint.getHex(); o.opacity = 0.9; const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, '#bbb'); gr.addColorStop(1, '#222'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64); const tx = new THREE.CanvasTexture(c); o.alphaMap = tx; }
  const mat = new THREE.MeshPhysicalMaterial(o), m = new THREE.Mesh(geo, mat); m.renderOrder = 5; m.frustumCulled = false; return m;
}
function mkHelmet(look, ps, env) {
  HM = HM || CG.buildHelmet(); const s = HM.s, at = helmAtlas(s);
  at.paint = takePaint(ps.helmet, at); ps.helmet = { a: at.paint, W: at.W, H: at.H };
  helmBase(at, s, look.helmet);
  const mesh = new V.Mesh(s, { size: 1, env, colorFn: (i, o) => { if (at.pix[i] < 0) { o[0] = 16; o[1] = 16; o[2] = 20; } else at.rgb(i, o); }, finishFn: i => at.pix[i] < 0 ? 'matte' : look.helmet.finish });
  const visor = mkVisor(mesh, look.helmet.visor, env); mesh.group.add(visor); mesh.visor = visor;
  return { s, at, mesh, look };
}

/* ------------------------------ auto ------------------------------ */
const CARM = {};                                                      // modello condiviso (uguale per tutte le scuderie) + indice cubetti per pannello
async function carModel() {
  if (CARM.m) return CARM.m;
  const m = CA.build(); if (!m) return null;
  const s = m.s, segVox = {}; for (let i = 0; i < s.n; i++) (segVox[s.P[i]] = segVox[s.P[i]] || []).push(i);
  return CARM.m = { m, segVox, hzc: m.hzc };
}
function carAtlas(s) { const cfg = CA.atlasCfg(s); cfg.axis = { 4: 'v', 5: 'v', 2: 'u', 3: 'u' }; return new V.Atlas(s, cfg); }
const helmetRGB = look => V.hex2rgb((look && look.helmet && ((look.helmet.zc && look.helmet.zc[40]) || look.helmet.cols[0])) || '#d6241f');
function carBase(at, cm, d, hc) {
  const col = CA.colors(cm.m, d, hc);
  for (let i = 0; i < cm.m.s.n; i++) at.setBaseVox(i, col[i * 3], col[i * 3 + 1], col[i * 3 + 2]);
}
const carFin = (d, seg) => CA.finOf(d, seg);
function mkCar(cm, key, ps, env) {
  const s = cm.m.s, at = carAtlas(s); at.paint = takePaint(ps, at); const st = { a: at.paint, W: at.W, H: at.H }, gd = () => D.car[key] || CA.teamDesign(teamOf(key));
  carBase(at, cm, gd(), helmetRGB(D));
  const mesh = new V.Mesh(s, { size: 1, env, colorFn: (i, o) => { at.rgb(i, o); }, finishFn: i => carFin(gd(), s.P[i]) });
  return { cm, s, at, mesh, st, key };
}
// immagini per giostra e gara a partire da base + pittura (+ finitura): colori di ogni cubetto di superficie (la giostra ricostruisce l'auto da qui) e sprite della gara
function carOut(cm, d, ps, look) {
  const s = cm.m.s, at = carAtlas(s); at.paint = takePaint(ps, at); carBase(at, cm, d, helmetRGB(look));
  const colorOf = (i, o) => { at.rgb(i, o); const q = V.finishRGB(carFin(d, s.P[i]), o, s.X[i], s.Y[i], s.Z[i]); o[0] = q[0]; o[1] = q[1]; o[2] = q[2]; };
  const vx = CA.renderVox(cm.m, colorOf), spr = CA.renderSprite(cm.m, colorOf);
  const cv = (data, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h); im.data.set(data); g.putImageData(im, 0, 0); return c.toDataURL('image/png'); };
  return { vox: cv(vx.data, vx.w, vx.h), n: s.n, spr: spr.toDataURL('image/png') };
}

/* ------------------------------ applicazione nel gioco (giostra + gara) ------------------------------ */
const imgOf = url => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
const dataOf = async (url, w, h) => { const im = await imgOf(url); if (!im) return null; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return new Uint8ClampedArray(g.getImageData(0, 0, w, h).data); };
async function applyTeams() {
  for (const t of O.teams) {
    const d = ST.car[t.key];
    if (d && d.out && d.out.vox) { const vi = await imgOf(d.out.vox); t.cVox = vi ? { n: d.out.n, data: await dataOf(d.out.vox, vi.width, vi.height) } : null; t.cImg = await imgOf(d.out.spr); if (!t.cVox) t.cImg = null; }
    else { t.cVox = t.cImg = null; }
    if (t.cVox || t._cWas) { t._cWas = !!t.cVox; O.reload(t); if (window.Home3D) Home3D.refresh(t); }
  }
}
// sprite della gara per la scuderia (game.js lo chiama quando carica le immagini dell'auto)
function spriteFor(t) { const d = ST.car[t.key]; return d && d.out && t.cImg && t.cImg.complete && t.cImg.naturalWidth ? t.cImg : null; }

/* ------------------------------ pilota nella Home ------------------------------ */
const HP = { vw: null, busy: 0, on: false };
async function homePilot() {
  const cv = $('homePilot'), img = $('driverImg'); if (!cv) return;
  if (!ST.on || !window.THREE) { cv.classList.add('hidden'); if (img) img.style.display = ''; if (HP.vw) HP.vw.stop(); HP.on = false; return; }
  const my = ++HP.busy;
  const ps = await loadPaints(ST); if (my !== HP.busy) return;
  if (!HP.vw) { HP.vw = new V.Viewer(cv, {}); HP.vw.auto = true; HP.vw.autoSpeed = 0.55; }
  const vw = HP.vw; if (!vw.ok) return;
  const pl = mkPilot(ST, ps, vw.env), hl = mkHelmet(ST, ps, vw.env);
  const hs = 0.5; hl.mesh.group.scale.setScalar(hs); hl.mesh.group.position.set(-17, -(pl.s.box.z1 - pl.s.box.z0) / 2 + (hl.s.box.z1 - hl.s.box.z0) / 2 * hs + 0.4, 12); hl.mesh.group.rotation.y = 0.35;
  const grp = new THREE.Group(); grp.add(pl.mesh.group); grp.add(hl.mesh.group);
  const H = pl.s.box.z1 - pl.s.box.z0; vw.set([grp], null); vw.frameTo({ cx: 0, cy: 0, cz: 0, r: H * 0.52, floorY: -H / 2, yaw: 0.4, pitch: 0.08 }, true);
  cv.classList.remove('hidden'); if (img) img.style.display = 'none'; HP.on = true; vw.fit(); vw.start();
}
function homeShow(on) { if (HP.vw) { if (on && HP.on) { HP.vw.fit(); HP.vw.start(); } else HP.vw.stop(); } }

/* ------------------------------ editor: stato ------------------------------ */
let SEC = 'pilot', SUB = { pilot: 'body', suit: 'design', helmet: 'design', car: 'design' }, VW = null, PS = null, M = {}, NETV = false, shown = false, TEAM = null, busyBuild = 0, selSeg = 0, isolate = false, hoverSeg = 0, zoneSel = {};
const TL = { tool: 'orbit', size: 3, hard: 0.75, op: 1, color: '#e8212e', recent: [], sym: true, stamp: 'star', ssz: 12, text: '16', limit: true, tol: 40 };
const HIST = { pilot: { u: [], r: [] }, suit: { u: [], r: [] }, helmet: { u: [], r: [] }, car: { u: [], r: [] } };
const curTeam = () => O.teams[O.teamIdx()] || O.teams[0];
function curModel() { return SEC === 'helmet' ? M.helmet : SEC === 'car' ? M.car : M.pilot; }
const curAtlas = () => { const m = curModel(); return m ? m.at : null; };
const painting = () => SEC !== 'pilot' && TL.tool !== 'orbit';

function pushH(sec) {
  sec = sec || SEC; const h = HIST[sec], m = sec === 'helmet' ? M.helmet : sec === 'car' ? M.car : sec === 'suit' ? M.pilot : null;
  h.u.push({ j: JSON.stringify(sec === 'pilot' ? D.pilot : sec === 'car' ? D.car[TEAM.key] || null : D[sec]), p: m && m.at ? m.at.paint.slice() : null, g: D.pilot.gender }); if (h.u.length > 60) h.u.shift(); h.r = []; syncUndo();
}
function applyH(sec, e) {
  const v = JSON.parse(e.j); if (sec === 'pilot') D.pilot = v; else if (sec === 'car') { if (v) D.car[TEAM.key] = v; else delete D.car[TEAM.key]; } else D[sec] = v;
}
function stepH(dir) {
  const sec = SEC, h = HIST[sec], from = dir < 0 ? h.u : h.r, to = dir < 0 ? h.r : h.u; if (!from.length) return;
  const m = sec === 'helmet' ? M.helmet : sec === 'car' ? M.car : sec === 'suit' ? M.pilot : null;
  to.push({ j: JSON.stringify(sec === 'pilot' ? D.pilot : sec === 'car' ? D.car[TEAM.key] || null : D[sec]), p: m && m.at ? m.at.paint.slice() : null, g: D.pilot.gender });
  const e = from.pop(); applyH(sec, e); changed = true;
  rebuild(sec === 'suit' || sec === 'pilot' ? 'pilot' : sec, () => { const mm = sec === 'helmet' ? M.helmet : sec === 'car' ? M.car : sec === 'suit' ? M.pilot : null; if (mm && mm.at && e.p && e.p.length === mm.at.paint.length && (sec !== 'suit' || e.g === D.pilot.gender)) { mm.at.paint.set(e.p); mm.mesh.recolor(); } refreshAll(); });
  syncUndo();
}
function syncUndo() { const h = HIST[SEC], u = $('cuUndo'), r = $('cuRedo'); if (u) u.disabled = !h.u.length; if (r) r.disabled = !h.r.length; }

/* ------------------------------ viewer e scena ------------------------------ */
function ensureViewer() {
  if (VW) return VW; const cv = $('cuCanvas');
  VW = new V.Viewer(cv, { onTool: onTool, onTap: onTap, onHover: onHover, always: false });
  if (!VW.ok) { $('cuNoGL').classList.remove('hidden'); }
  return VW;
}
let symPlane = null;
function frameFor() {
  const m = curModel(); if (!m) return null;
  if (SEC === 'helmet') return { cx: 0, cy: 0, cz: 0, r: 30, floorY: -(m.s.box.z1 - m.s.box.z0) / 2 - 0.5, yaw: 0.45, pitch: 0.12 };
  if (SEC === 'car') return { cx: 0, cy: 0, cz: 0, r: Math.round(58 * CA.dims().D / 133), floorY: -(m.s.box.z1 - m.s.box.z0) / 2 - 0.5, yaw: 0.9, pitch: 0.32 };
  const H = m.s.box.z1 - m.s.box.z0, headFocus = SEC === 'pilot' && ['face', 'hair', 'beard', 'eyes'].includes(SUB.pilot);
  if (headFocus) return { cx: 0, cy: 92 - (m.s.box.z0 + H / 2) + 1, cz: 0, r: 15.5, floorY: -H / 2, yaw: 0.2, pitch: 0.05 };
  return { cx: 0, cy: 0, cz: 0, r: H * 0.52, floorY: -H / 2, yaw: 0.45, pitch: 0.1 };
}
function showScene(keepCam) {
  const vw = ensureViewer(); if (!vw.ok) return; const m = curModel(); if (!m) return;
  const objs = [m.mesh.group];
  if (SEC === 'car' && M.car) { /* il piano di simmetria è nel gruppo */ }
  vw.set(objs, null); updateSymPlane();
  const f = frameFor(); if (f) { if (keepCam && vw.home) vw.home = f; else vw.frameTo(f, false); }
  vw.modePaint = painting() && !NETV; vw.touch();
}
function updateSymPlane() {
  if (!VW || !VW.ok) return;
  if (!symPlane) { symPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x45dcff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); symPlane.rotation.y = Math.PI / 2; symPlane.renderOrder = 8; }
  const m = curModel(), on = !!(m && painting() && TL.sym && !NETV);
  if (symPlane.parent) symPlane.parent.remove(symPlane);
  if (on) { const b = m.s.box, sc = Math.max(b.z1 - b.z0, b.y1 - b.y0) * 1.05; symPlane.scale.set(sc, sc, 1); symPlane.position.set(0, 0, 0); m.mesh.group.add(symPlane); }
}

let rbTimer = 0;
function rebuild(what, done, frame) {
  const my = ++busyBuild;
  const run = async () => {
    if (!shown) return; const vw = ensureViewer(); if (!vw.ok) return;
    if (what === 'pilot' || what === 'all') { const old = M.pilot; M.pilot = mkPilot(D, PS, vw.env); if (old) old.mesh.dispose(); M.pilot.mesh.size = 1; }
    if (what === 'helmet' || what === 'all') { const old = M.helmet; M.helmet = mkHelmet(D, PS, vw.env); if (old) old.mesh.dispose(); }
    if (what === 'car' || what === 'all') {
      const cm = await carModel(); if (my !== busyBuild) return;
      if (cm) { const old = M.car; M.car = mkCar(cm, TEAM.key, PS.car[TEAM.key], vw.env); PS.car[TEAM.key] = M.car.st; if (old) old.mesh.dispose(); buildSegPix(); }
    }
    if (my !== busyBuild) return; showScene(!frame && what !== 'all'); if (done) done(); refreshAll(); syncUndo();
  };
  cancelAnimationFrame(rbTimer); rbTimer = requestAnimationFrame(() => { run(); });
}
function refreshAll() { if (NETV) drawNet(); applyIsolation(); }

/* ------------------------------ segmentos de coche: aislar / resaltar ------------------------------ */
let segPix = null;
function buildSegPix() { const m = M.car; if (!m) return; const at = m.at; segPix = new Uint8Array(at.W * at.H); for (let p = 0; p < segPix.length; p++) { const i = at.head[p]; segPix[p] = i >= 0 ? m.s.P[i] : 0; } }
function carDesign() { return D.car[TEAM.key] || null; }
const teamOf = key => O.teams.find(t => t.key === key) || TEAM;
function ensureDesign() { return D.car[TEAM.key] || (D.car[TEAM.key] = CA.teamDesign(TEAM)); }
function applyIsolation() {
  const m = M.car; if (!m || SEC !== 'car') return;
  m.mesh.opt.colorFn = (i, o) => {
    m.at.rgb(i, o); const sg = m.s.P[i];
    if (isolate && selSeg && sg !== selSeg) { o[0] = o[0] * 0.18 + 38; o[1] = o[1] * 0.18 + 40; o[2] = o[2] * 0.18 + 46; }
    else if (hoverSeg && sg === hoverSeg && sg !== selSeg) { o[0] = Math.min(255, o[0] * 1.25 + 28); o[1] = Math.min(255, o[1] * 1.25 + 28); o[2] = Math.min(255, o[2] * 1.25 + 28); }
    else if (selSeg && sg === selSeg && !isolate) { o[0] = Math.min(255, o[0] * 1.1 + 16); o[1] = Math.min(255, o[1] * 1.1 + 16); o[2] = Math.min(255, o[2] * 1.1 + 16); }
  };
  m.mesh.recolor();
}
function focusSeg(id) {
  const m = M.car; if (!m || !VW) return; const l = m.cm.segVox[id]; if (!l) return; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; const s = m.s;
  for (const i of l) { x0 = Math.min(x0, s.X[i]); x1 = Math.max(x1, s.X[i]); y0 = Math.min(y0, s.Y[i]); y1 = Math.max(y1, s.Y[i]); z0 = Math.min(z0, s.Z[i]); z1 = Math.max(z1, s.Z[i]); }
  const w = m.mesh.toWorld((x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2, (z0 + z1 + 1) / 2), r = Math.max(10, Math.hypot(x1 - x0 + 1, y1 - y0 + 1, z1 - z0 + 1) * 0.62);
  VW.minD = Math.min(VW.minD || 99, r * 0.6); VW.goto({ tx: w.x, ty: w.y, tz: w.z, dist: VW.fitDist(r) }, 0.5);
}
function selectSeg(id, zoom) { selSeg = id || 0; if (id && zoom !== false) { isolate = true; focusSeg(id); } if (!id) { isolate = false; VW && VW.reset(); } applyIsolation(); renderPanel(); }

/* ------------------------------ pittura: interazione ------------------------------ */
const rgbOf = () => V.hex2rgb(TL.color);
let stroke = null, shapeStart = null, lastHit = null;
function paintMask() { if (SEC !== 'car' || !TL.limit || !selSeg || !segPix) return null; return p => segPix[p] === selSeg; }
function newStroke() { const at = curAtlas(); stroke = { start: at.paint.slice(), max: new Float32Array(at.W * at.H), touched: new Set() }; }
function applyList(list, rgb, a, erase) {
  const at = curAtlas(), P = at.paint, S = stroke.start, Mx = stroke.max, mask = paintMask(), out = [];
  const one = (p, w) => {
    if (p < 0 || (mask && !mask(p))) return; const des = w * a; if (des <= Mx[p]) return; Mx[p] = des; const o = p * 4, sa = S[o + 3] / 255;
    if (erase) { P[o] = S[o]; P[o + 1] = S[o + 1]; P[o + 2] = S[o + 2]; P[o + 3] = sa * (1 - des) * 255; }
    else if (sa <= 0) { P[o] = rgb[0]; P[o + 1] = rgb[1]; P[o + 2] = rgb[2]; P[o + 3] = des * 255; }
    else { const na = des + sa * (1 - des); P[o] = (rgb[0] * des + S[o] * sa * (1 - des)) / na; P[o + 1] = (rgb[1] * des + S[o + 1] * sa * (1 - des)) / na; P[o + 2] = (rgb[2] * des + S[o + 2] * sa * (1 - des)) / na; P[o + 3] = na * 255; }
    out.push(p);
  };
  for (let k = 0; k < list.length; k += 2) { const p = list[k], w = list[k + 1]; one(p, w); if (TL.sym && TL.tool !== 'text') { const m = at.mirrorPix(p); if (m >= 0 && m !== p) one(m, w); } }
  if (out.length) touch(out);
}
function touch(pix) {
  const at = curAtlas(), m = curModel(), vox = []; for (const p of pix) for (let i = at.head[p]; i >= 0; i = at.nxt[i]) vox.push(i);
  if (m && m.mesh) m.mesh.recolor(vox); if (NETV) drawNet(); changed = true; if (VW) VW.touch();
}
function discAt(i, r, hard) { const m = curModel(); const P = new V.Paint(m.at, m.s); return P.discVox(i, r, hard); }
function pickVox(e) { const m = curModel(); if (!m || !VW) return null; const ray = VW.rayAt(e.clientX, e.clientY); return m.mesh.pick(ray.origin, ray.dir); }
function stampPix(at, p, kind) {
  const f = at.faceAt(p), rc = at.faceRect[f]; if (!rc) return []; const bm = V.stampBitmap(kind === 'text' ? 'text' : TL.stamp, TL.ssz, TL.text, 0), cx = p % at.W, cy = (p / at.W) | 0, out = [];
  for (let y = 0; y < bm.h; y++) for (let x = 0; x < bm.w; x++) { if (!bm.a[y * bm.w + x]) continue; const px = cx - (bm.w >> 1) + x, py = cy - (bm.h >> 1) + y; if (px < rc.x || py < rc.y || px >= rc.x + rc.w || py >= rc.y + rc.h) continue; if (at.head[py * at.W + px] >= 0) out.push(py * at.W + px, 1); }
  return out;
}
function voxLine(s, a, b) {
  const out = [], n = Math.max(1, Math.ceil(Math.hypot(s.X[b] - s.X[a], s.Y[b] - s.Y[a], s.Z[b] - s.Z[a]) * 1.6));
  for (let k = 0; k <= n; k++) { const t = k / n, x = Math.round(s.X[a] + (s.X[b] - s.X[a]) * t), y = Math.round(s.Y[a] + (s.Y[b] - s.Y[a]) * t), z = Math.round(s.Z[a] + (s.Z[b] - s.Z[a]) * t); let i = s.at(x, y, z); if (i < 0) { for (let d = 0; d < 6 && i < 0; d++) i = s.at(x + V.NB[d][0], y + V.NB[d][1], z + V.NB[d][2]); } if (i >= 0) out.push(i); }
  return out;
}
function onTool(kind, e) {
  if (!painting()) return; const m = curModel(), at = m.at, s = m.s, t = TL.tool, hit = (kind === 'up' || kind === 'cancel') ? null : pickVox(e);
  if (kind === 'down') {
    pushH(); newStroke(); lastHit = hit ? hit.i : null; shapeStart = hit ? hit.i : null;
    if (!hit) return;
    if (t === 'pick') { at.rgb(hit.i, TMP); setColor(V.rgb2hex(TMP[0], TMP[1], TMP[2])); setTool('brush'); return; }
    if (t === 'fill') { const P = new V.Paint(at, s); applyList(P.fillFrom(hit.i, TL.tol), rgbOf(), TL.op, false); return; }
    if (t === 'sticker' || t === 'text') { applyList(stampPix(at, at.pix[hit.i], t), rgbOf(), TL.op, false); return; }
    if (t === 'brush' || t === 'eraser') applyList(discAt(hit.i, TL.size, TL.hard), rgbOf(), TL.op, t === 'eraser');
  } else if (kind === 'move') {
    if (!hit || !stroke) return;
    if (t === 'brush' || t === 'eraser') { if (lastHit != null) for (const i of voxLine(s, lastHit, hit.i)) applyList(discAt(i, TL.size, TL.hard), rgbOf(), TL.op, t === 'eraser'); lastHit = hit.i; }
  } else if (kind === 'up') {
    if (!stroke) return; const end = lastHitUp(e);
    if (shapeStart != null && end != null && (t === 'line' || t === 'rect' || t === 'circle')) shape3D(t, shapeStart, end);
    stroke = null; shapeStart = null; lastHit = null; syncUndo();
  } else if (kind === 'cancel') { if (stroke) { at.paint.set(stroke.start); curModel().mesh.recolor(); refreshAll(); const h = HIST[SEC]; h.u.pop(); } stroke = null; syncUndo(); }
}
function lastHitUp(e) { const h = pickVox(e); return h ? h.i : lastHit; }
function shape3D(t, a, b) {
  const m = curModel(), s = m.s, at = m.at, P = new V.Paint(at, s), out = [], seen = new Set();
  if (t === 'line') { for (const i of voxLine(s, a, b)) for (let k = 0, l = P.discVox(i, Math.max(0.8, TL.size * 0.6), 1); k < l.length; k += 2) if (!seen.has(l[k])) { seen.add(l[k]); out.push(l[k], 1); } }
  else if (t === 'circle') { const r = Math.hypot(s.X[b] - s.X[a], s.Y[b] - s.Y[a], s.Z[b] - s.Z[a]); for (const q of P.discVox(a, Math.max(1, r), 1)) out.push(q); }
  else { const x0 = Math.min(s.X[a], s.X[b]), x1 = Math.max(s.X[a], s.X[b]), y0 = Math.min(s.Y[a], s.Y[b]), y1 = Math.max(s.Y[a], s.Y[b]), z0 = Math.min(s.Z[a], s.Z[b]), z1 = Math.max(s.Z[a], s.Z[b]), part = s.P[a];
    for (let i = 0; i < s.n; i++) { if (s.X[i] < x0 || s.X[i] > x1 || s.Y[i] < y0 || s.Y[i] > y1 || s.Z[i] < z0 || s.Z[i] > z1 || s.P[i] !== part || at.pix[i] < 0) continue; const p = at.pix[i]; if (!seen.has(p)) { seen.add(p); out.push(p, 1); } } }
  applyList(out, rgbOf(), TL.op, false);
}
function onTap(e) {
  if (SEC === 'car' && TL.tool === 'orbit') { const h = pickVox(e); if (h) selectSeg(M.car.s.P[h.i]); }
}
function onHover(e) {
  if (SEC !== 'car' || !M.car || painting()) return; const h = pickVox(e), sg = h ? M.car.s.P[h.i] : 0;
  if (sg !== hoverSeg) { hoverSeg = sg; applyIsolation(); }
}

/* ------------------------------ vista 2D (rete) ------------------------------ */
let NZ = 4;
function netFit() { const w = $('cuNetWrap'), at = curAtlas(); if (!w || !at) return; NZ = Math.max(3, Math.min(12, Math.floor(Math.min((w.clientWidth - 6) / at.W, (w.clientHeight - 6) / at.H)))); }
function drawNet() {
  const at = curAtlas(), cv = $('cuNet'), ov = $('cuNetOv'); if (!at || !cv) return; const W = at.W, H = at.H;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'), im = g.createImageData(W, H), d = im.data, t = [0, 0, 0], m = curModel(), car = SEC === 'car';
  for (let p = 0; p < W * H; p++) {
    const i = at.head[p], o = p * 4;
    if (i < 0) { const c = (((p % W) >> 2) + (((p / W) | 0) >> 2)) & 1; d[o] = c ? 52 : 44; d[o + 1] = c ? 57 : 49; d[o + 2] = c ? 66 : 58; d[o + 3] = 255; continue; }
    at.rgb(i, t); let k = 1; if (car && isolate && selSeg && m.s.P[i] !== selSeg) k = 0.22; d[o] = t[0] * k + (1 - k) * 40; d[o + 1] = t[1] * k + (1 - k) * 42; d[o + 2] = t[2] * k + (1 - k) * 48; d[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const cw = W * NZ, ch = H * NZ; cv.style.width = ov.style.width = cw + 'px'; cv.style.height = ov.style.height = ch + 'px'; if (ov.width !== cw || ov.height !== ch) { ov.width = cw; ov.height = ch; }
  const o = ov.getContext('2d'); o.clearRect(0, 0, cw, ch); o.font = '700 ' + Math.max(8, NZ * 2.4) + 'px sans-serif'; o.textBaseline = 'top';
  for (const f in at.faceRect) {
    const r = at.faceRect[f]; o.strokeStyle = 'rgba(255,255,255,.35)'; o.lineWidth = 1; o.strokeRect(r.x * NZ + 0.5, r.y * NZ + 0.5, r.w * NZ - 1, r.h * NZ - 1);
    const lb = at.cfg.labels && at.cfg.labels[f]; if (lb) { o.fillStyle = 'rgba(255,255,255,.75)'; o.fillText(lb, r.x * NZ + 3, r.y * NZ + 2); }
    if (TL.sym && at.cfg.axis && at.cfg.axis[f]) { o.strokeStyle = 'rgba(69,220,255,.9)'; o.setLineDash([4, 3]); o.beginPath(); if (at.cfg.axis[f] === 'u') { const x = (r.x + r.w / 2) * NZ; o.moveTo(x, r.y * NZ); o.lineTo(x, (r.y + r.h) * NZ); } else { const y = (r.y + r.h / 2) * NZ; o.moveTo(r.x * NZ, y); o.lineTo((r.x + r.w) * NZ, y); } o.stroke(); o.setLineDash([]); }
  }
  if (NZ >= 6) { o.strokeStyle = 'rgba(255,255,255,.07)'; o.beginPath(); for (let x = 0; x <= W; x++) { o.moveTo(x * NZ + 0.5, 0); o.lineTo(x * NZ + 0.5, ch); } for (let y = 0; y <= H; y++) { o.moveTo(0, y * NZ + 0.5); o.lineTo(cw, y * NZ + 0.5); } o.stroke(); }
}
let nets = null;                                                       // gesto in corso sulla rete
const netPix = e => { const cv = $('cuNet'), r = cv.getBoundingClientRect(), at = curAtlas(); return { x: clamp(Math.floor((e.clientX - r.left) / NZ), 0, at.W - 1), y: clamp(Math.floor((e.clientY - r.top) / NZ), 0, at.H - 1) }; };
function netShape(t, a, b, commit) {
  const at = curAtlas(), f = at.faceAt(a.y * at.W + a.x), rc = at.faceRect[f]; if (!rc) return [];
  const out = [], inF = (x, y) => x >= rc.x && y >= rc.y && x < rc.x + rc.w && y < rc.y + rc.h && at.head[y * at.W + x] >= 0, r = Math.max(0.6, TL.size * 0.5);
  if (t === 'line') { const pts = V.linePts(a.x, a.y, b.x, b.y); for (let k = 0; k < pts.length; k += 2) for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) if (dx * dx + dy * dy <= r * r + 0.5 && inF(pts[k] + dx, pts[k + 1] + dy)) out.push((pts[k + 1] + dy) * at.W + pts[k] + dx, 1); }
  else if (t === 'rect') { for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) if (inF(x, y)) out.push(y * at.W + x, 1); }
  else { const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, rx = Math.abs(b.x - a.x) / 2 + 0.5, ry = Math.abs(b.y - a.y) / 2 + 0.5; for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (Math.pow((x - cx) / rx, 2) + Math.pow((y - cy) / ry, 2) <= 1 && inF(x, y)) out.push(y * at.W + x, 1); }
  return out;
}
function netPreview(list) { const ov = $('cuNetOv'), o = ov.getContext('2d'), at = curAtlas(); drawNetOverlayOnly(); o.fillStyle = 'rgba(255,255,255,.45)'; for (let k = 0; k < list.length; k += 2) { const p = list[k]; o.fillRect((p % at.W) * NZ, ((p / at.W) | 0) * NZ, NZ, NZ); } }
function drawNetOverlayOnly() { drawNet(); }
function netDown(e) {
  nets = nets || { ptrs: new Map() }; nets.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); $('cuNet').setPointerCapture && $('cuNetOv').setPointerCapture(e.pointerId);
  if (nets.ptrs.size > 1) { nets.pan = true; nets.cancel = true; return; }
  if (!painting()) { nets.pan = true; return; }
  const p = netPix(e), at = curAtlas(), t = TL.tool, i = at.head[p.y * at.W + p.x]; nets.pan = false; nets.cancel = false;
  pushH(); newStroke(); nets.start = p; nets.last = p;
  if (i < 0) return;
  if (t === 'pick') { at.rgb(i, TMP); setColor(V.rgb2hex(TMP[0], TMP[1], TMP[2])); setTool('brush'); stroke = null; HIST[SEC].u.pop(); syncUndo(); return; }
  if (t === 'fill') { applyList(new V.Paint(at, curModel().s).fillFrom(i, TL.tol), rgbOf(), TL.op, false); return; }
  if (t === 'sticker' || t === 'text') { applyList(stampPix(at, p.y * at.W + p.x, t), rgbOf(), TL.op, false); return; }
  if (t === 'brush' || t === 'eraser') applyList(new V.Paint(at, curModel().s).discNet(p.x, p.y, Math.max(0.5, TL.size * 0.5), TL.hard), rgbOf(), TL.op, t === 'eraser');
}
function netMove(e) {
  if (!nets || !nets.ptrs.has(e.pointerId)) return; const q = nets.ptrs.get(e.pointerId), dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY;
  if (nets.pan || nets.ptrs.size > 1) { const w = $('cuNetWrap'); w.scrollLeft -= dx; w.scrollTop -= dy; return; }
  if (!stroke) return; const p = netPix(e), t = TL.tool, at = curAtlas();
  if (t === 'brush' || t === 'eraser') { const P = new V.Paint(at, curModel().s), pts = V.linePts(nets.last.x, nets.last.y, p.x, p.y); for (let k = 0; k < pts.length; k += 2) applyList(P.discNet(pts[k], pts[k + 1], Math.max(0.5, TL.size * 0.5), TL.hard), rgbOf(), TL.op, t === 'eraser'); nets.last = p; }
  else if (t === 'line' || t === 'rect' || t === 'circle') { nets.cur = p; netPreview(netShape(t, nets.start, p)); }
}
function netUp(e) {
  if (!nets) return; nets.ptrs.delete(e.pointerId); if (nets.ptrs.size) return;
  const t = TL.tool; if (stroke && nets.start && (t === 'line' || t === 'rect' || t === 'circle') && !nets.pan) { const p = nets.cur || netPix(e); applyList(netShape(t, nets.start, p), rgbOf(), TL.op, false); }
  stroke = null; nets = null; syncUndo(); drawNet();
}

/* ------------------------------ interfaccia: pannello ------------------------------ */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const chip = (label, set, val, on, extra) => '<button type="button" class="cu-chip' + (on ? ' on' : '') + '" data-set="' + set + '" data-val="' + esc(val) + '"' + (extra || '') + '>' + esc(label) + '</button>';
const sw = (col, set, val, on, title) => '<button type="button" class="cu-sw' + (on ? ' on' : '') + '" style="background:' + col + '" data-set="' + set + '" data-val="' + esc(val) + '" title="' + esc(title || col) + '"></button>';
const colBtn = (label, path, hex) => '<div class="cu-cf"><span>' + esc(label) + '</span><button type="button" class="cu-sw big" style="background:' + hex + '" data-col="' + path + '"></button></div>';
const slider = (label, path, min, max, step, val, fmt) => '<label class="cu-sl"><span>' + esc(label) + '</span><input type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" data-rng="' + path + '"><b>' + (fmt ? fmt(val) : (+val).toFixed(step < 1 ? 2 : 0)) + '</b></label>';
const grp = (title, body) => '<div class="cu-g"><h4>' + esc(title) + '</h4>' + body + '</div>';
const subs = (sec, items) => '<div class="cu-subs">' + items.map(([k, n]) => '<button type="button" class="cu-sub' + (SUB[sec] === k ? ' on' : '') + '" data-sub="' + k + '">' + n + '</button>').join('') + '</div>';
const VISORS = [['clear', 'Clear'], ['smoke', 'Smoke'], ['silver', 'Mirror silver'], ['gold', 'Mirror gold'], ['blue', 'Mirror blue'], ['red', 'Mirror red'], ['iri', 'Iridescent'], ['grad', 'Gradient']];
const FINS = { gloss: 'Gloss', matte: 'Matte', metallic: 'Metallic', pearl: 'Pearl', chrome: 'Chrome', carbon: 'Carbon' };
const PAL = ['#e8212e', '#ff7a00', '#ffd400', '#2ecc71', '#00b3a4', '#1f6fe5', '#6a3df0', '#ff4fa3', '#ffffff', '#b8bec8', '#4a505a', '#101216'];

function pilotPanel() {
  const P = D.pilot, s = SUB.pilot;
  let h = subs('pilot', [['body', 'Body'], ['skin', 'Skin'], ['face', 'Face'], ['hair', 'Hair'], ['beard', 'Beard'], ['eyes', 'Eyes']]);
  if (s === 'body') h += grp('Gender', chip('Male', 'pilot.gender', 'm', P.gender === 'm') + chip('Female', 'pilot.gender', 'f', P.gender === 'f')) + '<p class="cu-note">The suit shape follows the body: the same suit design is kept for each gender separately.</p>' + grp('HOME screen', chip(D.on ? 'Show my custom driver' : 'Show the default driver', 'on.toggle', '1', D.on));
  if (s === 'skin') { let g = ''; CG.SKIN.forEach(row => { g += '<div class="cu-row">' + row.map((c, k) => sw(c, 'pilot.skin', c, P.skin.toLowerCase() === c.toLowerCase(), CG.SKIN_UNDER[k])).join('') + '</div>'; }); h += grp('Tone · cool / warm / olive', g + slider('Fine tone', 'pilot.skinAdj', -1, 1, 0.05, P.skinAdj)); }
  if (s === 'face') h += grp('Face preset', CG.FACE_PRESETS.map(f => chip(f.name, 'pilot.facepreset', f.id, P.face.preset === f.id)).join('')) + grp('Fine tune', CG.FACE_KEYS.map(k => slider(CG.FACE_NAMES[k], 'pilot.face.' + k, -1, 1, 0.05, P.face[k])).join(''));
  if (s === 'hair') h += grp('Style', CG.HAIR_STYLES.map(x => chip(x.name, 'pilot.hair.style', x.id, P.hair.style === x.id)).join('')) + grp('Texture', CG.HAIR_TEX.map(x => chip(x.name, 'pilot.hair.tex', x.id, P.hair.tex === x.id)).join('')) + grp('Color', '<div class="cu-row">' + CG.HAIR_COL.map(c => sw(c, 'pilot.hair.color', c, P.hair.color.toLowerCase() === c)).join('') + '<button type="button" class="cu-sw big" style="background:' + P.hair.color + '" data-col="pilot.hair.color" title="Custom"></button></div>');
  if (s === 'beard') h += P.gender === 'f' ? '<p class="cu-note">Facial hair is available for the male body.</p>' : grp('Facial hair', CG.BEARDS.map(x => chip(x.name, 'pilot.beard.style', x.id, P.beard.style === x.id)).join('')) + grp('Color', '<div class="cu-row">' + CG.HAIR_COL.map(c => sw(c, 'pilot.beard.color', c, P.beard.color.toLowerCase() === c)).join('') + '<button type="button" class="cu-sw big" style="background:' + P.beard.color + '" data-col="pilot.beard.color"></button></div>');
  if (s === 'eyes') h += grp('Eye color', '<div class="cu-row">' + CG.EYE_COL.map(c => sw(c, 'pilot.eye', c, P.eye.toLowerCase() === c)).join('') + '<button type="button" class="cu-sw big" style="background:' + P.eye + '" data-col="pilot.eye"></button></div>');
  h += '<div class="cu-act"><button type="button" class="gb" data-a="defPilot">Restore defaults</button></div>';
  return h;
}
const viewToggle = () => '<div class="cu-act"><button type="button" class="gb' + (NETV ? '' : ' go') + '" data-a="view3d">3D paint</button><button type="button" class="gb' + (NETV ? ' go' : '') + '" data-a="view2d">2D map</button></div>';
function paintPanel(sec) {
  let h = grp('Brush', slider('Size', 'tl.size', 1, 10, 1, TL.size, v => v) + slider('Hardness', 'tl.hard', 0, 1, 0.05, TL.hard, v => Math.round(v * 100) + '%') + slider('Opacity', 'tl.op', 0.1, 1, 0.05, TL.op, v => Math.round(v * 100) + '%'))
    + grp('Color', '<div class="cu-row">' + colBtn('', 'tl.color', TL.color) + PAL.map(c => sw(c, 'tl.color', c, TL.color.toLowerCase() === c)).join('') + '</div>' + (TL.recent.length ? '<div class="cu-row"><small>Recent</small>' + TL.recent.map(c => sw(c, 'tl.color', c, false)).join('') + '</div>' : ''))
    + grp('Stickers & text', '<div class="cu-row">' + Object.keys(V.STAMPS).map(k => chip(k, 'tl.stamp', k, TL.stamp === k)).join('') + '</div>' + slider('Sticker / text size', 'tl.ssz', 4, 40, 1, TL.ssz, v => v) + '<label class="cu-sl"><span>Text / number</span><input type="text" class="cu-txt" maxlength="5" value="' + esc(TL.text) + '" data-txt="1"></label>')
    + grp('Fill', slider('Tolerance', 'tl.tol', 0, 160, 5, TL.tol, v => v))
    + grp('Symmetry', chip(TL.sym ? 'Symmetry ON' : 'Symmetry OFF', 'tl.symt', '1', TL.sym) + '<p class="cu-note">The mirror is computed in 3D (center plane shown on the model), so it works even where the 2D map is not symmetric.</p>')
    + '<div class="cu-act"><button type="button" class="gb" data-a="clearPaint">Clear hand paint</button></div>';
  return h;
}
function suitPanel() {
  const S = D.suit, s = SUB.suit; let h = subs('suit', [['design', 'Design'], ['paint', 'Paint']]);
  if (s === 'design') {
    h += grp('Template', CG.SUIT_TEMPLATES.map(t => chip(t.name, 'suit.tpl', t.id, S.tpl === t.id)).join(''));
    h += grp('Colors', colBtn('Primary', 'suit.cols.0', S.cols[0]) + colBtn('Secondary', 'suit.cols.1', S.cols[1]) + colBtn('Accent', 'suit.cols.2', S.cols[2]) + colBtn('Trim', 'suit.cols.3', S.cols[3]));
    const zs = zoneSel.suit || 20; h += grp('Color by zone', '<div class="cu-row">' + CG.SUIT_PARTS.map(z => chip(CG.SUIT_ZONE_NAMES[z], 'zone.suit', z, zs === z)).join('') + '</div><div class="cu-row">' + colBtn('Zone color', 'suit.zc.' + zs, S.zc[zs] || '#888888') + '<button type="button" class="gb" data-a="zoneAuto">Auto</button></div>');
    h += grp('Fabric finish', ['matte', 'satin', 'gloss'].map(f => chip(V.FINISH[f].name, 'suit.finish', f, S.finish === f)).join(''));
    h += '<div class="cu-act"><button type="button" class="gb" data-a="defSuit">Restore defaults</button></div>';
  } else h += viewToggle() + paintPanel('suit');
  return h;
}
function helmetPanel() {
  const Hh = D.helmet, s = SUB.helmet; let h = subs('helmet', [['design', 'Design'], ['visor', 'Visor'], ['paint', 'Paint']]);
  if (s === 'design') {
    h += grp('Template', CG.HELMET_TEMPLATES.map(t => chip(t.name, 'helmet.tpl', t.id, Hh.tpl === t.id)).join(''));
    h += grp('Colors', colBtn('Primary', 'helmet.cols.0', Hh.cols[0]) + colBtn('Secondary', 'helmet.cols.1', Hh.cols[1]) + colBtn('Accent', 'helmet.cols.2', Hh.cols[2]));
    const zs = zoneSel.helmet || 40; h += grp('Color by zone', '<div class="cu-row">' + CG.HELMET_ZONES.map(z => chip(CG.HELMET_ZONE_NAMES[z], 'zone.helmet', z, zs === z)).join('') + '</div><div class="cu-row">' + colBtn('Zone color', 'helmet.zc.' + zs, Hh.zc[zs] || '#888888') + '<button type="button" class="gb" data-a="zoneAuto">Auto</button></div>');
    h += grp('Finish', V.FINISH_KEYS.map(f => chip(FINS[f], 'helmet.finish', f, Hh.finish === f)).join(''));
    h += '<div class="cu-act"><button type="button" class="gb" data-a="defHelmet">Restore defaults</button></div>';
  } else if (s === 'visor') h += grp('Visor', VISORS.map(([k, n]) => chip(n, 'helmet.visor.type', k, Hh.visor.type === k)).join('')) + grp('Lens', colBtn('Tint', 'helmet.visor.tint', Hh.visor.tint) + slider('Reflection', 'helmet.visor.refl', 0, 2.5, 0.05, Hh.visor.refl));
  else h += viewToggle() + paintPanel('helmet');
  return h;
}
function carPanel() {
  const d = carDesign() || CA.teamDesign(TEAM), s = SUB.car; let h = subs('car', [['design', 'Parts'], ['livery', 'Livery'], ['paint', 'Paint']]);
  if (s === 'design') {
    h += grp('Segments · tap the car or pick one', CA.SEGS.map(x => chip(x.name, 'seg', x.id, selSeg === x.id)).join('') + '<div class="cu-row"><button type="button" class="gb" data-a="allCar">Show whole car</button></div>');
    if (selSeg) { const sg = d.segs[selSeg] || {}, base = sg.c || (d.base && d.base[selSeg]) || (CA.segKind(selSeg) === 'body' ? d.tc[0] : '#888888'); h += grp(CA.segName(selSeg), colBtn('Base color', 'car.segc', base) + '<div class="cu-row">' + V.FINISH_KEYS.map(f => chip(FINS[f], 'car.segf', f, CA.finOf(d, selSeg) === f)).join('') + '</div><div class="cu-row"><button type="button" class="gb" data-a="segOrig">Original color</button><button type="button" class="gb" data-a="segCopy">Copy color + finish to all</button></div>'); }
    h += '<div class="cu-act"><button type="button" class="gb" data-a="resetCar">Reset design</button></div>';
  } else if (s === 'livery') {
    h += grp('Template', CA.TEMPLATES.map(t => chip(t.name, 'car.tpl', t.id, d.tpl === t.id)).join('') + '<div class="cu-row"><button type="button" class="gb" data-a="tplNone">No template</button></div>');
    h += grp('Colors', colBtn('Primary', 'car.tc.0', d.tc[0]) + colBtn('Secondary', 'car.tc.1', d.tc[1]) + colBtn('Accent', 'car.tc.2', d.tc[2]));
    h += grp('Apply to', chip('Whole car', 'car.tscope', 0, !d.tscope) + (selSeg ? chip(CA.segName(selSeg), 'car.tscope', selSeg, d.tscope === selSeg) : ''));
    h += '<p class="cu-note">After a template you can recolor any segment or retouch it by hand. Templates never touch wheels or halo.</p><div class="cu-act"><button type="button" class="gb" data-a="resetCar">Reset design</button></div>';
  } else {
    h += viewToggle();
    h += grp('Limit', chip(TL.limit ? 'Paint only the selected segment' : 'Paint anywhere', 'tl.limit', '1', TL.limit) + (selSeg ? '' : '<p class="cu-note">No segment selected: painting is not limited.</p>') + '<div class="cu-row"><button type="button" class="gb" data-a="mirrorPaint">Copy paint right → left</button></div>');
    h += paintPanel('car');
  }
  return h;
}
function renderPanel() {
  const p = $('cuPanel'); if (!p) return; const top = p.scrollTop;
  p.innerHTML = SEC === 'pilot' ? pilotPanel() : SEC === 'suit' ? suitPanel() : SEC === 'helmet' ? helmetPanel() : carPanel();
  p.scrollTop = top; syncTools(); syncUndo();
}
function setTool(t) { TL.tool = t; syncTools(); if (VW) { VW.modePaint = painting() && !NETV; } updateSymPlane(); }
function syncTools() {
  const bar = $('cuTools'); if (!bar) return; const can = SEC !== 'pilot'; bar.classList.toggle('hidden', !can);
  bar.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === TL.tool));
  const sy = $('cuSym'); if (sy) { sy.classList.toggle('on', TL.sym); sy.textContent = TL.sym ? 'SYM ON' : 'SYM OFF'; }
}
function setColor(hex) { TL.color = hex; TL.recent = [hex, ...TL.recent.filter(c => c !== hex)].slice(0, 8); renderPanel(); }

/* ------------------------------ interfaccia: eventi del pannello ------------------------------ */
function afterChange(path) {
  changed = true; const root = path.split('.')[0];
  if (root === 'pilot') rebuild('pilot', null);
  else if (root === 'suit') { if (path === 'suit.finish') rebuild('pilot', null); else { suitBase(M.pilot.at, M.pilot.s, D.suit); M.pilot.mesh.recolor(); refreshAll(); } }
  else if (root === 'helmet') {
    if (path === 'helmet.finish' || path.startsWith('helmet.visor')) rebuild('helmet', null); else { helmBase(M.helmet.at, M.helmet.s, D.helmet); M.helmet.mesh.recolor(); refreshAll(); }
  } else if (root === 'car') { carRefresh(path.includes('segf')); }
}
function carRefresh(rebuildMesh) {
  const m = M.car; if (!m) return; const d = carDesign() || CA.teamDesign(TEAM); carBase(m.at, m.cm, d, helmetRGB(D));
  if (rebuildMesh) m.mesh.build();
  applyIsolation(); refreshAll(); if (VW) VW.touch();
}
let dragPush = false;
function onPanelClick(e) {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.sub) { SUB[SEC] = t.dataset.sub; if (SEC === 'pilot') { showScene(false); } if (SUB[SEC] !== 'paint') { if (NETV) { setView(false); } } renderPanel(); return; }
  if (t.dataset.col) { const p = t.dataset.col; if (p !== 'tl.color') pushH(p === 'car.segc' ? 'car' : secOf(p)); openPicker(getColPath(p), hex => setColPath(p, hex, false), p); return; }
  if (t.dataset.a) return action(t.dataset.a);
  if (t.dataset.set) {
    const path = t.dataset.set; let v = t.dataset.val; if (/^\d+$/.test(v)) v = +v;
    if (path === 'seg') { selectSeg(selSeg === v ? 0 : v); return; }
    if (path === 'zone.suit') { zoneSel.suit = v; renderPanel(); return; } if (path === 'zone.helmet') { zoneSel.helmet = v; renderPanel(); return; }
    if (path === 'tl.color') { setColor(v); return; } if (path === 'tl.stamp') { TL.stamp = v; if (TL.tool !== 'sticker') setTool('sticker'); renderPanel(); return; }
    if (path === 'on.toggle') { D.on = !D.on; D.offSet = !D.on; changed = true; renderPanel(); return; }
    if (path === 'tl.symt') { TL.sym = !TL.sym; renderPanel(); updateSymPlane(); refreshAll(); return; } if (path === 'tl.limit') { TL.limit = !TL.limit; renderPanel(); return; }
    setVal(path, v, true);
  }
}
function getColPath(p) {
  if (p === 'tl.color') return TL.color; if (p === 'car.segc') { const d = carDesign(); return (d && d.segs[selSeg] && d.segs[selSeg].c) || (d && d.base && d.base[selSeg]) || (CA.segKind(selSeg) === 'body' ? (d || CA.teamDesign(TEAM)).tc[0] : '#888888'); }
  const v = getP(D, p); return v || '#888888';
}
function setColPath(p, hex, discrete) {
  if (p === 'tl.color') { TL.color = hex; return; } if (p === 'car.segc') { const d = ensureDesign(); const sg = (d.segs[selSeg] = d.segs[selSeg] || {}); sg.c = hex; if (!sg.f && CA.defFin(selSeg) === 'carbon') sg.f = 'gloss'; afterChange('car.segc'); return; }
  if (p.startsWith('car.')) setP(ensureDesign(), p.slice(4), hex); else setP(D, p, hex); afterChange(p);
}
const secOf = p => p.startsWith('pilot') ? 'pilot' : p.startsWith('suit') ? 'suit' : p.startsWith('helmet') ? 'helmet' : 'car';
function setVal(path, v, discrete) {
  if (path.startsWith('tl.')) { TL[path.slice(3)] = v; return; }
  if (path === 'pilot.facepreset') { pushH('pilot'); const f = CG.FACE_PRESETS.find(x => x.id === v); D.pilot.face = Object.assign({ preset: v }, CG.FACE_KEYS.reduce((a, k) => (a[k] = f[k], a), {})); changed = true; rebuild('pilot', null); renderPanel(); return; }
  if (path === 'pilot.gender') { pushH('pilot'); D.pilot.gender = v; if (v === 'f') D.pilot.beard.style = 'none'; changed = true; HIST.suit = { u: [], r: [] }; rebuild('pilot', () => renderPanel()); renderPanel(); return; }
  if (path === 'car.segf') { pushH(); const d = ensureDesign(); (d.segs[selSeg] = d.segs[selSeg] || {}).f = v; afterChange(path); renderPanel(); return; }
  if (path === 'car.tpl') { pushH(); const d = ensureDesign(); d.tpl = v; afterChange(path); renderPanel(); return; }
  if (path === 'car.tscope') { pushH(); const d = ensureDesign(); d.tscope = v; afterChange(path); renderPanel(); return; }
  if (discrete) pushH(secOf(path)); if (path.startsWith('car.')) { const d = ensureDesign(); setP(d, path.slice(4), v); } else setP(D, path, v);
  if (path.startsWith('pilot.face.')) D.pilot.face.preset = 'custom';
  afterChange(path); renderPanel();
}
function onPanelInput(e) {
  const t = e.target;
  if (t.dataset.rng) {
    const path = t.dataset.rng, v = +t.value; if (!dragPush && !path.startsWith('tl.')) { pushH(secOf(path)); dragPush = true; }
    if (path.startsWith('tl.')) TL[path.slice(3)] = v; else { if (path.startsWith('pilot.face.')) D.pilot.face.preset = 'custom'; setP(D, path, v); afterChange(path); }
    const b = t.parentNode.querySelector('b'); if (b) b.textContent = path === 'tl.hard' || path === 'tl.op' ? Math.round(v * 100) + '%' : (+t.step < 1 ? v.toFixed(2) : v);
  } else if (t.dataset.txt) { TL.text = t.value || '1'; }
}
function action(a) {
  const sec = SEC;
  if (a === 'defPilot') { pushH('pilot'); D.pilot = CG.defPilot(); changed = true; rebuild('pilot', () => renderPanel()); }
  else if (a === 'defSuit') { pushH('suit'); D.suit = defSuit(); if (PS.suit.m) PS.suit.m.a.fill(0); if (PS.suit.f) PS.suit.f.a.fill(0); changed = true; rebuild('pilot', () => renderPanel()); }
  else if (a === 'defHelmet') { pushH('helmet'); D.helmet = defHelmet(); if (PS.helmet) PS.helmet.a.fill(0); changed = true; rebuild('helmet', () => renderPanel()); }
  else if (a === 'zoneAuto') { const z = zoneSel[sec] || (sec === 'suit' ? 20 : 40); pushH(); delete D[sec].zc[z]; afterChange(sec + '.zc'); renderPanel(); }
  else if (a === 'clearPaint') { if (!curAtlas()) return; pushH(); curAtlas().paint.fill(0); curModel().mesh.recolor(); changed = true; refreshAll(); }
  else if (a === 'view3d') setView(false); else if (a === 'view2d') setView(true);
  else if (a === 'allCar') { selectSeg(0); isolate = false; }
  else if (a === 'segOrig') { pushH(); const d = ensureDesign(); if (d.segs[selSeg]) delete d.segs[selSeg].c; afterChange('car.segc'); renderPanel(); }
  else if (a === 'segCopy') { pushH(); const d = ensureDesign(), s = d.segs[selSeg] || {}; CA.SEGS.forEach(x => { if (x.id !== selSeg && CA.segKind(x.id) === CA.segKind(selSeg)) d.segs[x.id] = Object.assign({}, d.segs[x.id], s.c ? { c: s.c } : {}, s.f ? { f: s.f } : {}); }); afterChange('car.segf'); }
  else if (a === 'tplNone') { pushH(); ensureDesign().tpl = null; afterChange('car.tpl'); renderPanel(); }
  else if (a === 'resetCar') { pushH(); delete D.car[TEAM.key]; if (PS.car[TEAM.key]) PS.car[TEAM.key].a.fill(0); changed = true; selSeg = 0; isolate = false; rebuild('car', () => renderPanel()); O.toast('Car design reset to the original livery'); }
  else if (a === 'mirrorPaint') { pushH(); const at = M.car.at, P = at.paint, s = M.car.s; for (let i = 0; i < s.n; i++) { if (s.X[i] < (CA.dims().W - 1) / 2) continue; const j = at.mir[i]; if (j < 0) continue; const p = at.pix[i], q = at.pix[j]; if (p < 0 || q < 0 || p === q) continue; for (let k = 0; k < 4; k++) P[q * 4 + k] = P[p * 4 + k]; } M.car.mesh.recolor(); changed = true; refreshAll(); }
}
function setView(v2) {
  NETV = !!v2 && SEC !== 'pilot'; $('cuView').classList.toggle('net', NETV);
  if (NETV) { netFit(); drawNet(); } if (VW) { VW.modePaint = painting() && !NETV; if (!NETV) { VW.fit(); VW.touch(); } } updateSymPlane(); renderPanel();
}

/* ------------------------------ selettore di colore ------------------------------ */
let PK = null;
function openPicker(hex, cb, id) {
  const el = $('cuPick'); PK = { cb, hsv: V.rgb2hsv(...V.hex2rgb(hex)), id }; el.classList.remove('hidden'); $('cuPickHex').value = hex; drawPicker();
}
function pickerSet(commit) { const c = V.hsv2rgb(PK.hsv[0], PK.hsv[1], PK.hsv[2]), hex = V.rgb2hex(c[0], c[1], c[2]); $('cuPickHex').value = hex; $('cuPickPrev').style.background = hex; if (PK.cb) PK.cb(hex); drawPicker(); }
function drawPicker() {
  const cv = $('cuPickSV'), g = cv.getContext('2d'), w = cv.width, h = cv.height, hh = PK.hsv[0];
  const gr = g.createLinearGradient(0, 0, w, 0); const hc = V.hsv2rgb(hh, 1, 1); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgb(' + hc.map(Math.round) + ')'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const g2 = g.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, '#000'); g.fillStyle = g2; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(PK.hsv[1] * w, (1 - PK.hsv[2]) * h, 6, 0, 7); g.stroke(); g.strokeStyle = '#000'; g.lineWidth = 1; g.beginPath(); g.arc(PK.hsv[1] * w, (1 - PK.hsv[2]) * h, 7.5, 0, 7); g.stroke();
  $('cuPickHue').value = PK.hsv[0]; const c = V.hsv2rgb(...PK.hsv); $('cuPickPrev').style.background = V.rgb2hex(c[0], c[1], c[2]);
}
function bindPicker() {
  const cv = $('cuPickSV'); let down = false;
  const mv = e => { const r = cv.getBoundingClientRect(); PK.hsv[1] = clamp((e.clientX - r.left) / r.width, 0, 1); PK.hsv[2] = 1 - clamp((e.clientY - r.top) / r.height, 0, 1); pickerSet(); };
  cv.addEventListener('pointerdown', e => { down = true; cv.setPointerCapture(e.pointerId); mv(e); }); cv.addEventListener('pointermove', e => { if (down) mv(e); }); cv.addEventListener('pointerup', () => { down = false; });
  $('cuPickHue').addEventListener('input', e => { PK.hsv[0] = +e.target.value; pickerSet(); });
  $('cuPickHex').addEventListener('input', e => { const v = e.target.value.trim(); if (/^#?[0-9a-f]{6}$/i.test(v)) { PK.hsv = V.rgb2hsv(...V.hex2rgb(v)); pickerSet(); } });
  $('cuPickOk').addEventListener('click', () => { const id = PK && PK.id; $('cuPick').classList.add('hidden'); if (id === 'tl.color') { setColor(TL.color); } else renderPanel(); PK = null; });
  const pp = $('cuPickPal'); pp.innerHTML = PAL.concat(['#7a0f16', '#f6d6a8', '#1e3a8a', '#0e5a3d']).map(c => '<button type="button" class="cu-sw" style="background:' + c + '" data-c="' + c + '"></button>').join('');
  pp.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { PK.hsv = V.rgb2hsv(...V.hex2rgb(b.dataset.c)); pickerSet(); } });
}

/* ------------------------------ slot / libreria ------------------------------ */
const CATS = [['pilot', 'Driver'], ['suit', 'Suit'], ['helmet', 'Helmet'], ['car', 'Car'], ['full', 'Full look']];
let slotCat = 'full';
function flushPaint() {
  if (PS.suit.m) D.suit.paint.m = arrToURL(PS.suit.m.a, PS.suit.m.W, PS.suit.m.H); if (PS.suit.f) D.suit.paint.f = arrToURL(PS.suit.f.a, PS.suit.f.W, PS.suit.f.H);
  if (PS.helmet) D.helmet.paint = arrToURL(PS.helmet.a, PS.helmet.W, PS.helmet.H);
  if (M.car && D.car[M.car.key]) { D.car[M.car.key].paint = arrToURL(M.car.at.paint, M.car.at.W, M.car.at.H); }
}
function dataFor(cat) {
  flushPaint();
  if (cat === 'pilot') return { pilot: clone(D.pilot) }; if (cat === 'suit') return { suit: clone(D.suit) }; if (cat === 'helmet') return { helmet: clone(D.helmet) };
  if (cat === 'car') return { carKey: TEAM.key, car: clone(D.car[TEAM.key] || null) };
  return { look: clone(D) };
}
async function applyData(cat, d) {
  pushAllH();
  if (cat === 'pilot') D.pilot = norm({ pilot: d.pilot }).pilot; else if (cat === 'suit') D.suit = norm({ suit: d.suit }).suit; else if (cat === 'helmet') D.helmet = norm({ helmet: d.helmet }).helmet;
  else if (cat === 'car') { if (d.car) D.car[TEAM.key] = Object.assign(d.car, { out: undefined }); else delete D.car[TEAM.key]; } else { const n = norm(clone(d.look)); D.pilot = n.pilot; D.suit = n.suit; D.helmet = n.helmet; D.car = n.car; Object.values(D.car).forEach(c => { c.out = undefined; }); }
  PS = await loadPaints(D); changed = true; rebuild('all', () => renderPanel());
}
function pushAllH() { ['pilot', 'suit', 'helmet', 'car'].forEach(s => { const h = HIST[s]; h.u = []; h.r = []; }); }
function openSlots() { $('cuSlots').classList.remove('hidden'); renderSlots(); }
function renderSlots() {
  const L = libLoad(), el = $('cuSlotBody'); const tabs = CATS.map(([k, n]) => '<button type="button" class="cu-chip' + (slotCat === k ? ' on' : '') + '" data-cat="' + k + '">' + n + '</button>').join('');
  const rows = L[slotCat].map(x => '<div class="cu-slot"><b>' + esc(x.name) + '</b><span>' + new Date(x.t).toLocaleDateString() + '</span><button type="button" class="gb" data-sl="load" data-id="' + x.id + '">Load</button><button type="button" class="gb" data-sl="dup" data-id="' + x.id + '">Duplicate</button><button type="button" class="gb" data-sl="ren" data-id="' + x.id + '">Rename</button><button type="button" class="gb" data-sl="del" data-id="' + x.id + '">Delete</button></div>').join('') || '<p class="cu-note">No saved ' + CATS.find(c => c[0] === slotCat)[1].toLowerCase() + ' yet.</p>';
  el.innerHTML = '<div class="cu-row">' + tabs + '</div><div class="cu-list">' + rows + '</div><div class="cu-row"><input id="cuSlotName" class="cu-txt wide" maxlength="24" placeholder="Name"><button type="button" class="gb go" data-sl="save">Save current to slot</button></div>';
}
async function onSlotClick(e) {
  const t = e.target.closest('button'); if (!t) return; if (t.dataset.cat) { slotCat = t.dataset.cat; renderSlots(); return; }
  const L = libLoad(), a = t.dataset.sl; if (!a) return; const id = t.dataset.id, it = L[slotCat].find(x => x.id === id);
  if (a === 'save') { const nm = ($('cuSlotName').value || '').trim() || (CATS.find(c => c[0] === slotCat)[1] + ' ' + (L[slotCat].length + 1)); L[slotCat].unshift({ id: 'c' + Date.now().toString(36), name: nm, t: Date.now(), data: dataFor(slotCat) }); if (!libSave(L)) O.toast('Storage full: delete some slots'); renderSlots(); }
  else if (a === 'load' && it) { await applyData(slotCat, it.data); $('cuSlots').classList.add('hidden'); O.toast('Loaded “' + it.name + '” — press SAVE to keep it'); }
  else if (a === 'dup' && it) { L[slotCat].unshift({ id: 'c' + Date.now().toString(36), name: it.name + ' copy', t: Date.now(), data: clone(it.data) }); libSave(L); renderSlots(); }
  else if (a === 'ren' && it) { const nm = window.prompt('Name', it.name); if (nm) { it.name = nm.slice(0, 24); libSave(L); renderSlots(); } }
  else if (a === 'del' && it) { L[slotCat] = L[slotCat].filter(x => x.id !== id); libSave(L); renderSlots(); }
}

/* ------------------------------ salva / annulla ------------------------------ */
async function save() {
  flushPaint(); for (const k in D.car) { const d = D.car[k], hasPaint = !!d.paint || (M.car && M.car.key === k && M.car.at.paint.some((v, i) => i % 4 === 3 && v)); if (!d.tpl && !Object.keys(d.segs).length && !hasPaint) delete D.car[k]; }
  const keys = Object.keys(D.car);
  for (const k of keys) {                                           // immagini pronte per giostra e gara
    const t = O.teams.find(x => x.key === k), d = D.car[k]; if (!t || !d) continue;
    const cm = await carModel(); if (!cm) continue; const st = (M.car && M.car.key === k) ? { a: M.car.at.paint, W: M.car.at.W, H: M.car.at.H } : await urlToArr(d.paint); d.out = carOut(cm, d, st, D);
  }
  if (!ST.on && !D.offSet) D.on = true; ST = clone(D); ls.set(KEY, JSON.stringify(ST)); changed = false; pushAllH();
  await applyTeams(); homePilot(); O.toast('Look saved'); syncBar();
}
function cancel() { D = clone(ST); changed = false; pushAllH(); loadPaints(D).then(ps => { PS = ps; rebuild('all', () => renderPanel()); }); O.toast('Changes discarded'); syncBar(); }
function syncBar() { const s = $('cuSave'), c = $('cuCancel'); if (s) s.classList.toggle('dirty', changed); if (c) c.disabled = !changed; }
setInterval(syncBar, 400);

/* ------------------------------ scheda ------------------------------ */
function setSection(sec) {
  if (SEC === sec && shown) return; SEC = sec; if (sec === 'pilot') { SUB.pilot = SUB.pilot || 'body'; } NETV = false; $('cuView').classList.remove('net'); selSeg = SEC === 'car' ? selSeg : selSeg; if (sec !== 'car') { isolate = false; }
  document.querySelectorAll('.cu-sec').forEach(b => b.classList.toggle('on', b.dataset.sec === sec)); if (TL.tool !== 'orbit' && sec === 'pilot') TL.tool = 'orbit';
  if (sec === 'car' && !M.car) { rebuild('car', () => renderPanel(), true); } else showScene(false);
  renderPanel(); updateSymPlane();
}
function bindUI() {
  document.querySelectorAll('.cu-sec').forEach(b => b.addEventListener('click', () => { setSection(b.dataset.sec); }));
  const p = $('cuPanel'); p.addEventListener('click', onPanelClick); p.addEventListener('input', onPanelInput); p.addEventListener('change', () => { dragPush = false; }); p.addEventListener('pointerup', () => { dragPush = false; });
  $('cuTools').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tool) { setTool(b.dataset.tool); if (b.dataset.tool !== 'orbit' && SEC !== 'pilot' && SUB[SEC] !== 'paint') { SUB[SEC] = 'paint'; renderPanel(); } } else if (b.id === 'cuUndo') stepH(-1); else if (b.id === 'cuRedo') stepH(1); else if (b.id === 'cuSym') { TL.sym = !TL.sym; syncTools(); updateSymPlane(); refreshAll(); if (SUB[SEC] === 'paint') renderPanel(); } });
  $('cuSave').addEventListener('click', save); $('cuCancel').addEventListener('click', cancel); $('cuSlotBtn').addEventListener('click', openSlots);
  $('cuSlots').addEventListener('click', e => { if (e.target.id === 'cuSlots' || e.target.id === 'cuSlotClose') $('cuSlots').classList.add('hidden'); else onSlotClick(e); });
  $('cuRot').addEventListener('click', () => { if (VW) { VW.auto = !VW.auto; $('cuRot').classList.toggle('on', VW.auto); VW.touch(); } });
  $('cuCam').addEventListener('click', () => { if (VW) { VW.userMoved = false; VW.reset(); if (SEC === 'car') { isolate = false; selSeg = 0; applyIsolation(); renderPanel(); } } });
  $('cuZin').addEventListener('click', () => { if (NETV) { NZ = Math.min(14, NZ + 1); drawNet(); } else if (VW) { VW.dist = clamp(VW.dist * 0.8, VW.minD || 5, VW.maxD || 999); VW.touch(); } });
  $('cuZout').addEventListener('click', () => { if (NETV) { NZ = Math.max(1, NZ - 1); drawNet(); } else if (VW) { VW.dist = clamp(VW.dist * 1.25, VW.minD || 5, VW.maxD || 999); VW.touch(); } });
  const ov = $('cuNetOv'); ov.addEventListener('pointerdown', netDown); ov.addEventListener('pointermove', netMove); ov.addEventListener('pointerup', netUp); ov.addEventListener('pointercancel', netUp);
  $('tabCustom').addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') e.stopPropagation(); });
  bindPicker();
}
let bound = false;
async function show() {
  if (!window.THREE || !V.Viewer) return; shown = true; document.body.classList.add('cu-on-body');
  if (!bound) { bindUI(); bound = true; }
  TEAM = curTeam(); const vw = ensureViewer();
  if (!ST.on && !changed) { const t = TEAM; D.suit.cols = [t.body, t.accent || '#ffffff', '#1b1d22', '#2b2f36']; D.helmet.cols = [t.helmet || t.accent || t.body, t.body, '#1b1d22']; ST = clone(D); }
  if (!PS) PS = await loadPaints(D);
  vw.fit(); vw.start(); document.querySelectorAll('.cu-sec').forEach(b => b.classList.toggle('on', b.dataset.sec === SEC));
  M.car = M.car && M.car.key === TEAM.key ? M.car : null;
  rebuild('all', () => renderPanel(), true);
  renderPanel(); $('cuRot').classList.toggle('on', !!vw.auto);
}
function hide() { shown = false; document.body.classList.remove('cu-on-body'); if (VW) VW.stop(); }
function leave(next) {                                                  // true = si può uscire; altrimenti chiede conferma
  if (!changed) return true; if (!O.confirm) return true;
  O.confirm('Unsaved changes', 'You have changes in CUSTOM that are not saved. Leave and discard them?', 'DISCARD', () => { D = clone(ST); changed = false; PS = null; M = {}; pushAllH(); next(); }, 'KEEP EDITING');
  return false;
}

/* ------------------------------ API pubblica ------------------------------ */
function init(o) { O = Object.assign(O, o); window.addEventListener('beforeunload', e => { if (changed) { e.preventDefault(); e.returnValue = ''; } }); applyTeams().then(homePilot); }
window.Custom = {
  init, show, hide, leave, dirty: () => changed, spriteFor, homeShow, refreshHome: homePilot,
  snapshot: () => clone(ST),
  restore: async d => { ST = norm(migrate(clone(d))); D = clone(ST); changed = false; PS = null; M = {}; ls.set(KEY, JSON.stringify(ST)); await applyTeams(); homePilot(); if (shown) show(); },
  get look() { return ST; },
  _t: { get VW() { return VW; }, get D() { return D; }, get M() { return M; }, get PS() { return PS; }, TL, setSection, setVal, setTool, setView, selectSeg, action, save, cancel, get SUB() { return SUB; }, renderPanel, stepH, onTool, get NZ() { return NZ; } }
};
})();
