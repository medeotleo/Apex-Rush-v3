/* =====================================================================
   vox.js — motore a cubetti (voxel) per la sezione CUSTOM: pilota, casco, tuta e auto.

   Un modello è una GRIGLIA di cubetti (Grid) con una "parte" per cubetto. Di questa griglia si tengono solo i cubetti di SUPERFICIE (surface).
   Il colore di ogni cubetto non sta nel cubetto: sta in un ATLANTE (Atlas), cioè un'immagine 2D "aperta" del modello (la rete): ogni cubetto di
   superficie è un pixel dell'atlante. Così la pittura 2D (sul piano) e quella 3D (sul modello) sono la STESSA texture. Gli strati dell'atlante:
     base  = colori generati da zone/template (non si dipinge)
     paint = pittura a mano (si dipinge qui; alfa 0 = non dipinto)
   La simmetria usa il cubetto speculare nello spazio 3D (non il pixel speculare dell'immagine), quindi funziona anche se la rete non è simmetrica.

   Assi della griglia: x = laterale, y = avanti, z = alto. In three.js: X = x, Y = z, Z = y (il modello guarda verso la camera, +Z).
   Facce: 0:+x 1:-x 2:+y 3:-y 4:+z 5:-z.  Ogni cubetto va nella prima faccia (in ordine di priorità) da cui si vede.
   Risoluzione: la "texture" è la griglia di cubetti (stile pixel art del gioco), non una bitmap 2048.
   ===================================================================== */
(function () {
'use strict';
const V = window.Vox = {};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* ------------------------------ colori ------------------------------ */
V.hex2rgb = h => { h = String(h || '#000').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = parseInt(h, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
V.rgb2hex = (r, g, b) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
V.hsv2rgb = (h, s, v) => { h = ((h % 360) + 360) % 360; const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c; let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255]; };
V.rgb2hsv = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
  if (d) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [h, mx ? d / mx : 0, mx]; };
V.mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/* ------------------------------ griglia ------------------------------ */
V.Grid = class {
  constructor(nx, ny, nz) { this.nx = nx; this.ny = ny; this.nz = nz; this.occ = new Uint8Array(nx * ny * nz); this.part = new Uint8Array(nx * ny * nz); }
  i(x, y, z) { return (z * this.ny + y) * this.nx + x; }
  has(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.nx && y < this.ny && z < this.nz && this.occ[(z * this.ny + y) * this.nx + x] === 1; }
  put(x, y, z, part) { if (x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz) return; const k = (z * this.ny + y) * this.nx + x; this.occ[k] = 1; this.part[k] = part; }
  del(x, y, z) { if (x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz) return; this.occ[(z * this.ny + y) * this.nx + x] = 0; }
  // ellissoide pieno (centro in unità di cella); fn(x,y,z) facoltativo: restituisce la parte (o -1 per saltare)
  ell(cx, cy, cz, rx, ry, rz, part, fn) {
    for (let z = Math.max(0, Math.floor(cz - rz)); z <= Math.min(this.nz - 1, Math.ceil(cz + rz)); z++)
      for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(this.ny - 1, Math.ceil(cy + ry)); y++)
        for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(this.nx - 1, Math.ceil(cx + rx)); x++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, dz = (z + 0.5 - cz) / rz;
          if (dx * dx + dy * dy + dz * dz > 1) continue;
          const p = fn ? fn(x, y, z) : part; if (p >= 0) this.put(x, y, z, p);
        }
  }
  clear(cx, cy, cz, rx, ry, rz) {
    for (let z = Math.max(0, Math.floor(cz - rz)); z <= Math.min(this.nz - 1, Math.ceil(cz + rz)); z++)
      for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(this.ny - 1, Math.ceil(cy + ry)); y++)
        for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(this.nx - 1, Math.ceil(cx + rx)); x++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, dz = (z + 0.5 - cz) / rz;
          if (dx * dx + dy * dy + dz * dz <= 1) this.del(x, y, z);
        }
  }
  box(x0, y0, z0, x1, y1, z1, part, fn) {          // [x0,x1) × [y0,y1) × [z0,z1)
    for (let z = Math.floor(z0); z < Math.ceil(z1); z++) for (let y = Math.floor(y0); y < Math.ceil(y1); y++) for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
      const p = fn ? fn(x, y, z) : part; if (p >= 0) this.put(x, y, z, p);
    }
  }
  // cono/cilindro fra due punti a e b con raggio r0 → r1 (estremi tondi)
  tube(a, b, r0, r1, part, fn) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L2 = dx * dx + dy * dy + dz * dz || 1, R = Math.max(r0, r1) + 1;
    const x0 = Math.floor(Math.min(a[0], b[0]) - R), x1 = Math.ceil(Math.max(a[0], b[0]) + R), y0 = Math.floor(Math.min(a[1], b[1]) - R), y1 = Math.ceil(Math.max(a[1], b[1]) + R), z0 = Math.floor(Math.min(a[2], b[2]) - R), z1 = Math.ceil(Math.max(a[2], b[2]) + R);
    for (let z = Math.max(0, z0); z <= Math.min(this.nz - 1, z1); z++) for (let y = Math.max(0, y0); y <= Math.min(this.ny - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(this.nx - 1, x1); x++) {
      const px = x + 0.5 - a[0], py = y + 0.5 - a[1], pz = z + 0.5 - a[2];
      const t = clamp((px * dx + py * dy + pz * dz) / L2, 0, 1), qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t, r = r0 + (r1 - r0) * t;
      if (qx * qx + qy * qy + qz * qz <= r * r) { const p = fn ? fn(x, y, z, t) : part; if (p >= 0) this.put(x, y, z, p); }
    }
  }
};

