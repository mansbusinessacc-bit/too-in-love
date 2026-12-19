/* Слишком влюблён — every sound is synthesized with WebAudio (no audio files). */
(function () {
  'use strict';
  const SLV = window.SLV;
  const A = SLV.Audio = { ctx: null, ok: false, vol: 0.8, voice: true, lx: 0, lz: 0, lyaw: 0 };
  let c, noise, mus = {}, hb = { next: 0, rate: 0 }, timer = null;

  function impulse(sec, decay) {
    const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  A.init = function () {
    if (c) { if (c.state !== 'running') c.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { c = A.ctx = new AC(); } catch (e) { return; }
    A.master = c.createGain(); A.master.gain.value = A.vol;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    A.master.connect(comp); comp.connect(c.destination);
    A.sfx = c.createGain(); A.sfx.connect(A.master);
    A.mus = c.createGain(); A.mus.gain.value = 0.5; A.mus.connect(A.master);
    A.rev = c.createConvolver(); A.rev.buffer = impulse(1.6, 2.6);
    const rg = c.createGain(); rg.gain.value = 0.32; A.rev.connect(rg); rg.connect(A.master);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    A.ok = true;
    if (c.state !== 'running') c.resume().catch(() => {});
    timer = setInterval(tick, 40);
    // iOS needs one utterance from a tap before speech works later
    try { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) { /* no speech */ }
  };
  A.setVolume = function (v) { A.vol = v; if (A.master) A.master.gain.setTargetAtTime(v, c.currentTime, 0.05); };
  A.suspend = function (on) { if (!c) return; if (on) c.suspend().catch(() => {}); else c.resume().catch(() => {}); };
  A.now = () => (c ? c.currentTime : 0);

  /* ---- building blocks ---- */
  function gainEnv(t, a, peak, d, dest) {
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(dest); return g;
  }
  function osc(type, f0, f1, t, dur, vol, dest, a) {
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(gainEnv(t, a || 0.005, vol, dur, dest)); o.start(t); o.stop(t + dur + 0.05); return o;
  }
  function nz(t, dur, vol, type, f, q, dest, a) {
    const s = c.createBufferSource(); s.buffer = noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 1;
    s.connect(fl); fl.connect(gainEnv(t, a || 0.003, vol, dur, dest)); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return fl;
  }
  // a short chain for positioned sounds: pan + distance + muffling through walls
  function place(x, z, occluded, base) {
    const dx = x - A.lx, dz = z - A.lz, dist = Math.hypot(dx, dz);
    const rx = Math.cos(A.lyaw), rz = -Math.sin(A.lyaw);
    const pan = dist > 0.01 ? Math.max(-1, Math.min(1, (dx * rx + dz * rz) / dist)) : 0;
    const g = c.createGain(); g.gain.value = (base || 1) / (1 + Math.pow(dist / 5, 2));
    let head = g;
    if (occluded) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.connect(g); head = lp; g.gain.value *= 0.7; }
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan * 0.85; g.connect(p); p.connect(A.sfx); }
    else g.connect(A.sfx);
    return { node: head, dist };
  }
  A.listener = function (x, z, yaw) { A.lx = x; A.lz = z; A.lyaw = yaw; };

  /* ---- sound effects ---- */
  A.step = function (kind) {
    if (!A.ok) return; const t = c.currentTime, v = kind === 'run' ? 0.22 : kind === 'crouch' ? 0.05 : 0.12;
    nz(t, 0.07, v, 'bandpass', 1100 + Math.random() * 400, 1.4, A.sfx);
    osc('sine', 120, 60, t, 0.08, v * 0.8, A.sfx);
  };
  A.mstep = function (x, z, occ, run) {
    if (!A.ok) return; const t = c.currentTime, p = place(x, z, occ, run ? 1.3 : 1.0);
    if (p.dist > 26) return;
    osc('sine', 80, 38, t, 0.18, 0.9, p.node); nz(t, 0.09, 0.35, 'lowpass', 600, 1, p.node);
    if (Math.random() < 0.3) nz(t + 0.02, 0.18, 0.08, 'bandpass', 420, 6, p.node);
  };
  A.squeak = function () {
    if (!A.ok) return; const t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(760, t + 0.18); o.frequency.linearRampToValueAtTime(600, t + 0.4);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 6; o.connect(f); f.connect(gainEnv(t, 0.03, 0.18, 0.4, A.sfx)); o.start(t); o.stop(t + 0.5);
  };
  A.door = function (x, z, open, occ) {
    if (!A.ok) return; const t = c.currentTime, p = x === undefined ? { node: A.sfx } : place(x, z, occ, 1.2);
    const o = c.createOscillator(); o.type = 'sawtooth'; const base = open ? 150 + Math.random() * 60 : 120;
    o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * 1.9, t + 0.35); o.frequency.linearRampToValueAtTime(base * 1.3, t + 0.7);
    const lfo = c.createOscillator(); lfo.frequency.value = 23; const lg = c.createGain(); lg.gain.value = base * 0.25; lfo.connect(lg); lg.connect(o.frequency);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 3;
    o.connect(f); f.connect(gainEnv(t, 0.05, 0.16, 0.7, p.node)); o.start(t); lfo.start(t); o.stop(t + 0.85); lfo.stop(t + 0.85);
    if (!open) { osc('sine', 90, 45, t + 0.55, 0.2, 0.6, p.node); nz(t + 0.55, 0.1, 0.3, 'lowpass', 500, 1, p.node); }
  };
  A.pickup = function () { if (!A.ok) return; const t = c.currentTime; osc('triangle', 880, 0, t, 0.2, 0.18, A.sfx); osc('triangle', 1320, 0, t + 0.09, 0.3, 0.16, A.sfx); };
  A.paper = function () { if (!A.ok) return; const t = c.currentTime; for (let i = 0; i < 3; i++) nz(t + i * 0.05, 0.06, 0.08, 'highpass', 3000, 0.7, A.sfx); };
  A.click = function () { if (!A.ok) return; const t = c.currentTime; osc('square', 2400, 1800, t, 0.025, 0.05, A.sfx); };
  A.beep = function (ok) { if (!A.ok) return; const t = c.currentTime; osc('sine', ok === false ? 220 : 1250, 0, t, 0.07, 0.12, A.sfx); };
  A.buzz = function () { if (!A.ok) return; const t = c.currentTime; osc('square', 110, 0, t, 0.5, 0.15, A.sfx); osc('square', 116, 0, t, 0.5, 0.1, A.sfx); };
  A.unlock = function () {
    if (!A.ok) return; const t = c.currentTime;
    osc('square', 2200, 900, t, 0.08, 0.12, A.sfx); nz(t, 0.12, 0.25, 'bandpass', 3000, 4, A.sfx);
    osc('triangle', 660, 0, t + 0.15, 0.25, 0.15, A.sfx); osc('triangle', 990, 0, t + 0.25, 0.4, 0.15, A.sfx);
  };
  A.chain = function () {
    if (!A.ok) return; const t = c.currentTime;
    for (let i = 0; i < 7; i++) { const tt = t + i * 0.07 + Math.random() * 0.03; osc('triangle', 2500 + Math.random() * 1500, 0, tt, 0.12, 0.1, A.sfx); nz(tt, 0.05, 0.12, 'highpass', 4000, 1, A.sfx); }
    osc('square', 300, 80, t + 0.55, 0.2, 0.15, A.sfx);
  };
  A.fridge = function () { if (!A.ok) return; const t = c.currentTime; osc('sine', 60, 0, t, 1.2, 0.1, A.sfx, 0.1); nz(t, 0.15, 0.2, 'lowpass', 400, 1, A.sfx); A.pickup(); };
  A.torch = function () { A.click(); };
  A.hide = function () { if (!A.ok) return; const t = c.currentTime; nz(t, 0.3, 0.15, 'bandpass', 700, 0.8, A.sfx, 0.05); osc('sawtooth', 140, 210, t + 0.1, 0.3, 0.05, A.sfx); };
  A.notice = function () {
    if (!A.ok) return; const t = c.currentTime;
    for (const f of [1046, 1108]) { const o = osc('sawtooth', f, f * 1.02, t, 0.7, 0.06, A.sfx, 0.15); o.detune.value = Math.random() * 20; }
  };
  A.jumpscare = function () {
    if (!A.ok) return; const t = c.currentTime;
    nz(t, 0.9, 0.9, 'lowpass', 2600, 0.6, A.sfx, 0.005);
    for (const f of [220, 233, 330, 466]) osc('sawtooth', f * 2, f * 0.5, t, 1.1, 0.22, A.sfx, 0.005);
    osc('sine', 70, 30, t, 1.0, 1.0, A.sfx, 0.005);
  };
  A.munch = function (x, z, occ) {
    if (!A.ok) return; const t = c.currentTime, p = place(x, z, occ, 1.4);
    for (let i = 0; i < 6; i++) nz(t + i * 0.18 + Math.random() * 0.05, 0.08, 0.5, 'lowpass', 900, 2, p.node);
  };
  A.thud = function () { if (!A.ok) return; const t = c.currentTime; osc('sine', 90, 30, t, 0.4, 0.9, A.sfx); nz(t, 0.2, 0.4, 'lowpass', 300, 1, A.sfx); };
  A.wind = function () { if (!A.ok) return; const t = c.currentTime; nz(t, 2.5, 0.12, 'bandpass', 500, 0.6, A.sfx, 0.8); };

  A.logo = function () {
    if (!A.ok) return; const t = c.currentTime + 0.05;
    osc('sine', 55, 36, t, 2.6, 0.9, A.sfx, 0.02); nz(t, 1.4, 0.25, 'lowpass', 300, 1, A.sfx, 0.01);
    const d = c.createGain(); d.gain.value = 1; d.connect(A.sfx); d.connect(A.rev);
    [57, 64, 69, 76].forEach((m, i) => pling(t + 0.5 + i * 0.16, m, 0.16, d));
  };
  A.bells = function () {
    if (!A.ok) return; const t = c.currentTime;
    const d = c.createGain(); d.gain.value = 1; d.connect(A.sfx); d.connect(A.rev);
    for (let i = 0; i < 9; i++) { const tt = t + i * 0.07 + Math.random() * 0.03, f = 2200 + Math.random() * 1800; osc('sine', f, f * 0.99, tt, 0.5, 0.11, d, 0.002); osc('sine', f * 2.4, 0, tt, 0.2, 0.04, d, 0.002); }
  };
  A.rummage = function () { if (!A.ok) return; const t = c.currentTime; nz(t, 0.12, 0.1, 'bandpass', 900 + Math.random() * 900, 0.8, A.sfx, 0.02); if (Math.random() < 0.4) osc('sine', 140, 90, t, 0.08, 0.12, A.sfx); };
  A.kettle = function () {
    if (!A.ok) return; const t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(1500, t); o.frequency.linearRampToValueAtTime(2700, t + 1.2);
    o.connect(gainEnv(t, 0.5, 0.16, 1.4, A.sfx)); o.start(t); o.stop(t + 2); nz(t, 1.8, 0.12, 'highpass', 5000, 0.7, A.sfx, 0.4);
  };
  A.sip = function () { if (!A.ok) return; const t = c.currentTime; nz(t, 0.35, 0.12, 'bandpass', 1800, 3, A.sfx, 0.1); osc('triangle', 660, 0, t + 0.5, 0.5, 0.1, A.sfx); };

  /* ---- the music box ---- */
  const MEL = [[69, 1], [72, 1], [76, 1], [74, 1], [72, 1], [71, 1], [72, 1], [69, 1], [64, 1], [65, 1], [64, 1], [62, 1],
    [64, 1], [69, 1], [72, 1], [71, 1], [69, 1], [68, 1], [69, 3]];
  const MEL_MAJ = [[72, 1], [76, 1], [79, 1], [77, 1], [76, 1], [74, 1], [76, 1], [72, 1], [67, 1], [69, 1], [71, 1], [72, 1],
    [76, 1], [79, 1], [84, 2], [79, 1], [76, 1], [72, 3]];
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function pling(t, m, vol, dest) {
    const f = hz(m);
    osc('triangle', f, 0, t, 1.2, vol, dest, 0.004); osc('sine', f * 2, 0, t, 0.5, vol * 0.35, dest, 0.004);
  }
  A.musicBox = function (loud, major) {
    if (!A.ok) return 0; const t = c.currentTime + 0.05, mel = major ? MEL_MAJ : MEL, beat = 0.32;
    const dest = c.createGain(); dest.gain.value = loud ? 1 : 0.5; dest.connect(A.sfx); dest.connect(A.rev);
    let k = 0; for (const [m, l] of mel) { pling(t + k * beat, m + (loud ? 0 : 12), 0.22, dest); k += l; }
    return k * beat;
  };

  /* ---- loops: drone, title, chase, heartbeat ---- */
  function startLoop(name, build) { if (!A.ok || mus[name]) return; mus[name] = build(); }
  function stopLoop(name, fade) {
    const m = mus[name]; if (!m) return; mus[name] = null;
    const t = c.currentTime; m.g.gain.cancelScheduledValues(t); m.g.gain.setTargetAtTime(0.0001, t, fade || 0.4);
    setTimeout(() => { try { m.stop(); } catch (e) { /* stopped */ } }, (fade || 0.4) * 5000);
  }
  A.drone = function (on) {
    if (!on) return stopLoop('drone', 1.0);
    startLoop('drone', () => {
      const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.13, c.currentTime, 2); g.connect(A.mus);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.connect(g);
      const os = [55, 55.4, 82.4].map(f => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); return o; });
      const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const lg = c.createGain(); lg.gain.value = 160; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
      const w = c.createBufferSource(); w.buffer = noise; w.loop = true; const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 0.7;
      const wg = c.createGain(); wg.gain.value = 0.18; w.connect(wf); wf.connect(wg); wg.connect(g); w.start();
      return { g, stop() { os.forEach(o => o.stop()); lfo.stop(); w.stop(); } };
    });
  };
  A.chase = function (on) {
    if (!on) return stopLoop('chase', 0.6);
    startLoop('chase', () => {
      const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.5, c.currentTime, 0.1); g.connect(A.mus);
      const m = { g, step: 0, next: c.currentTime + 0.05, stop() {} };
      m.tick = function () {
        const spb = 0.2;
        while (m.next < c.currentTime + 0.15) {
          const t = m.next, s = m.step % 16;
          if (s % 4 === 0) { osc('sine', 110, 40, t, 0.18, 0.9, g); }
          if (s % 4 === 2) nz(t, 0.05, 0.25, 'highpass', 5000, 1, g);
          const bass = [45, 45, 46, 45, 45, 45, 48, 46][(s >> 1) % 8];
          if (s % 2 === 0) osc('square', hz(bass), 0, t, 0.17, 0.09, g);
          if (s === 0 || s === 10) for (const d of [0, 1, 6]) osc('sawtooth', hz(69 + d), hz(69 + d) * 0.98, t, 0.35, 0.05, g, 0.01);
          m.next += spb; m.step++;
        }
      };
      return m;
    });
  };
  A.title = function (on) {
    if (!on) return stopLoop('title', 0.8);
    startLoop('title', () => {
      const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.5, c.currentTime, 0.5); g.connect(A.mus); g.connect(A.rev);
      const m = { g, i: 0, next: c.currentTime + 0.3, stop() {} };
      m.tick = function () {
        while (m.next < c.currentTime + 0.2) {
          const [n, l] = MEL[m.i % MEL.length]; pling(m.next, n + 12, 0.12, g); if (m.i % MEL.length === 0) osc('sine', hz(45), 0, m.next, 4, 0.12, g, 0.5);
          m.next += l * 0.42; m.i++; if (m.i % MEL.length === 0) m.next += 1.2;
        }
      };
      return m;
    });
  };
  A.heartbeat = function (rate) { hb.rate = rate; };
  function tick() {
    if (!A.ok || c.state !== 'running') return;
    for (const k in mus) if (mus[k] && mus[k].tick) mus[k].tick();
    const t = c.currentTime;
    if (hb.rate > 0.05) {
      if (hb.next < t) hb.next = t + 0.05;
      while (hb.next < t + 0.15) {
        const v = 0.25 + hb.rate * 0.6;
        osc('sine', 62, 40, hb.next, 0.12, v, A.sfx); osc('sine', 58, 38, hb.next + 0.2, 0.12, v * 0.7, A.sfx);
        hb.next += 1.15 - hb.rate * 0.65;
      }
    } else hb.next = 0;
  }
  A.stopAll = function () { for (const k in mus) stopLoop(k, 0.2); hb.rate = 0; };

  /* ---- Mansur's voice: browser speech, if a Russian voice exists ---- */
  let ruVoice = null;
  function findVoice() {
    try { const vs = speechSynthesis.getVoices(); ruVoice = vs.find(v => /^ru/i.test(v.lang) && /male|yuri|pavel|dmitri|maxim/i.test(v.name)) || vs.find(v => /^ru/i.test(v.lang)) || null; } catch (e) { ruVoice = null; }
  }
  if (window.speechSynthesis) { findVoice(); try { speechSynthesis.onvoiceschanged = findVoice; } catch (e) { /* old */ } }
  A.canSpeak = () => !!(window.speechSynthesis && ruVoice);
  A.say = function (text, vol) {
    if (!A.voice || !A.canSpeak() || !vol) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.voice = ruVoice; u.lang = ruVoice.lang; u.pitch = 0.55; u.rate = 0.92; u.volume = Math.min(1, vol * A.vol * 1.2);
      speechSynthesis.speak(u);
    } catch (e) { /* speech failed */ }
  };
  A.hush = function () { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* none */ } };
})();
