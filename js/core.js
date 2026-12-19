/* Слишком влюблён — layout, collision, navigation. Pure logic (no THREE), shared by the game and the tests. */
(function (root) {
  'use strict';
  const SLV = root.SLV;
  const T = SLV.TILE, WT = SLV.WALL_T, HW = SLV.DOOR_W / 2;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  SLV.clamp = clamp;
  SLV.lerp = (a, b, t) => a + (b - a) * t;
  SLV.rng = function (seed) {
    let s = seed >>> 0 || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  };
  SLV.pick = (arr, r) => arr[Math.floor((r ? r() : Math.random()) * arr.length) % arr.length];
  SLV.angleWrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

  /* ---------------- layout: walls, doors, arches, windows from the tile grid ---------------- */
  SLV.buildLayout = function () {
    const rows = SLV.ROWS, H = rows.length, W = rows[0].length;
    const room = (tx, ty) => (tx < 0 || ty < 0 || tx >= W || ty >= H) ? null : rows[ty][tx];
    const key = (a, b) => { const A = a.join(','), B = b.join(','); return A < B ? A + '|' + B : B + '|' + A; };
    const doorBy = {}, archBy = {}, winBy = {};
    SLV.DOORS.forEach(d => { doorBy[key(d.a, d.b)] = d; });
    SLV.ARCHES.forEach(a => { archBy[key(a[0], a[1])] = true; });
    const side = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
    SLV.WINDOWS.forEach(w => { const o = side[w[2]]; winBy[key([w[0], w[1]], [w[0] + o[0], w[1] + o[1]])] = true; });
    const fo = side[SLV.FRONT.side];
    const frontKey = key(SLV.FRONT.tile, [SLV.FRONT.tile[0] + fo[0], SLV.FRONT.tile[1] + fo[1]]);

    const edges = []; // raw unit edges
    function addEdge(orient, line, from, a, b, ta, tb) {
      // orient h: line is z, span x [from, from+T]; v: line is x, span z
      if (a === b) return;
      const k = key(ta, tb);
      let kind = 'wall', door = null;
      if (k === frontKey) kind = 'front';
      else if (doorBy[k]) { kind = 'door'; door = doorBy[k]; }
      else if (archBy[k]) kind = 'arch';
      else if (winBy[k]) kind = 'window';
      edges.push({ orient, line, s0: from, s1: from + T, a, b, kind, door, ta, tb });
    }
    for (let ty = 0; ty < H; ty++) {
      for (let tx = 0; tx < W; tx++) {
        const r = room(tx, ty);
        if (ty === 0) addEdge('h', 0, tx * T, null, r, [tx, -1], [tx, 0]);
        if (tx === 0) addEdge('v', 0, ty * T, null, r, [-1, ty], [0, ty]);
        addEdge('v', (tx + 1) * T, ty * T, r, room(tx + 1, ty), [tx, ty], [tx + 1, ty]);
        addEdge('h', (ty + 1) * T, tx * T, r, room(tx, ty + 1), [tx, ty], [tx, ty + 1]);
      }
    }
    // merge collinear plain walls with the same rooms on both sides
    const plain = edges.filter(e => e.kind === 'wall');
    const special = edges.filter(e => e.kind !== 'wall');
    plain.sort((p, q) => (p.orient < q.orient ? -1 : p.orient > q.orient ? 1 : p.line - q.line || p.s0 - q.s0));
    const merged = [];
    for (const e of plain) {
      const last = merged[merged.length - 1];
      if (last && last.orient === e.orient && last.line === e.line && last.s1 === e.s0 && last.a === e.a && last.b === e.b) last.s1 = e.s1;
      else merged.push(Object.assign({}, e));
    }
    const segs = merged.concat(special);
    // colliders
    const colliders = [];   // static {x0,z0,x1,z1, opaque, tag}
    const box = (orient, line, s0, s1, tag, opaque) => {
      if (s1 - s0 < 0.01) return;
      if (orient === 'h') colliders.push({ x0: s0, x1: s1, z0: line - WT / 2, z1: line + WT / 2, opaque, tag });
      else colliders.push({ x0: line - WT / 2, x1: line + WT / 2, z0: s0, z1: s1, opaque, tag });
    };
    for (const s of segs) {
      const e0 = s.s0 - WT / 2, e1 = s.s1 + WT / 2, c = (s.s0 + s.s1) / 2;
      if (s.kind === 'wall' || s.kind === 'window') box(s.orient, s.line, e0, e1, 'wall', true);
      else if (s.kind === 'door' || s.kind === 'front') {
        box(s.orient, s.line, e0, c - HW, 'jamb', true);
        box(s.orient, s.line, c + HW, e1, 'jamb', true);
        s.c = c;
      } else if (s.kind === 'arch') { s.c = c; }
    }
    // doors (dynamic)
    const doors = [];
    for (const s of segs.filter(s => s.kind === 'door' || s.kind === 'front')) {
      const d = s.door || { id: 'front', into: 'a' };
      // swing side: +1 means into the b side (south / east), -1 into a (north / west)
      const intoSide = d.into === 'b' ? 1 : -1;
      const door = {
        id: d.id, orient: s.orient, line: s.line, c: s.c, front: s.kind === 'front', open: false, anim: 0, intoSide,
        roomA: s.a, roomB: s.b
      };
      // pivot at the low end of the opening
      door.hinge = s.orient === 'h' ? { x: s.c - HW, z: s.line } : { x: s.line, z: s.c - HW };
      door.closedBox = s.orient === 'h'
        ? { x0: s.c - HW, x1: s.c + HW, z0: s.line - 0.07, z1: s.line + 0.07 }
        : { x0: s.line - 0.07, x1: s.line + 0.07, z0: s.c - HW, z1: s.c + HW };
      // open: panel perpendicular to the wall, on the hinge end, into the swing side
      if (s.orient === 'h') {
        const z0 = intoSide > 0 ? s.line : s.line - 2 * HW, z1 = intoSide > 0 ? s.line + 2 * HW : s.line;
        door.openBox = { x0: s.c - HW - 0.04, x1: s.c - HW + 0.1, z0, z1 };
      } else {
        const x0 = intoSide > 0 ? s.line : s.line - 2 * HW, x1 = intoSide > 0 ? s.line + 2 * HW : s.line;
        door.openBox = { x0, x1, z0: s.c - HW - 0.04, z1: s.c - HW + 0.1 };
      }
      door.center = s.orient === 'h' ? { x: s.c, z: s.line } : { x: s.line, z: s.c };
      doors.push(door);
    }
    // furniture colliders
    for (const f of SLV.FURNITURE) {
      let b = { x0: f.x0, z0: f.z0, x1: f.x1, z1: f.z1 };
      if (f.t === 'table' && f.chairs) b = { x0: f.x0 - 0.45, z0: f.z0, x1: f.x1 + 0.45, z1: f.z1 };
      if (f.t === 'longtable') b = { x0: f.x0 - 0.55, z0: f.z0 - 0.1, x1: f.x1 + 0.55, z1: f.z1 + 0.55 };
      colliders.push(Object.assign(b, { opaque: false, tag: 'furn', furn: f }));
    }
    return { W, H, room, segs, colliders, doors, width: W * T, depth: H * T };
  };

  /* ---------------- spatial hash ---------------- */
  function Hash(cell) { this.cell = cell; this.map = new Map(); }
  Hash.prototype.insert = function (b, item) {
    const c = this.cell;
    for (let x = Math.floor(b.x0 / c); x <= Math.floor(b.x1 / c); x++)
      for (let z = Math.floor(b.z0 / c); z <= Math.floor(b.z1 / c); z++) {
        const k = x + ',' + z; let a = this.map.get(k); if (!a) this.map.set(k, a = []); a.push(item);
      }
  };
  Hash.prototype.query = function (x0, z0, x1, z1, out) {
    const c = this.cell, seen = new Set();
    out.length = 0;
    for (let x = Math.floor(x0 / c); x <= Math.floor(x1 / c); x++)
      for (let z = Math.floor(z0 / c); z <= Math.floor(z1 / c); z++) {
        const a = this.map.get(x + ',' + z); if (!a) continue;
        for (const it of a) if (!seen.has(it)) { seen.add(it); out.push(it); }
      }
    return out;
  };

  /* ---------------- world logic: collisions, line of sight, nav grid ---------------- */
  SLV.World = function (layout) {
    this.L = layout;
    this.hash = new Hash(2);
    this.opaque = new Hash(2);
    for (const b of layout.colliders) { this.hash.insert(b, b); if (b.opaque) this.opaque.insert(b, b); }
    this.doors = layout.doors;
    this.doorById = {}; for (const d of this.doors) this.doorById[d.id] = d;
    this._tmp = [];
    this.buildNav();
  };
  const W = SLV.World.prototype;

  W.roomAt = function (x, z) {
    const tx = Math.floor(x / T), tz = Math.floor(z / T);
    return this.L.room(tx, tz);
  };

  W.doorBox = function (d) {
    if (d.front) return d.open ? null : d.closedBox;
    return d.open ? (d.anim > 0.6 ? d.openBox : null) : (d.anim < 0.4 ? d.closedBox : null);
  };

  function pushOut(p, r, b) {
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return false;
    if (d2 > 1e-10) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
    else {
      const l = p.x - b.x0, rr = b.x1 - p.x, t = p.z - b.z0, bt = b.z1 - p.z, m = Math.min(l, rr, t, bt);
      if (m === l) p.x = b.x0 - r; else if (m === rr) p.x = b.x1 + r; else if (m === t) p.z = b.z0 - r; else p.z = b.z1 + r;
    }
    return true;
  }
  SLV.pushOut = pushOut;

  // move a circle by (dx,dz) with collision; returns the new position
  W.move = function (p, dx, dz, r) {
    const dist = Math.hypot(dx, dz), steps = Math.max(1, Math.ceil(dist / 0.08));
    const sx = dx / steps, sz = dz / steps;
    for (let i = 0; i < steps; i++) {
      p.x += sx; p.z += sz;
      for (let it = 0; it < 2; it++) {
        const near = this.hash.query(p.x - r, p.z - r, p.x + r, p.z + r, this._tmp);
        for (const b of near) pushOut(p, r, b);
        for (const d of this.doors) { const b = this.doorBox(d); if (b) pushOut(p, r, b); }
      }
    }
    p.x = clamp(p.x, r, this.L.width - r); p.z = clamp(p.z, r, this.L.depth - r);
    return p;
  };

  function segBox(x0, z0, x1, z1, b) {
    // slab test, segment from p0 to p1
    let tmin = 0, tmax = 1;
    const dx = x1 - x0, dz = z1 - z0;
    if (Math.abs(dx) < 1e-9) { if (x0 < b.x0 || x0 > b.x1) return false; }
    else {
      let t1 = (b.x0 - x0) / dx, t2 = (b.x1 - x0) / dx; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return false;
    }
    if (Math.abs(dz) < 1e-9) { if (z0 < b.z0 || z0 > b.z1) return false; }
    else {
      let t1 = (b.z0 - z0) / dz, t2 = (b.z1 - z0) / dz; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return false;
    }
    return true;
  }
  SLV.segBox = segBox;

  // can a ray from a to b pass (walls and closed doors block)
  W.los = function (ax, az, bx, bz) {
    const near = this.opaque.query(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), this._tmp);
    for (const b of near) if (segBox(ax, az, bx, bz, b)) return false;
    for (const d of this.doors) if (!d.open && segBox(ax, az, bx, bz, d.closedBox)) return false;
    return true;
  };

  /* nav grid for Mansur: 0.5 m cells, statics inflated by his radius; doors passable */
  W.buildNav = function () {
    const C = this.navCell = 0.5, NW = this.nw = Math.round(this.L.width / C), NH = this.nh = Math.round(this.L.depth / C);
    const R = 0.3;
    const blocked = this.blocked = new Uint8Array(NW * NH);
    const doorAt = this.doorAt = new Int16Array(NW * NH).fill(-1);
    for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) {
      const x = (i + 0.5) * C, z = (j + 0.5) * C;
      const near = this.hash.query(x - R, z - R, x + R, z + R, this._tmp);
      for (const b of near) {
        if (x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R) { blocked[j * NW + i] = 1; break; }
      }
      if (x < R || z < R || x > this.L.width - R || z > this.L.depth - R) blocked[j * NW + i] = 1;
    }
    this.doors.forEach((d, k) => {
      if (d.front) {
        // the front door is a wall for him until it is open
        for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) {
          const x = (i + 0.5) * C, z = (j + 0.5) * C;
          if (Math.abs(x - d.center.x) < HW + 0.1 && Math.abs(z - d.center.z) < 0.6) blocked[j * NW + i] = 1;
        }
        return;
      }
      for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) {
        const x = (i + 0.5) * C, z = (j + 0.5) * C;
        const along = d.orient === 'h' ? x - d.c : z - d.c, across = d.orient === 'h' ? z - d.line : x - d.line;
        if (Math.abs(along) < HW && Math.abs(across) < 0.55) doorAt[j * NW + i] = k;
      }
    });
  };
  W.cellOf = function (x, z) {
    return [clamp(Math.floor(x / this.navCell), 0, this.nw - 1), clamp(Math.floor(z / this.navCell), 0, this.nh - 1)];
  };
  W.free = function (i, j) { return i >= 0 && j >= 0 && i < this.nw && j < this.nh && !this.blocked[j * this.nw + i]; };
  W.nearestFree = function (x, z, maxR) {
    const [ci, cj] = this.cellOf(x, z);
    if (this.free(ci, cj)) return [ci, cj];
    for (let r = 1; r <= (maxR || 8); r++) {
      let best = null, bd = 1e9;
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || !this.free(i, j)) continue;
        const cx = (i + 0.5) * this.navCell - x, cz = (j + 0.5) * this.navCell - z, dd = cx * cx + cz * cz;
        if (dd < bd) { bd = dd; best = [i, j]; }
      }
      if (best) return best;
    }
    return null;
  };

  // A* on the nav grid, 8-way without corner cutting. Returns array of [x,z] world points or null.
  W.path = function (sx, sz, tx, tz) {
    const s = this.nearestFree(sx, sz, 6), t = this.nearestFree(tx, tz, 10);
    if (!s || !t) return null;
    const NW = this.nw, NH = this.nh, N = NW * NH;
    if (!this._g || this._g.length !== N) {
      this._g = new Float32Array(N); this._f = new Float32Array(N); this._from = new Int32Array(N); this._mark = new Uint32Array(N); this._stamp = 0;
      this._heap = new Int32Array(N * 4);
    }
    const g = this._g, f = this._f, from = this._from, mark = this._mark;
    const stamp = ++this._stamp, CLOSED = 1 << 31 >>> 0;
    const si = s[1] * NW + s[0], ti = t[1] * NW + t[0];
    const hx = t[0], hz = t[1];
    const H = (i) => { const x = i % NW, z = (i / NW) | 0, dx = Math.abs(x - hx), dz = Math.abs(z - hz); return (dx + dz) + (1.4142 - 2) * Math.min(dx, dz); };
    // binary heap of indices by f
    const heap = this._heap; let hn = 0;
    const push = (i) => { let k = hn++; heap[k] = i; while (k > 0) { const p = (k - 1) >> 1; if (f[heap[p]] <= f[heap[k]]) break; const tmp = heap[p]; heap[p] = heap[k]; heap[k] = tmp; k = p; } };
    const pop = () => { const top = heap[0]; heap[0] = heap[--hn]; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < hn && f[heap[l]] < f[heap[m]]) m = l; if (r < hn && f[heap[r]] < f[heap[m]]) m = r; if (m === k) break; const tmp = heap[m]; heap[m] = heap[k]; heap[k] = tmp; k = m; } return top; };
    mark[si] = stamp; g[si] = 0; f[si] = H(si); from[si] = -1; push(si);
    const closedStamp = (stamp | 0) ^ 0; // reuse: we keep a separate closed set via negative g
    const closed = this._closed && this._closed.length === N ? this._closed : (this._closed = new Uint32Array(N));
    let found = false, iter = 0;
    while (hn > 0 && iter++ < 20000) {
      const cur = pop();
      if (closed[cur] === stamp) continue;
      closed[cur] = stamp;
      if (cur === ti) { found = true; break; }
      const cx = cur % NW, cz = (cur / NW) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz;
        if (!this.free(nx, nz)) continue;
        if (dx && dz && (!this.free(cx + dx, cz) || !this.free(cx, cz + dz))) continue;
        const ni = nz * NW + nx;
        if (closed[ni] === stamp) continue;
        let cost = (dx && dz) ? 1.4142 : 1;
        if (this.doorAt[ni] >= 0 && !this.doors[this.doorAt[ni]].open) cost += 1.5;
        const ng = g[cur] + cost;
        if (mark[ni] !== stamp || ng < g[ni]) { mark[ni] = stamp; g[ni] = ng; f[ni] = ng + H(ni); from[ni] = cur; push(ni); }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let i = ti; i !== -1; i = from[i]) cells.push(i);
    cells.reverse();
    // string pulling
    const C = this.navCell, pts = cells.map(i => [((i % NW) + 0.5) * C, (((i / NW) | 0) + 0.5) * C]);
    const out = [pts[0]];
    let k = 0;
    while (k < pts.length - 1) {
      let j = pts.length - 1;
      while (j > k + 1 && !this.walkLine(pts[k][0], pts[k][1], pts[j][0], pts[j][1])) j--;
      out.push(pts[j]); k = j;
    }
    return out;
  };
  W.walkLine = function (x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(d / 0.2));
    for (let i = 1; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n;
      const [ci, cj] = this.cellOf(x, z);
      if (!this.free(ci, cj)) return false;
      // don't pull across a closed door: keep the door cell in the path so he stops to open it
      const di = this.doorAt[cj * this.nw + ci];
      if (di >= 0 && !this.doors[di].open) return false;
    }
    return true;
  };
  W.doorOnCell = function (x, z) {
    const [ci, cj] = this.cellOf(x, z), di = this.doorAt[cj * this.nw + ci];
    return di >= 0 ? this.doors[di] : null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