/* ------------------------------ superficie ------------------------------ */
const NB = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
V.NB = NB;
// solo i cubetti che si vedono da fuori. E = maschera delle facce esposte (bit f = faccia f libera)
V.surface = function (g) {
  const { nx, ny, nz } = g, idxOf = new Int32Array(nx * ny * nz).fill(-1), xs = [], ys = [], zs = [], ps = [], es = [];
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    if (!g.occ[(z * ny + y) * nx + x]) continue;
    let e = 0; for (let f = 0; f < 6; f++) if (!g.has(x + NB[f][0], y + NB[f][1], z + NB[f][2])) e |= 1 << f;
    if (!e) continue;
    idxOf[(z * ny + y) * nx + x] = xs.length; xs.push(x); ys.push(y); zs.push(z); ps.push(g.part[(z * ny + y) * nx + x]); es.push(e);
  }
  const s = { g, n: xs.length, X: Int16Array.from(xs), Y: Int16Array.from(ys), Z: Int16Array.from(zs), P: Uint8Array.from(ps), E: Uint8Array.from(es), idxOf };
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1, y1 = -1, z1 = -1;
  for (let i = 0; i < s.n; i++) { x0 = Math.min(x0, s.X[i]); x1 = Math.max(x1, s.X[i]); y0 = Math.min(y0, s.Y[i]); y1 = Math.max(y1, s.Y[i]); z0 = Math.min(z0, s.Z[i]); z1 = Math.max(z1, s.Z[i]); }
  s.box = { x0, y0, z0, x1: x1 + 1, y1: y1 + 1, z1: z1 + 1 };
  s.at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) ? -1 : idxOf[(z * ny + y) * nx + x];
  return s;
};

