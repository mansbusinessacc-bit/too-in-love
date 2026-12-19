/* Слишком влюблён — Mansur as a jointed low-poly 3D figure, and Aruzhan's first-person hand. */
(function () {
  'use strict';
  const SLV = window.SLV, THREE = window.THREE, TX = SLV.TX, clamp = SLV.clamp;
  const SKIN = 0xb8786a, HAIR = 0x1d191b;

  function phong(color, o) {
    return new THREE.MeshPhongMaterial(Object.assign({ color, flatShading: true, shininess: 8, specular: new THREE.Color(0x111111) }, o || {}));
  }
  function add(parent, geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); parent.add(m); return m; }
  function grp(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); parent.add(g); return g; }
  // a limb segment hanging down from its pivot
  function seg(parent, mat, rTop, rBot, len, segs) {
    const g = new THREE.CylinderGeometry(rTop, rBot, len, segs || 7, 1); g.translate(0, -len / 2, 0);
    return add(parent, g, mat);
  }

  function bibTexture() {
    const c = TX.cv(128, 160), g = c.getContext('2d');
    g.fillStyle = '#fbf7f2'; TX.rr(g, 2, 2, 124, 150, 16); g.fill();
    g.strokeStyle = '#c9b8ae'; g.lineWidth = 3; TX.rr(g, 4, 4, 120, 146, 14); g.stroke();
    g.fillStyle = '#d1152f'; g.textAlign = 'center'; g.font = '900 34px ' + TX.UI; g.fillText('Я', 40, 60);
    TX.heart(g, 86, 48, 36); g.fill();
    TX.fit(g, 'АРУЖАН', 108, 28, TX.UI, '900'); g.fillText('АРУЖАН', 64, 104);
    g.fillStyle = '#ff6a8a'; TX.heart(g, 64, 130, 18); g.fill();
    g.fillStyle = 'rgba(160,20,40,.35)'; g.beginPath(); g.arc(30, 128, 5, 0, 7); g.arc(100, 122, 3, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  function jacketBack() {
    const c = TX.cv(128, 128), g = c.getContext('2d');
    g.fillStyle = '#231c1e'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#d1152f'; g.strokeStyle = '#fff'; g.lineWidth = 4; TX.heart(g, 64, 70, 70); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '900 15px ' + TX.UI; g.fillText('АРУЖАН', 64, 26);
    return new THREE.CanvasTexture(c);
  }

  function utensil(kind, metal, wood) {
    const g = new THREE.Group();
    const h = new THREE.CylinderGeometry(0.016, 0.019, 0.2, 6); h.rotateX(Math.PI / 2); h.translate(0, 0, 0.04);
    add(g, h, wood);
    if (kind === 'fork') {
      const n = new THREE.CylinderGeometry(0.009, 0.012, 0.2, 5); n.rotateX(Math.PI / 2); n.translate(0, 0, 0.24); add(g, n, metal);
      add(g, new THREE.BoxGeometry(0.085, 0.012, 0.05), metal, 0, 0, 0.36);
      for (let i = 0; i < 4; i++) add(g, new THREE.BoxGeometry(0.012, 0.01, 0.16), metal, -0.036 + i * 0.024, 0, 0.46);
    } else {
      add(g, new THREE.BoxGeometry(0.05, 0.014, 0.02), metal, 0, 0, 0.15);
      const s = new THREE.Shape(); s.moveTo(0, -0.022); s.lineTo(0.3, -0.022); s.quadraticCurveTo(0.39, -0.015, 0.42, 0.03); s.lineTo(0, 0.022); s.closePath();
      const b = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false }); b.rotateY(-Math.PI / 2); b.translate(0.003, 0, 0.16);
      add(g, b, metal);
    }
    return g;
  }

  /* ---------------- Mansur ---------------- */
  function Character(view, faceImg) {
    const M = {
      skin: phong(0xa86a5c, { emissive: new THREE.Color(0x1c0f0c) }),
      jacket: phong(0x241d1f, { shininess: 28, specular: new THREE.Color(0x3a3a3a), emissive: new THREE.Color(0x0c0a0b) }),
      jacketHi: phong(0x2c2426, { shininess: 20, specular: new THREE.Color(0x2a2a2a) }),
      tee: phong(0xe9e4dc, { emissive: new THREE.Color(0x1c1a18) }),
      jeans: phong(0x2f4d7e, { emissive: new THREE.Color(0x090d15) }),
      jeansDk: phong(0x243b61),
      shoe: phong(0xe8e6e0, { emissive: new THREE.Color(0x151514) }), sole: phong(0x1a1a1c),
      hair: phong(HAIR, { shininess: 30, specular: new THREE.Color(0x333333) }),
      metal: phong(0xcfd4db, { shininess: 90, specular: new THREE.Color(0xaaaaaa), emissive: new THREE.Color(0x20242a) }),
      wood: phong(0x5a3420), belt: phong(0x3a2418), gold: phong(0xd4af37, { shininess: 80, specular: new THREE.Color(0x886622) })
    };
    const root = this.root = new THREE.Group();
    const body = this.body = grp(root, 0, 0, 0);            // bobs up and down
    // legs
    this.legs = [-1, 1].map(s => {
      const hip = grp(body, s * 0.095, 0.98, 0);
      seg(hip, M.jeans, 0.082, 0.064, 0.46, 7);
      const knee = grp(hip, 0, -0.46, 0);
      seg(knee, M.jeans, 0.062, 0.05, 0.42, 7);
      add(knee, new THREE.CylinderGeometry(0.056, 0.056, 0.05, 7), M.jeansDk, 0, -0.4, 0);          // cuff
      const foot = grp(knee, 0, -0.44, 0);
      add(foot, new THREE.BoxGeometry(0.1, 0.07, 0.27), M.shoe, 0, -0.035, 0.055);
      add(foot, new THREE.BoxGeometry(0.106, 0.025, 0.28), M.sole, 0, -0.068, 0.055);
      add(foot, new THREE.BoxGeometry(0.08, 0.03, 0.1), M.tee, 0, 0.005, 0.1);
      return { hip, knee, foot };
    });
    // torso
    const torso = this.torso = grp(body, 0, 0.98, 0);
    add(torso, new THREE.BoxGeometry(0.33, 0.17, 0.2), M.jeans, 0, 0.03, 0);
    add(torso, new THREE.BoxGeometry(0.34, 0.04, 0.21), M.belt, 0, 0.115, 0);
    add(torso, new THREE.BoxGeometry(0.05, 0.045, 0.02), M.gold, 0, 0.115, 0.105);
    const chest = new THREE.CylinderGeometry(0.235, 0.18, 0.42, 8, 1); chest.scale(1, 1, 0.62);
    add(torso, chest, M.jacket, 0, 0.33, 0);
    add(torso, new THREE.BoxGeometry(0.13, 0.4, 0.02), M.tee, 0, 0.33, 0.118);                      // open jacket: the tee
    for (const s of [-1, 1]) {
      const lap = add(torso, new THREE.BoxGeometry(0.07, 0.24, 0.025), M.jacketHi, s * 0.085, 0.41, 0.125); lap.rotation.z = s * 0.28;
      add(torso, new THREE.BoxGeometry(0.09, 0.03, 0.02), M.jacketHi, s * 0.13, 0.2, 0.118);       // pockets
      add(torso, new THREE.SphereGeometry(0.075, 7, 5), M.jacket, s * 0.225, 0.495, 0);              // shoulders
    }
    for (const s of [-1, 1]) { const col = add(torso, new THREE.BoxGeometry(0.1, 0.05, 0.15), M.jacketHi, s * 0.062, 0.556, -0.012); col.rotation.z = -s * 0.35; }   // collar
    const bib = add(torso, new THREE.PlaneGeometry(0.25, 0.31), new THREE.MeshPhongMaterial({ map: bibTexture(), transparent: true, emissive: new THREE.Color(0x242220), shininess: 4 }), 0, 0.32, 0.142);
    bib.rotation.x = -0.05;
    const back = add(torso, new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshPhongMaterial({ map: jacketBack(), shininess: 20 }), 0, 0.36, -0.128); back.rotation.y = Math.PI;
    add(torso, new THREE.CylinderGeometry(0.047, 0.055, 0.09, 7), M.skin, 0, 0.585, 0);            // neck
    // head
    const head = this.head = grp(torso, 0, 0.775, 0.012); head.scale.setScalar(1.32);
    const R = [0.098, 0.128, 0.108];
    const hc = TX.cv(512, 256), hg = hc.getContext('2d');
    hg.fillStyle = 'rgb(182,116,104)'; hg.fillRect(0, 0, 512, 256);
    hg.drawImage(faceImg, 33, 50, 190, 192);                       // the photo sits on the front of the sphere
    const ft = new THREE.CanvasTexture(hc); ft.anisotropy = 4;
    const skull = add(head, new THREE.SphereGeometry(1, 22, 16), new THREE.MeshPhongMaterial({ map: ft, emissive: new THREE.Color(0x3a2c28), emissiveMap: ft, shininess: 8, specular: new THREE.Color(0x151010) }));
    skull.scale.set(R[0], R[1], R[2]);
    this.faceMat = skull.material;
    const hairM = new THREE.MeshPhongMaterial({ color: HAIR, shininess: 14, specular: new THREE.Color(0x1a1a1a), emissive: new THREE.Color(0x070607) });
    const hb = add(head, new THREE.SphereGeometry(1, 14, 10, Math.PI / 2 + 1.27, Math.PI * 2 - 2.54, 0, 0.6 * Math.PI), hairM); hb.scale.set(R[0] * 1.08, R[1] * 1.08, R[2] * 1.12);
    const ht = add(head, new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, 0.35 * Math.PI), hairM); ht.scale.set(R[0] * 1.1, R[1] * 1.17, R[2] * 1.12); ht.rotation.x = -0.12;
    for (const s of [-1, 1]) {
      const ear = add(head, new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshPhongMaterial({ color: 0xa86a5c, emissive: new THREE.Color(0x1c0f0c) }), s * 0.099, -0.012, 0.004); ear.scale.set(0.45, 1.1, 0.75);
    }
    // arms
    this.arms = [-1, 1].map(s => {
      const sh = grp(torso, s * 0.245, 0.49, 0);
      seg(sh, M.jacket, 0.058, 0.05, 0.28, 7);
      const el = grp(sh, 0, -0.28, 0);
      seg(el, M.jacket, 0.05, 0.042, 0.24, 7);
      add(el, new THREE.CylinderGeometry(0.046, 0.046, 0.03, 7), M.jacketHi, 0, -0.235, 0);          // cuff
      const hand = grp(el, 0, -0.25, 0);
      add(hand, new THREE.BoxGeometry(0.036, 0.085, 0.075), M.skin, 0, -0.04, 0);                   // palm
      const fing = add(hand, new THREE.BoxGeometry(0.04, 0.05, 0.078), M.skin, -s * 0.022, -0.085, 0); fing.rotation.z = -s * 0.9;
      const th = add(hand, new THREE.BoxGeometry(0.024, 0.045, 0.024), M.skin, -s * 0.02, -0.03, 0.045); th.rotation.x = 0.5;
      const hold = grp(hand, -s * 0.03, -0.055, 0);
      const u = utensil(s < 0 ? 'fork' : 'knife', M.metal, M.wood); hold.add(u);
      return { sh, el, hand, hold, s };
    });
    this.j = { lean: 0, shx: [0, 0], shz: [0, 0], el: [0, 0], ux: [0, 0], headY: 0, headX: 0 };
    this.dist = 0; this.last = null; this.utensils = true;
    view.scene.add(root);
    // hearts + contact shadow
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ map: view.tex('blob'), transparent: true, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; view.scene.add(this.blob);
    this.hearts = [0, 1, 2].map(i => { const s = view.sprite('heart', 0xffffff, 0.2, false); s.phase = i * 2.09; view.scene.add(s); return s; });
  }
  const C = Character.prototype;
  const POSE = {
    //        lean  shoulders x   shoulders out  elbows        utensil tilt
    idle: { lean: 0.02, shx: [-0.22, -0.22], shz: [0.16, 0.16], el: [-1.5, -1.5], ux: [0, 0] },
    chase: { lean: 0.3, shx: [-2.55, -2.45], shz: [0.38, 0.38], el: [-0.45, -0.5], ux: [1.25, 1.25] },
    eat: { lean: 0.22, shx: [-0.75, -0.75], shz: [-0.05, -0.05], el: [-1.9, -1.9], ux: [0.3, 0.3] },
    grab: { lean: 0.36, shx: [-1.75, -1.75], shz: [0.5, 0.5], el: [-0.5, -0.5], ux: [1.4, 1.4] },
    calm: { lean: 0, shx: [0.03, 0.03], shz: [0.1, 0.1], el: [-0.15, -0.15], ux: [0, 0] },
    drink: { lean: 0.06, shx: [-0.1, -1.0], shz: [0.1, -0.1], el: [-0.2, -2.0], ux: [0, 0] },
    gift: { lean: 0.05, shx: [-0.75, -0.75], shz: [-0.12, -0.12], el: [-1.0, -1.0], ux: [0, 0] }
  };
  // S: { x, z, ang, state, moving, speed, sees, visible, pose?, utensils?, lookAt? }
  C.update = function (S, t, dt, cam) {
    const root = this.root, j = this.j;
    const vis = S.visible !== false;
    root.visible = this.blob.visible = vis;
    if (!vis) { this.hearts.forEach(h => { h.visible = false; }); return; }
    root.position.set(S.x, 0, S.z); this.blob.position.set(S.x, 0.012, S.z);
    const yaw = Math.PI / 2 - S.ang; root.rotation.y = yaw;
    if (this.last) { const d = Math.hypot(S.x - this.last[0], S.z - this.last[1]); if (d < 1) this.dist += d; }
    this.last = [S.x, S.z];
    const st = S.state, run = S.speed > 3;
    const name = S.pose || (st === 'eat' ? 'eat' : st === 'caught' ? 'grab' : st === 'chase' ? 'chase' : 'idle');
    const P = POSE[name] || POSE.idle, k = 1 - Math.exp(-9 * dt);
    j.lean += (P.lean - j.lean) * k;
    for (let i = 0; i < 2; i++) { j.shx[i] += (P.shx[i] - j.shx[i]) * k; j.shz[i] += (P.shz[i] - j.shz[i]) * k; j.el[i] += (P.el[i] - j.el[i]) * k; j.ux[i] += (P.ux[i] - j.ux[i]) * k; }
    const moving = !!S.moving, ph = this.dist * Math.PI / (run ? 0.88 : 0.62);
    const amp = moving ? (run ? 0.85 : 0.5) : 0;
    this.amp = (this.amp || 0) + (amp - (this.amp || 0)) * k;
    const A = this.amp, sn = Math.sin(ph), cs = Math.cos(ph);
    // legs
    this.legs.forEach((L, i) => {
      const s = i ? -1 : 1, a = sn * s;
      L.hip.rotation.x = -a * A - j.lean * 0.4;
      L.knee.rotation.x = Math.max(0, -cs * s) * A * 1.5 + Math.abs(A) * 0.12;
      L.foot.rotation.x = Math.max(0, a) * A * 0.5;
    });
    const breathe = Math.sin(t * 1.7) * 0.006;
    this.body.position.y = Math.abs(cs) * A * 0.045 - A * 0.03 + breathe;
    this.torso.rotation.x = j.lean + (name === 'eat' ? Math.sin(t * 7) * 0.04 : 0);
    this.torso.rotation.y = sn * A * 0.16;
    this.torso.rotation.z = cs * A * 0.03 + (name === 'idle' && !moving ? Math.sin(t * 0.8) * 0.02 : 0);
    // arms
    this.arms.forEach((a, i) => {
      const s = a.s, sw = (name === 'idle' ? sn * s * A * 0.3 : name === 'chase' ? Math.sin(ph * 2 + i * 2) * 0.12 : 0);
      const eatK = name === 'eat' ? Math.max(0, Math.sin(t * 6 + i * Math.PI)) : name === 'drink' && i === 1 ? 0.5 + Math.sin(t * 2.2) * 0.5 : 0;
      a.sh.rotation.set(j.shx[i] + sw - eatK * 0.35, 0, s * j.shz[i]);
      a.el.rotation.x = j.el[i] - eatK * 0.35 + (name === 'idle' ? Math.sin(t * 1.3 + i * 2) * 0.05 : 0);
      a.hold.rotation.x = j.ux[i];
      a.hold.visible = S.utensils !== false;
    });
    // head: follows her when he sees her, looks around when he stands
    let hy = 0, hx = -j.lean * 0.8;
    if (cam && (S.sees || st === 'chase' || st === 'caught' || S.lookAt)) {
      const wx = cam.x - S.x, wz = cam.z - S.z, cyw = Math.cos(yaw), syw = Math.sin(yaw);
      const lx = wx * cyw - wz * syw, lz = wx * syw + wz * cyw;
      hy = clamp(Math.atan2(lx, lz), -1.25, 1.25);
      const d = Math.hypot(wx, wz); hx += clamp(Math.atan2(1.72 - cam.y, Math.max(0.4, d)), -0.3, 0.6) * 0.8;
    } else if (!moving) hy = Math.sin(t * 0.7) * 0.75;
    else hy = Math.sin(t * 0.5) * 0.25;
    j.headY += (hy - j.headY) * (1 - Math.exp(-6 * dt)); j.headX += (hx - j.headX) * k;
    const chew = name === 'eat' ? Math.sin(t * 13) * 0.05 : 0;
    this.head.rotation.set(j.headX + chew, j.headY, st === 'chase' ? Math.sin(t * 9) * 0.07 : Math.sin(t * 0.9) * 0.03);
    // hearts
    const chase = st === 'chase' || st === 'caught', n = chase ? 3.2 : 1.3;
    this.hearts.forEach((h, i) => {
      const a = t * n + h.phase, r = chase ? 0.5 : 0.36;
      h.visible = S.hearts !== false; h.position.set(S.x + Math.cos(a) * r, 2.02 + Math.sin(t * 2 + i) * 0.08, S.z + Math.sin(a) * r);
      const s = (chase ? 0.2 : 0.11) * (1 + Math.sin(t * 6 + i) * 0.12); h.scale.set(s, s, 1); h.material.opacity = chase ? 1 : 0.75;
    });
  };
  SLV.Character = Character;

  /* ---------------- Aruzhan's hand with the phone ---------------- */
  function Hand(view) {
    const cam = view.camera, g = this.g = new THREE.Group(); cam.add(g);
    const rig = this.rig = new THREE.Group(); g.add(rig); rig.scale.setScalar(0.42);
    const skin = phong(0xd9a58c, { emissive: new THREE.Color(0x2a1c16) }), sleeve = phong(0xefe9df, { emissive: new THREE.Color(0x1e1c1a) });
    const arm = grp(rig, 0, 0, 0); arm.rotation.set(-1.15, 0.25, 0.1);
    const fa = new THREE.CylinderGeometry(0.04, 0.052, 0.5, 8); fa.translate(0, -0.25, 0); add(arm, fa, sleeve, 0, -0.06, 0);
    add(arm, new THREE.CylinderGeometry(0.034, 0.038, 0.07, 8), skin, 0, -0.03, 0);
    // bracelet
    this.beadMat = new THREE.MeshPhongMaterial({ color: 0x8a6a7a, emissive: new THREE.Color(0x000000), shininess: 60 });
    const br = grp(arm, 0, -0.045, 0);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(br, new THREE.SphereGeometry(0.008, 6, 5), this.beadMat, Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04); }
    add(br, new THREE.SphereGeometry(0.011, 6, 5), new THREE.MeshPhongMaterial({ color: 0xd1152f, emissive: new THREE.Color(0x400010) }), 0, 0, 0.042);
    const hand = grp(rig, 0, 0, 0);
    add(hand, new THREE.BoxGeometry(0.08, 0.09, 0.03), skin, 0, 0.04, -0.012);                       // palm, behind the phone
    for (let i = 0; i < 4; i++) { const f = add(hand, new THREE.BoxGeometry(0.03, 0.016, 0.03), skin, 0.042, 0.03 + i * 0.021, 0.018); f.rotation.y = 0.3; }   // fingertips on the right edge
    const th = add(hand, new THREE.BoxGeometry(0.02, 0.055, 0.02), skin, -0.04, 0.075, 0.02); th.rotation.z = -0.35;                   // thumb on the left edge
    // phone, screen towards her
    const ph = grp(hand, 0, 0.1, 0.012); ph.rotation.x = -0.1;
    add(ph, new THREE.BoxGeometry(0.074, 0.15, 0.009), phong(0x101014, { shininess: 80, specular: new THREE.Color(0x555555) }));
    add(ph, new THREE.PlaneGeometry(0.066, 0.14), new THREE.MeshBasicMaterial({ map: view.tex('phoneScreen'), color: 0xbbbbbb }), 0, 0, 0.0052);
    this.lamp = view.sprite('glow', 0xfff2d0, 0.07); this.lamp.position.set(0, 0.18, -0.01); hand.add(this.lamp);
    // what she carries in the other hand
    const left = this.left = grp(g, 0, 0, 0); left.scale.setScalar(0.6);
    const cake = this.cake = new THREE.Group(); left.add(cake);
    cake.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), [view.mat('cakeSide'), view.mat('cakeTop'), view.mat('cakeTop')]));
    add(cake, new THREE.CylinderGeometry(0.06, 0.06, 0.006, 12), phong(0xf0f0f0), 0, -0.022, 0);
    const cup = this.cup = new THREE.Group(); left.add(cup);
    add(cup, new THREE.CylinderGeometry(0.03, 0.024, 0.045, 10), phong(0xf4f1ea, { emissive: new THREE.Color(0x222222) }));
    add(cup, new THREE.CylinderGeometry(0.026, 0.026, 0.004, 10), phong(0x8a4a1e, { emissive: new THREE.Color(0x1a0d05) }), 0, 0.021, 0);
    add(cup, new THREE.TorusGeometry(0.014, 0.004, 5, 8), phong(0xf4f1ea), 0.036, 0, 0);
    add(cup, new THREE.CylinderGeometry(0.045, 0.045, 0.005, 12), phong(0xf4f1ea), 0, -0.026, 0);
    this.t = 0; this.show = 0;
  }
  Hand.prototype.update = function (o, dt, aspect) {
    this.t += dt;
    const want = o.phone && !o.hidden && o.on ? 1 : 0; this.show += (want - this.show) * Math.min(1, dt * 7);
    const wide = clamp(aspect, 0.5, 1.8), x = 0.04 + wide * 0.045, sw = Math.sin(o.bob) * 0.004 * (o.moving ? 1 : 0), up = Math.abs(Math.cos(o.bob)) * 0.004 * (o.moving ? 1 : 0);
    this.rig.visible = this.show > 0.02;
    this.rig.position.set(x + sw, -0.1 - (1 - this.show) * 0.12 + up + Math.sin(this.t * 1.4) * 0.0015, -0.2);
    this.rig.rotation.set(0.12 + o.pitchLag * 0.25, -0.3, -0.1);
    this.lamp.visible = !!o.light;
    const d = o.danger || 0, pulse = d > 0.05 ? 0.6 + 0.4 * Math.sin(this.t * (4 + d * 8)) : 0;
    this.beadMat.emissive.setRGB(d * pulse * 1.0, d * pulse * 0.1, d * pulse * 0.25);
    this.beadMat.color.setRGB(0.54 + d * 0.46, 0.42 - d * 0.2, 0.48 - d * 0.15);
    const carry = !o.hidden && o.on && (o.cake || o.tea);
    this.left.visible = !!carry; this.cake.visible = !!o.cake; this.cup.visible = !!o.tea && !o.cake;
    this.left.position.set(-x - sw, -0.098 + up, -0.2);
  };
  SLV.Hand = Hand;
})();
