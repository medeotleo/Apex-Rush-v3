/* =====================================================================
   voxview.js — viewer 3D per la sezione CUSTOM (three.js): orbita, zoom, pan, rotazione automatica, reset camera, luce da studio.
   Un dito/mouse = orbita (o pittura, se modePaint è attivo); due dita = zoom a pizzico + pan; rotella = zoom; tasto destro/centrale = pan.
   Il viewer non conosce i modelli: riceve THREE.Object3D (set) e chiama i callback (onTool, onTap, onHover) con il raggio dal punto toccato.
   ===================================================================== */
(function () {
'use strict';
const V = window.Vox;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

V.Viewer = class {
  constructor(canvas, opt) {
    this.canvas = canvas; this.opt = opt || {}; this.ok = false;
    this.yaw = 0.5; this.pitch = 0.18; this.dist = 200; this.tx = 0; this.ty = 0; this.tz = 0; this.home = null;
    this.auto = true; this.autoSpeed = 0.5; this.modePaint = false; this.pointers = new Map(); this.idle = 0; this.running = false; this.raf = 0; this.last = 0; this.tap = null; this.anim = null;
    try { this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (e) { return; }
    this.ok = true;
    const r = this.renderer; r.setClearColor(0x000000, 0);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(30, 1, 1, 4000); this.env = V.makeEnv(r); this.scene.environment = null;
    this.scene.add(new THREE.HemisphereLight(0xe6eeff, 0x4a4f5c, 0.85));
    const key = new THREE.DirectionalLight(0xffffff, 0.8); key.position.set(-90, 160, 120); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xff9a9a, 0.35); rim.position.set(110, 50, -130); this.scene.add(rim);
    this.content = new THREE.Group(); this.scene.add(this.content);
    this.floor = this.mkFloor(); this.scene.add(this.floor);
    this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(canvas);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; });
    canvas.style.touchAction = 'none';
    const on = (t, f, o) => canvas.addEventListener(t, f, o);
    on('pointerdown', e => this.down(e)); on('pointermove', e => this.move(e)); on('pointerup', e => this.up(e)); on('pointercancel', e => this.up(e, true));
    on('wheel', e => { e.preventDefault(); this.dist = clamp(this.dist * Math.exp(e.deltaY * 0.0012), this.minD, this.maxD); this.touch(); }, { passive: false });
    on('contextmenu', e => e.preventDefault());
  }
  mkFloor() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = -1; return m;
  }
  // sostituisce i modelli mostrati. box = {cx,cy,cz,r} per inquadrare (r = raggio che contiene il modello)
  set(objs, frame) {
    this.content.clear(); (objs || []).forEach(o => this.content.add(o));
    if (frame) this.frameTo(frame, true);
  }
  frameTo(f, now) {
    this.home = f; this.minD = f.r * 0.6; this.maxD = f.r * 6; this.floor.position.set(f.cx, f.floorY !== undefined ? f.floorY : f.cy - f.r * 0.5, f.cz); this.floor.scale.setScalar(f.r * 2.4);
    this.goto({ tx: f.cx, ty: f.cy, tz: f.cz, dist: this.fitDist(f.r), yaw: f.yaw !== undefined ? f.yaw : this.yaw, pitch: f.pitch !== undefined ? f.pitch : this.pitch }, now ? 0 : 0.45);
  }
  fitDist(r) { const fov = this.camera.fov * Math.PI / 180, asp = this.camera.aspect || 1, vf = asp < 1 ? Math.atan(Math.tan(fov / 2) * asp) : fov / 2; return r / Math.sin(vf) * 1.02; }
  reset() { if (this.home) this.frameTo(this.home, false); }
  goto(s, dur) {
    if (!dur) { Object.assign(this, s); this.anim = null; this.touch(); return; }
    const from = { tx: this.tx, ty: this.ty, tz: this.tz, dist: this.dist, yaw: this.yaw, pitch: this.pitch };
    if (s.yaw !== undefined) { let d = s.yaw - from.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); s = Object.assign({}, s, { yaw: from.yaw + d }); }
    this.anim = { from, to: s, t: 0, dur }; this.touch();
  }
  touch() { this.idle = 0; this.dirty = true; this.start(); }
  fit() {
    if (!this.ok) return; const w = Math.max(2, this.canvas.clientWidth), h = Math.max(2, this.canvas.clientHeight), dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.home && !this.userMoved) { this.reframe(); if (this.anim && this.anim.to.dist !== undefined) this.anim.to.dist = this.dist; } this.dirty = true;
  }
  reframe() { if (this.home) this.dist = this.fitDist(this.home.r); this.start(); }
  start() { if (this.ok && !this.running) { this.running = true; this.last = performance.now(); this.raf = requestAnimationFrame(t => this.loop(t)); } }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
  loop(t) {
    if (!this.running) return;
    if (this.canvas.offsetParent === null && !this.opt.alwaysOn) { this.running = false; return; }          // pagina nascosta: niente rendering
    const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t; this.idle += dt;
    if (this.anim) { const a = this.anim; a.t += dt; const k = clamp(a.t / a.dur, 0, 1), e = k * k * (3 - 2 * k); for (const key in a.to) this[key] = a.from[key] + (a.to[key] - a.from[key]) * e; if (k >= 1) this.anim = null; this.dirty = true; }
    if (this.auto && this.idle > 1.2 && !this.pointers.size && !this.anim) { this.yaw += dt * this.autoSpeed; this.dirty = true; }
    if (this.dirty && !this.lost) {
      this.dirty = false; const cp = Math.cos(this.pitch);
      this.camera.position.set(this.tx + this.dist * Math.sin(this.yaw) * cp, this.ty + this.dist * Math.sin(this.pitch), this.tz + this.dist * Math.cos(this.yaw) * cp); this.camera.lookAt(this.tx, this.ty, this.tz);
      if (this.opt.onFrame) this.opt.onFrame(dt);
      this.renderer.render(this.scene, this.camera);
    }
    if (this.auto || this.anim || this.pointers.size || this.dirty || this.idle < 3 || this.opt.always) this.raf = requestAnimationFrame(t2 => this.loop(t2)); else this.running = false;
  }
  /* ----- puntatori ----- */
  rayAt(cx, cy) {
    const r = this.canvas.getBoundingClientRect(), x = (cx - r.left) / r.width * 2 - 1, y = -((cy - r.top) / r.height * 2 - 1);
    const rc = new THREE.Raycaster(); this.camera.updateMatrixWorld(); rc.setFromCamera({ x, y }, this.camera); return { origin: rc.ray.origin.clone(), dir: rc.ray.direction.clone() };
  }
  down(e) {
    this.canvas.setPointerCapture && this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), btn: e.button, shift: e.shiftKey });
    this.idle = 0; this.anim = null; this.start();
    if (this.pointers.size === 1) {
      const wantPaint = this.modePaint && e.button === 0 && !e.shiftKey;
      this.painting = wantPaint; if (wantPaint && this.opt.onTool) this.opt.onTool('down', e);
    } else if (this.painting) { this.painting = false; if (this.opt.onTool) this.opt.onTool('cancel', e); }
    if (this.pointers.size === 2) { const [a, b] = [...this.pointers.values()]; this.pd = Math.hypot(a.x - b.x, a.y - b.y); this.pm = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  }
  move(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) { if (this.opt.onHover && e.pointerType !== 'touch') this.opt.onHover(e); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; this.idle = 0;
    if (this.painting) { if (this.opt.onTool) this.opt.onTool('move', e); return; }
    if (this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (this.pd > 0 && d > 0) this.dist = clamp(this.dist * this.pd / d, this.minD || 1, this.maxD || 5000); this.pd = d;
      this.pan(m.x - this.pm.x, m.y - this.pm.y); this.pm = m; this.userMoved = true;
    } else if (p.btn === 2 || p.btn === 1 || p.shift) { this.pan(dx, dy); this.userMoved = true; }
    else { this.yaw -= dx * 0.009; this.pitch = clamp(this.pitch + dy * 0.007, -1.35, 1.35); this.userMoved = true; }
    this.dirty = true;
  }
  pan(dx, dy) {
    const k = 2 * this.dist * Math.tan(this.camera.fov * Math.PI / 360) / Math.max(1, this.canvas.clientHeight), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch);
    const rx = cy, rz = -sy, ux = -sy * sp, uy = cp, uz = -cy * sp;           // destra e alto della camera
    this.tx += (-rx * dx + ux * dy) * k; this.ty += uy * dy * k; this.tz += (-rz * dx + uz * dy) * k;
  }
  up(e, cancel) {
    const p = this.pointers.get(e.pointerId); if (!p) return; this.pointers.delete(e.pointerId);
    if (this.painting && this.pointers.size === 0) { this.painting = false; if (this.opt.onTool) this.opt.onTool(cancel ? 'cancel' : 'up', e); return; }
    if (!cancel && this.pointers.size === 0 && performance.now() - p.t < 380 && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 7 && this.opt.onTap) this.opt.onTap(e);
    if (this.pointers.size === 1) { const q = [...this.pointers.values()][0]; this.pd = 0; q.sx = q.x; q.sy = q.y; }
    this.idle = 0; this.start();
  }
  dispose() { this.stop(); if (this.ro) this.ro.disconnect(); try { this.renderer.dispose(); } catch (e) {} }
};
})();