/* ------------------------------ atlante (rete 2D) ------------------------------ */
// coordinate locali (u,v) di un cubetto nella faccia f della scatola b (u verso destra, v verso il basso, visti da fuori)
V.faceUV = (f, x, y, z, b) => {
  const X = x - b.x0, Y = y - b.y0, Z = z - b.z0, W = b.x1 - b.x0, D = b.y1 - b.y0, H = b.z1 - b.z0;
  switch (f) { case 0: return [Y, H - 1 - Z]; case 1: return [D - 1 - Y, H - 1 - Z]; case 2: return [W - 1 - X, H - 1 - Z]; case 3: return [X, H - 1 - Z]; case 4: return [W - 1 - X, Y]; default: return [W - 1 - X, D - 1 - Y]; }   // alto e basso si 'ribaltano' dalla faccia davanti: stessa direzione orizzontale
};
V.faceDims = (f, b) => { const W = b.x1 - b.x0, D = b.y1 - b.y0, H = b.z1 - b.z0; return f < 2 ? [D, H] : f < 4 ? [W, H] : [W, D]; };
/* cfg: { prio:[f…], layout:{f:[ox,oy]}, uv?(f,x,y,z,box)→[u,v], mirror:'x'|'y', box? , labels?:{f:'testo'} } */
V.Atlas = class {
  constructor(s, cfg) {
    this.s = s; this.cfg = cfg; const b = this.box = cfg.box || s.box, uv = cfg.uv || V.faceUV;
    let W = 0, H = 0; this.faceRect = {};
    for (const f of cfg.prio) { const [w, h] = V.faceDims(f, b), [ox, oy] = cfg.layout[f]; this.faceRect[f] = { x: ox, y: oy, w: cfg.dims && cfg.dims[f] ? cfg.dims[f][0] : w, h: cfg.dims && cfg.dims[f] ? cfg.dims[f][1] : h }; W = Math.max(W, ox + this.faceRect[f].w); H = Math.max(H, oy + this.faceRect[f].h); }
    this.W = W; this.H = H; const n = s.n;
    this.face = new Int8Array(n).fill(-1); this.pix = new Int32Array(n).fill(-1);
    this.head = new Int32Array(W * H).fill(-1); this.nxt = new Int32Array(n).fill(-1);
    for (let i = 0; i < n; i++) {
      if (cfg.include && !cfg.include(i)) continue;
      for (const f of cfg.prio) if (s.E[i] & (1 << f)) {
        const [u, v] = uv(f, s.X[i], s.Y[i], s.Z[i], b), r = this.faceRect[f];
        if (u < 0 || v < 0 || u >= r.w || v >= r.h) continue;
        const p = (r.y + v) * W + r.x + u; this.face[i] = f; this.pix[i] = p; this.nxt[i] = this.head[p]; this.head[p] = i; break;
      }
    }
    this.base = new Uint8ClampedArray(W * H * 4); this.paint = new Uint8ClampedArray(W * H * 4);
    // cubetto speculare (3D) di ogni cubetto di superficie
    const mx = cfg.mirror === 'y' ? 1 : 0; this.mir = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      let x = s.X[i], y = s.Y[i];
      if (mx) y = b.y0 + b.y1 - 1 - y; else x = b.x0 + b.x1 - 1 - x;
      this.mir[i] = s.at(x, y, s.Z[i]);
    }
  }
  pixOfVox(i) { return this.pix[i]; }
  mirrorPix(p) { const i = this.head[p]; if (i < 0) return -1; const m = this.mir[i]; return m < 0 ? -1 : this.pix[m]; }
  faceAt(p) { const x = p % this.W, y = (p / this.W) | 0; for (const f in this.faceRect) { const r = this.faceRect[f]; if (x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h) return +f; } return -1; }
  // colore finale (0..255) del cubetto i: pittura sopra la base
  rgb(i, out) {
    const p = this.pix[i]; if (p < 0) { out[0] = out[1] = out[2] = 128; return out; }
    const o = p * 4, a = this.paint[o + 3] / 255;
    if (a <= 0) { out[0] = this.base[o]; out[1] = this.base[o + 1]; out[2] = this.base[o + 2]; return out; }
    out[0] = this.base[o] + (this.paint[o] - this.base[o]) * a; out[1] = this.base[o + 1] + (this.paint[o + 1] - this.base[o + 1]) * a; out[2] = this.base[o + 2] + (this.paint[o + 2] - this.base[o + 2]) * a; return out;
  }
  setBaseVox(i, r, g, b) { const p = this.pix[i]; if (p < 0) return; const o = p * 4; this.base[o] = r; this.base[o + 1] = g; this.base[o + 2] = b; this.base[o + 3] = 255; }
  clearPaint() { this.paint.fill(0); }
  // PNG della pittura (per salvare)
  paintToURL() {
    const c = document.createElement('canvas'); c.width = this.W; c.height = this.H; const g = c.getContext('2d');
    const im = g.createImageData(this.W, this.H); im.data.set(this.paint); g.putImageData(im, 0, 0); return c.toDataURL('image/png');
  }
  paintFromURL(url) {
    return new Promise(res => {
      if (!url) { this.clearPaint(); res(); return; }
      const im = new Image(); im.onload = () => {
        const c = document.createElement('canvas'); c.width = this.W; c.height = this.H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
        this.paint.set(g.getImageData(0, 0, this.W, this.H).data); res();
      }; im.onerror = () => { this.clearPaint(); res(); }; im.src = url;
    });
  }
};

