/* Слишком влюблён — Mansur as a jointed 3D figure, and Aruzhan's first-person hand. */
(function () {
  'use strict';
  const SLV = window.SLV, THREE = window.THREE, TX = SLV.TX, clamp = SLV.clamp, LC = SLV.LC;
  const HAIR = 0x1d191b;

  function phong(color, o) {
    o = Object.assign({ shininess: 10, specular: 0x1a1a1a }, o || {});
    const P = { color: LC(color), shininess: o.shininess, specular: LC(o.specular) };
    if (o.emissive !== undefined) P.emissive = LC(o.emissive);
    if (o.map) P.map = o.map;
    if (o.side) P.side = o.side;
    if (o.flat) P.flatShading = true;
    return new THREE.MeshPhongMaterial(P);
  }
  function tex(canvas, rx, ry) {
    const t = new THREE.CanvasTexture(canvas); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry || 1); }
    return t;
  }
  function add(parent, geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); parent.add(m); return m; }
  function grp(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); parent.add(g); return g; }
  // a limb segment hanging down from its pivot
  function seg(parent, mat, rTop, rBot, len, segs) {
    const g = new THREE.CylinderGeometry(rTop, rBot, len, segs || 12, 1); g.translate(0, -len / 2, 0);
    return add(parent, g, mat);
  }
  const ball = (r, w, h) => new THREE.SphereGeometry(r, w || 12, h || 9);

  function bibTexture() {
    const c = TX.cv(128, 160), g = c.getContext('2d');
    g.fillStyle = '#fbf7f2'; TX.rr(g, 2, 2, 124, 150, 16); g.fill();
    g.strokeStyle = '#c9b8ae'; g.lineWidth = 3; TX.rr(g, 4, 4, 120, 146, 14); g.stroke();
    g.fillStyle = '#d1152f'; g.textAlign = 'center'; g.font = '900 34px ' + TX.UI; g.fillText('Я', 40, 60);
    TX.heart(g, 86, 48, 36); g.fill();
    TX.fit(g, 'АРУЖАН', 108, 28, TX.UI, '900'); g.fillText('АРУЖАН', 64, 104);
    g.fillStyle = '#ff6a8a'; TX.heart(g, 64, 130, 18); g.fill();
    g.fillStyle = 'rgba(160,20,40,.35)'; g.beginPath(); g.arc(30, 128, 5, 0, 7); g.arc(100, 122, 3, 0, 7); g.fill();
    return tex(c);
  }
  function jacketBack() {
    const c = TX.cv(128, 128), g = c.getContext('2d');
    g.fillStyle = '#272022'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#d1152f'; g.strokeStyle = '#fff'; g.lineWidth = 4; TX.heart(g, 64, 70, 70); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '900 15px ' + TX.UI; g.fillText('АРУЖАН', 64, 26);
    return tex(c);
  }

  function utensil(kind, metal, wood) {
    const g = new THREE.Group();
    const h = new THREE.CylinderGeometry(0.016, 0.019, 0.2, 10); h.rotateX(Math.PI / 2); h.translate(0, 0, 0.04);
    add(g, h, wood);
    if (kind === 'fork') {
      const n = new THREE.CylinderGeometry(0.009, 0.012, 0.2, 8); n.rotateX(Math.PI / 2); n.translate(0, 0, 0.24); add(g, n, metal);
      add(g, new THREE.BoxGeometry(0.085, 0.012, 0.05), metal, 0, 0, 0.36);
      for (let i = 0; i < 4; i++) { const t = new THREE.CylinderGeometry(0.003, 0.007, 0.16, 6); t.rotateX(Math.PI / 2); add(g, t, metal, -0.036 + i * 0.024, 0, 0.46); }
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
    const leather = tex(TX.leather(), 2, 2), denim = tex(TX.denim(), 2, 1);
    const M = {
      skin: phong(0xb07260, { emissive: 0x2a1712, shininess: 14, specular: 0x2a2018 }),
      jacket: phong(0xffffff, { map: tex(TX.jacket()), shininess: 34, specular: 0x4a4a4a, emissive: 0x0d0b0c }),
      sleeve: phong(0xffffff, { map: leather, shininess: 34, specular: 0x4a4a4a, emissive: 0x0d0b0c }),
      knit: phong(0x15110f, { shininess: 4 }),
      tee: phong(0xe9e4dc, { emissive: 0x1c1a18 }),
      jeans: phong(0xffffff, { map: denim, emissive: 0x0a0e16, shininess: 6 }),
      jeansDk: phong(0x22385c),
      shoe: phong(0xeceae4, { emissive: 0x1a1a19, shininess: 30, specular: 0x333333 }), sole: phong(0x161618), lace: phong(0x8a8a90),
      metal: phong(0xd4d9e0, { shininess: 110, specular: 0xcccccc, emissive: 0x262a30 }),
      wood: phong(0x5a3420), belt: phong(0x2e1c12, { shininess: 30, specular: 0x333333 }), gold: phong(0xd4af37, { shininess: 80, specular: 0x886622 })
    };
    const root = this.root = new THREE.Group();
    const body = this.body = grp(root, 0, 0, 0);            // bobs up and down
    // legs
    this.legs = [-1, 1].map(s => {
      const hip = grp(body, s * 0.095, 0.98, 0);
      seg(hip, M.jeans, 0.088, 0.068, 0.46);
      const knee = grp(hip, 0, -0.46, 0);
      add(knee, ball(0.067), M.jeans);
      seg(knee, M.jeans, 0.065, 0.05, 0.42);
      add(knee, new THREE.CylinderGeometry(0.055, 0.057, 0.045, 12), M.jeansDk, 0, -0.4, 0);          // cuff
      const foot = grp(knee, 0, -0.44, 0);
      const up = add(foot, ball(0.056, 12, 8), M.shoe, 0, -0.03, 0.03); up.scale.set(0.95, 0.72, 1.7);        // the sneaker
      const toe = add(foot, ball(0.05, 12, 8), M.shoe, 0, -0.042, 0.135); toe.scale.set(1.02, 0.6, 1.25);
      add(foot, new THREE.BoxGeometry(0.108, 0.026, 0.3), M.sole, 0, -0.07, 0.05);
      add(foot, new THREE.BoxGeometry(0.05, 0.012, 0.09), M.lace, 0, 0.008, 0.07).rotation.x = 0.35;
      return { hip, knee, foot };
    });
    // torso
    const torso = this.torso = grp(body, 0, 0.98, 0);
    const pel = new THREE.CylinderGeometry(0.178, 0.168, 0.17, 14); pel.scale(1, 1, 0.64); add(torso, pel, M.jeans, 0, 0.03, 0);
    const blt = new THREE.CylinderGeometry(0.182, 0.182, 0.04, 14); blt.scale(1, 1, 0.65); add(torso, blt, M.belt, 0, 0.115, 0);
    add(torso, new THREE.BoxGeometry(0.05, 0.045, 0.02), M.gold, 0, 0.115, 0.118);
    const chest = new THREE.CylinderGeometry(0.238, 0.188, 0.44, 18, 2); chest.rotateY(Math.PI); chest.scale(1, 1, 0.62);
    add(torso, chest, M.jacket, 0, 0.33, 0);
    for (const s of [-1, 1]) { const sh = add(torso, ball(0.085, 12, 9), M.sleeve, s * 0.222, 0.498, 0); sh.scale.set(1, 0.85, 0.95); }   // shoulders
    const top = add(torso, ball(0.2, 14, 8), M.sleeve, 0, 0.535, 0); top.scale.set(1.08, 0.2, 0.66);                                     // across the shoulders
    const hood = add(torso, ball(0.1, 12, 8), M.sleeve, 0, 0.56, -0.075); hood.scale.set(1.25, 0.75, 0.75);                             // the hood on his back
    const col = new THREE.CylinderGeometry(0.068, 0.088, 0.065, 14, 1, true);
    add(torso, col, phong(0x15110f, { shininess: 4, side: THREE.DoubleSide }), 0, 0.578, 0.002);                                          // knitted collar
    const bib = add(torso, new THREE.PlaneGeometry(0.25, 0.31), new THREE.MeshPhongMaterial({ map: bibTexture(), transparent: true, emissive: LC(0x343230), shininess: 4 }), 0, 0.32, 0.156);
    bib.rotation.x = -0.05;
    const back = add(torso, new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshPhongMaterial({ map: jacketBack(), shininess: 20 }), 0, 0.35, -0.149); back.rotation.y = Math.PI;
    add(torso, new THREE.CylinderGeometry(0.047, 0.055, 0.1, 12), M.skin, 0, 0.59, 0);            // neck
    // head
    const head = this.head = grp(torso, 0, 0.775, 0.012); head.scale.setScalar(1.32);
    const R = [0.098, 0.128, 0.108];
    const hc = TX.cv(512, 256), hg = hc.getContext('2d');
    hg.fillStyle = 'rgb(182,116,104)'; hg.fillRect(0, 0, 512, 256);
    hg.drawImage(faceImg, 33, 50, 190, 192);                       // the photo sits on the front of the sphere
    const ft = tex(hc);
    const skull = add(head, new THREE.SphereGeometry(1, 28, 20), new THREE.MeshPhongMaterial({ map: ft, emissive: LC(0x4a3a34), emissiveMap: ft, shininess: 12, specular: LC(0x1c1612) }));
    skull.scale.set(R[0], R[1], R[2]);
    this.faceMat = skull.material;
    const hairM = phong(HAIR, { shininess: 26, specular: 0x2c2c30, emissive: 0x070607 });
    const hb = add(head, new THREE.SphereGeometry(1, 18, 12, Math.PI / 2 + 1.27, Math.PI * 2 - 2.54, 0, 0.6 * Math.PI), hairM); hb.scale.set(R[0] * 1.08, R[1] * 1.08, R[2] * 1.12);
    const ht = add(head, new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, 0.35 * Math.PI), hairM); ht.scale.set(R[0] * 1.1, R[1] * 1.17, R[2] * 1.12); ht.rotation.x = -0.12;
    for (const s of [-1, 1]) { const ear = add(head, ball(0.02, 10, 8), M.skin, s * 0.099, -0.012, 0.004); ear.scale.set(0.45, 1.1, 0.75); }
    // arms
    this.arms = [-1, 1].map(s => {
      const sh = grp(torso, s * 0.245, 0.49, 0);
      seg(sh, M.sleeve, 0.062, 0.052, 0.28);
      const el = grp(sh, 0, -0.28, 0);
      add(el, ball(0.052), M.sleeve);
      seg(el, M.sleeve, 0.052, 0.043, 0.24);
      add(el, new THREE.CylinderGeometry(0.045, 0.047, 0.035, 12), M.knit, 0, -0.235, 0);          // cuff
      const hand = grp(el, 0, -0.25, 0);
      const palm = add(hand, ball(0.04, 12, 9), M.skin, 0, -0.04, 0); palm.scale.set(0.5, 1.05, 0.95);
      for (let i = 0; i < 4; i++) {                                                                  // fingers closed round the handle
        const f = new THREE.CylinderGeometry(0.0095, 0.0085, 0.05, 7); f.rotateZ(Math.PI / 2);
        const m = add(hand, f, M.skin, -s * 0.03, -0.066 + (i === 0 || i === 3 ? 0.004 : 0), -0.03 + i * 0.02); m.rotation.y = 0;
        add(hand, ball(0.0098, 7, 6), M.skin, -s * 0.054, -0.066, -0.03 + i * 0.02);
      }
      const th = add(hand, new THREE.CylinderGeometry(0.011, 0.009, 0.05, 7), M.skin, -s * 0.024, -0.036, 0.042); th.rotation.set(0.9, 0, s * 0.5);
      const hold = grp(hand, -s * 0.034, -0.066, 0);
      const u = utensil(s < 0 ? 'fork' : 'knife', M.metal, M.wood); hold.add(u);
      return { sh, el, hand, hold, s };
    });
    root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    bib.castShadow = back.castShadow = false;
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
    const skin = phong(0xe2b096, { emissive: 0x5c3e30, shininess: 16, specular: 0x30261e });
    const sleeve = phong(0xffffff, { map: tex(TX.fabric ? TX.fabric() : TX.cv(8, 8), 2, 3), emissive: 0x2a2826, shininess: 3 });
    const nail = phong(0xe8607c, { shininess: 70, specular: 0x886070, emissive: 0x2a1016 });
    const arm = grp(rig, 0, 0, 0); arm.rotation.set(-1.15, 0.25, 0.1);
    const fa = new THREE.CylinderGeometry(0.041, 0.056, 0.5, 14); fa.translate(0, -0.25, 0); add(arm, fa, sleeve, 0, -0.06, 0);
    add(arm, new THREE.CylinderGeometry(0.044, 0.044, 0.03, 14), sleeve, 0, -0.065, 0);              // the cuff
    add(arm, new THREE.CylinderGeometry(0.033, 0.037, 0.07, 12), skin, 0, -0.03, 0);
    // bracelet
    this.beadMat = new THREE.MeshPhongMaterial({ color: LC(0x8a6a7a), emissive: new THREE.Color(0x000000), shininess: 70, specular: LC(0x555555) });
    const br = grp(arm, 0, -0.045, 0);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(br, ball(0.008, 8, 6), this.beadMat, Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04); }
    add(br, ball(0.011, 8, 6), phong(0xd1152f, { emissive: 0x500014, shininess: 60 }), 0, 0, 0.042);
    const hand = grp(rig, 0, 0, 0);
    const palm = add(hand, ball(0.045, 12, 9), skin, 0, 0.04, -0.014); palm.scale.set(0.92, 1.05, 0.36);       // palm, behind the phone
    for (let i = 0; i < 4; i++) {                                                                               // fingertips on the right edge
      const y = 0.03 + i * 0.021, f = new THREE.CylinderGeometry(0.0078, 0.0072, 0.034, 10); f.rotateZ(Math.PI / 2);
      const m = add(hand, f, skin, 0.042, y, 0.014); m.rotation.y = 0.5;
      add(hand, ball(0.0076, 10, 8), skin, 0.028, y, 0.022);
      const nl = add(hand, ball(0.0056, 10, 8), nail, 0.029, y, 0.0268); nl.scale.set(1, 0.85, 0.5);
    }
    const th = add(hand, new THREE.CylinderGeometry(0.0082, 0.0076, 0.05, 10), skin, -0.039, 0.07, 0.018); th.rotation.z = -0.3;   // thumb on the left edge
    add(hand, ball(0.008, 10, 8), skin, -0.0315, 0.094, 0.018);
    // phone, screen towards her
    const ph = grp(hand, 0, 0.1, 0.012); ph.rotation.x = -0.1;
    add(ph, new THREE.BoxGeometry(0.074, 0.15, 0.009), phong(0x16161c, { shininess: 90, specular: 0x777777 }));
    add(ph, new THREE.BoxGeometry(0.078, 0.154, 0.006), phong(0xff8fb1, { shininess: 30, specular: 0x444444, emissive: 0x30121c }), 0, 0, -0.003);   // a pink case
    add(ph, new THREE.PlaneGeometry(0.066, 0.14), new THREE.MeshBasicMaterial({ map: view.tex('phoneScreen'), color: LC(0xd8d8d8) }), 0, 0, 0.0052);
    this.lamp = view.sprite('glow', 0xfff2d0, 0.07); this.lamp.position.set(0, 0.18, -0.01); hand.add(this.lamp);
    // what she carries in the other hand
    const left = this.left = grp(g, 0, 0, 0); left.scale.setScalar(0.6);
    const cake = this.cake = new THREE.Group(); left.add(cake);
    cake.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 16), [view.mat('cakeSide'), view.mat('cakeTop'), view.mat('cakeTop')]));
    add(cake, new THREE.CylinderGeometry(0.06, 0.06, 0.006, 16), phong(0xf0f0f0, { shininess: 60, specular: 0x555555 }), 0, -0.022, 0);
    const cup = this.cup = new THREE.Group(); left.add(cup);
    const china = phong(0xf4f1ea, { emissive: 0x222222, shininess: 70, specular: 0x666666 });
    add(cup, new THREE.CylinderGeometry(0.03, 0.024, 0.045, 14), china);
    add(cup, new THREE.CylinderGeometry(0.026, 0.026, 0.004, 14), phong(0x8a4a1e, { emissive: 0x1a0d05 }), 0, 0.021, 0);
    add(cup, new THREE.TorusGeometry(0.014, 0.004, 6, 10), china, 0.036, 0, 0);
    add(cup, new THREE.CylinderGeometry(0.045, 0.045, 0.005, 16), china, 0, -0.026, 0);
    this.t = 0; this.show = 0;
  }
  // the hand keeps its place and size on the screen whatever the shape of the screen
  Hand.prototype.update = function (o, dt, cam) {
    this.t += dt;
    const want = o.phone && !o.hidden && o.on ? 1 : 0; this.show += (want - this.show) * Math.min(1, dt * 7);
    const th = Math.tan(cam.fov * Math.PI / 360), k = th / 0.6, z = 0.2, half = z * th;
    const x = (o.touch ? 0.25 : 0.5) * half * Math.max(1, cam.aspect), y = -0.8 * half;
    const sw = Math.sin(o.bob) * 0.004 * k * (o.moving ? 1 : 0), up = Math.abs(Math.cos(o.bob)) * 0.004 * k * (o.moving ? 1 : 0);
    this.rig.visible = this.show > 0.02; this.rig.scale.setScalar(0.42 * k);
    this.rig.position.set(x + sw, y - (1 - this.show) * 0.12 * k + up + Math.sin(this.t * 1.4) * 0.0015 * k, -z);
    this.rig.rotation.set(0.12 + o.pitchLag * 0.25, -0.3, -0.1);
    this.lamp.visible = !!o.light;
    const d = o.danger || 0, pulse = d > 0.05 ? 0.6 + 0.4 * Math.sin(this.t * (4 + d * 8)) : 0;
    this.beadMat.emissive.setRGB(d * pulse * 1.0, d * pulse * 0.05, d * pulse * 0.12);
    this.beadMat.color.setRGB(0.25 + d * 0.75, 0.15 - d * 0.1, 0.2 - d * 0.1);
    const carry = !o.hidden && o.on && (o.cake || o.tea);
    this.left.visible = !!carry; this.cake.visible = !!o.cake; this.cup.visible = !!o.tea && !o.cake; this.left.scale.setScalar(0.6 * k);
    this.left.position.set(-x - sw, y + 0.022 * k + up, -z);
  };
  SLV.Hand = Hand;
})();
