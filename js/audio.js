/* Слишком влюблён — sound. Everything except Mansur's recorded voice is synthesized with WebAudio.
   Sounds are built to be heard on a phone speaker: most of their energy sits above 300 Hz. */
(function () {
  'use strict';
  const SLV = window.SLV;
  const A = SLV.Audio = { ctx: null, ok: false, vol: 0.8, voice: true, lx: 0, lz: 0, lyaw: 0, occl: null, clips: {}, raw: {}, man: {} };
  let c, noise, mus = {}, hb = { next: 0, rate: 0 }, timer = null, amb = false, voxSrc = null, keep = null;
  const R = Math.random;
  const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  function impulse(sec, decay) {
    const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  // build the mixer on a context (the real one, or an offline one in tests)
  A.attach = function (ctx) {
    c = A.ctx = ctx;
    A.master = c.createGain(); A.master.gain.value = A.vol;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -22; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16;
    const soft = c.createWaveShaper(), curve = new Float32Array(1025);
    for (let i = 0; i < 1025; i++) { const x = (i - 512) / 512 * 1.6; curve[i] = Math.tanh(x); }
    soft.curve = curve;
    const pre = c.createGain(); pre.gain.value = 1.15;
    A.master.connect(comp); comp.connect(pre); pre.connect(soft); soft.connect(c.destination);
    A.sfx = c.createGain(); A.sfx.connect(A.master);
    A.mus = c.createGain(); A.mus.gain.value = 0.6; A.mus.connect(A.master);
    A.vox = c.createGain(); A.vox.gain.value = 1.5; A.vox.connect(A.master);
    A.rev = c.createConvolver(); A.rev.buffer = impulse(1.8, 2.4);
    const rg = c.createGain(); rg.gain.value = 0.28; A.rev.connect(rg); rg.connect(A.master);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    A.ok = true;
  };
  A.init = function () {
    if (c) { if (c.state !== 'running') c.resume().catch(() => {}); if (keep && keep.paused && !A.paused) keep.play().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { A.attach(new AC()); } catch (e) { return; }
    if (c.state !== 'running') c.resume().catch(() => {});
    // iPhone: the ring/silent switch mutes WebAudio unless the page is "playing media"
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older iOS */ }
    if (IOS) {
      try {
        const n = 2000, b = new Uint8Array(44 + n), dv = new DataView(b.buffer);
        const W = (o, s) => { for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); };
        W(0, 'RIFF'); dv.setUint32(4, 36 + n, true); W(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
        dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); W(36, 'data'); dv.setUint32(40, n, true);
        for (let i = 0; i < n; i++) b[44 + i] = 128;
        let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
        keep = new Audio('data:audio/wav;base64,' + btoa(s)); keep.loop = true; keep.setAttribute('playsinline', ''); keep.play().catch(() => {});
      } catch (e) { keep = null; }
    }
    timer = setInterval(tick, 40);
    for (const k in A.raw) decode(k);
  };
  A.setVolume = function (v) { A.vol = v; if (A.master) A.master.gain.setTargetAtTime(v, c.currentTime, 0.05); };
  A.suspend = function (on) {
    A.paused = on; if (!c) return;
    if (on) { c.suspend().catch(() => {}); if (keep) keep.pause(); } else { c.resume().catch(() => {}); if (keep) keep.play().catch(() => {}); }
  };

  /* ---- building blocks ---- */
  function gainEnv(t, a, peak, d, dest) {
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(dest); return g;
  }
  function osc(type, f0, f1, t, dur, vol, dest, a) {
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(gainEnv(t, a || 0.004, vol, dur, dest)); o.start(t); o.stop(t + dur + (a || 0.004) + 0.05); return o;
  }
  function nz(t, dur, vol, type, f, q, dest, a) {
    const s = c.createBufferSource(); s.buffer = noise; s.playbackRate.value = 0.8 + R() * 0.4;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q || 1;
    s.connect(fl); fl.connect(gainEnv(t, a || 0.003, vol, dur, dest)); s.start(t, R() * 1.5); s.stop(t + dur + (a || 0.003) + 0.05); return fl;
  }
  // dry hinge / floorboard creak: a sawtooth that sticks and slips through two wooden resonances
  function creak(t, dur, vol, dest, f0) {
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (1.5 + R() * 0.3), t + dur * 0.55); o.frequency.linearRampToValueAtTime(f0 * 1.15, t + dur);
    const am = c.createGain(); am.gain.value = 0.55;
    const lfo = c.createOscillator(); lfo.type = 'square'; lfo.frequency.setValueAtTime(19 + R() * 8, t); lfo.frequency.linearRampToValueAtTime(34 + R() * 10, t + dur);
    const lg = c.createGain(); lg.gain.value = 0.45; lfo.connect(lg); lg.connect(am.gain);
    const g = gainEnv(t, 0.04, vol, dur, dest);
    for (const [f, q, k] of [[f0 * 6.5, 5, 1], [f0 * 13, 7, 0.7], [3400, 3, 0.25]]) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const bg = c.createGain(); bg.gain.value = k; am.connect(b); b.connect(bg); bg.connect(g); }
    o.connect(am); o.start(t); lfo.start(t); o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
  }
  // a positioned sound: pan, distance, muffling through walls, a little room
  function place(x, z, occluded, base) {
    const dx = x - A.lx, dz = z - A.lz, dist = Math.hypot(dx, dz);
    const rx = Math.cos(A.lyaw), rz = -Math.sin(A.lyaw);
    const pan = dist > 0.3 ? Math.max(-1, Math.min(1, (dx * rx + dz * rz) / dist)) : 0;
    const g = c.createGain(); g.gain.value = (base || 1) / (1 + Math.pow(dist / 7, 2));
    let head = g;
    if (occluded) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.connect(g); head = lp; g.gain.value *= 0.75; }
    let out = g;
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan * 0.85; g.connect(p); out = p; }
    out.connect(A.sfx);
    if (dist > 4) { const s = c.createGain(); s.gain.value = 0.35; out.connect(s); s.connect(A.rev); }
    return { node: head, dist };
  }
  A.listener = function (x, z, yaw) { A.lx = x; A.lz = z; A.lyaw = yaw; };

  /* ---- footsteps ---- */
  A.step = function (kind, surf) {
    if (!A.ok) return; const t = c.currentTime, v = kind === 'run' ? 1.15 : kind === 'crouch' ? 0.2 : 0.8, d = A.sfx;
    if (surf === 'tile') { nz(t, 0.035, v, 'bandpass', 1900 + R() * 500, 2, d); osc('triangle', 620, 380, t, 0.04, v * 0.6, d); nz(t, 0.014, v * 0.6, 'highpass', 4200, 0.7, d); }
    else if (surf === 'stone') { nz(t, 0.05, v * 1.2, 'bandpass', 1300 + R() * 300, 1.2, d); osc('triangle', 480, 260, t, 0.05, v * 0.6, d); osc('triangle', 170, 95, t, 0.07, v * 0.3, d); }
    else if (surf === 'concrete') { nz(t, 0.06, v * 1.2, 'bandpass', 1050 + R() * 300, 0.8, d); nz(t, 0.09, v * 0.4, 'highpass', 3000, 0.7, d); osc('triangle', 420, 240, t, 0.05, v * 0.5, d); }
    else { nz(t, 0.05, v * 1.3, 'bandpass', 850 + R() * 450, 1.2, d); nz(t, 0.02, v * 0.6, 'highpass', 2600, 0.7, d); osc('triangle', 540, 320, t, 0.045, v * 0.7, d); osc('triangle', 200, 115, t, 0.07, v * 0.35, d); }
  };
  A.mstep = function (x, z, occ, run) {
    if (!A.ok) return; const t = c.currentTime, p = place(x, z, occ, run ? 2.2 : 1.8);
    if (p.dist > 28) return;
    nz(t, 0.1, 1.3, 'bandpass', 700, 1.4, p.node); osc('triangle', 400, 190, t, 0.09, 1.0, p.node); nz(t, 0.03, 0.7, 'highpass', 2000, 0.7, p.node);
    osc('sine', 95, 45, t, 0.2, 0.45, p.node); osc('triangle', 190, 95, t, 0.12, 0.45, p.node);
    if (R() < 0.35) creak(t + 0.04, 0.22, 0.3, p.node, 150 + R() * 60);
  };
  A.squeak = function () { if (!A.ok) return; const t = c.currentTime; creak(t, 0.5, 0.75, A.sfx, 260 + R() * 60); osc('sine', 760, 1050, t + 0.05, 0.3, 0.12, A.sfx, 0.05); };

  /* ---- doors and things ---- */
  A.door = function (x, z, open, occ) {
    if (!A.ok) return; const t = c.currentTime; let d;
    if (x === undefined) { d = c.createGain(); d.gain.value = 1.7; d.connect(A.sfx); const s = c.createGain(); s.gain.value = 0.3; d.connect(s); s.connect(A.rev); }     // her own hand on the door: close and clear
    else d = place(x, z, occ, 2).node;
    nz(t, 0.022, 0.8, 'highpass', 3000, 0.7, d); osc('square', 1400, 700, t, 0.03, 0.45, d);                      // handle
    if (open) creak(t + 0.04, 0.8, 1.1, d, 160 + R() * 50);
    else {
      creak(t + 0.02, 0.4, 0.8, d, 150 + R() * 30);
      const k = t + 0.44; nz(k, 0.12, 1.2, 'bandpass', 800, 1, d); osc('triangle', 440, 200, k, 0.1, 0.9, d); nz(k + 0.02, 0.03, 0.7, 'highpass', 2600, 0.7, d); osc('sine', 135, 60, k, 0.2, 0.4, d);
    }
  };
  A.pickup = function () { if (!A.ok) return; const t = c.currentTime; osc('triangle', 880, 0, t, 0.22, 0.34, A.sfx); osc('triangle', 1320, 0, t + 0.09, 0.3, 0.32, A.sfx); osc('sine', 1760, 0, t + 0.18, 0.35, 0.2, A.sfx); };
  A.paper = function () { if (!A.ok) return; const t = c.currentTime; for (let i = 0; i < 4; i++) nz(t + i * 0.055 + R() * 0.02, 0.07, 0.26, 'highpass', 2400 + R() * 1500, 0.7, A.sfx, 0.01); };
  A.click = function () { if (!A.ok) return; const t = c.currentTime; osc('square', 2400, 1700, t, 0.03, 0.4, A.sfx); nz(t, 0.012, 0.45, 'highpass', 3500, 0.7, A.sfx); };
  A.ui = function () { if (!A.ok) return; const t = c.currentTime; osc('sine', 900, 0, t, 0.06, 0.2, A.sfx); osc('sine', 1350, 0, t + 0.04, 0.08, 0.16, A.sfx); };
  A.beep = function (ok) { if (!A.ok) return; const t = c.currentTime; osc('sine', ok === false ? 320 : 1250, 0, t, 0.09, 0.55, A.sfx); osc('sine', ok === false ? 640 : 2500, 0, t, 0.05, 0.15, A.sfx); };
  A.buzz = function () { if (!A.ok) return; const t = c.currentTime; osc('square', 220, 0, t, 0.5, 0.3, A.sfx); osc('square', 231, 0, t, 0.5, 0.26, A.sfx); osc('sawtooth', 440, 0, t, 0.45, 0.14, A.sfx); nz(t, 0.45, 0.3, 'bandpass', 1200, 2, A.sfx, 0.02); };
  A.unlock = function () {
    if (!A.ok) return; const t = c.currentTime, d = A.sfx;
    osc('square', 2200, 900, t, 0.08, 0.32, d); nz(t, 0.12, 0.55, 'bandpass', 3200, 4, d);
    osc('triangle', 320, 150, t + 0.12, 0.1, 0.7, d); nz(t + 0.12, 0.05, 0.5, 'lowpass', 1500, 1, d);
    osc('triangle', 660, 0, t + 0.24, 0.25, 0.28, d); osc('triangle', 990, 0, t + 0.34, 0.4, 0.28, d);
  };
  A.chain = function () {
    if (!A.ok) return; const t = c.currentTime, d = A.sfx;
    nz(t, 0.04, 0.7, 'highpass', 5000, 0.7, d); osc('square', 520, 150, t, 0.08, 0.45, d);
    for (let i = 0; i < 9; i++) { const tt = t + 0.1 + i * 0.065 + R() * 0.03; osc('triangle', 2500 + R() * 2000, 0, tt, 0.12, 0.26, d); nz(tt, 0.05, 0.3, 'highpass', 4000, 1, d); }
    osc('triangle', 300, 90, t + 0.7, 0.2, 0.5, d);
  };
  A.fridge = function () { if (!A.ok) return; const t = c.currentTime, d = A.sfx; osc('triangle', 240, 120, t, 0.12, 0.6, d); nz(t, 0.08, 0.5, 'lowpass', 1500, 1, d); const o = osc('sawtooth', 100, 100, t + 0.1, 1.1, 0.14, d, 0.2); o.detune.value = 5; A.pickup(); };
  A.torch = function () { A.click(); };
  A.hide = function () { if (!A.ok) return; const t = c.currentTime; nz(t, 0.35, 0.7, 'bandpass', 900, 0.8, A.sfx, 0.05); creak(t + 0.1, 0.35, 0.55, A.sfx, 200); };
  A.notice = function () {
    if (!A.ok) return; const t = c.currentTime;
    for (const f of [1046, 1108, 1568]) { const o = osc('sawtooth', f, f * 1.03, t, 0.8, 0.13, A.sfx, 0.12); o.detune.value = R() * 20; }
    const fl = nz(t, 0.7, 0.2, 'bandpass', 600, 2, A.sfx, 0.3); fl.frequency.exponentialRampToValueAtTime(3000, t + 0.7);
  };
  A.jumpscare = function () {
    if (!A.ok) return; const t = c.currentTime, d = A.sfx;
    nz(t, 0.9, 1.0, 'lowpass', 3200, 0.6, d, 0.005);
    for (const f of [330, 349, 466, 622, 880]) osc('sawtooth', f * 2, f * 0.5, t, 1.1, 0.45, d, 0.005);
    osc('sine', 70, 30, t, 1.0, 1.0, d, 0.005); osc('triangle', 180, 60, t, 0.6, 0.8, d, 0.005);
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(950, t); o.frequency.exponentialRampToValueAtTime(480, t + 0.8);
    const v = c.createOscillator(); v.frequency.value = 9; const vg = c.createGain(); vg.gain.value = 40; v.connect(vg); vg.connect(o.frequency);
    const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 1500; b.Q.value = 2; o.connect(b); b.connect(gainEnv(t, 0.02, 0.6, 0.8, d)); o.start(t); v.start(t); o.stop(t + 0.95); v.stop(t + 0.95);
  };
  A.munch = function (x, z, occ) {
    if (!A.ok) return; const t = c.currentTime, p = place(x, z, occ, 2.6);
    for (let i = 0; i < 6; i++) { const tt = t + i * 0.18 + R() * 0.05; nz(tt, 0.07, 0.8, 'bandpass', 1500 + R() * 600, 1.5, p.node); nz(tt, 0.05, 0.5, 'lowpass', 700, 2, p.node); }
  };
  A.thud = function () { if (!A.ok) return; const t = c.currentTime, d = A.sfx; nz(t, 0.12, 1.0, 'bandpass', 700, 1, d); osc('triangle', 420, 180, t, 0.12, 0.8, d); osc('sine', 110, 50, t, 0.3, 0.4, d); osc('triangle', 2600, 0, t + 0.02, 0.18, 0.3, d); };
  A.wind = function () { if (!A.ok) return; const t = c.currentTime; const f = nz(t, 2.6, 0.4, 'bandpass', 450, 0.7, A.sfx, 0.8); f.frequency.linearRampToValueAtTime(950, t + 1.4); f.frequency.linearRampToValueAtTime(500, t + 3); };
  A.logo = function () {
    if (!A.ok) return; const t = c.currentTime + 0.05;
    osc('sine', 55, 36, t, 2.6, 0.9, A.sfx, 0.02); osc('triangle', 110, 72, t, 2.2, 0.5, A.sfx, 0.02); nz(t, 1.4, 0.3, 'lowpass', 700, 1, A.sfx, 0.01);
    const d = c.createGain(); d.gain.value = 1; d.connect(A.sfx); d.connect(A.rev);
    [57, 64, 69, 76].forEach((m, i) => pling(t + 0.5 + i * 0.16, m, 0.28, d));
  };
  A.bells = function () {
    if (!A.ok) return; const t = c.currentTime;
    const d = c.createGain(); d.gain.value = 1; d.connect(A.sfx); d.connect(A.rev);
    for (let i = 0; i < 10; i++) { const tt = t + i * 0.065 + R() * 0.03, f = 2200 + R() * 1800; osc('sine', f, f * 0.99, tt, 0.5, 0.22, d, 0.002); osc('sine', f * 2.4, 0, tt, 0.2, 0.08, d, 0.002); }
  };
  A.rummage = function () { if (!A.ok) return; const t = c.currentTime; nz(t, 0.11, 0.8, 'bandpass', 900 + R() * 900, 0.8, A.sfx, 0.02); if (R() < 0.5) { osc('triangle', 460, 240, t, 0.05, 0.6, A.sfx); nz(t, 0.02, 0.5, 'highpass', 2500, 0.7, A.sfx); } };
  A.bubble = function () { if (!A.ok) return; const t = c.currentTime; for (let i = 0; i < 3; i++) { const f = 300 + R() * 500; osc('sine', f, f * 1.6, t + i * 0.07, 0.06, 0.16, A.sfx); } nz(t, 0.25, 0.14, 'lowpass', 900, 0.7, A.sfx, 0.05); };
  A.kettle = function () {
    if (!A.ok) return; const t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(1500, t); o.frequency.linearRampToValueAtTime(2700, t + 1.2);
    const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.setValueAtTime(3010, t); o2.frequency.linearRampToValueAtTime(5420, t + 1.2);
    const g = gainEnv(t, 0.5, 0.36, 1.5, A.sfx), g2 = c.createGain(); g2.gain.value = 0.3; o.connect(g); o2.connect(g2); g2.connect(g);
    o.start(t); o2.start(t); o.stop(t + 2.1); o2.stop(t + 2.1); nz(t, 1.8, 0.2, 'highpass', 5000, 0.7, A.sfx, 0.4);
  };
  A.sip = function () { if (!A.ok) return; const t = c.currentTime; const f = nz(t, 0.4, 0.3, 'bandpass', 1700, 3, A.sfx, 0.1); f.frequency.linearRampToValueAtTime(2700, t + 0.4); osc('triangle', 660, 0, t + 0.55, 0.5, 0.2, A.sfx); };

  /* ---- the music box ---- */
  const MEL = [[69, 1], [72, 1], [76, 1], [74, 1], [72, 1], [71, 1], [72, 1], [69, 1], [64, 1], [65, 1], [64, 1], [62, 1],
    [64, 1], [69, 1], [72, 1], [71, 1], [69, 1], [68, 1], [69, 3]];
  const MEL_MAJ = [[72, 1], [76, 1], [79, 1], [77, 1], [76, 1], [74, 1], [76, 1], [72, 1], [67, 1], [69, 1], [71, 1], [72, 1],
    [76, 1], [79, 1], [84, 2], [79, 1], [76, 1], [72, 3]];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function pling(t, m, vol, dest) { const f = hz(m); osc('triangle', f, 0, t, 1.2, vol, dest, 0.004); osc('sine', f * 2, 0, t, 0.5, vol * 0.35, dest, 0.004); osc('sine', f * 3, 0, t, 0.2, vol * 0.12, dest, 0.004); }
  A.musicBox = function (loud, major) {
    if (!A.ok) return 0; const t = c.currentTime + 0.05, mel = major ? MEL_MAJ : MEL, beat = 0.32;
    const dest = c.createGain(); dest.gain.value = loud ? 1 : 0.6; dest.connect(A.sfx); dest.connect(A.rev);
    let k = 0; for (const [m, l] of mel) { pling(t + k * beat, m + (loud ? 0 : 12), 0.34, dest); k += l; }
    return k * beat;
  };

  /* ---- loops: the house, the chase, the title, her heartbeat ---- */
  function startLoop(name, build) { if (!A.ok || mus[name]) return; mus[name] = build(); }
  function stopLoop(name, fade) {
    const m = mus[name]; if (!m) return; mus[name] = null;
    const t = c.currentTime; m.g.gain.cancelScheduledValues(t); m.g.gain.setTargetAtTime(0.0001, t, fade || 0.4);
    setTimeout(() => { try { m.stop(); } catch (e) { /* stopped */ } }, (fade || 0.4) * 5000);
  }
  A.drone = function (on) {
    if (!on) return stopLoop('drone', 1.0);
    startLoop('drone', () => {
      const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.2, c.currentTime, 2); g.connect(A.mus);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(g);
      const os = [55, 55.4, 82.4].map(f => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); return o; });
      const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const lg = c.createGain(); lg.gain.value = 180; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
      // an uneasy chord that a phone can reproduce
      const pad = c.createGain(); pad.gain.value = 0.11; const pl = c.createBiquadFilter(); pl.type = 'lowpass'; pl.frequency.value = 900; pad.connect(pl); pl.connect(g);
      const trem = c.createOscillator(); trem.frequency.value = 0.13; const tg = c.createGain(); tg.gain.value = 0.07; trem.connect(tg); tg.connect(pad.gain); trem.start();
      const ps = [220, 261.6, 311.1, 440.8].map((f, i) => { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = (i - 1.5) * 7; o.connect(pad); o.start(); return o; });
      const w = c.createBufferSource(); w.buffer = noise; w.loop = true; const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 620; wf.Q.value = 0.7;
      const wl = c.createOscillator(); wl.frequency.value = 0.05; const wlg = c.createGain(); wlg.gain.value = 260; wl.connect(wlg); wlg.connect(wf.frequency); wl.start();
      const wg = c.createGain(); wg.gain.value = 0.3; w.connect(wf); wf.connect(wg); wg.connect(g); w.start();
      const m = { g, next: c.currentTime + 6 + R() * 6, stop() { os.concat(ps, [lfo, trem, wl]).forEach(o => o.stop()); w.stop(); } };
      m.tick = function () {                                            // the house settles: far creaks and knocks
        if (c.currentTime < m.next) return; m.next = c.currentTime + 9 + R() * 14;
        const t = c.currentTime + 0.05, d = c.createGain(); d.gain.value = 0.5; d.connect(A.sfx); d.connect(A.rev);
        const k = R();
        if (k < 0.4) creak(t, 0.5 + R() * 0.5, 0.22, d, 110 + R() * 90);
        else if (k < 0.7) { osc('triangle', 210, 110, t, 0.12, 0.4, d); nz(t, 0.06, 0.3, 'lowpass', 900, 1, d); if (R() < 0.5) { osc('triangle', 200, 105, t + 0.28, 0.1, 0.28, d); } }
        else { const f = nz(t, 2.2, 0.16, 'bandpass', 500, 1.5, d, 0.9); f.frequency.linearRampToValueAtTime(1100, t + 1.2); f.frequency.linearRampToValueAtTime(600, t + 2.6); }
      };
      return m;
    });
  };
  A.chase = function (on) {
    if (!on) return stopLoop('chase', 0.6);
    startLoop('chase', () => {
      const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.62, c.currentTime, 0.1); g.connect(A.mus);
      const bl = c.createBiquadFilter(); bl.type = 'lowpass'; bl.frequency.value = 1500; bl.connect(g);
      const m = { g, step: 0, next: c.currentTime + 0.05, stop() {} };
      m.tick = function () {
        const spb = 0.2;
        while (m.next < c.currentTime + 0.15) {
          const t = m.next, s = m.step % 16;
          if (s % 4 === 0) { osc('sine', 110, 40, t, 0.18, 0.9, g); osc('triangle', 230, 80, t, 0.1, 0.6, g); nz(t, 0.02, 0.4, 'highpass', 2000, 0.7, g); }
          if (s % 4 === 2) nz(t, 0.05, 0.3, 'highpass', 5000, 1, g);
          const bass = [45, 45, 46, 45, 45, 45, 48, 46][(s >> 1) % 8];
          if (s % 2 === 0) osc('sawtooth', hz(bass + 12), 0, t, 0.17, 0.22, bl);
          if (s === 0 || s === 10) for (const d of [0, 1, 6]) osc('sawtooth', hz(69 + d), hz(69 + d) * 0.98, t, 0.35, 0.08, g, 0.01);
          m.next += spb; m.step++;
        }
      };
      return m;
    });
  };
  A.title = function (on) {
    if (!on) return stopLoop('title', 0.8);
    startLoop('title', () => {
      const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.6, c.currentTime, 0.5); g.connect(A.mus); g.connect(A.rev);
      const m = { g, i: 0, next: c.currentTime + 0.3, stop() {} };
      m.tick = function () {
        while (m.next < c.currentTime + 0.2) {
          const [n, l] = MEL[m.i % MEL.length]; pling(m.next, n + 12, 0.2, g); if (m.i % MEL.length === 0) { osc('sine', hz(45), 0, m.next, 4, 0.14, g, 0.5); osc('triangle', hz(57), 0, m.next, 4, 0.08, g, 0.5); }
          m.next += l * 0.42; m.i++; if (m.i % MEL.length === 0) m.next += 1.2;
        }
      };
      return m;
    });
  };
  A.heartbeat = function (rate) { hb.rate = rate; };
  function beat(t, v) { osc('triangle', 340, 150, t, 0.07, v, A.sfx); nz(t, 0.05, v * 0.9, 'bandpass', 420, 1.2, A.sfx); osc('sine', 62, 40, t, 0.12, v * 0.5, A.sfx); osc('triangle', 150, 85, t, 0.07, v * 0.5, A.sfx); }

  /* ---- things in the house that make noise by themselves ---- */
  const EM = [
    { x: 17.3, z: 8.3, next: 0, n: 0, fn(t, p, e) { const f = e.n++ % 2 ? 2100 : 2700; osc('square', f, f * 0.7, t, 0.018, 0.55, p.node); nz(t, 0.012, 0.4, 'highpass', 3500, 0.7, p.node); return 1.0; } },
    { x: 24.4, z: 22.9, next: 0, fn(t, p) { nz(t, 0.03 + R() * 0.04, 0.2 + R() * 0.5, 'highpass', 1500 + R() * 2500, 0.7, p.node); if (R() < 0.3) nz(t, 0.25, 0.13, 'bandpass', 500, 0.6, p.node, 0.08); return 0.06 + R() * 0.22; } },
    { x: 33.7, z: 16, next: 0, fn(t, p) { nz(t, 0.3, 0.09, 'bandpass', 2600, 0.5, p.node, 0.1); osc('sawtooth', 100, 100, t, 0.3, 0.04, p.node, 0.1); return 0.25; } }
  ];
  A.ambient = function (on) { amb = !!on; };

  function tick() {
    if (!A.ok || c.state !== 'running') return;
    for (const k in mus) if (mus[k] && mus[k].tick) mus[k].tick();
    const t = c.currentTime;
    if (hb.rate > 0.05) {
      if (hb.next < t) hb.next = t + 0.05;
      while (hb.next < t + 0.15) { const v = 0.3 + hb.rate * 0.6; beat(hb.next, v); beat(hb.next + 0.2, v * 0.7); hb.next += 1.15 - hb.rate * 0.65; }
    } else hb.next = 0;
    if (amb) for (const e of EM) {
      if (e.next < t) e.next = t + 0.04;
      while (e.next < t + 0.15) {
        const d = Math.hypot(e.x - A.lx, e.z - A.lz);
        if (d > 15) { e.next += 0.6; continue; }
        e.next += e.fn(e.next, place(e.x, e.z, A.occl ? A.occl(e.x, e.z) : false, 1), e);
      }
    }
  }
  A.stopAll = function () { for (const k in mus) stopLoop(k, 0.2); hb.rate = 0; amb = false; };

  /* ---- Mansur's voice: recorded clips ---- */
  function decode(k) {
    if (!c || !A.raw[k] || A.clips[k]) return;
    const b = A.raw[k]; A.raw[k] = null;
    try { c.decodeAudioData(b, buf => { A.clips[k] = buf; }, () => {}); } catch (e) { /* this clip stays silent */ }
  }
  A.loadVoice = function (manifest, srcOf) {
    A.man = manifest || {};
    const keep = (k, b) => { if (b && b.byteLength > 200) { A.raw[k] = b; decode(k); } };
    for (const k in A.man) {
      const url = srcOf('vo/' + A.man[k].f);
      try {
        if (url.slice(0, 5) === 'data:') {                       // packed into the page itself
          const bin = atob(url.slice(url.indexOf(',') + 1)), u = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          keep(k, u.buffer); continue;
        }
        const x = new XMLHttpRequest(); x.open('GET', url, true); x.responseType = 'arraybuffer';
        x.onload = () => { if (x.status === 200 || x.status === 0) keep(k, x.response); };
        x.onerror = () => { /* this line stays silent, the subtitle still shows */ };
        x.send();
      } catch (e) { /* no voice for this line */ }
    }
  };
  A.canSpeak = () => Object.keys(A.clips).length > 0;
  A.speaking = () => !!voxSrc;
  // o: { x, z, occ } to place him in the house; nothing = right at her ear
  A.say = function (key, o) {
    o = o || {};
    const buf = A.clips[key]; if (!A.ok || !A.voice || !buf) return false;
    A.hush();
    const t = c.currentTime, s = c.createBufferSource(); s.buffer = buf;
    const g = c.createGain(); let head = g, vol = 1, pan = 0;
    if (o.x !== undefined) {
      const dx = o.x - A.lx, dz = o.z - A.lz, d = Math.hypot(dx, dz), rx = Math.cos(A.lyaw), rz = -Math.sin(A.lyaw);
      vol = Math.max(0.16, Math.min(1, 1.25 - d / 13)); pan = d > 0.3 ? Math.max(-1, Math.min(1, (dx * rx + dz * rz) / d)) * 0.7 : 0;
      if (o.occ) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1300; lp.connect(g); head = lp; vol *= 0.75; }
    }
    g.gain.value = vol;
    let out = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    out.connect(A.vox); const send = c.createGain(); send.gain.value = o.x !== undefined ? 0.55 : 0.25; out.connect(send); send.connect(A.rev);
    s.connect(head); s.start(t + 0.02); voxSrc = s; s.onended = () => { if (voxSrc === s) voxSrc = null; };
    return true;
  };
  A.hush = function () { if (voxSrc) { try { voxSrc.stop(); } catch (e) { /* ended */ } voxSrc = null; } };
  A._beat = beat;
})();