/* ------------------------------ finiture ------------------------------ */
V.FINISH = {
  gloss:    { name: 'Lucida',     rough: 0.22, metal: 0.05, env: 0.85, mixW: 0 },
  matte:    { name: 'Opaca',      rough: 0.95, metal: 0.0,  env: 0.15, mixW: 0 },
  metallic: { name: 'Metallizzata', rough: 0.32, metal: 0.8, env: 1.0, mixW: 0 },
  pearl:    { name: 'Perlata',    rough: 0.28, metal: 0.35, env: 1.0, clear: 1, mixW: 0.14 },
  chrome:   { name: 'Cromata',    rough: 0.06, metal: 1.0,  env: 1.4, mixW: 0.35 },
  carbon:   { name: 'Carbonio',   rough: 0.3,  metal: 0.25, env: 0.9, clear: 1, carbon: 1 },
  satin:    { name: 'Satinata',   rough: 0.55, metal: 0.0,  env: 0.3, mixW: 0 },
  skin:     { name: 'Pelle',      rough: 0.8,  metal: 0.0,  env: 0.12, mixW: 0 }
};
V.FINISH_KEYS = ['gloss', 'matte', 'metallic', 'pearl', 'chrome', 'carbon'];
// colore con la finitura applicata (rgb 0..255); (x,y,z) servono per la trama del carbonio
V.finishRGB = (fin, rgb, x, y, z) => {
  const F = V.FINISH[fin] || V.FINISH.gloss;
  if (F.carbon) { const w = ((x >> 1) + (y >> 1) + (z >> 1)) & 1, l = w ? 30 : 20; return [l * 0.7 + rgb[0] * 0.05, l * 0.72 + rgb[1] * 0.05, l * 0.78 + rgb[2] * 0.05]; }
  if (F.mixW) return V.mix(rgb, [235, 238, 245], F.mixW);
  return rgb;
};

