/* Слишком влюблён — the 3D house: static geometry merged per material, doors, props, lights, Mansur's sprite. */
(function () {
  'use strict';
  const SLV = window.SLV, THREE = window.THREE, TX = SLV.TX;
  const T = SLV.TILE, WH = SLV.WALL_H, WT = SLV.WALL_T, HW = SLV.DOOR_W / 2, DH = SLV.DOOR_H, ARCH_H = 2.45;
  const PX = [1, 0, 0], NX = [-1, 0, 0], PZ = [0, 0, 1], NZ = [0, 0, -1], UY = [0, 1, 0];
  // colours are written as sRGB hex; the renderer works in linear light
  const LC = SLV.LC = hex => new THREE.Color(hex).convertSRGBToLinear();
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  const MDEF = {
    ceiling: { t: 'ceiling' },
    trim: { t: 'wood', color: 0x3a2416 }, trimWhite: { t: 'plain', color: 0xe4ded2 },
    wood: { t: 'wood', color: 0x7a5236 }, woodDark: { t: 'wood', color: 0x3e271a }, woodLight: { t: 'wood', color: 0xb08a62 },
    cardboard: { t: 'wood', color: 0xb08a56 }, white: { t: 'plain', color: 0xe4e0d8 },
    porcelain: { t: 'plain', color: 0xf0f3f4, shininess: 70, specular: 0x555555 },
    metal: { t: 'plain', color: 0xa8aeb6, shininess: 60, specular: 0x666666 },
    metalDark: { t: 'plain', color: 0x3a3e44, shininess: 40, specular: 0x333333 },
    gold: { t: 'plain', color: 0xd4af37, shininess: 80, specular: 0x886622 },
    black: { color: 0x141414 }, rose: { color: 0xc8102e, emissive: 0x200004 }, stem: { color: 0x2f6a3a },
    sheet: { t: 'fabric', color: 0xf2ece4 }, blanket: { t: 'fabric', color: 0xb04a66 }, pillow: { t: 'fabric', color: 0xf7d8e2 },
    sofa: { t: 'fabric', color: 0x6a2a3e }, armchair: { t: 'fabric', color: 0x2f4a5a }, coat: { t: 'fabric', color: 0x3a3a46 },
    cloth: { t: 'fabric', color: 0x8a1a2a }, tablecloth: { t: 'fabric', color: 0xf0e8dc },
    stone: { t: 'stone', color: 0x9a948c }, stoneTop: { t: 'stone', color: 0x4a4a50, shininess: 40, specular: 0x333333 },
    bricks: { t: 'bricks' }, leaves: { t: 'needles' },
    door: { t: 'door', color: 0x6b4a35 }, frontDoor: { t: 'frontDoor' },
    wardrobe: { t: 'wardrobe', color: 0x6a4630 }, locker: { t: 'wardrobe', color: 0x6a7a82 },
    drawers: { t: 'drawers', color: 0x7a5236 }, books: { t: 'books' }, fridge: { t: 'fridge' }, cabinet: { t: 'cabinet', color: 0xe8e2d2 },
    laptop: { t: 'laptop', basic: true }, mirror: { t: 'mirror', shininess: 60, specular: 0x2a2a2a },
    poster: { t: 'poster' }, banner: { t: 'banner' }, calendar: { t: 'calendar' }, ticket: { t: 'ticket' }, menu: { t: 'menu' }, doormat: { t: 'doormat' },
    keypad: { t: 'keypad' }, windowNight: { t: 'windowNight', basic: true, fog: false }, curtain: { t: 'curtain', side: true },
    showerCurtain: { t: 'showerCurtain', side: true, transparent: true, opacity: 0.9 },
    photos: { t: 'photos' }, bigPhoto: { t: 'bigPhoto' }, note: { t: 'note' }, gift: { t: 'gift' },
    heartBox: { t: 'heartBox' }, toolbox: { t: 'toolbox' }, cakeSide: { t: 'cakeSide' }, cakeTop: { t: 'cakeTop' },
    rugRound: { t: 'rugRound', alphaTest: 0.5 }, rugPersian: { t: 'rugPersian' },
    candle: { color: 0xf3ead8, emissive: 0x2a1e0c }, bulbWarm: { color: 0xffd38a, basic: true },
    screenOff: { color: 0x0b0b10, shininess: 90, specular: 0x444444 },
    clockFace: { t: 'clockFace' }, runner: { t: 'runner' }, lampShade: { t: 'fabric', color: 0xcfc3a8 },
    moon: { basic: true, t: 'moonPatch', color: 0x6f86ff, transparent: true, opacity: 0.3, additive: true }
  };
  const TEXFN = {
    ceiling: () => TX.ceiling(), wood: () => TX.wood(), fabric: () => TX.fabric(), plain: () => TX.plain(), stone: () => TX.stone(), bricks: () => TX.bricks(),
    needles: () => TX.needles(), door: () => TX.door(), frontDoor: () => TX.frontDoor(), wardrobe: () => TX.wardrobe(), drawers: () => TX.drawers(),
    books: () => TX.books(), cabinet: () => TX.cabinet(), laptop: () => TX.laptop(), tv: () => TX.tv(), mirror: () => TX.mirror(), poster: () => TX.poster(),
    banner: () => TX.banner(), calendar: () => TX.calendar(), ticket: () => TX.ticket(), menu: () => TX.menu(), doormat: () => TX.doormat(),
    keypad: () => TX.keypad(), windowNight: () => TX.windowNight(), curtain: () => TX.curtain(), showerCurtain: () => TX.showerCurtain(),
    note: () => TX.note(), gift: () => TX.gift(), heartBox: () => TX.heartBox(), toolbox: () => TX.toolbox(), cakeSide: () => TX.cakeSide(),
    cakeTop: () => TX.cakeTop(), rugRound: () => TX.rugRound(), rugPersian: () => TX.rugPersian(), glow: () => TX.glow(), flame: () => TX.flame(),
    clockFace: () => TX.clockFace(), runner: () => TX.runner(),
    fire: () => TX.fire(), heart: () => TX.heartSprite(), moonPatch: () => TX.moonPatch(), blob: () => TX.blob(), phoneScreen: () => TX.phoneScreen()
  };

  const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
  function View(canvas, world, assets) {
    this.w = world; this.L = world.L; this.A = assets;
    this.texCache = {}; this.mats = {}; this.buckets = {}; this.flames = []; this.glows = {}; this.items = {};
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setClearColor(0x04050a);
    r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; this.shadowsOn = true;
    this.maxAniso = r.capabilities.getMaxAnisotropy ? r.capabilities.getMaxAnisotropy() : 1;
    const s = this.scene = new THREE.Scene();
    s.fog = new THREE.FogExp2(LC(0x05060c), 0.06);
    const cam = this.camera = new THREE.PerspectiveCamera(68, 1, 0.05, 70);
    cam.rotation.order = 'YXZ'; s.add(cam);
    this.buildLights(); this.buildShell(); this.buildFurniture(); this.buildDecor(); this.flush();
    this.buildDoors(); this.buildItems(); this.buildMansur(); this.buildOutside();
    this.brightness = 1; this.setBrightness(1);
  }
  const V = View.prototype;

  /* ---------- textures, materials, buckets ---------- */
  V.tex = function (name) {
    if (this.texCache[name]) return this.texCache[name];
    let c;
    if (name.startsWith('wall_')) c = TX.wallpaper(name.slice(5));
    else if (name.startsWith('floor_')) c = TX.floor(name.slice(6));
    else if (name === 'photos') c = TX.photoAtlas(this.A.photos);
    else if (name === 'bigPhoto') c = TX.bigPhoto(this.A.big);
    else if (name === 'fridge') c = TX.fridge(this.A.photos[1]);
    else c = TEXFN[name]();
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.encoding = THREE.sRGBEncoding;
    t.anisotropy = Math.min(8, this.maxAniso);
    return (this.texCache[name] = t);
  };
  V.mat = function (key) {
    if (this.mats[key]) return this.mats[key];
    let d = MDEF[key];
    if (!d && key.startsWith('wall_')) d = { t: key };
    if (!d && key.startsWith('floor_')) d = { t: key, shininess: key === 'floor_a' || key === 'floor_k' ? 40 : 12, specular: 0x222222 };
    const P = {};
    if (d.t) P.map = this.tex(d.t);
    if (d.color !== undefined) P.color = LC(d.color);
    if (d.side) P.side = THREE.DoubleSide;
    if (d.transparent) { P.transparent = true; P.opacity = d.opacity; P.depthWrite = false; }
    if (d.alphaTest) P.alphaTest = d.alphaTest;
    if (d.fog === false) P.fog = false;
    if (d.additive) P.blending = THREE.AdditiveBlending;
    let m;
    if (d.basic) m = new THREE.MeshBasicMaterial(P);
    else {
      P.shininess = d.shininess || 6; P.specular = LC(d.specular !== undefined ? d.specular : 0x1a1a1a);
      if (d.emissive) P.emissive = LC(d.emissive);
      m = new THREE.MeshPhongMaterial(P);
    }
    return (this.mats[key] = m);
  };
  V.bucket = function (key) { return this.buckets[key] || (this.buckets[key] = { p: [], n: [], uv: [] }); };
  // rectangle centred at c, spanning r (width) and u (height); normal = r x u
  V.rect = function (key, c, r, u, w, h, o) {
    o = o || {};
    if (o.rot) { const ca = Math.cos(o.rot), sa = Math.sin(o.rot); const r2 = [r[0] * ca + u[0] * sa, r[1] * ca + u[1] * sa, r[2] * ca + u[2] * sa]; u = [u[0] * ca - r[0] * sa, u[1] * ca - r[1] * sa, u[2] * ca - r[2] * sa]; r = r2; }
    const hw = w / 2, hh = h / 2, P = [];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push([c[0] + r[0] * hw * a + u[0] * hh * b, c[1] + r[1] * hw * a + u[1] * hh * b, c[2] + r[2] * hw * a + u[2] * hh * b]);
    let UV;
    if (o.uv) { const [u0, v0, u1, v1] = o.uv; UV = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; }
    else if (o.fit) { const k = o.rep || 1; UV = [[0, 0], [k, 0], [k, 1], [0, 1]]; }
    else { const su = o.su || o.s || 1, sv = o.sv || o.s || 1; UV = P.map(p => [dot(p, r) * su, dot(p, u) * sv]); }
    const n = cross(r, u), b = this.bucket(key);
    for (const i of [0, 1, 2, 0, 2, 3]) { b.p.push(P[i][0], P[i][1], P[i][2]); b.n.push(n[0], n[1], n[2]); b.uv.push(UV[i][0], UV[i][1]); }
  };
  V.box = function (key, x0, y0, z0, x1, y1, z1, o) {
    o = o || {};
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, s = o.s || 1;
    const F = [['px', [x1, cy, cz], NZ, UY, dz, dy], ['nx', [x0, cy, cz], PZ, UY, dz, dy], ['py', [cx, y1, cz], PX, NZ, dx, dz],
      ['ny', [cx, y0, cz], PX, PZ, dx, dz], ['pz', [cx, cy, z1], PX, UY, dx, dy], ['nz', [cx, cy, z0], NX, UY, dx, dy]];
    for (const [n, c, r, u, w, h] of F) {
      if (o.skip && o.skip.indexOf(n) >= 0) continue;
      if (o.front && o.front[0] === n) this.rect(o.front[1], c, r, u, w, h, { fit: true, rep: o.front[2] ? Math.max(1, Math.round(w / o.front[2])) : 1 });
      else this.rect(key, c, r, u, w, h, { s });
    }
  };
  const FACE = { W: 'nx', E: 'px', N: 'nz', S: 'pz' };
  V.geom = function (key, g, m) {
    if (g.index) g = g.toNonIndexed();
    if (m) g.applyMatrix4(m);
    const b = this.bucket(key), p = g.attributes.position.array, n = g.attributes.normal.array, uv = g.attributes.uv ? g.attributes.uv.array : null;
    for (let i = 0; i < p.length / 3; i++) { b.p.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); b.n.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); b.uv.push(uv ? uv[i * 2] : 0, uv ? uv[i * 2 + 1] : 0); }
  };
  const M4 = (x, y, z, ry, sx, sy, sz) => { const m = new THREE.Matrix4(); m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), new THREE.Vector3(sx || 1, sy || 1, sz || 1)); return m; };
  V.cyl = function (key, x, y0, z, r0, r1, h, seg) { this.geom(key, new THREE.CylinderGeometry(r1, r0, h, seg || 10, 1), M4(x, y0 + h / 2, z)); };
  V.ball = function (key, x, y, z, r, seg) { this.geom(key, new THREE.SphereGeometry(r, seg || 8, Math.max(4, (seg || 8) - 2)), M4(x, y, z)); };
  // a box with rounded edges and soft shading: cushions, mattresses, porcelain
  V.soft = function (key, x0, y0, z0, x1, y1, z1, r, s) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, hx = w / 2, hy = h / 2, hz = d / 2, k = s || 1;
    r = Math.max(0.004, Math.min(r || 0.05, hx - 0.002, hy - 0.002, hz - 0.002));
    const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    const snap = (v, half) => (Math.abs(v) > half - 1e-6 ? v : Math.sign(v) * (half - r));      // the inner ring sits where the rounding starts
    const cl = (v, m) => Math.max(-m, Math.min(m, v));
    const ox = (x0 + x1) / 2, oy = (y0 + y1) / 2, oz = (z0 + z1) / 2;
    for (let i = 0; i < P.count; i++) {
      let x = snap(P.getX(i), hx), y = snap(P.getY(i), hy), z = snap(P.getZ(i), hz);
      const cx = cl(x, hx - r), cy = cl(y, hy - r), cz = cl(z, hz - r);
      let nx = x - cx, ny = y - cy, nz = z - cz; const l = Math.hypot(nx, ny, nz);
      if (l > 1e-7) { nx /= l; ny /= l; nz /= l; x = cx + nx * r; y = cy + ny * r; z = cz + nz * r; N.setXYZ(i, nx, ny, nz); }
      x += ox; y += oy; z += oz; P.setXYZ(i, x, y, z);
      const f = (i / 16) | 0;                                  // 16 corners to a side; map the cloth by where it is in the room
      if (f < 2) U.setXY(i, z * k, y * k); else if (f < 4) U.setXY(i, x * k, z * k); else U.setXY(i, x * k, y * k);
    }
    this.geom(key, g);
  };
  // a plump ellipsoid: pillows, shoes, a folded coat
  V.puff = function (key, x, y, z, sx, sy, sz, ry) {
    const g = new THREE.SphereGeometry(1, 16, 10), U = g.attributes.uv;
    for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 3, U.getY(i) * 2);
    this.geom(key, g, M4(x, y, z, ry || 0, sx, sy, sz));
  };
  V.flush = function () {
    for (const k in this.buckets) {
      const b = this.buckets[k]; if (!b.p.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, this.mat(k)); mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      const md = MDEF[k] || {}, solid = !(md.basic || md.transparent || md.additive || md.side || md.alphaTest);
      if (md.transparent || md.additive) mesh.renderOrder = 2;
      mesh.castShadow = solid && k !== 'ceiling' && !k.startsWith('floor_'); mesh.receiveShadow = !md.basic && !md.transparent;
      this.scene.add(mesh);
    }
    this.buckets = {};
  };

  /* ---------- lights ---------- */
  V.buildLights = function () {
    const s = this.scene;
    this.amb = new THREE.AmbientLight(LC(0x8088c0), 1); s.add(this.amb);
    this.aura = new THREE.PointLight(LC(0xc4c8ee), 1, 6, 1.5); this.camera.add(this.aura);
    const sp = this.torch = new THREE.SpotLight(LC(0xfff0d8), 0, 20, 0.6, 0.6, 1.3);
    sp.position.set(0.15, -0.2, 0.05); this.camera.add(sp); sp.target.position.set(0, -1.15, -5); this.camera.add(sp.target);
    sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.camera.near = 0.12; sp.shadow.camera.far = 20; sp.shadow.bias = -0.0012; sp.shadow.normalBias = 0.02;
    const pl = (col, i, d, x, y, z) => { const l = new THREE.PointLight(LC(col), i, d, 1.5); l.position.set(x, y, z); l.base = i; s.add(l); return l; };
    this.lShrine = pl(0xffa860, 2.6, 11, 22, 1.5, 1.4);
    this.lDining = pl(0xffb070, 2.0, 10, 16, 1.5, 17);
    this.lFire = pl(0xff8038, 3.2, 11, 24.4, 0.9, 22.6);
    this.lTv = pl(0x7aa8ff, 1.5, 8, 32.9, 1.2, 16);
    this.scare = 0;
  };
  const AMB = 0.34, AURA = 0.55, AURA_T = 0.2, TORCH = 2.2;
  V.applyLight = function () {
    const b = this.brightness;
    this.amb.intensity = AMB * b; this.aura.intensity = (this.torchOn ? AURA_T : AURA) * b + this.scare * 2.2;
    this.scene.fog.density = 0.055 / Math.sqrt(b);
  };
  V.setBrightness = function (b) { this.brightness = b; this.applyLight(); };
  V.setTorch = function (on) {
    this.torchOn = !!on; this.torch.intensity = on ? TORCH : 0; this.applyLight();
    this.renderer.shadowMap.autoUpdate = !!on && this.shadowsOn; if (on) this.renderer.shadowMap.needsUpdate = true;
  };
  V.setScare = function (k) { this.scare = k; this.applyLight(); };
  V.setShadows = function (on) {
    if (this.shadowsOn === !!on) return; this.shadowsOn = !!on; this.torch.castShadow = !!on;
    this.renderer.shadowMap.autoUpdate = !!on && this.torchOn; this.renderer.shadowMap.needsUpdate = true;
  };
  // a ray through a point of the screen (x, y in -1..1), for taps on things
  V.ray = function (nx, ny) {
    this.camera.updateMatrixWorld();
    const rc = this._rc || (this._rc = new THREE.Raycaster()); rc.setFromCamera({ x: nx, y: ny }, this.camera);
    const o = rc.ray.origin, d = rc.ray.direction; return { ox: o.x, oy: o.y, oz: o.z, dx: d.x, dy: d.y, dz: d.z };
  };

  /* ---------- walls, floors, ceiling, windows ---------- */
  V.buildShell = function () {
    const L = this.L;
    // merge consecutive arch edges into wide openings
    const arches = L.segs.filter(s => s.kind === 'arch').sort((a, b) => (a.orient < b.orient ? -1 : a.orient > b.orient ? 1 : a.line - b.line || a.s0 - b.s0));
    const runs = [];
    for (const s of arches) { const l = runs[runs.length - 1]; if (l && l.orient === s.orient && l.line === s.line && Math.abs(l.s1 - s.s0) < 1e-6 && l.a === s.a && l.b === s.b) l.s1 = s.s1; else runs.push(Object.assign({}, s)); }
    const other = L.segs.filter(s => s.kind !== 'arch');
    const faceOf = (s, side) => {
      const room = side < 0 ? s.a : s.b; if (!room) return null;
      const off = side * WT / 2;
      if (s.orient === 'h') return { key: 'wall_' + room, along: 0, pos: z => [0, 0, s.line + off], r: side < 0 ? NX : PX, n: side < 0 ? NZ : PZ };
      return { key: 'wall_' + room, along: 2, r: side < 0 ? PZ : NZ, n: side < 0 ? NX : PX };
    };
    const wallRect = (s, side, a0, a1, y0, y1) => {
      const f = faceOf(s, side); if (!f || a1 - a0 < 1e-4 || y1 - y0 < 1e-4) return;
      const am = (a0 + a1) / 2, ym = (y0 + y1) / 2, off = side * WT / 2;
      const c = s.orient === 'h' ? [am, ym, s.line + off] : [s.line + off, ym, am];
      this.rect(f.key, c, f.r, UY, a1 - a0, y1 - y0, { su: 0.5, sv: 1 / WH });
    };
    const cap = (s, a, dir, y1) => { // end face of a wall piece at along = a, facing along-direction dir
      const c = s.orient === 'h' ? [a, y1 / 2, s.line] : [s.line, y1 / 2, a];
      const r = s.orient === 'h' ? (dir > 0 ? NZ : PZ) : (dir > 0 ? PX : NX);
      this.rect('trim', c, r, UY, WT, y1, { s: 1 });
    };
    const under = (s, a0, a1, y) => {
      const c = s.orient === 'h' ? [(a0 + a1) / 2, y, s.line] : [s.line, y, (a0 + a1) / 2];
      if (s.orient === 'h') this.rect('trim', c, PX, PZ, a1 - a0, WT, { s: 1 }); else this.rect('trim', c, PZ, NX, a1 - a0, WT, { s: 1 });
    };
    const casing = (s, a0, a1, top, room, side) => {
      if (!room) return;
      const k = 'trim', t = 0.09, d = 0.03, off = side * (WT / 2 + d / 2);
      const B = (p0, p1, y0, y1) => { if (s.orient === 'h') this.box(k, p0, y0, s.line + off - d / 2, p1, y1, s.line + off + d / 2); else this.box(k, s.line + off - d / 2, y0, p0, s.line + off + d / 2, y1, p1); };
      B(a0 - t, a0, 0, top + t); B(a1, a1 + t, 0, top + t); B(a0 - t, a1 + t, top, top + t);
    };
    for (const s of other) {
      for (const side of [-1, 1]) {
        if (s.kind === 'wall' || s.kind === 'window') wallRect(s, side, s.s0, s.s1, 0, WH);
        else { // door or front
          wallRect(s, side, s.s0, s.c - HW, 0, WH); wallRect(s, side, s.c + HW, s.s1, 0, WH); wallRect(s, side, s.c - HW, s.c + HW, DH, WH);
          casing(s, s.c - HW, s.c + HW, DH, side < 0 ? s.a : s.b, side);
        }
      }
      if (s.kind === 'door' || s.kind === 'front') { cap(s, s.c - HW, 1, DH); cap(s, s.c + HW, -1, DH); under(s, s.c - HW, s.c + HW, DH); }
      if (s.kind === 'window') this.windowAt(s);
    }
    for (const s of runs) {
      for (const side of [-1, 1]) { wallRect(s, side, s.s0, s.s1, ARCH_H, WH); casing(s, s.s0 + 0.09, s.s1 - 0.09, ARCH_H, side < 0 ? s.a : s.b, side); }
      cap(s, s.s0, 1, ARCH_H); cap(s, s.s1, -1, ARCH_H); under(s, s.s0, s.s1, ARCH_H);
    }
    // floors per tile, ceiling
    for (let tz = 0; tz < L.H; tz++) for (let tx = 0; tx < L.W; tx++) {
      const room = L.room(tx, tz);
      this.rect('floor_' + room, [tx * T + 1, 0, tz * T + 1], PX, NZ, T, T, { s: 0.5 });
    }
    this.rect('ceiling', [L.width / 2, WH, L.depth / 2], PX, PZ, L.width, L.depth, { s: 0.5 });
  };
  V.windowAt = function (s) {
    const side = s.a ? -1 : 1, room = side < 0 ? s.a : s.b;
    const off = side * (WT / 2 + 0.012), am = (s.s0 + s.s1) / 2, yc = 1.68, w = 1.2, h = 1.4;
    const h_ = s.orient === 'h';
    const r = h_ ? (side < 0 ? NX : PX) : (side < 0 ? PZ : NZ);
    const P = (a, y, o) => h_ ? [a, y, s.line + side * (WT / 2 + o)] : [s.line + side * (WT / 2 + o), y, a];
    this.rect('windowNight', P(am, yc, 0.012), r, UY, w, h, { fit: true });
    const fb = (a0, a1, y0, y1, o0, o1) => { const p0 = P(a0, y0, o0), p1 = P(a1, y1, o1); this.box('trimWhite', Math.min(p0[0], p1[0]), y0, Math.min(p0[2], p1[2]), Math.max(p0[0], p1[0]), y1, Math.max(p0[2], p1[2])); };
    fb(am - w / 2 - 0.07, am - w / 2, yc - h / 2 - 0.07, yc + h / 2 + 0.07, 0, 0.05);
    fb(am + w / 2, am + w / 2 + 0.07, yc - h / 2 - 0.07, yc + h / 2 + 0.07, 0, 0.05);
    fb(am - w / 2, am + w / 2, yc + h / 2, yc + h / 2 + 0.07, 0, 0.05);
    fb(am - w / 2 - 0.12, am + w / 2 + 0.12, yc - h / 2 - 0.08, yc - h / 2, 0, 0.16);
    // curtains and rod
    for (const k of [-1, 1]) this.rect('curtain', P(am + k * (w / 2 + 0.12), 1.72, 0.1), r, UY, 0.5, 2.1, { fit: true });
    fb(am - w / 2 - 0.45, am + w / 2 + 0.45, 2.8, 2.84, 0.08, 0.12);
    // moonlight on the floor
    const into = 1.3, n = h_ ? [0, 0, -side] : [-side, 0, 0];
    const c = h_ ? [am, 0.006, s.line + side * into] : [s.line + side * into, 0.006, am];
    if (h_) this.rect('moon', c, PX, NZ, 1.4, 1.7, { fit: true }); else this.rect('moon', c, PX, NZ, 1.7, 1.4, { fit: true });
    void n; void room;
  };

  /* ---------- furniture ---------- */
  V.chair = function (x, z, face, key, high) { // face: direction the sitter looks: 'N','S','E','W'
    const k = key || 'wood', s = 0.22;
    this.box(k, x - s, 0.42, z - s, x + s, 0.47, z + s);
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.box(k, x + dx * (s - 0.03) - 0.025, 0, z + dz * (s - 0.03) - 0.025, x + dx * (s - 0.03) + 0.025, 0.42, z + dz * (s - 0.03) + 0.025);
    const bh = high ? 1.25 : 0.95;
    if (face === 'N') this.box(k, x - s, 0.47, z + s - 0.05, x + s, bh, z + s);
    if (face === 'S') this.box(k, x - s, 0.47, z - s, x + s, bh, z - s + 0.05);
    if (face === 'E') this.box(k, x - s, 0.47, z - s, x - s + 0.05, bh, z + s);
    if (face === 'W') this.box(k, x + s - 0.05, 0.47, z - s, x + s, bh, z + s);
  };
  V.candles = function (list) { // [x, y, z, h]
    for (const [x, y, z, h] of list) { this.cyl('candle', x, y, z, 0.028, 0.026, h, 8); this.flames.push([x, y + h + 0.035, z]); }
  };
  V.buildFurniture = function () {
    for (const f of SLV.FURNITURE) {
      const { x0, z0, x1, z1 } = f, h = f.h, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      switch (f.t) {
        case 'bed':
          for (const [x, z] of [[x0 + 0.05, z0 + 0.1], [x1 - 0.12, z0 + 0.1], [x1 - 0.12, z1 - 0.12], [x0 + 0.05, z1 - 0.12]]) this.box('woodDark', x, 0, z, x + 0.07, 0.32, z + 0.07);
          this.soft('woodDark', x0, 0.3, z0 + 0.06, x1, 0.5, z1, 0.025);
          this.soft('sheet', x0 + 0.04, 0.48, z0 + 0.1, x1 - 0.04, 0.78, z1 - 0.03, 0.09, 2);
          // the duvet: over the bed and down its sides, turned back at the top
          this.soft('blanket', x0 - 0.05, 0.68, z0 + 0.86, x1 + 0.05, 0.9, z1 + 0.05, 0.09, 2);
          this.soft('blanket', x0 - 0.075, 0.34, z0 + 0.9, x0 + 0.03, 0.86, z1 + 0.04, 0.045, 2); this.soft('blanket', x1 - 0.03, 0.34, z0 + 0.9, x1 + 0.075, 0.86, z1 + 0.04, 0.045, 2);
          this.soft('blanket', x0 - 0.06, 0.34, z1 - 0.04, x1 + 0.06, 0.86, z1 + 0.075, 0.045, 2);
          this.soft('sheet', x0 - 0.06, 0.83, z0 + 0.72, x1 + 0.06, 0.93, z0 + 1.0, 0.045, 2);
          this.puff('pillow', cx - 0.52, 0.91, z0 + 0.42, 0.44, 0.12, 0.27, 0.06); this.puff('pillow', cx + 0.52, 0.91, z0 + 0.42, 0.44, 0.12, 0.27, -0.05);
          this.puff('cloth', cx + 0.04, 0.96, z0 + 0.6, 0.2, 0.1, 0.17, 0.35);
          this.box('woodDark', x0 - 0.05, 0, z0, x1 + 0.05, 1.38, z0 + 0.07);
          this.soft('pillow', x0 + 0.08, 0.72, z0 + 0.05, cx - 0.03, 1.3, z0 + 0.14, 0.04, 2); this.soft('pillow', cx + 0.03, 0.72, z0 + 0.05, x1 - 0.08, 1.3, z0 + 0.14, 0.04, 2);
          break;
        case 'nightstand':
          this.box('wood', x0, 0, z0, x1, h - 0.02, z1, { front: ['pz', 'drawers'] }); this.box('woodDark', x0 - 0.01, h - 0.02, z0, x1 + 0.01, h, z1 + 0.01);
          this.cyl('gold', x0 + 0.12, h, z0 + 0.15, 0.07, 0.07, 0.015, 14); this.cyl('gold', x0 + 0.12, h + 0.015, z0 + 0.15, 0.022, 0.014, 0.24, 10); this.cyl('pillow', x0 + 0.12, h + 0.24, z0 + 0.15, 0.13, 0.075, 0.17, 16);
          break;
        case 'wardrobe': case 'locker': {
          const k = f.t === 'locker' ? 'locker' : 'wood', fk = f.t === 'locker' ? 'locker' : 'wardrobe', top = 2.2;
          this.box(k, x0, 0, z0, x1, top, z1, { front: [FACE[f.face], fk] });
          this.box('woodDark', x0 - 0.03, top, z0 - 0.03, x1 + 0.03, top + 0.08, z1 + 0.03);
          break;
        }
        case 'dresser':
          this.box('wood', x0, 0, z0, x1, h, z1, { front: [FACE[f.face], 'drawers', 0.9] });
          this.box('woodDark', x0 - 0.01, h, z0 - 0.01, x1 + 0.03, h + 0.03, z1 + 0.01);
          this.box('gold', x0 + 0.1, h + 0.03, z0 + 0.3, x0 + 0.14, h + 0.33, z0 + 0.6);
          this.rect('photos', [x0 + 0.145, h + 0.18, z0 + 0.45], NZ, UY, 0.24, 0.3, { uv: [0, 1 - 160 / 640, 0.25, 1] });
          break;
        case 'tub': {
          const t = 0.09, top = 0.6;
          this.box('porcelain', x0, 0, z0, x1, top, z0 + t); this.box('porcelain', x0, 0, z1 - t, x1, top, z1);
          this.box('porcelain', x0, 0, z0, x0 + t, top, z1); this.box('porcelain', x1 - t, 0, z0, x1, top, z1);
          this.box('porcelain', x0 + t, 0, z0 + t, x1 - t, 0.22, z1 - t);
          this.box('metal', x1 - 0.35, 0.6, z0 + 0.02, x1 - 0.3, 0.9, z0 + 0.08);
          this.box('metal', x0, 2.24, z1 + 0.06, x1, 2.27, z1 + 0.09);
          this.rect('showerCurtain', [x0 + (x1 - x0) * 0.62, 1.42, z1 + 0.08], PZ, UY, (x1 - x0) * 0.76, 1.65, { fit: true, rep: 3 });
          break;
        }
        case 'sink':
          this.box('cabinet', x0, 0, z0, x1, h - 0.06, z1, { front: [FACE[f.face], 'cabinet'] });
          this.box('porcelain', x0 - 0.04, h - 0.06, z0 - 0.02, x1, h, z1 + 0.02);
          this.box('metal', x1 - 0.12, h, cz - 0.02, x1 - 0.08, h + 0.22, cz + 0.02); this.box('metal', x1 - 0.3, h + 0.18, cz - 0.02, x1 - 0.08, h + 0.22, cz + 0.02);
          this.rect('mirror', [15.885, 1.62, 4.5], PZ, UY, 0.7, 0.85, { fit: true });
          this.box('trimWhite', 15.86, 1.17, 4.1, 15.9, 1.2, 4.9); this.box('trimWhite', 15.86, 2.04, 4.1, 15.9, 2.07, 4.9);
          break;
        case 'toilet':
          this.soft('porcelain', x1 - 0.2, 0.4, z0 + 0.12, x1, 0.92, z1 - 0.12, 0.04);
          this.soft('porcelain', x1 - 0.22, 0.91, z0 + 0.1, x1, 0.96, z1 - 0.1, 0.02);
          this.cyl('metal', x1 - 0.1, 0.96, cz, 0.03, 0.03, 0.012, 12);
          this.cyl('porcelain', x0 + 0.3, 0, cz, 0.15, 0.21, 0.4, 16); this.cyl('porcelain', x0 + 0.42, 0, cz, 0.14, 0.17, 0.4, 14);
          this.geom('white', new THREE.TorusGeometry(0.17, 0.04, 8, 18), (() => { const m = new THREE.Matrix4().makeRotationX(Math.PI / 2); m.scale(new THREE.Vector3(1.22, 1, 0.5)); m.setPosition(x0 + 0.33, 0.42, cz); return m; })());
          this.soft('white', x1 - 0.27, 0.44, cz - 0.2, x1 - 0.215, 0.86, cz + 0.2, 0.025);
          break;
        case 'altar':
          this.box('woodDark', x0, 0, z0, x1, h - 0.03, z1);
          this.box('cloth', x0 - 0.03, h - 0.03, z0, x1 + 0.03, h, z1 + 0.03);
          this.box('cloth', x0 + 0.6, h - 0.55, z1, x1 - 0.6, h, z1 + 0.03);
          this.candles([[20.25, h, 0.35, 0.3], [20.5, h, 0.7, 0.18], [20.85, h, 0.4, 0.24], [21.35, h, 0.75, 0.12], [22.65, h, 0.75, 0.14], [23.1, h, 0.4, 0.26], [23.45, h, 0.7, 0.18], [23.75, h, 0.35, 0.3], [21.6, h, 0.3, 0.2], [22.4, h, 0.3, 0.2]]);
          for (const vx of [20.65, 23.35]) {
            this.cyl('porcelain', vx, h, 0.45, 0.07, 0.05, 0.22, 10);
            for (let k = 0; k < 5; k++) { const a = k * 1.25, rx = vx + Math.cos(a) * 0.06, rz = 0.45 + Math.sin(a) * 0.05; this.box('stem', rx - 0.005, h + 0.2, rz - 0.005, rx + 0.005, h + 0.42, rz + 0.005); this.ball('rose', rx, h + 0.44, rz, 0.035, 6); }
          }
          break;
        case 'desk':
          this.box('wood', x0, h - 0.04, z0, x1, h, z1);
          for (const x of [x0 + 0.05, x1 - 0.1]) this.box('wood', x, 0, z0 + 0.05, x + 0.05, h - 0.04, z1 - 0.05);
          this.box('wood', x1 - 0.6, 0, z0 + 0.05, x1 - 0.1, h - 0.04, z1 - 0.05, { front: ['pz', 'drawers'] });
          this.box('metalDark', 34.55, h, 0.35, 35.05, h + 0.02, 0.68);
          this.geom('laptop', new THREE.PlaneGeometry(0.5, 0.3), (() => { const m = new THREE.Matrix4().makeRotationX(-0.25); m.setPosition(34.8, h + 0.16, 0.33); return m; })());
          this.cyl('white', 33.5, h, 0.6, 0.045, 0.045, 0.1, 10);
          this.cyl('metalDark', 36.25, h, 0.35, 0.08, 0.08, 0.03, 10); this.box('metalDark', 36.23, h + 0.03, 0.33, 36.27, h + 0.4, 0.37); this.cyl('metalDark', 36.25, h + 0.38, 0.45, 0.06, 0.1, 0.12, 10);
          break;
        case 'chair': this.chair(cx, cz, 'N', 'woodDark', false); break;
        case 'bookshelf':
          this.box('woodDark', x0, 0, z0, x1, h, z1, { front: ['nx', 'books', 2] });
          break;
        case 'fridge':
          this.box('white', x0, 0, z0, x1, h, z1, { front: ['px', 'fridge'] });
          break;
        case 'counter':
          this.box('cabinet', x0, 0, z0, x1, h - 0.04, z1, { front: ['px', 'cabinet', 1.2] });
          this.box('stoneTop', x0, h - 0.04, z0, x1 + 0.04, h, z1);
          for (const [bx, bz] of [[0.3, 14.2], [0.3, 14.6], [0.6, 14.2], [0.6, 14.6]]) this.cyl('black', bx, h, bz, 0.1, 0.1, 0.012, 12);
          this.box('cabinet', x0, 1.6, z0, 0.48, 2.35, z1, { front: ['px', 'cabinet', 1.2] });
          this.cyl('metal', 0.5, h, 12.4, 0.1, 0.08, 0.18, 10);
          break;
        case 'table':
          this.box('wood', x0, h - 0.05, z0, x1, h, z1);
          for (const [x, z] of [[x0 + 0.08, z0 + 0.08], [x1 - 0.13, z0 + 0.08], [x1 - 0.13, z1 - 0.13], [x0 + 0.08, z1 - 0.13]]) this.box('wood', x, 0, z, x + 0.05, h - 0.05, z + 0.05);
          this.chair(x0 - 0.25, z0 + 0.45, 'E', 'wood'); this.chair(x0 - 0.25, z1 - 0.45, 'E', 'wood');
          this.chair(x1 + 0.25, z0 + 0.45, 'W', 'wood'); this.chair(x1 + 0.25, z1 - 0.45, 'W', 'wood');
          this.cyl('porcelain', cx + 0.5, h, cz - 0.3, 0.12, 0.12, 0.02, 12);
          break;
        case 'shelf':
          for (const y of [0.1, 0.6, 1.1, 1.6, 1.98]) this.box('metalDark', x0, y, z0, x1, y + 0.03, z1);
          for (const z of [z0, z1 - 0.04]) for (const x of [x0, x1 - 0.04]) this.box('metalDark', x, 0, z, x + 0.04, h, z + 0.04);
          { const rr = SLV.rng(4); for (const y of [0.13, 0.63, 1.13, 1.63]) for (let z = z0 + 0.15; z < z1 - 0.3; z += 0.35 + rr() * 0.3) { const k = rr(); if (k < 0.5) this.box('cardboard', x0 + 0.08, y, z, x1 - 0.06, y + 0.2 + rr() * 0.2, z + 0.28); else this.cyl(k < 0.75 ? 'porcelain' : 'stem', x0 + 0.3, y, z + 0.1, 0.08, 0.08, 0.2, 8); } }
          break;
        case 'workbench':
          this.box('woodLight', x0, h - 0.06, z0, x1, h, z1);
          for (const x of [x0 + 0.05, x1 - 0.12]) this.box('woodLight', x, 0, z0 + 0.05, x + 0.07, h - 0.06, z1 - 0.05);
          this.box('cardboard', x0 + 0.2, 1.2, z1 - 0.02, x1 - 0.2, 2.1, z1 + 0.0);
          for (let k = 0; k < 5; k++) this.box('metalDark', x0 + 0.5 + k * 0.6, 1.45, z1 - 0.05, x0 + 0.56 + k * 0.6, 1.85, z1 - 0.02);
          break;
        case 'boxes': {
          const rr = SLV.rng(Math.round(x0 * 10));
          let y = 0;
          while (y < h - 0.1) { const hh = 0.3 + rr() * 0.25, ix = rr() * 0.12, iz = rr() * 0.12; this.box('cardboard', x0 + ix, y, z0 + iz, x1 - 0.12 + ix, y + hh, z1 - 0.12 + iz); y += hh; }
          break;
        }
        case 'longtable':
          this.box('woodDark', x0, h - 0.05, z0, x1, h, z1);
          this.box('tablecloth', x0 + 0.6, h, z0 - 0.02, x1 - 0.6, h + 0.005, z1 + 0.02);
          for (const [x, z] of [[x0 + 0.1, z0 + 0.1], [x1 - 0.16, z0 + 0.1], [x1 - 0.16, z1 - 0.16], [x0 + 0.1, z1 - 0.16]]) this.box('woodDark', x, 0, z, x + 0.06, h - 0.05, z + 0.06);
          for (let z = z0 + 0.8; z < z1 - 0.5; z += 1.6) {
            this.chair(x0 - 0.3, z, 'E', 'woodDark', true); this.chair(x1 + 0.3, z, 'W', 'woodDark', true);
            for (const px of [x0 + 0.3, x1 - 0.3]) { this.cyl('porcelain', px, h, z, 0.15, 0.15, 0.015, 14); this.box('metal', px - 0.02, h, z - 0.25, px + 0.02, h + 0.006, z - 0.19); }
          }
          this.chair(cx, z1 + 0.3, 'N', 'woodDark', true);
          this.cyl('gold', cx, h, 16.6, 0.1, 0.03, 0.35, 8); this.box('gold', cx - 0.25, h + 0.35, 16.58, cx + 0.25, h + 0.38, 16.62);
          this.candles([[cx - 0.24, h + 0.38, 16.6, 0.16], [cx, h + 0.38, 16.6, 0.2], [cx + 0.24, h + 0.38, 16.6, 0.16]]);
          this.rect('menu', [cx, h + 0.13, 20.305], PX, UY, 0.2, 0.26, { fit: true });
          this.rect('menu', [cx, h + 0.13, 20.295], NX, UY, 0.2, 0.26, { fit: true });
          break;
        case 'buffet':
          this.box('wood', x0, 0, z0, x1, h, z1, { front: ['px', 'drawers', 1.0] });
          this.candles([[cx, h, z0 + 0.6, 0.22], [cx, h, z1 - 0.6, 0.22]]);
          this.rect('photos', [x0 + 0.03, 1.75, cz], NZ, UY, 0.5, 0.62, { uv: [0.25, 1 - 320 / 640, 0.5, 1 - 160 / 640] });
          break;
        case 'sofa': {
          for (const [x, z] of [[x0 + 0.06, z0 + 0.06], [x1 - 0.12, z0 + 0.06], [x1 - 0.12, z1 - 0.12], [x0 + 0.06, z1 - 0.12]]) this.box('woodDark', x, 0, z, x + 0.06, 0.1, z + 0.06);
          this.soft('sofa', x0, 0.08, z0, x1, 0.42, z1, 0.05, 2);
          this.soft('sofa', x0, 0.38, z0 + 0.06, x0 + 0.3, 1.0, z1 - 0.06, 0.1, 2);
          this.soft('sofa', x0, 0.38, z0, x1, 0.74, z0 + 0.24, 0.09, 2); this.soft('sofa', x0, 0.38, z1 - 0.24, x1, 0.74, z1, 0.09, 2);
          const seat = (z1 - z0 - 0.48) / 3;
          for (let k = 0; k < 3; k++) {
            const a = z0 + 0.24 + k * seat;
            this.soft('sofa', x0 + 0.28, 0.4, a + 0.01, x1 + 0.03, 0.6, a + seat - 0.01, 0.07, 2);
            this.soft('sofa', x0 + 0.24, 0.56, a + 0.02, x0 + 0.52, 0.98, a + seat - 0.02, 0.1, 2);
          }
          this.puff('pillow', x0 + 0.62, 0.78, z0 + 0.52, 0.1, 0.19, 0.2, 0.3); this.puff('cloth', x0 + 0.64, 0.77, z1 - 0.52, 0.1, 0.18, 0.19, -0.3);
          this.soft('blanket', x0 + 0.5, 0.59, z0 + 1.55, x1 + 0.05, 0.64, z0 + 2.3, 0.02, 2); this.soft('blanket', x1 - 0.02, 0.2, z0 + 1.6, x1 + 0.055, 0.63, z0 + 2.25, 0.02, 2);
          break;
        }
        case 'ctable':
          this.box('woodDark', x0, h - 0.05, z0, x1, h, z1);
          for (const [x, z] of [[x0 + 0.05, z0 + 0.05], [x1 - 0.1, z0 + 0.05], [x1 - 0.1, z1 - 0.1], [x0 + 0.05, z1 - 0.1]]) this.box('woodDark', x, 0, z, x + 0.05, h - 0.05, z + 0.05);
          this.cyl('porcelain', cx, h, cz, 0.14, 0.18, 0.08, 12); for (let k = 0; k < 6; k++) this.ball('rose', cx + Math.cos(k) * 0.08, h + 0.09, cz + Math.sin(k) * 0.08, 0.03, 5);
          break;
        case 'tv':
          this.box('woodDark', 33.45, 0, z0, 33.95, 0.5, z1, { front: ['nx', 'drawers', 1.0] });
          this.box('black', 33.72, 0.52, z0 + 0.65, 33.8, 1.62, z1 - 0.65);
          this.box('black', 33.6, 0.5, cz - 0.2, 33.85, 0.53, cz + 0.2);
          break;
        case 'fireplace': {
          const zb = z1, zf = z0;
          this.box('stone', x0, 0, zf, x0 + 0.45, 1.3, zb); this.box('stone', x1 - 0.45, 0, zf, x1, 1.3, zb);
          this.box('stone', x0 + 0.45, 0.95, zf, x1 - 0.45, 1.3, zb);
          this.box('bricks', x0 + 0.45, 0, zb - 0.05, x1 - 0.45, 0.95, zb);
          this.box('bricks', x0 + 0.45, 0, zf + 0.1, x1 - 0.45, 0.04, zb);
          this.box('woodDark', x0 - 0.1, 1.3, zf - 0.12, x1 + 0.1, 1.38, zb);
          this.box('stone', x0 + 0.25, 1.38, zf + 0.15, x1 - 0.25, WH, zb);
          this.geom('woodDark', new THREE.CylinderGeometry(0.06, 0.06, 0.8, 8), (() => { const m = new THREE.Matrix4().makeRotationZ(Math.PI / 2); m.setPosition((x0 + x1) / 2, 0.1, zb - 0.3); return m; })());
          this.geom('woodDark', new THREE.CylinderGeometry(0.055, 0.055, 0.7, 8), (() => { const m = new THREE.Matrix4().makeRotationZ(Math.PI / 2 + 0.2); m.setPosition((x0 + x1) / 2 + 0.05, 0.2, zb - 0.35); return m; })());
          this.candles([[x0 + 0.2, 1.38, zf + 0.1, 0.2], [x1 - 0.2, 1.38, zf + 0.1, 0.2]]);
          this.rect('photos', [(x0 + x1) / 2, 1.62, zf + 0.16], NX, UY, 0.4, 0.5, { uv: [0.5, 1 - 160 / 640, 0.75, 1] });
          this.fireAt = [(x0 + x1) / 2, 0.45, zb - 0.32];
          break;
        }
        case 'tree': {
          this.cyl('cloth', cx, 0, cz, 0.3, 0.26, 0.25, 10);
          const tiers = [[0.25, 0.75, 0.9], [0.75, 0.6, 0.8], [1.25, 0.45, 0.7], [1.7, 0.3, 0.6]];
          for (const [y, r, hh] of tiers) this.geom('leaves', new THREE.ConeGeometry(r, hh, 10), M4(cx, y + hh / 2, cz));
          this.treeTop = [cx, 2.35, cz]; this.treeC = [cx, cz];
          for (const [gx, gz, s] of [[cx - 0.6, cz + 0.4, 0.3], [cx + 0.5, cz + 0.5, 0.36], [cx + 0.1, cz - 0.6, 0.26]]) { this.box('gift', gx - s / 2, 0, gz - s / 2, gx + s / 2, s * 0.8, gz + s / 2); }
          break;
        }
        case 'armchair':
          for (const [x, z] of [[x0 + 0.06, z0 + 0.06], [x1 - 0.12, z0 + 0.06], [x1 - 0.12, z1 - 0.12], [x0 + 0.06, z1 - 0.12]]) this.box('woodDark', x, 0, z, x + 0.06, 0.1, z + 0.06);
          this.soft('armchair', x0, 0.08, z0, x1, 0.42, z1, 0.05, 2); this.soft('armchair', x0 + 0.05, 0.38, z0, x1 - 0.05, 1.08, z0 + 0.3, 0.1, 2);
          this.soft('armchair', x0, 0.38, z0, x0 + 0.24, 0.74, z1, 0.09, 2); this.soft('armchair', x1 - 0.24, 0.38, z0, x1, 0.74, z1, 0.09, 2);
          this.soft('armchair', x0 + 0.22, 0.4, z0 + 0.26, x1 - 0.22, 0.6, z1 + 0.03, 0.07, 2);
          this.puff('pillow', cx, 0.78, z0 + 0.4, 0.2, 0.19, 0.09, 0.15);
          this.soft('blanket', x0 - 0.02, 0.62, z0 + 0.4, x0 + 0.26, 0.76, z1 - 0.2, 0.03, 2);
          break;
        case 'ebench':
          this.box('woodLight', x0, h - 0.05, z0, x1, h, z1);
          for (const z of [z0 + 0.1, z1 - 0.15]) this.box('woodLight', x0 + 0.05, 0, z, x1 - 0.05, h - 0.05, z + 0.05);
          break;
        case 'coatrack':
          this.cyl('woodDark', cx, 0, cz, 0.22, 0.22, 0.04, 10); this.cyl('woodDark', cx, 0.04, cz, 0.025, 0.025, 1.75, 8);
          this.soft('coat', cx - 0.21, 0.72, cz - 0.09, cx + 0.21, 1.64, cz + 0.13, 0.08, 2); this.soft('coat', cx - 0.3, 1.0, cz - 0.05, cx - 0.2, 1.6, cz + 0.08, 0.045, 2); this.soft('coat', cx + 0.2, 1.0, cz - 0.05, cx + 0.3, 1.6, cz + 0.08, 0.045, 2);
          this.cyl('pillow', cx + 0.12, 1.74, cz, 0.16, 0.16, 0.012, 14); this.cyl('pillow', cx + 0.12, 1.75, cz, 0.1, 0.09, 0.08, 14);
          break;
        case 'clock':
          this.box('woodDark', x0, 0, z0, x1, 0.18, z1); this.box('woodDark', x0 + 0.05, 0.18, z0, x1 - 0.05, 1.3, z1 - 0.03);
          this.box('woodDark', x0 - 0.02, 1.3, z0, x1 + 0.02, 1.96, z1); this.box('woodDark', x0 - 0.05, 1.96, z0, x1 + 0.05, 2.04, z1 + 0.03);
          this.rect('clockFace', [cx, 1.63, z1 + 0.004], PX, UY, 0.4, 0.4, { fit: true });
          this.box('black', x0 + 0.13, 0.4, z1 - 0.03, x1 - 0.13, 1.2, z1 - 0.025);
          this.cyl('gold', cx, 0.5, z1 - 0.01, 0.006, 0.006, 0.6, 6); this.ball('gold', cx, 0.5, z1 - 0.01, 0.06, 10);
          break;
        case 'shoerack':
          this.box('woodLight', x0, h - 0.03, z0, x1, h, z1); this.box('woodLight', x0, 0.2, z0, x1, 0.23, z1);
          for (let k = 0; k < 4; k++) for (const o of [0, 0.13]) { const sx = x0 + 0.14 + k * 0.32 + o; this.puff(k % 2 ? 'black' : 'trimWhite', sx, 0.275, cz + 0.02, 0.05, 0.045, 0.13); this.box(k % 2 ? 'white' : 'black', sx - 0.05, 0.23, cz - 0.11, sx + 0.05, 0.245, cz + 0.15); }
          break;
      }
    }
  };

  /* ---------- decor: rugs, posters, photos, notes, string lights ---------- */
  V.buildDecor = function () {
    this.rect('runner', [19.5, 0.004, 9], PX, NZ, 31, 1.0, { uv: [0, 0, 15.5, 1] });
    // framed photos along the hallway
    const cellUV = i => { const k = i % 12, u = (k % 4) * 0.25, v = 1 - (((k / 4) | 0) + 1) * 0.25; return [u + 0.02, v + 0.055, u + 0.23, v + 0.235]; };
    [[9, 'N'], [25, 'N'], [29.4, 'N'], [10, 'S'], [16, 'S'], [22, 'S'], [31.5, 'S']].forEach(([x, side], i) => {
      const n = side === 'N', z = n ? 8.1 : 9.9, zf = n ? z + 0.03 : z - 0.03;
      this.box('gold', x - 0.27, 1.32, Math.min(z, zf), x + 0.27, 1.98, Math.max(z, zf));
      this.rect('photos', [x, 1.65, n ? zf + 0.004 : zf - 0.004], n ? PX : NX, UY, 0.44, 0.56, { uv: cellUV(i + 2) });
    });
    // ceiling lamps (he keeps them off)
    for (const [x, z] of [[5, 4], [13, 4], [22, 4.4], [34, 4], [10, 9], [20, 9], [30, 9], [5, 14], [5, 21], [16, 16.9], [28, 17], [37, 17]]) {
      this.cyl('metalDark', x, 2.62, z, 0.012, 0.012, 0.38, 6); this.cyl('lampShade', x, 2.44, z, 0.22, 0.09, 0.2, 14); this.ball('porcelain', x, 2.46, z, 0.05, 8);
    }
    this.rect('rugRound', [5.5, 0.004, 4.6], PX, NZ, 2.4, 2.4, { fit: true });
    this.rect('rugPersian', [27.4, 0.004, 16], PX, NZ, 2.6, 3.4, { fit: true });
    this.rect('rugPersian', [22.0, 0.004, 4.6], PX, NZ, 2.4, 1.8, { fit: true });
    this.rect('doormat', [37.0, 0.005, 22.95], NX, PZ, 1.2, 0.8, { fit: true });
    this.rect('poster', [2.0, 1.75, 7.895], NX, UY, 0.62, 0.86, { fit: true });
    this.rect('calendar', [16.105, 1.78, 6.0], NZ, UY, 0.42, 0.52, { fit: true });
    this.rect('ticket', [16.105, 1.5, 7.1], NZ, UY, 0.32, 0.16, { fit: true });
    this.rect('banner', [37.0, 2.3, 7.895], NX, UY, 1.7, 0.64, { fit: true });
    this.rect('bigPhoto', [22.0, 1.95, 0.105], PX, UY, 1.0, 1.25, { fit: true });
    // the shrine: polaroids all over its walls
    const rr = SLV.rng(1509), cell = i => { const c = i % 12, x = (c % 4) * 0.25, y = 1 - (((c / 4) | 0) + 1) * 0.25; return [x, y, x + 0.25, y + 0.25]; };
    let k = 0;
    const put = (c, r, n) => { for (let i = 0; i < n; i++) { this.rect('photos', c(i), r, UY, 0.3, 0.375, { uv: cell(k++), rot: (rr() - 0.5) * 0.5 }); } };
    put(i => [16.6 + i * 0.52 + (i > 5 ? 3.0 : 0), 1.25 + (i % 3) * 0.48 + rr() * 0.1, 0.11], PX, 14);
    put(i => [16.7 + i * 0.6 + (i > 5 ? 1.6 : 0), 1.3 + (i % 2) * 0.55 + rr() * 0.1, 7.889], NX, 15);
    put(i => [16.111, 1.3 + (i % 2) * 0.55 + rr() * 0.1, 0.6 + i * 0.6], NZ, 8);
    put(i => [27.889, 1.25 + (i % 3) * 0.45 + rr() * 0.1, 0.6 + i * 0.5 + (i > 3 ? 1.6 : 0)], PZ, 9);
    // string lights along the top of the shrine walls
    for (let x = 16.3; x < 27.8; x += 0.35) { this.ball('bulbWarm', x, 2.72 - Math.abs(Math.sin(x * 1.3)) * 0.12, 0.16, 0.025, 5); this.ball('bulbWarm', x, 2.72 - Math.abs(Math.sin(x * 1.3)) * 0.12, 7.84, 0.025, 5); }
    // notes
    for (const n of SLV.NOTES) this.rect('note', [n.pos[0], n.pos[1] + 0.004, n.pos[2]], [Math.cos(n.idx), 0, Math.sin(n.idx)], [Math.sin(n.idx), 0, -Math.cos(n.idx)], 0.24, 0.18, { fit: true });
    this.rect('keypad', [38.05, 1.35, 23.885], NX, UY, 0.15, 0.22, { fit: true });
    this.box('metalDark', 37.97, 1.23, 23.89, 38.13, 1.47, 23.9);
  };

  /* ---------- doors ---------- */
  V.buildDoors = function () {
    this.doorObjs = {};
    const geo = new THREE.BoxGeometry(1.17, 2.2, 0.06); geo.translate(0.6, 1.1, 0);
    const knob = new THREE.SphereGeometry(0.035, 8, 6);
    for (const d of this.w.doors) {
      const g = new THREE.Group(); g.position.set(d.hinge.x, 0, d.hinge.z);
      const panel = new THREE.Mesh(geo, this.mat(d.front ? 'frontDoor' : 'door')); panel.castShadow = panel.receiveShadow = true; g.add(panel);
      for (const z of [-0.055, 0.055]) { const k = new THREE.Mesh(knob, this.mat('gold')); k.position.set(1.04, 1.0, z); g.add(k); }
      const th0 = d.orient === 'h' ? 0 : -Math.PI / 2;
      const th1 = d.orient === 'h' ? (d.intoSide > 0 ? -Math.PI / 2 : Math.PI / 2) : (d.intoSide > 0 ? 0 : -Math.PI);
      this.scene.add(g);
      this.doorObjs[d.id] = { g, d, th0, th1 };
      if (d.front) this.front = { g, d };
    }
    // locks on the inner face of the front door
    const fg = this.front.g, mm = (geo2, key, x, y, z) => { const m = new THREE.Mesh(geo2, this.mat(key)); m.position.set(x, y, z); fg.add(m); return m; };
    const pad = new THREE.Group(); fg.add(pad);
    pad.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.035), this.mat('gold')), 0.98, 1.05, -0.08));
    const sh = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.008, 6, 12, Math.PI), this.mat('metal')); sh.position.set(0.98, 1.105, -0.08); pad.add(sh);
    pad.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.02), this.mat('metalDark')), 1.04, 1.13, -0.045));
    const chain = new THREE.Group(); fg.add(chain);
    const link = new THREE.TorusGeometry(0.022, 0.006, 5, 10);
    for (let i = 0; i < 7; i++) { const t = i / 6, m = new THREE.Mesh(link, this.mat('metal')); m.position.set(1.08 + t * 0.32, 1.6 - Math.sin(t * Math.PI) * 0.09, -0.06 - t * 0.06); m.rotation.y = i % 2 ? Math.PI / 2 : 0; chain.add(m); }
    mm(new THREE.BoxGeometry(0.06, 0.1, 0.02), 'metalDark', 1.08, 1.6, -0.045);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.02), this.mat('metalDark')); plate.position.set(37.0 + 0.6 + 0.2, 1.6, 23.88); this.scene.add(plate); chain.userData.plate = plate;
    this.locks = { padlock: pad, chain };
    this.keyLed = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.01), new THREE.MeshBasicMaterial({ color: LC(0xff2030) })); this.keyLed.position.set(38.05, 1.49, 23.88); this.scene.add(this.keyLed);
  };
  V.syncDoors = function () {
    for (const id in this.doorObjs) {
      const o = this.doorObjs[id], a = o.d.anim, e = a * a * (3 - 2 * a);
      o.g.rotation.y = o.th0 + (o.th1 - o.th0) * e;
    }
  };

  /* ---------- items, flames, glows ---------- */
  V.sprite = function (tex, color, size, additive) {
    const m = new THREE.SpriteMaterial({ map: this.tex(tex), color: LC(color), transparent: true, depthWrite: false, blending: additive === false ? THREE.NormalBlending : THREE.AdditiveBlending });
    const s = new THREE.Sprite(m); s.scale.set(size, size, 1); return s;
  };
  V.buildItems = function () {
    const S = this.scene, I = this.items;
    // phone
    const ph = new THREE.Group(), [px, py, pz] = SLV.ITEMS.phone.pos;
    ph.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.16), this.mat('black')));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.145), new THREE.MeshBasicMaterial({ map: this.tex('phoneScreen') })); scr.rotation.x = -Math.PI / 2; scr.position.y = 0.007; ph.add(scr);
    ph.position.set(px, py + 0.006, pz); ph.rotation.y = 0.4; S.add(ph); I.phone = ph;
    // heart box with the key
    const hb = new THREE.Group(), [kx, ky, kz] = SLV.ITEMS.key.pos;
    hb.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.2), this.mat('heartBox')), 0, 0.05, 0));
    const lid = new THREE.Group(); lid.position.set(0, 0.1, -0.1); hb.add(lid);
    lid.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.04, 0.21), this.mat('heartBox')), 0, 0.02, 0.1));
    hb.position.set(kx, ky, kz); S.add(hb); I.keyBox = hb; I.keyLid = lid;
    const keyM = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.03), this.mat('gold')); keyM.position.set(0, 0.105, 0.0); hb.add(keyM); I.key = keyM;
    // toolbox with the cutters
    const tb = new THREE.Group(), [tx, ty, tz] = SLV.ITEMS.cutters.pos;
    tb.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.24), this.mat('toolbox')), 0, 0.09, 0));
    const tl = new THREE.Group(); tl.position.set(0, 0.18, -0.12); tb.add(tl);
    tl.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.05, 0.25), this.mat('toolbox')), 0, 0.025, 0.12));
    tl.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.03), this.mat('metalDark')), 0, 0.07, 0.12));
    const cut = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.06), this.mat('rose')); cut.position.set(0, 0.19, 0); tb.add(cut); I.cutters = cut;
    tb.position.set(tx, ty, tz); S.add(tb); I.toolbox = tb; I.toolLid = tl;
    // cake (placed when thrown)
    const ck = new THREE.Group();
    ck.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.14, 16), [this.mat('cakeSide'), this.mat('cakeTop'), this.mat('cakeTop')]));
    const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 14), [this.mat('cakeSide'), this.mat('cakeTop'), this.mat('cakeTop')]); c2.position.y = 0.12; ck.add(c2);
    const cdl = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6), this.mat('candle')); cdl.position.y = 0.2; ck.add(cdl);
    const cf = this.sprite('flame', 0xffffff, 0.06); cf.position.y = 0.25; ck.add(cf); ck.children[0].position.y = 0.07;
    ck.visible = false; S.add(ck); I.cake = ck;
    for (const o of [hb, tb, ck]) o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    // glows that make important things easier to find
    const G = (name, x, y, z, col, size) => { const s = this.sprite('glow', col, size); s.position.set(x, y, z); s.base = size; S.add(s); this.glows[name] = s; };
    G('phone', px, py + 0.05, pz, 0xff7aa8, 0.35);
    G('key', kx, ky + 0.12, kz, 0xff3060, 0.5);
    G('cutters', tx, ty + 0.25, tz, 0xffb060, 0.4);
    G('keypad', 38.05, 1.49, 23.86, 0xff3040, 0.12);
    for (const n of SLV.NOTES) G(n.id, n.pos[0], n.pos[1] + 0.08, n.pos[2], 0xfff4d0, 0.32);
    // flames
    const fm = this.sprite('flame', 0xffffff, 0.07);
    this.flameObjs = this.flames.map(([x, y, z], i) => { const s = fm.clone(); s.position.set(x, y, z); s.scale.set(0.05, 0.08, 1); s.phase = i * 1.7; S.add(s); return s; });
    // fire
    const ft = this.tex('fire'); ft.repeat.set(0.25, 1);
    const fire = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshBasicMaterial({ map: ft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    fire.position.set(this.fireAt[0], this.fireAt[1], this.fireAt[2]); fire.rotation.y = Math.PI; S.add(fire); this.fire = fire;
    const fg = this.sprite('glow', 0xff7a30, 1.6); fg.position.set(this.fireAt[0], 0.5, this.fireAt[2] - 0.2); S.add(fg); this.fireGlow = fg;
    // tv screen
    const tvt = this.tex('tv');
    this.tvMat = new THREE.MeshBasicMaterial({ map: tvt });
    const tv = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.95), this.tvMat); tv.position.set(33.715, 1.07, 16); tv.rotation.y = -Math.PI / 2; S.add(tv);
    // christmas tree: star and blinking bulbs
    const [tcx, tcz] = this.treeC, star = this.sprite('glow', 0xffd040, 0.5); star.position.set(this.treeTop[0], this.treeTop[1], this.treeTop[2]); S.add(star);
    this.bulbs = [0xff3050, 0x40a0ff, 0xffd040].map((col, gi) => {
      const geo = new THREE.SphereGeometry(0.035, 6, 4), parts = [];
      for (let k = 0; k < 12; k++) { const y = 0.4 + (k / 12) * 1.7 + gi * 0.04, r = 0.72 * (1 - (y - 0.25) / 2.1) + 0.03, a = k * 2.39 + gi * 2.1; const g2 = geo.clone(); g2.translate(tcx + Math.cos(a) * r, y, tcz + Math.sin(a) * r); parts.push(g2); }
      const merged = mergeGeos(parts), m = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ color: LC(col) })); m.baseColor = LC(col); S.add(m); return m;
    });
  };
  function mergeGeos(list) {
    const p = [], n = [];
    for (let g of list) { if (g.index) g = g.toNonIndexed(); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return out;
  }
  V.setItem = function (name, state) {
    const I = this.items, G = this.glows;
    if (name === 'phone') { I.phone.visible = !state; G.phone.visible = !state; }
    if (name === 'key') { I.keyLid.rotation.x = state ? -1.9 : 0; I.key.visible = !state; G.key.visible = !state; }
    if (name === 'cutters') { I.toolLid.rotation.x = state ? -1.9 : 0; I.cutters.visible = !state; G.cutters.visible = !state; }
    if (name === 'padlock') this.locks.padlock.visible = !state;
    if (name === 'chain') { this.locks.chain.visible = !state; }
    if (name === 'code') { this.keyLed.material.color.copy(LC(state ? 0x30ff70 : 0xff2030)); G.keypad.material.color.copy(LC(state ? 0x30ff70 : 0xff3040)); }
    if (G[name] && name[0] === 'n') G[name].visible = !state;
    if (name === 'kettle') G.kettle.visible = !!state;
    if (name === 'teaCup') this.teaCup.visible = !!state;
  };
  V.placeCake = function (x, z) { const c = this.items.cake; c.position.set(x, 0, z); c.visible = true; c.scale.set(1, 1, 1); };
  V.hideCake = function () { this.items.cake.visible = false; };

  /* ---------- Mansur, the hand, bells, tea ---------- */
  V.buildMansur = function () {
    this.char = new SLV.Character(this, this.A.face);
    this.hand = new SLV.Hand(this);
    // bell strings across the arches
    const S = this.scene, gold = this.mat('gold'), cord = this.mat('cloth');
    this.bells = SLV.BELLS.map(b => {
      const g = new THREE.Group(), len = b.s1 - b.s0, mid = (b.s0 + b.s1) / 2;
      const str = new THREE.Mesh(new THREE.BoxGeometry(b.orient === 'v' ? 0.012 : len, 0.012, b.orient === 'v' ? len : 0.012), cord); str.position.y = 1.5; g.add(str);
      const n = Math.round(len / 0.45);
      for (let i = 0; i < n; i++) {
        const o = -len / 2 + (i + 0.5) * len / n, bell = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 6), gold);
        bell.position.set(b.orient === 'v' ? 0 : o, 1.45, b.orient === 'v' ? o : 0); g.add(bell);
      }
      g.position.set(b.orient === 'v' ? b.line : mid, 0, b.orient === 'v' ? mid : b.line); g.visible = false; S.add(g);
      return { g, night: b.night };
    });
    // the cup of tea on the dining table
    const cup = this.teaCup = new THREE.Group(), white = this.mat('porcelain');
    cup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.075, 10), white));
    const sau = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.008, 12), white); sau.position.y = -0.04; cup.add(sau);
    const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.004, 10), new THREE.MeshPhongMaterial({ color: LC(0x8a4a1e), emissive: LC(0x201008) })); tea.position.y = 0.036; cup.add(tea);
    const steam = this.sprite('glow', 0xffffff, 0.2); steam.position.y = 0.18; steam.material.opacity = 0.25; cup.add(steam);
    cup.position.set(SLV.TEA_SPOT[0], 0.835, SLV.TEA_SPOT[1]); cup.visible = false; S.add(cup);
    const kg = this.sprite('glow', 0xffc070, 0.45); kg.position.set(0.5, 1.12, 12.4); kg.base = 0.45; kg.visible = false; S.add(kg); this.glows.kettle = kg;
  };
  V.setNight = function (n) { this.bells.forEach(b => { b.g.visible = n >= b.night; }); };

  /* ---------- outside: seen only through the open front door ---------- */
  V.buildOutside = function () {
    const S = this.scene;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 22), new THREE.MeshBasicMaterial({ color: LC(0xc9d3ea), fog: false }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(37, -0.01, 35.15); S.add(ground);
    const c = TX.cv(512, 256), g = c.getContext('2d');
    let gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#060b22'); gr.addColorStop(0.7, '#22346a'); gr.addColorStop(1, '#3d5590'); g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    const r = SLV.rng(3); for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.7) + ')'; g.fillRect(r() * 512, r() * 170, 1.4, 1.4); }
    gr = g.createRadialGradient(330, 70, 4, 330, 70, 70); gr.addColorStop(0, 'rgba(235,240,255,.9)'); gr.addColorStop(1, 'rgba(235,240,255,0)'); g.fillStyle = gr; g.fillRect(250, 0, 160, 150);
    g.fillStyle = '#f2f5ff'; g.beginPath(); g.arc(330, 70, 20, 0, 7); g.fill();
    g.fillStyle = '#0a1024'; for (let i = 0; i < 26; i++) { const x = i * 20 + r() * 12, h = 50 + r() * 70; g.beginPath(); g.moveTo(x - 14, 232); g.lineTo(x, 232 - h); g.lineTo(x + 14, 232); g.fill(); }
    g.fillStyle = '#c9d3ea'; g.fillRect(0, 228, 512, 28);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(44, 22), new THREE.MeshBasicMaterial({ map: Object.assign(new THREE.CanvasTexture(c), { encoding: THREE.sRGBEncoding }), fog: false }));
    sky.position.set(37, 9, 46); sky.rotation.y = Math.PI; S.add(sky);
    const N = 500, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = 30 + r() * 14; pos[i * 3 + 1] = r() * 6; pos[i * 3 + 2] = 24.3 + r() * 14; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.snow = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.06, fog: false, transparent: true, opacity: 0.9 }));
    this.snow.visible = false; S.add(this.snow);
    this.outside = [ground, sky]; this.outside.forEach(m => { m.visible = false; });
    // dust hanging in the air, seen only in the light of the phone
    const DN = 140, dp = new Float32Array(DN * 3), dr = SLV.rng(11);
    for (let i = 0; i < DN * 3; i++) dp[i] = dr();
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DN * 3), 3));
    this.dustSeed = dp;
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: this.tex('glow'), color: LC(0xfff0d8), size: 0.02, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.dust.frustumCulled = false; S.add(this.dust);
  };

  /* ---------- per-frame ---------- */
  V.setCamera = function (x, y, z, yaw, pitch, roll) { const c = this.camera; c.position.set(x, y, z); c.rotation.set(pitch, yaw, roll || 0); };
  V.resize = function (w, h, pr) {
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false);
    const a = w / h, c = this.camera; c.aspect = a; this.vw = w; this.vh = h;
    // never wider than ~94 degrees across: a very wide phone screen would look like a fisheye
    const half = a >= 1 ? Math.min(31, Math.atan(Math.tan(47 * Math.PI / 180) / a) * 180 / Math.PI) : Math.min(50, Math.atan(Math.tan(37 * Math.PI / 180) / a) * 180 / Math.PI);
    c.fov = half * 2; c.updateProjectionMatrix();
    this.focal = (h / 2) / Math.tan(half * Math.PI / 180);          // pixels per metre at one metre
  };
  // send every picture to the graphics card while the loading screen is still up, so no room stutters on first sight
  V.warm = function () {
    const r = this.renderer; if (!r.initTexture) return 0;
    let n = 0; const seen = new Set();
    this.scene.traverse(o => {
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of ms) for (const k of ['map', 'emissiveMap']) { const t = m[k]; if (t && t.image && !seen.has(t)) { seen.add(t); try { r.initTexture(t); n++; } catch (e) { /* uploaded on first use instead */ } } }
    });
    return n;
  };
  V.syncCam = function () { const c = this.camera; c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); };
  // world point -> [x, y] on the stage in pixels and its depth in metres (call syncCam first)
  V.project = function (x, y, z) {
    const c = this.camera, v = this._v || (this._v = new THREE.Vector3());
    v.set(x, y, z).applyMatrix4(c.matrixWorldInverse); const depth = -v.z;
    v.applyMatrix4(c.projectionMatrix);
    return [(v.x * 0.5 + 0.5) * this.vw, (0.5 - v.y * 0.5) * this.vh, depth];
  };
  // a point on a door's panel, wherever it has swung to (for the dot that marks it)
  V.doorPoint = function (d) {
    const th = this.doorObjs[d.id].g.rotation.y;
    return [d.hinge.x + 0.78 * Math.cos(th), 1.25, d.hinge.z - 0.78 * Math.sin(th)];
  };
  // which door panel is under a point of the stage (pixels)?
  V.pickDoor = function (px, py, maxDist) {
    const rc = this._rc || (this._rc = new THREE.Raycaster());
    rc.setFromCamera({ x: px / this.vw * 2 - 1, y: 1 - py / this.vh * 2 }, this.camera); rc.far = maxDist || 3;
    let best = null;
    for (const id in this.doorObjs) {
      const o = this.doorObjs[id], hit = rc.intersectObject(o.g, true)[0];
      if (hit && (!best || hit.distance < best.dist)) best = { door: o.d, dist: hit.distance };
    }
    return best;
  };
  V.frame = function (t, dt, M, H) {
    this.syncDoors();
    if (M) this.char.update(M, t, dt, this.camera.position);
    this.hand.update(H || { on: false }, dt, this.camera);
    if (this.bells) this.bells.forEach((b, i) => { if (b.g.visible) b.g.rotation.z = Math.sin(t * 1.1 + i) * 0.01; });
    const fl = k => 0.82 + Math.sin(t * 9.1 + k) * 0.07 + Math.sin(t * 23.3 + k * 2) * 0.05 + Math.sin(t * 3.7 + k) * 0.06;
    this.lShrine.intensity = this.lShrine.base * fl(1); this.lDining.intensity = this.lDining.base * fl(2); this.lFire.intensity = this.lFire.base * fl(3) * 1.1;
    this.lTv.intensity = this.lTv.base * (0.75 + Math.sin(t * 13) * 0.1 + (Math.sin(t * 2.3) > 0.9 ? 0.3 : 0));
    for (const f of this.flameObjs) { const k = fl(f.phase); f.scale.set(0.05 * k, 0.085 * (0.9 + (k - 0.82) * 2), 1); }
    this.fire.material.map.offset.x = (Math.floor(t * 9) % 4) * 0.25; this.fireGlow.material.opacity = 0.55 + Math.sin(t * 11) * 0.1;
    const tvk = 0.8 + Math.sin(t * 17) * 0.06 + (Math.sin(t * 1.3) > 0.95 ? 0.25 : 0); this.tvMat.color.setRGB(tvk, tvk, tvk);
    this.bulbs.forEach((b, i) => { const on = Math.sin(t * 2.2 + i * 2.1) > -0.2 ? 1 : 0.25; b.material.color.copy(b.baseColor).multiplyScalar(on); });
    for (const k in this.glows) { const g = this.glows[k]; const s = g.base * (1 + Math.sin(t * 3 + g.base * 10) * 0.18); g.scale.set(s, s, 1); }
    if (this.items.cake.visible) this.items.cake.rotation.y += dt * 0.3;
    const out = this.front.d.anim > 0.01;
    if (out !== this.snow.visible) { this.snow.visible = out; this.outside.forEach(m => { m.visible = out; }); }
    if (out) { const a = this.snow.geometry.attributes.position, p = a.array; for (let i = 0; i < p.length; i += 3) { p[i + 1] -= dt * (0.7 + (i % 7) * 0.08); p[i] += Math.sin(t + i) * dt * 0.2; if (p[i + 1] < 0) p[i + 1] += 6; } a.needsUpdate = true; }
    // dust: a box of motes that travels with her and drifts slowly
    const want = this.torchOn ? 0.4 : 0; this.dustK = (this.dustK || 0) + (want - (this.dustK || 0)) * Math.min(1, dt * 4);
    this.dust.visible = this.dustK > 0.01;
    if (this.dust.visible) {
      const c = this.camera.position, a = this.dust.geometry.attributes.position, p = a.array, sd = this.dustSeed, fx = -Math.sin(this.camera.rotation.y), fz = -Math.cos(this.camera.rotation.y);
      const ox = c.x + fx * 2.9, oz = c.z + fz * 2.9, wrap = (v, o, w) => o + ((((v - o) % w) + w * 1.5) % w) - w / 2;       // kept ahead of her: a mote at the lens would fill the screen
      for (let i = 0; i < p.length; i += 3) {
        p[i] = wrap(sd[i] * 4 + Math.sin(t * 0.11 + i) * 0.25, ox, 4); p[i + 1] = 0.2 + ((sd[i + 1] * 2.4 + t * 0.012 * (1 + (i % 5))) % 2.4); p[i + 2] = wrap(sd[i + 2] * 4 + Math.cos(t * 0.09 + i) * 0.25, oz, 4);
      }
      a.needsUpdate = true; this.dust.material.opacity = this.dustK;
    }
    this.renderer.render(this.scene, this.camera);
  };
  SLV.View = View;
})();
