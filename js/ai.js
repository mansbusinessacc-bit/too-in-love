/* Слишком влюблён — Mansur's brain. Pure logic (no THREE): patrol, hearing, sight, chase, search, cake. */
(function (root) {
  'use strict';
  const SLV = root.SLV;
  const { clamp, angleWrap } = SLV;

  const FOV = Math.PI * 0.68;           // ~122 degrees
  const CATCH = 1.05;

  SLV.Mansur = function (world, diffKey, rnd) {
    this.w = world;
    this.rnd = rnd || Math.random;
    this.setDiff(diffKey);
    this.night = 1; this.wrong = 0;
    this.reset(SLV.MANSUR_START.x, SLV.MANSUR_START.z, 5);
  };
  const M = SLV.Mansur.prototype;

  M.setDiff = function (k) { this.diffKey = k; this.d = SLV.DIFF[k] || SLV.DIFF.hard; };
  M.mult = function () { return clamp((1 + 0.05 * (this.night - 1)) * (1 + 0.06 * this.wrong), 1, 1.25); };

  M.reset = function (x, z, grace) {
    this.x = x; this.z = z; this.ang = -Math.PI / 2; // facing north (-z)
    this.state = grace > 0 ? 'grace' : 'patrol';
    this.t = grace || 0;           // generic state timer
    this.path = null; this.pi = 0; this.goal = null;
    this.notice = 0; this.seenAt = -99; this.lost = 0; this.last = null;
    this.knowsHide = null; this.searchLeft = 0; this.eatT = 0; this.cake = null;
    this.speed = 0; this.moving = false; this.stepAcc = 0; this.repathT = 0;
    this.stuckT = 0; this.stuckFrom = { x, z }; this.stuckCount = 0;
    this.sayT = 8 + this.rnd() * 6; this.doorWait = 0; this.waitDoor = null;
    this.time = 0; this.lastSawT = -99; this.look = 0; this.waitT = 0; this.checking = null;
    this.alert = 0; this.events = []; this._noticed = false; this.arrived = false; this.strong = false; this.seenPos = null;
  };

  M.dist = function (p) { return Math.hypot(p.x - this.x, p.z - this.z); };
  M.zoneOf = function (x, z) { const r = this.w.roomAt(x, z); return r ? SLV.ROOMS[r].zone : null; };

  M.go = function (x, z) {
    const p = this.w.path(this.x, this.z, x, z);
    if (!p || p.length < 1) { this.path = null; return false; }
    this.path = p; this.pi = p.length > 1 ? 1 : 0; this.goal = { x, z };
    return true;
  };

  M.pickPatrol = function (P) {
    const pz = P ? this.zoneOf(P.x, P.z) : null;
    let pool = SLV.WAYPOINTS.filter(w => Math.hypot(w[0] - this.x, w[1] - this.z) > 5);
    if (pz && this.rnd() < 0.55) {
      const near = pool.filter(w => this.zoneOf(w[0], w[1]) === pz);
      if (near.length) pool = near;
    }
    for (let tries = 0; tries < 6; tries++) {
      const w = pool[Math.floor(this.rnd() * pool.length)];
      if (w && this.go(w[0], w[1])) return true;
    }
    return false;
  };

  M.canSee = function (P) {
    if (!P || P.hidden || P.gone) return false;
    const dx = P.x - this.x, dz = P.z - this.z, d = Math.hypot(dx, dz);
    let range = P.light ? this.d.viewLight : this.d.view;
    if (P.crouch) range *= 0.65;
    if (this.state === 'chase') range = Math.max(range, 20);
    if (d > range) return false;
    const close = d < (P.crouch ? 1.4 : 2.4);
    if (!close && this.state !== 'chase') {
      const a = Math.atan2(dz, dx);
      if (Math.abs(angleWrap(a - this.ang)) > FOV / 2) return false;
    }
    return this.w.los(this.x, this.z, P.x, P.z);
  };

  // A noise at (x,z) with loudness radius r (metres)
  M.hear = function (x, z, r, kind) {
    if (this.state === 'chase' || this.state === 'eat' || this.state === 'caught' || this.state === 'grace') return false;
    if (this.state === 'gotoCake' || this.state === 'summon') return false;
    let eff = r * this.d.hear;
    if (!this.w.los(this.x, this.z, x, z)) eff *= 0.65;
    if (Math.hypot(x - this.x, z - this.z) > eff) return false;
    this.investigate(x, z, kind === 'loud');
    return true;
  };
  M.investigate = function (x, z, strong) {
    const was = this.state;
    this.state = 'investigate'; this.strong = !!strong; this.t = 0;
    this.go(x, z); this.last = { x, z };
    if (was !== 'investigate' || this.time - (this.hearSayT || -99) > 6) { this.hearSayT = this.time; this.events.push({ type: 'say', cat: 'hear' }); }
    this.alert = Math.max(this.alert, 0.5);
  };
  // wrong quiz answer: he knows exactly where you are
  M.know = function (x, z) {
    this.events.push({ type: 'say', cat: 'wrongq' });
    if (this.state === 'caught' || this.state === 'chase' || this.state === 'eat' || this.state === 'gotoCake') return;
    this.state = 'investigate'; this.strong = true; this.go(x, z); this.last = { x, z }; this.hearSayT = this.time;
    this.alert = 1;
  };
  M.placeCake = function (x, z) {
    if (this.state === 'caught' || this.state === 'summon') return;
    this.cake = { x, z };
    this.state = 'gotoCake';
    if (!this.go(x, z)) { this.state = 'eat'; this.eatT = 6; }
    this.events.push({ type: 'say', cat: 'cake' });
  };

  // walk somewhere and wait there, ignoring her (the tea on the table)
  M.summon = function (x, z) {
    this.state = 'summon'; this.arrivedSummon = false;
    if (!this.go(x, z)) { const c = this.w.nearestFree(x, z, 6); if (c) { this.x = (c[0] + 0.5) * this.w.navCell; this.z = (c[1] + 0.5) * this.w.navCell; } this.path = null; }
  };

  M.startChase = function (P) {
    if (this.state !== 'chase') this.events.push({ type: 'chase' }, { type: 'say', cat: 'chase' });
    this.state = 'chase'; this.lost = 0; this.last = { x: P.x, z: P.z }; this.repathT = 0;
    this.alert = 1;
  };

  M.update = function (dt, P) {
    this.events = this.events || [];
    const ev = this.events;
    this.time += dt;
    this.alert = Math.max(0, this.alert - dt * 0.08);
    const mult = this.mult();
    const d = this.d;
    let speed = 0;

    // touching her always counts
    if (P && !P.hidden && !P.gone && this.state !== 'caught' && this.state !== 'eat' && this.state !== 'grace' && this.state !== 'gotoCake' && this.state !== 'summon' && this.dist(P) < CATCH && this.w.los(this.x, this.z, P.x, P.z)) {
      this.state = 'caught'; ev.push({ type: 'catch' });
    }

    // voice
    this.sayT -= dt;
    if (this.sayT <= 0) {
      this.sayT = 14 + this.rnd() * 10;
      if (this.state === 'patrol' || this.state === 'search') ev.push({ type: 'say', cat: this.state === 'search' ? 'lost' : 'patrol' });
      else if (this.state === 'chase') ev.push({ type: 'say', cat: 'chase' });
    }

    // sight (not while eating or in grace)
    const sees = (this.state !== 'eat' && this.state !== 'grace' && this.state !== 'caught' && this.state !== 'gotoCake' && this.state !== 'summon') ? this.canSee(P) : false;
    this.sees = sees;
    if (sees) { this.lastSawT = this.time; this.seenPos = { x: P.x, z: P.z }; }

    switch (this.state) {
      case 'grace':
        this.t -= dt;
        if (this.t <= 0) { this.state = 'patrol'; this.path = null; ev.push({ type: 'say', cat: 'night' }); }
        break;

      case 'patrol':
      case 'investigate':
      case 'search': {
        if (sees) {
          // he stops and turns towards her while he makes sure it is her
          this.turnTo(Math.atan2(P.z - this.z, P.x - this.x), dt * 4); this.slow = true;
          this.notice += dt * (P.running ? 1.8 : 1);
          if (this.notice >= d.notice) { this.notice = 0; this.startChase(P); break; }
          if (this.notice > 0.05 && !this._noticed) { this._noticed = true; ev.push({ type: 'notice' }); }
        } else { this.notice = Math.max(0, this.notice - dt * 0.7); if (this.notice === 0) this._noticed = false; }
        if (this.state === 'patrol') {
          speed = d.patrol * mult;
          if (!this.path) {
            if (this.arrived) { this.arrived = false; this.waitT = 1.2 + this.rnd() * 2; }
            if (this.waitT > 0) { this.waitT -= dt; speed = 0; this.look += dt; }
            else if (!this.pickPatrol(P)) this.waitT = 1;
          }
        } else if (this.state === 'investigate') {
          speed = d.invest * mult;
          if (!this.path) {
            this.t += dt; speed = 0; this.look += dt;
            if (this.t > 2.4) { this.beginSearch(this.last || { x: this.x, z: this.z }, this.strong ? 3 : 1, P); }
          }
        } else {
          speed = d.invest * mult * 0.85;
          if (this.checking) {
            if (!this.path) {
              this.t += dt; speed = 0;
              if (this.t > 1.2) {
                const id = this.checking; this.checking = null;
                const h = SLV.HIDES[id];
                const near = Math.hypot(h.use[0] - this.x, h.use[1] - this.z) < 1.6;
                const found = !!(near && P && P.hidden && P.hideId === id);
                ev.push({ type: 'check', id, found });
                if (found) { this.state = 'caught'; ev.push({ type: 'say', cat: 'found' }, { type: 'catch', found: true }); }
                this.t = 0;
              }
            }
          } else if (!this.path) {
            this.t += dt; speed = 0; this.look += dt;
            if (this.t > 1.0) {
              this.t = 0;
              if (this.searchLeft-- > 0) this.searchStep(P);
              else { this.state = 'patrol'; this.path = null; this.waitT = 0.5; }
            }
          }
        }
        break;
      }

      case 'chase': {
        speed = Math.min(d.chase * mult, 5.0);
        if (sees) {
          this.lost = 0; this.last = { x: P.x, z: P.z };
          this.repathT -= dt;
          if (this.repathT <= 0) { this.repathT = 0.25; this.go(P.x, P.z); }
        } else {
          this.lost += dt;
          // she hid right in front of him
          if (P && P.hidden && this.time - this.lastSawT < 1.2 && P.hideId && this.dist(P) < 14 && !this.knowsHide) {
            this.knowsHide = P.hideId;
          }
          if (this.knowsHide) {
            const h = SLV.HIDES[this.knowsHide];
            this.state = 'search'; this.checking = this.knowsHide; this.knowsHide = null; this.t = 0; this.searchLeft = 1;
            this.go(h.use[0], h.use[1]);
            break;
          }
          if (!this.path && this.last && Math.hypot(this.last.x - this.x, this.last.z - this.z) > 0.6) this.go(this.last.x, this.last.z);
          if (this.lost > d.lost) { ev.push({ type: 'lost' }, { type: 'say', cat: 'lost' }); this.beginSearch(this.last || { x: this.x, z: this.z }, 3, P); }
        }
        break;
      }

      case 'gotoCake':
        speed = d.invest * mult * 1.1;
        if (!this.path) { this.state = 'eat'; this.eatT = 9; ev.push({ type: 'eat' }); }
        break;

      case 'eat':
        this.eatT -= dt;
        if (this.eatT <= 0) { this.cake = null; ev.push({ type: 'ate' }); this.state = 'patrol'; this.path = null; this.waitT = 0.3; }
        break;

      case 'summon':
        speed = d.invest * mult;
        if (!this.path) { speed = 0; if (!this.arrivedSummon) { this.arrivedSummon = true; ev.push({ type: 'arrived' }); } }
        break;

      case 'caught':
        speed = 0;
        break;
    }

    const staring = this.slow; if (staring) { speed = 0; this.slow = false; }
    // doors in the way
    if (this.path && speed > 0) {
      const door = this.w.doorOnCell(this.x, this.z) || this.peekDoor();
      if (door && !door.open && !door.front) {
        this.doorWait += dt; speed = 0;
        if (this.doorWait > 0.45) { this.doorWait = 0; ev.push({ type: 'door', door }); door.open = true; }
      } else this.doorWait = 0;
    }

    this.moveAlong(dt, speed);
    this.speed = speed; this.moving = speed > 0 && !!this.path;
    // facing while standing: slowly look around
    if (!this.moving && !staring && this.state !== 'caught' && this.state !== 'eat') this.ang += Math.sin(this.look * 1.3) * dt * 0.9;
    if (this.state === 'chase' && P && sees) this.turnTo(Math.atan2(P.z - this.z, P.x - this.x), dt * 6);
    const out = this.events; this.events = [];
    return out;
  };

  M.peekDoor = function () {
    if (!this.path || this.pi >= this.path.length) return null;
    const t = this.path[this.pi], dx = t[0] - this.x, dz = t[1] - this.z, l = Math.hypot(dx, dz);
    if (l < 1e-3) return null;
    const ax = this.x + dx / l * 0.4, az = this.z + dz / l * 0.4;
    return this.w.doorOnCell(ax, az);
  };

  M.beginSearch = function (at, n, P) {
    this.state = 'search'; this.t = 0; this.searchLeft = n; this.last = at; this.checking = null; this.path = null;
    // maybe check a hiding spot near where she vanished
    if (P && this.rnd() < this.d.checkHide) {
      let best = null, bd = 7;
      for (const id in SLV.HIDES) {
        const h = SLV.HIDES[id], dd = Math.hypot(h.use[0] - at.x, h.use[1] - at.z);
        if (dd < bd) { bd = dd; best = id; }
      }
      if (best) { this.checking = best; const h = SLV.HIDES[best]; this.go(h.use[0], h.use[1]); return; }
    }
    this.searchStep(P);
  };
  M.searchStep = function () {
    const at = this.last || { x: this.x, z: this.z };
    for (let i = 0; i < 8; i++) {
      const a = this.rnd() * Math.PI * 2, r = 1.5 + this.rnd() * 4;
      const x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r;
      const c = this.w.cellOf(x, z);
      if (this.w.free(c[0], c[1]) && this.w.los(at.x, at.z, x, z) && this.go(x, z)) return;
    }
    this.path = null;
  };

  M.turnTo = function (a, k) {
    const diff = angleWrap(a - this.ang);
    this.ang += clamp(diff, -k, k);
  };

  M.moveAlong = function (dt, speed) {
    if (!this.path || speed <= 0) { this.stuckT = 0; this.stuckFrom = { x: this.x, z: this.z }; return; }
    let left = speed * dt;
    while (left > 0 && this.path && this.pi < this.path.length) {
      const t = this.path[this.pi], dx = t[0] - this.x, dz = t[1] - this.z, l = Math.hypot(dx, dz);
      if (l < 1e-4) { this.pi++; continue; }
      this.turnTo(Math.atan2(dz, dx), dt * 7);
      const step = Math.min(left, l);
      this.x += dx / l * step; this.z += dz / l * step; left -= step;
      this.stepAcc += step;
      if (step >= l - 1e-6) this.pi++;
    }
    const stepLen = speed > 3.2 ? 1.05 : 0.8;
    if (this.stepAcc > stepLen) { this.stepAcc = 0; this.events.push({ type: 'step', run: speed > 3.2 }); }
    if (this.path && this.pi >= this.path.length) { this.path = null; this.arrived = true; }
    // stuck guard
    this.stuckT += dt;
    if (this.stuckT > 1.6) {
      const moved = Math.hypot(this.x - this.stuckFrom.x, this.z - this.stuckFrom.z);
      if (moved < 0.15 && this.path) {
        this.stuckCount++;
        if (this.goal) this.go(this.goal.x, this.goal.z);
        if (this.stuckCount > 2) {
          const c = this.w.nearestFree(this.x, this.z, 6);
          if (c) { this.x = (c[0] + 0.5) * this.w.navCell; this.z = (c[1] + 0.5) * this.w.navCell; }
          this.path = null; this.stuckCount = 0;
        }
      } else this.stuckCount = 0;
      this.stuckT = 0; this.stuckFrom = { x: this.x, z: this.z };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