/* ------------------------------ mesh istanziata ------------------------------ */
V.makeEnv = function (renderer) {                                    // ambiente da studio (per riflessi di cromo, specchi e metallizzati)
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#9fb6d6'); gr.addColorStop(0.45, '#e8edf4'); gr.addColorStop(0.5, '#505a66'); gr.addColorStop(1, '#14181d');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#ffffff'; g.fillRect(40, 40, 90, 46); g.fillRect(290, 30, 120, 40); g.fillRect(180, 96, 50, 14);       // softbox
  g.fillStyle = '#ffd9b0'; g.fillRect(450, 60, 30, 70);
  const tex = new THREE.CanvasTexture(c); tex.mapping = THREE.EquirectangularReflectionMapping;
  try { const pm = new THREE.PMREMGenerator(renderer); const env = pm.fromEquirectangular(tex).texture; pm.dispose(); tex.dispose(); return env; } catch (e) { return null; }
};
V.material = function (fin, env) {
  const F = V.FINISH[fin] || V.FINISH.gloss;
  const m = F.clear ? new THREE.MeshPhysicalMaterial({ roughness: F.rough, metalness: F.metal, clearcoat: 1, clearcoatRoughness: 0.12 })
                    : new THREE.MeshStandardMaterial({ roughness: F.rough, metalness: F.metal });
  m.envMap = env || null; m.envMapIntensity = F.env; return m;
};
let _geo = null;
V.Mesh = class {
  // s = superficie; opt: { size, colorFn(i,out), finishFn(i)→chiave, env }
  constructor(s, opt) {
    this.s = s; this.opt = opt; this.size = opt.size || 1; const b = s.box; this.cx = (b.x0 + b.x1) / 2; this.cy = (b.y0 + b.y1) / 2; this.cz = (b.z0 + b.z1) / 2;
    this.group = new THREE.Group(); this.meshes = []; this.gOf = new Int16Array(s.n); this.kOf = new Int32Array(s.n); this.mats = {};
    this.build();
  }
  build() {
    const { s, opt } = this; _geo = _geo || new THREE.BoxGeometry(1, 1, 1);
    for (const m of this.meshes) { this.group.remove(m); m.dispose(); } this.meshes = [];
    const by = {}; for (let i = 0; i < s.n; i++) { const f = opt.finishFn ? opt.finishFn(i) : 'gloss'; (by[f] = by[f] || []).push(i); }
    const dummy = new THREE.Object3D(), col = new THREE.Color(), rgb = [0, 0, 0];
    Object.keys(by).forEach((f, gi) => {
      const list = by[f]; const mat = this.mats[f] || (this.mats[f] = V.material(f, opt.env)); mat.envMap = opt.env || null;
      const im = new THREE.InstancedMesh(_geo, mat, list.length); im.userData.list = list; im.userData.fin = f;
      list.forEach((i, k) => {
        dummy.position.set(-(s.X[i] + 0.5 - this.cx) * this.size, (s.Z[i] + 0.5 - this.cz) * this.size, (s.Y[i] + 0.5 - this.cy) * this.size); dummy.scale.setScalar(this.size * 0.999); dummy.updateMatrix(); im.setMatrixAt(k, dummy.matrix);
        this.gOf[i] = gi; this.kOf[i] = k; this.setCol(im, k, i, rgb, col);
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.frustumCulled = false;
      this.group.add(im); this.meshes.push(im);
    });
  }
  setCol(im, k, i, rgb, col) {
    const s = this.s, o = this.opt; o.colorFn(i, rgb);
    const fin = im.userData.fin, c = V.finishRGB(fin, rgb, s.X[i], s.Y[i], s.Z[i]);
    const sh = 0.94 + 0.06 * (((i * 2654435761) >>> 0) % 97) / 97;                 // leggera variazione per cubetto: aspetto "pixel art"
    col.setRGB(clamp(c[0] / 255 * sh, 0, 1), clamp(c[1] / 255 * sh, 0, 1), clamp(c[2] / 255 * sh, 0, 1)); im.setColorAt(k, col);
  }
  toWorld(x, y, z) { return new THREE.Vector3(-(x - this.cx) * this.size, (z - this.cz) * this.size, (y - this.cy) * this.size); }   // coordinate griglia (celle) → mondo
  // ricalcola il colore di alcuni cubetti (lista di indici di superficie) o di tutti
  recolor(list) {
    const rgb = [0, 0, 0], col = new THREE.Color(), s = this.s, touched = new Set();
    const run = i => { const im = this.meshes[this.gOf[i]]; this.setCol(im, this.kOf[i], i, rgb, col); touched.add(im); };
    if (list) for (const i of list) run(i); else for (let i = 0; i < s.n; i++) run(i);
    touched.forEach(im => { im.instanceColor.needsUpdate = true; });
  }
  dispose() { for (const m of this.meshes) { this.group.remove(m); m.dispose(); } this.meshes = []; Object.values(this.mats).forEach(m => m.dispose()); }
  // raggio (mondo) → cubetto di superficie colpito (indice) con la faccia colpita, oppure null. DDA sulla griglia.
  pick(origin, dir) {
    const s = this.s, g = s.g, k = 1 / this.size;
    const ox = -origin.x * k + this.cx, oy = origin.z * k + this.cy, oz = origin.y * k + this.cz, dx = -dir.x, dy = dir.z, dz = dir.y;
    let t0 = 0, t1 = 1e9; const lo = [0, 0, 0], hi = [g.nx, g.ny, g.nz], o = [ox, oy, oz], d = [dx, dy, dz];
    for (let a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo[a] || o[a] > hi[a]) return null; continue; }
      let ta = (lo[a] - o[a]) / d[a], tb = (hi[a] - o[a]) / d[a]; if (ta > tb) { const q = ta; ta = tb; tb = q; }
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null;
    }
    const e = 1e-4, px = ox + dx * (t0 + e), py = oy + dy * (t0 + e), pz = oz + dz * (t0 + e);
    let x = Math.floor(px), y = Math.floor(py), z = Math.floor(pz); x = clamp(x, 0, g.nx - 1); y = clamp(y, 0, g.ny - 1); z = clamp(z, 0, g.nz - 1);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = Math.abs(dx) < 1e-9 ? 1e9 : Math.abs(1 / dx), tdy = Math.abs(dy) < 1e-9 ? 1e9 : Math.abs(1 / dy), tdz = Math.abs(dz) < 1e-9 ? 1e9 : Math.abs(1 / dz);
    let tmx = Math.abs(dx) < 1e-9 ? 1e9 : (sx > 0 ? x + 1 - px : px - x) * tdx, tmy = Math.abs(dy) < 1e-9 ? 1e9 : (sy > 0 ? y + 1 - py : py - y) * tdy, tmz = Math.abs(dz) < 1e-9 ? 1e9 : (sz > 0 ? z + 1 - pz : pz - z) * tdz;
    let face = -1;
    for (let n = 0; n < 600; n++) {
      if (x < 0 || y < 0 || z < 0 || x >= g.nx || y >= g.ny || z >= g.nz) return null;
      if (g.occ[(z * g.ny + y) * g.nx + x]) { const i = s.idxOf[(z * g.ny + y) * g.nx + x]; if (i >= 0) return { i, face }; }
      if (tmx < tmy && tmx < tmz) { x += sx; tmx += tdx; face = sx > 0 ? 1 : 0; } else if (tmy < tmz) { y += sy; tmy += tdy; face = sy > 0 ? 3 : 2; } else { z += sz; tmz += tdz; face = sz > 0 ? 5 : 4; }
    }
    return null;
  }
};

