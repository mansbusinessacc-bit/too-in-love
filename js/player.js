/* Слишком влюблён — input (touch joystick, look drag, keyboard, mouse) and Aruzhan's first-person controller. */
(function () {
  'use strict';
  const SLV = window.SLV, P = SLV.PLAYER, clamp = SLV.clamp;

  /* ---------------- input ---------------- */
  function Input(surface, joyEl) {
    this.el = surface; this.joyEl = joyEl;
    this.keys = {}; this.pressed = {}; this.lookX = 0; this.lookY = 0;
    this.jx = 0; this.jy = 0; this.jRun = false; this.joy = null; this.look = null; this.drag = null;
    this.sens = 1; this.enabled = false; this.locked = false;
    this.touchMode = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
    const K = e => (e.code || e.key || '').toLowerCase();
    addEventListener('keydown', e => {
      if (e.target && /input|select|textarea/i.test(e.target.tagName)) return;
      const k = K(e); if (!this.keys[k]) this.pressed[k] = true; this.keys[k] = true;
      if (this.enabled && /^(arrow|space)/.test(k)) e.preventDefault();
    });
    addEventListener('keyup', e => { this.keys[K(e)] = false; });
    addEventListener('blur', () => { this.keys = {}; this.release(); });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === this.el; });
    document.addEventListener('mousemove', e => { if (this.locked && this.enabled) { this.lookX += e.movementX * 0.0022 * this.sens; this.lookY += e.movementY * 0.0022 * this.sens; } });
    const el = this.el;
    el.addEventListener('pointerdown', e => this.down(e));
    el.addEventListener('pointermove', e => this.move(e));
    el.addEventListener('pointerup', e => this.up(e));
    el.addEventListener('pointercancel', e => this.up(e));
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  const I = Input.prototype;
  // the stage may be drawn rotated on a phone held upright: map screen points into it
  const ST = () => SLV.stage || { rot: false, W: innerWidth, H: innerHeight, iw: innerWidth };
  const pt = e => { const s = ST(); return s.rot ? [e.clientY, s.iw - e.clientX] : [e.clientX, e.clientY]; };
  I.joyR = function () { const s = ST(); return clamp(Math.min(s.W, s.H) * 0.13, 46, 80); };
  I.down = function (e) {
    if (!this.enabled) return;
    const [x, y] = pt(e);
    if (e.pointerType === 'mouse') {
      if (!this.locked && this.el.requestPointerLock) {
        try { const r = this.el.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (err) { /* refused */ }
      }
      this.drag = { id: e.pointerId, x, y };
      try { this.el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      return;
    }
    e.preventDefault();
    const leftSide = x < ST().W * 0.45;
    if (leftSide && !this.joy) { this.joy = { id: e.pointerId, ox: x, oy: y }; this.showJoy(x, y, 0, 0); }
    else if (!this.look) this.look = { id: e.pointerId, x, y };
    try { this.el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  };
  I.move = function (e) {
    if (!this.enabled) return;
    const [x, y] = pt(e);
    if (this.drag && e.pointerId === this.drag.id && !this.locked) {
      this.lookX += (x - this.drag.x) * 0.004 * this.sens; this.lookY += (y - this.drag.y) * 0.004 * this.sens;
      this.drag.x = x; this.drag.y = y; return;
    }
    if (this.joy && e.pointerId === this.joy.id) {
      const R = this.joyR(); let dx = x - this.joy.ox, dy = y - this.joy.oy; const d = Math.hypot(dx, dy);
      if (d > R * 1.6) { const k = (d - R * 1.6) / d; this.joy.ox += dx * k; this.joy.oy += dy * k; dx = x - this.joy.ox; dy = y - this.joy.oy; }
      const l = Math.min(1, Math.hypot(dx, dy) / R), a = Math.atan2(dy, dx);
      this.jx = Math.cos(a) * l; this.jy = Math.sin(a) * l; this.jRun = Math.hypot(dx, dy) > R * 1.05;
      this.showJoy(this.joy.ox, this.joy.oy, this.jx * R, this.jy * R);
    } else if (this.look && e.pointerId === this.look.id) {
      this.lookX += (x - this.look.x) * 0.0062 * this.sens; this.lookY += (y - this.look.y) * 0.0062 * this.sens;
      this.look.x = x; this.look.y = y;
    }
  };
  I.up = function (e) {
    if (this.drag && e.pointerId === this.drag.id) this.drag = null;
    if (this.joy && e.pointerId === this.joy.id) { this.joy = null; this.jx = this.jy = 0; this.jRun = false; this.hideJoy(); }
    if (this.look && e.pointerId === this.look.id) this.look = null;
  };
  I.release = function () { this.joy = this.look = this.drag = null; this.jx = this.jy = 0; this.jRun = false; this.hideJoy(); };
  I.showJoy = function (x, y, kx, ky) {
    const j = this.joyEl; if (!j) return;
    j.style.display = 'block'; j.style.left = x + 'px'; j.style.top = y + 'px';
    j.firstElementChild.style.transform = 'translate(' + kx + 'px,' + ky + 'px)';
    j.classList.toggle('run', this.jRun);
  };
  I.hideJoy = function () { if (this.joyEl) this.joyEl.style.display = 'none'; };
  I.lock = function () {
    if (this.touchMode || this.locked || !this.el.requestPointerLock) return;
    try { const r = this.el.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* refused */ }
  };
  I.unlock = function () { if (document.pointerLockElement && document.exitPointerLock) try { document.exitPointerLock(); } catch (e) { /* ignore */ } };
  I.take = function (k) { const v = !!this.pressed[k]; this.pressed[k] = false; return v; };
  I.press = function (k) { this.pressed[k] = true; };
  // movement axes: x right, y forward
  I.axes = function () {
    const k = this.keys;
    if (this.frozen) return { x: 0, y: 0, run: false };
    let x = (k.keyd || k.arrowright ? 1 : 0) - (k.keya || k.arrowleft ? 1 : 0);
    let y = (k.keyw || k.arrowup ? 1 : 0) - (k.keys || k.arrowdown ? 1 : 0);
    let run = !!(k.shiftleft || k.shiftright || k.shift);
    if (this.jx || this.jy) { x = this.jx; y = -this.jy; run = this.jRun; }
    return { x, y, run };
  };
  I.takeLook = function () { const o = [this.lookX, this.lookY]; this.lookX = this.lookY = 0; return o; };
  I.clearPressed = function () { this.pressed = {}; this.lookX = this.lookY = 0; };
  SLV.Input = Input;

  /* ---------------- player ---------------- */
  function Player(world) { this.w = world; this.reset(SLV.START.x, SLV.START.z, SLV.START.yaw); }
  const Pl = Player.prototype;
  Pl.reset = function (x, z, yaw) {
    this.x = x; this.z = z; this.yaw = yaw; this.pitch = -0.05; this.crouch = false; this.eyeH = P.eye;
    this.stamina = 100; this.exhausted = false; this.vx = 0; this.vz = 0; this.speed = 0; this.moving = false; this.running = false;
    this.stepAcc = 0; this.bob = 0; this.hidden = null; this.lastSqueak = null; this.roll = 0;
  };
  Pl.forward = function () { return [-Math.sin(this.yaw), -Math.cos(this.yaw)]; };
  Pl.update = function (dt, inp) {
    const ev = [];
    const [lx, ly] = inp.takeLook();
    if (this.hidden) {
      const h = SLV.HIDES[this.hidden];
      this.yaw = h.yaw + clamp(SLV.angleWrap(this.yaw - lx - h.yaw), -0.75, 0.75);
      this.pitch = clamp(this.pitch - ly, -0.4, 0.35);
      this.speed = 0; this.moving = false; this.running = false;
      this.stamina = Math.min(100, this.stamina + P.staminaRegen * dt); if (this.exhausted && this.stamina >= P.staminaMin) this.exhausted = false;
      return ev;
    }
    this.yaw = SLV.angleWrap(this.yaw - lx);
    this.pitch = clamp(this.pitch - ly, -1.35, 1.35);
    const a = inp.axes();
    let mx = a.x, my = a.y, len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; len = 1; }
    const wantRun = a.run && len > 0.35 && my > -0.2 && !this.crouch && !this.exhausted;
    const top = this.crouch ? P.crouch : wantRun ? P.run : P.walk;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const tx = (-sy * my + cy * mx) * top, tz = (-cy * my - sy * mx) * top;
    const k = Math.min(1, dt * (len > 0.05 ? 10 : 14));
    this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k;
    const p = { x: this.x, z: this.z };
    this.w.move(p, this.vx * dt, this.vz * dt, P.radius);
    const moved = Math.hypot(p.x - this.x, p.z - this.z);
    this.x = p.x; this.z = p.z;
    this.speed = dt > 0 ? moved / dt : 0;
    this.moving = this.speed > 0.25;
    this.running = wantRun && this.speed > 3.4;
    if (this.running) { this.stamina -= P.staminaDrain * dt; if (this.stamina <= 0) { this.stamina = 0; this.exhausted = true; ev.push({ type: 'tired' }); } }
    else { this.stamina = Math.min(100, this.stamina + P.staminaRegen * dt * (this.moving ? 0.7 : 1)); if (this.exhausted && this.stamina >= P.staminaMin) this.exhausted = false; }
    // steps
    this.stepAcc += moved; this.bob += moved * (this.running ? 2.6 : 3.4);
    const stride = this.running ? 0.95 : this.crouch ? 0.6 : 0.75;
    if (this.stepAcc > stride) { this.stepAcc = 0; ev.push({ type: 'step', kind: this.running ? 'run' : this.crouch ? 'crouch' : 'walk', noise: this.running ? 8.5 : this.crouch ? 0 : 3.2 }); }
    // squeaky boards
    const tX = Math.floor(this.x / SLV.TILE), tZ = Math.floor(this.z / SLV.TILE), key = tX + ',' + tZ;
    const onSq = SLV.SQUEAKY.some(s => s[0] === tX && s[1] === tZ);
    if (onSq && this.lastSqueak !== key && this.moving) { this.lastSqueak = key; if (!this.crouch) ev.push({ type: 'squeak', noise: 9 }); }
    if (!onSq) this.lastSqueak = null;
    // eye height
    const eyeT = this.crouch ? P.eyeCrouch : P.eye;
    this.eyeH += (eyeT - this.eyeH) * Math.min(1, dt * 9);
    this.roll += ((this.running ? Math.sin(this.bob) * 0.012 : 0) - this.roll) * Math.min(1, dt * 6);
    return ev;
  };
  Pl.camera = function () {
    if (this.hidden) { const h = SLV.HIDES[this.hidden]; return [h.eye[0], h.eye[1], h.eye[2], this.yaw, this.pitch, 0]; }
    const amp = this.running ? 0.055 : this.crouch ? 0.015 : 0.03, bobY = this.moving ? Math.abs(Math.sin(this.bob)) * amp - amp * 0.5 : 0;
    return [this.x, this.eyeH + bobY, this.z, this.yaw, this.pitch, this.roll];
  };
  Pl.hide = function (id) { const h = SLV.HIDES[id]; this.hidden = id; this.yaw = h.yaw; this.pitch = -0.05; this.vx = this.vz = 0; };
  Pl.unhide = function () {
    const h = SLV.HIDES[this.hidden]; this.hidden = null;
    this.x = h.out[0]; this.z = h.out[1]; this.yaw = h.yaw; this.pitch = -0.05; this.crouch = h.kind === 'bed';
    const p = { x: this.x, z: this.z }; this.w.move(p, 0, 0, P.radius); this.x = p.x; this.z = p.z;
  };
  SLV.Player = Player;
})();