/* ------------------------------ pittura ------------------------------ */
V.Paint = class {
  // at = atlante; maskFn(pixel)→bool (facoltativo: limita dove si può dipingere, es. solo il segmento scelto dell'auto)
  constructor(at, s) { this.at = at; this.s = s; this.mask = null; this.sym = false; this.hist = []; this.redoS = []; this.onChange = null; this.max = 40; }
  // applica 'a' (0..1) di colore rgba ai pixel della lista; mirror se simmetria
  put(pix, a, rgb, erase) {
    const at = this.at, P = at.paint, seen = this.sym ? new Set() : null; const touched = [];
    const one = (p, w) => {
      if (p < 0 || (this.mask && !this.mask(p))) return; const o = p * 4;
      if (erase) { P[o + 3] = Math.max(0, P[o + 3] - 255 * w * a); }
      else { const na = clamp(P[o + 3] / 255 + w * a * (1 - P[o + 3] / 255), 0, 1), wt = na > 0 ? w * a * (1 - P[o + 3] / 255) / na : 0; P[o] = P[o] + (rgb[0] - P[o]) * (P[o + 3] ? wt : 1); P[o + 1] = P[o + 1] + (rgb[1] - P[o + 1]) * (P[o + 3] ? wt : 1); P[o + 2] = P[o + 2] + (rgb[2] - P[o + 2]) * (P[o + 3] ? wt : 1); P[o + 3] = na * 255; }
      touched.push(p);
    };
    for (let k = 0; k < pix.length; k += 2) {
      const p = pix[k], w = pix[k + 1]; one(p, w);
      if (this.sym) { const m = at.mirrorPix(p); if (m >= 0 && m !== p && !seen.has(p * 4000003 + m)) { seen.add(p * 4000003 + m); one(m, w); } }
    }
    return touched;
  }
  // pennello tondo in pixel dell'atlante: restituisce [pixel, peso, …]
  discNet(cx, cy, r, hard) {
    const at = this.at, out = [], r2 = r * r, rr = Math.ceil(r), f = at.faceAt(cy * at.W + cx);
    const rc = at.faceRect[f]; if (!rc) return out;
    for (let y = Math.max(rc.y, cy - rr); y <= Math.min(rc.y + rc.h - 1, cy + rr); y++) for (let x = Math.max(rc.x, cx - rr); x <= Math.min(rc.x + rc.w - 1, cx + rr); x++) {
      const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy); if (d2 > r2 + 0.01) continue;
      const w = hard >= 0.99 ? 1 : clamp(1 - (Math.sqrt(d2) / Math.max(r, 0.5) - hard) / (1 - hard), 0, 1); if (w > 0 && at.head[y * at.W + x] >= 0) out.push(y * at.W + x, w);
    }
    return out;
  }
  // pennello sferico in 3D attorno al cubetto i
  discVox(i, r, hard) {
    const s = this.s, at = this.at, out = [], r2 = r * r, rr = Math.ceil(r), x0 = s.X[i], y0 = s.Y[i], z0 = s.Z[i], seen = new Set();
    for (let dz = -rr; dz <= rr; dz++) for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
      const d2 = dx * dx + dy * dy + dz * dz; if (d2 > r2 + 0.01) continue;
      const j = s.at(x0 + dx, y0 + dy, z0 + dz); if (j < 0) continue; const p = at.pix[j]; if (p < 0 || seen.has(p)) continue; seen.add(p);
      const w = hard >= 0.99 ? 1 : clamp(1 - (Math.sqrt(d2) / Math.max(r, 0.5) - hard) / (1 - hard), 0, 1); if (w > 0) out.push(p, w);
    }
    return out;
  }
  // riempimento: tutti i cubetti collegati (26 vicini sulla superficie) con lo stesso colore finale; restituisce i pixel
  fillFrom(i0, tol) {
    const s = this.s, at = this.at, tmp = [0, 0, 0], ref = at.rgb(i0, tmp).slice(), seen = new Uint8Array(s.n), stack = [i0], out = []; seen[i0] = 1; const part = s.P[i0];
    const near = (c) => Math.abs(c[0] - ref[0]) + Math.abs(c[1] - ref[1]) + Math.abs(c[2] - ref[2]) <= tol;
    while (stack.length) {
      const i = stack.pop(); out.push(at.pix[i], 1);
      for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy && !dz) continue; const j = s.at(s.X[i] + dx, s.Y[i] + dy, s.Z[i] + dz);
        if (j < 0 || seen[j] || s.P[j] !== part || at.pix[j] < 0) continue; seen[j] = 1;
        if (near(at.rgb(j, tmp))) stack.push(j);
      }
    }
    return out;
  }
  // storia: istantanea della pittura (e dello stato dei parametri passato da fuori)
  snap(extra) { return { paint: this.at.paint.slice(), extra: extra || null }; }
  push(extra) { this.hist.push(this.snap(extra)); if (this.hist.length > this.max) this.hist.shift(); this.redoS = []; }
  undo(cur) { if (this.hist.length < 1) return null; this.redoS.push(this.snap(cur)); const h = this.hist.pop(); this.at.paint.set(h.paint); return h; }
  redo(cur) { if (!this.redoS.length) return null; this.hist.push(this.snap(cur)); const h = this.redoS.pop(); this.at.paint.set(h.paint); return h; }
  clearHist() { this.hist = []; this.redoS = []; }
};

/* ------------------------------ figure per pennelli, adesivi e testo (bitmap alfa) ------------------------------ */
V.STAMPS = {
  star:   (g, s) => { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? s * 0.2 : s * 0.5; g.lineTo(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r); } g.closePath(); g.fill(); },
  bolt:   (g, s) => { g.beginPath(); g.moveTo(s * 0.6, 0); g.lineTo(s * 0.15, s * 0.58); g.lineTo(s * 0.46, s * 0.58); g.lineTo(s * 0.34, s); g.lineTo(s * 0.86, s * 0.38); g.lineTo(s * 0.54, s * 0.38); g.closePath(); g.fill(); },
  arrow:  (g, s) => { g.beginPath(); g.moveTo(0, s * 0.35); g.lineTo(s * 0.55, s * 0.35); g.lineTo(s * 0.55, s * 0.1); g.lineTo(s, s * 0.5); g.lineTo(s * 0.55, s * 0.9); g.lineTo(s * 0.55, s * 0.65); g.lineTo(0, s * 0.65); g.closePath(); g.fill(); },
  heart:  (g, s) => { g.beginPath(); g.moveTo(s / 2, s * 0.9); g.bezierCurveTo(-s * 0.1, s * 0.45, s * 0.2, -s * 0.05, s / 2, s * 0.3); g.bezierCurveTo(s * 0.8, -s * 0.05, s * 1.1, s * 0.45, s / 2, s * 0.9); g.fill(); },
  flame:  (g, s) => { g.beginPath(); g.moveTo(s * 0.5, 0); g.bezierCurveTo(s * 0.9, s * 0.35, s * 0.95, s * 0.6, s * 0.7, s * 0.9); g.quadraticCurveTo(s * 0.5, s * 1.05, s * 0.3, s * 0.9); g.bezierCurveTo(s * 0.05, s * 0.6, s * 0.3, s * 0.35, s * 0.5, 0); g.fill(); },
  chevron:(g, s) => { g.beginPath(); g.moveTo(0, s * 0.2); g.lineTo(s * 0.5, s * 0.7); g.lineTo(s, s * 0.2); g.lineTo(s, s * 0.45); g.lineTo(s * 0.5, s * 0.95); g.lineTo(0, s * 0.45); g.closePath(); g.fill(); },
  ring:   (g, s) => { g.beginPath(); g.arc(s / 2, s / 2, s * 0.46, 0, 7); g.arc(s / 2, s / 2, s * 0.28, 0, 7, true); g.fill('evenodd'); },
  diamond:(g, s) => { g.beginPath(); g.moveTo(s / 2, 0); g.lineTo(s, s / 2); g.lineTo(s / 2, s); g.lineTo(0, s / 2); g.closePath(); g.fill(); },
  cross:  (g, s) => { g.fillRect(s * 0.38, 0, s * 0.24, s); g.fillRect(0, s * 0.38, s, s * 0.24); },
  checker:(g, s) => { const n = 4, c = s / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if ((x + y) & 1) g.fillRect(x * c, y * c, c, c); },
  stripes:(g, s) => { for (let k = 0; k < 3; k++) g.fillRect(0, s * (0.08 + k * 0.33), s, s * 0.17); },
  dots:   (g, s) => { for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { g.beginPath(); g.arc(s * (0.17 + x * 0.33), s * (0.17 + y * 0.33), s * 0.1, 0, 7); g.fill(); } }
};
// bitmap alfa (canvas) di un adesivo o di un testo di lato 'size' pixel; restituisce {w,h,a:Uint8Array(0/255)}
V.stampBitmap = function (kind, size, text, rot) {
  const s = Math.max(3, Math.round(size)); let w = s, h = s, c = document.createElement('canvas'), g;
  if (kind === 'text') {
    const t = String(text || '1').slice(0, 6); c.width = 10; c.height = 10; g = c.getContext('2d'); g.font = '900 ' + s + 'px "Formula1 Display",Arial Black,sans-serif'; w = Math.max(2, Math.ceil(g.measureText(t).width)); h = Math.ceil(s * 1.15);
    c = document.createElement('canvas'); c.width = w; c.height = h; g = c.getContext('2d'); g.font = '900 ' + s + 'px "Formula1 Display",Arial Black,sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(t, 0, h / 2 + 0.5);
  } else { c.width = w; c.height = h; g = c.getContext('2d'); g.fillStyle = '#000'; (V.STAMPS[kind] || V.STAMPS.star)(g, s); }
  if (rot) { const r = document.createElement('canvas'), d = Math.ceil(Math.hypot(w, h)); r.width = r.height = d; const q = r.getContext('2d'); q.translate(d / 2, d / 2); q.rotate(rot); q.drawImage(c, -w / 2, -h / 2); c = r; w = h = d; }
  const px = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, a = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3] > 110 ? 255 : 0;
  return { w, h, a };
};
// linea di Bresenham in pixel (cx,cy) → lista di punti
V.linePts = function (x0, y0, x1, y1) { const out = []; let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy; for (let n = 0; n < 4000; n++) { out.push(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } return out; };
})();
