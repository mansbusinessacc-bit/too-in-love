/* Слишком влюблён — procedural textures and 2D art drawn on canvases. */
(function () {
  'use strict';
  const SLV = window.SLV;
  const TX = SLV.TX = {};
  const R = SLV.rng;
  const HAND = '"Caveat", "Segoe Print", "Comic Sans MS", cursive';
  const UI = '"Rubik", "Segoe UI", Arial, sans-serif';
  TX.HAND = HAND; TX.UI = UI;

  // every texture is drawn at twice its logical size, so surfaces stay sharp up close
  const SS = TX.SS = 2;
  const cv = TX.cv = (w, h) => { const c = document.createElement('canvas'); c.width = w * SS; c.height = h * SS; c.getContext('2d').scale(SS, SS); return c; };
  const X = c => c.getContext('2d');

  function speckle(g, w, h, amt, seed) {
    const id = g.getImageData(0, 0, g.canvas.width, g.canvas.height), d = id.data, r = R(seed || 7);
    for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(id, 0, 0);
  }
  function heart(g, x, y, s) {
    const k = s / 2;
    g.beginPath();
    g.moveTo(x, y + k * 0.95);
    g.bezierCurveTo(x - k * 1.7, y - k * 0.15, x - k * 0.8, y - k * 1.3, x, y - k * 0.42);
    g.bezierCurveTo(x + k * 0.8, y - k * 1.3, x + k * 1.7, y - k * 0.15, x, y + k * 0.95);
    g.closePath();
  }
  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (k >= 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }
  function fit(g, text, maxW, size, font, weight) {
    let s = size;
    do { g.font = (weight || '') + ' ' + s + 'px ' + font; if (g.measureText(text).width <= maxW) break; s -= 1; } while (s > 6);
    return s;
  }
  Object.assign(TX, { speckle, heart, rr, shade, fit });

  /* ---------------- walls ---------------- */
  const WALL = {
    b: { base: '#b27b88', ink: 'rgba(255,226,233,.6)', pat: 'flowers', wain: '#d4cabd', trim: '#ece3d6' },
    a: { base: '#dfe6e8', pat: 'tiles', tile: '#e8eef0', grout: '#9db0b6', band: '#3f86a3', wain: 'tiles', trim: '#cfd8dc' },
    r: { base: '#5a0f1e', ink: 'rgba(170,32,60,.7)', pat: 'hearts', wain: '#2e130d', trim: '#1e0c08' },
    s: { base: '#2a4230', ink: 'rgba(84,126,96,.55)', pat: 'stripes', wain: '#4a2e1c', trim: '#2a170c' },
    h: { base: '#9c8664', ink: 'rgba(70,52,34,.3)', pat: 'stripes', wain: '#4a2e1e', trim: '#2c1a10' },
    k: { base: '#cbb676', ink: 'rgba(120,96,40,.25)', pat: 'plain', wain: 'checker', trim: '#e6dfcc' },
    t: { base: '#6b6862', pat: 'concrete', wain: 'none', trim: '#45423c' },
    d: { base: '#4a1824', ink: 'rgba(160,64,86,.45)', pat: 'damask', wain: '#381f14', trim: '#20120a' },
    l: { base: '#76663a', ink: 'rgba(206,186,112,.32)', pat: 'damask', wain: '#57381f', trim: '#382313' },
    e: { base: '#55626e', ink: 'rgba(160,182,204,.28)', pat: 'stripes', wain: '#d0c9be', trim: '#ece6dc' }
  };
  function tiles(g, x, y, w, h, s, fill, grout, r) {
    g.fillStyle = grout; g.fillRect(x, y, w, h);
    for (let ty = y; ty < y + h; ty += s) for (let tx = x; tx < x + w; tx += s) {
      g.fillStyle = r ? shade(fill, (r() - 0.5) * 0.08) : fill;
      g.fillRect(tx + 1, ty + 1, s - 2, Math.min(s - 2, y + h - ty - 1));
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(tx + 1, ty + 1, s - 2, 2);
    }
  }
  function pattern(g, o, y0, y1, r) {
    g.save(); g.beginPath(); g.rect(0, y0, 256, y1 - y0); g.clip();
    const ink = o.ink;
    if (o.pat === 'flowers') {
      for (let row = 0, y = y0 + 8; y < y1 + 16; row++, y += 32)
        for (let x = (row % 2) * 16 - 32; x < 288; x += 32) {
          g.fillStyle = ink;
          for (let k = 0; k < 5; k++) { const a = k * 1.2566 + row; g.beginPath(); g.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3, 0, 7); g.fill(); }
          g.fillStyle = 'rgba(120,40,60,.5)'; g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill();
          g.strokeStyle = 'rgba(80,110,70,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + 6, y + 6); g.quadraticCurveTo(x + 12, y + 10, x + 10, y + 16); g.stroke();
        }
    } else if (o.pat === 'hearts') {
      for (let row = 0, y = y0 + 10; y < y1 + 16; row++, y += 32)
        for (let x = (row % 2) * 16 - 32; x < 288; x += 32) {
          g.fillStyle = ink; heart(g, x, y, 12); g.fill();
          g.fillStyle = 'rgba(255,140,160,.12)'; g.beginPath(); g.arc(x + 16, y + 16, 1.6, 0, 7); g.fill();
        }
    } else if (o.pat === 'stripes') {
      for (let x = 0; x < 256; x += 32) {
        g.fillStyle = ink; g.fillRect(x, y0, 14, y1 - y0);
        g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x + 22, y0, 2, y1 - y0);
      }
    } else if (o.pat === 'damask') {
      g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 2;
      for (let row = 0, y = y0 + 26; y < y1 + 40; row++, y += 52)
        for (let x = (row % 2) * 32 - 64; x < 320; x += 64) {
          g.beginPath(); g.ellipse(x, y, 7, 13, 0, 0, 7); g.stroke();
          for (const sx of [-1, 1]) {
            g.beginPath(); g.arc(x + sx * 13, y - 8, 6, sx > 0 ? Math.PI : 0, sx > 0 ? Math.PI * 2.5 : Math.PI * 1.5, sx < 0); g.stroke();
            g.beginPath(); g.arc(x + sx * 13, y + 8, 6, 0, Math.PI * 1.5); g.stroke();
          }
          for (const sy of [-1, 1]) { g.beginPath(); g.moveTo(x, y + sy * 26); g.lineTo(x + 4, y + sy * 20); g.lineTo(x, y + sy * 15); g.lineTo(x - 4, y + sy * 20); g.fill(); }
        }
    } else if (o.pat === 'tiles') {
      tiles(g, 0, y0, 256, y1 - y0, 32, o.tile, o.grout, r);
      g.fillStyle = o.band; g.fillRect(0, 168, 256, 12); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 168, 256, 2);
    } else if (o.pat === 'concrete') {
      for (let i = 0; i < 260; i++) {
        const x = r() * 256, y = y0 + r() * (y1 - y0), s = 3 + r() * 22;
        g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.05)';
        for (const dx of [0, -256, 256]) { g.beginPath(); g.arc(x + dx, y, s, 0, 7); g.fill(); }
      }
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1;
      for (let i = 0; i < 5; i++) { let x = r() * 256, y = y0 + r() * (y1 - y0); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 18; y += r() * 14; g.lineTo(x, y); } g.stroke(); }
      for (let i = 0; i < 4; i++) { const x = r() * 236; const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, 'rgba(60,50,30,0)'); gr.addColorStop(1, 'rgba(60,50,30,.18)'); g.fillStyle = gr; g.fillRect(x, y0 + 40, 12 + r() * 10, y1 - y0); }
    } else {
      for (let i = 0; i < 120; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.035)' : 'rgba(255,255,255,.04)'; const x = r() * 256, y = y0 + r() * (y1 - y0); for (const dx of [0, -256, 256]) { g.beginPath(); g.arc(x + dx, y, 6 + r() * 16, 0, 7); g.fill(); } }
    }
    g.restore();
  }
  TX.wallpaper = function (room) {
    const o = WALL[room], c = cv(256, 384), g = X(c), r = R(room.charCodeAt(0) * 131 + 7);
    const TOP = 10, RAIL = 262, WE = 368;
    g.fillStyle = o.base; g.fillRect(0, 0, 256, 384);
    pattern(g, o, TOP, o.wain === 'none' ? WE : RAIL, r);
    if (o.wain === 'tiles') tiles(g, 0, RAIL, 256, WE - RAIL, 32, o.tile, o.grout, r);
    else if (o.wain === 'checker') {
      for (let y = RAIL, row = 0; y < WE; y += 32, row++) for (let x = 0, col = 0; x < 256; x += 32, col++) {
        g.fillStyle = (row + col) % 2 ? '#2f6a55' : '#e7e2d2'; g.fillRect(x, y, 32, Math.min(32, WE - y));
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y, 32, 1); g.fillRect(x, y, 1, 32);
      }
    } else if (o.wain !== 'none') {
      g.fillStyle = o.wain; g.fillRect(0, RAIL, 256, WE - RAIL);
      for (let i = 0; i < 4; i++) {
        const x = i * 64 + 9, y = RAIL + 14, w = 46, h = WE - RAIL - 28;
        g.fillStyle = shade(o.wain, -0.12); g.fillRect(x, y, w, h);
        g.fillStyle = shade(o.wain, 0.22); g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h);
        g.fillStyle = shade(o.wain, -0.4); g.fillRect(x, y + h - 2, w, 2); g.fillRect(x + w - 2, y, 2, h);
      }
    }
    const band = (y, h, col, hi) => { g.fillStyle = col; g.fillRect(0, y, 256, h); g.fillStyle = 'rgba(255,255,255,' + hi + ')'; g.fillRect(0, y, 256, 2); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y + h - 2, 256, 2); };
    band(0, TOP, o.trim, 0.25);
    if (o.wain !== 'none') band(RAIL - 3, 9, o.trim, 0.3);
    band(WE, 16, o.trim, 0.3);
    speckle(g, 256, 384, 12, room.charCodeAt(0));
    let gr = g.createLinearGradient(0, 290, 0, 384); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = gr; g.fillRect(0, 290, 256, 94);
    gr = g.createLinearGradient(0, 0, 0, 70); gr.addColorStop(0, 'rgba(0,0,0,.32)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 70);
    return c;
  };

  /* ---------------- floors & ceiling ---------------- */
  const FLOOR = {
    b: ['wood', '#7a4b33'], a: ['tile', '#dfe5e8', '#aebcc2'], r: ['wood', '#4a2a1d'], s: ['wood', '#6b4630'],
    h: ['wood', '#5e3b27'], k: ['checker', '#e8e4da', '#26262b'], t: ['concrete', '#67645e'], d: ['wood', '#3f2619'],
    l: ['wood', '#6e472e'], e: ['stone', '#4d5560']
  };
  TX.floor = function (room) {
    const f = FLOOR[room], c = cv(256, 256), g = X(c), r = R(room.charCodeAt(0) * 17 + 3);
    if (f[0] === 'wood') {
      const ph = 32;
      for (let row = 0; row < 8; row++) {
        const y = row * ph; let x = -Math.floor(r() * 140);
        while (x < 256) {
          const len = 70 + Math.floor(r() * 120), col = shade(f[1], (r() - 0.5) * 0.3);
          for (const dx of [0, 256, -256]) {
            g.fillStyle = col; g.fillRect(x + dx, y, len, ph);
            g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 1;
            for (let k = 0; k < 4; k++) { const yy = y + 4 + r() * (ph - 8); g.beginPath(); g.moveTo(x + dx, yy); g.bezierCurveTo(x + dx + len * 0.3, yy + (r() - 0.5) * 4, x + dx + len * 0.6, yy + (r() - 0.5) * 4, x + dx + len, yy); g.stroke(); }
            g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x + dx, y, 2, ph);
          }
          x += len;
        }
        g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, y + ph - 2, 256, 2);
        g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, y, 256, 2);
      }
    } else if (f[0] === 'tile') {
      tiles(g, 0, 0, 256, 256, 64, f[1], f[2], r);
    } else if (f[0] === 'checker') {
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? f[2] : f[1]; g.fillRect(x * 32, y * 32, 32, 32); }
      g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 8; i++) { g.fillRect(i * 32, 0, 1, 256); g.fillRect(0, i * 32, 256, 1); }
    } else if (f[0] === 'concrete') {
      g.fillStyle = f[1]; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 300; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)'; const x = r() * 256, y = r() * 256, s = 2 + r() * 20; for (const dx of [0, 256, -256]) for (const dy of [0, 256, -256]) { g.beginPath(); g.arc(x + dx, y + dy, s, 0, 7); g.fill(); } }
      g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, 0, 256, 2); g.fillRect(0, 0, 2, 256);
    } else {
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = shade(f[1], (r() - 0.5) * 0.25); g.fillRect(x * 128, y * 128, 128, 128); }
      for (let i = 0; i < 200; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.05)'; g.beginPath(); g.arc(r() * 256, r() * 256, 2 + r() * 10, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, 256, 3); g.fillRect(0, 128, 256, 3); g.fillRect(0, 0, 3, 256); g.fillRect(128, 0, 3, 256);
    }
    speckle(g, 256, 256, 14, room.charCodeAt(0) + 5);
    return c;
  };
  TX.ceiling = function () {
    // plain plaster in square panels: it has to read as a ceiling, not as a sky
    const c = cv(256, 256), g = X(c), r = R(77);
    g.fillStyle = '#cdc7bc'; g.fillRect(0, 0, 256, 256);
    for (const [ox, oy] of [[0, 0], [128, 0], [0, 128], [128, 128]]) {
      const gr = g.createRadialGradient(ox + 64, oy + 64, 20, ox + 64, oy + 64, 96);
      gr.addColorStop(0, 'rgba(255,255,255,.05)'); gr.addColorStop(1, 'rgba(60,50,40,.06)'); g.fillStyle = gr; g.fillRect(ox, oy, 128, 128);
      g.fillStyle = 'rgba(40,32,26,.3)'; g.fillRect(ox, oy, 128, 1.5); g.fillRect(ox, oy, 1.5, 128);
      g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(ox + 1.5, oy + 1.5, 126, 1); g.fillRect(ox + 1.5, oy + 1.5, 1, 126);
    }
    g.strokeStyle = 'rgba(60,48,38,.16)'; g.lineWidth = 0.7;
    for (let i = 0; i < 3; i++) { let x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 26; y += 6 + r() * 12; g.lineTo(x, y); } g.stroke(); }
    speckle(g, 256, 256, 8, 4);
    return c;
  };

  /* ---------------- generic material maps (grey, tinted by material colour) ---------------- */
  TX.wood = function () {
    const c = cv(128, 128), g = X(c), r = R(11);
    g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 40; i++) {
      const y = r() * 128; g.strokeStyle = 'rgba(70,70,70,' + (0.08 + r() * 0.14) + ')'; g.lineWidth = 1 + r() * 1.5;
      g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 128; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 2.5); g.stroke();
    }
    speckle(g, 128, 128, 18, 3);
    return c;
  };
  TX.fabric = function () {
    const c = cv(64, 64), g = X(c);
    g.fillStyle = '#d2d2d2'; g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 2) { g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, y, 64, 1); }
    for (let x = 0; x < 64; x += 2) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x, 0, 1, 64); }
    speckle(g, 64, 64, 26, 9);
    return c;
  };
  TX.plain = function () { const c = cv(32, 32), g = X(c); g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 32, 32); speckle(g, 32, 32, 12, 2); return c; };

  /* ---------------- furniture faces ---------------- */
  TX.door = function () {
    const c = cv(128, 256), g = X(c);
    g.drawImage(TX.wood(), 0, 0, 128, 256);
    for (const [x, y, w, h] of [[14, 14, 44, 66], [70, 14, 44, 66], [14, 92, 44, 70], [70, 92, 44, 70], [14, 174, 44, 70], [70, 174, 44, 70]]) {
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, y, w, 3); g.fillRect(x, y, 3, h);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + h - 3, w, 3); g.fillRect(x + w - 3, y, 3, h);
    }
    return c;
  };
  TX.frontDoor = function () {
    const c = cv(128, 256), g = X(c), r = R(5);
    for (let i = 0; i < 6; i++) { g.fillStyle = shade('#3c2a1f', (r() - 0.5) * 0.25); g.fillRect(i * 21.33, 0, 21.33, 256); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(i * 21.33, 0, 2, 256); }
    g.drawImage(TX.wood(), 0, 0, 128, 256); // grain over planks
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#5a3d2b'; g.fillRect(0, 0, 128, 256); g.globalCompositeOperation = 'source-over';
    for (const y of [30, 128, 220]) { g.fillStyle = '#26221f'; g.fillRect(0, y, 128, 12); g.fillStyle = '#4a4440'; g.fillRect(0, y, 128, 2); for (let x = 8; x < 128; x += 24) { g.fillStyle = '#6b625a'; g.beginPath(); g.arc(x, y + 6, 2.5, 0, 7); g.fill(); } }
    g.fillStyle = '#b02b40'; heart(g, 64, 76, 26); g.fill(); g.strokeStyle = '#2a1410'; g.lineWidth = 2; g.stroke();
    return c;
  };
  TX.wardrobe = function () {
    const c = cv(128, 256), g = X(c);
    g.drawImage(TX.wood(), 0, 0, 128, 256);
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(63, 0, 2, 256);
    for (const x of [8, 72]) {
      g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(x, 10, 48, 236);
      for (let y = 22; y < 160; y += 9) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x + 5, y, 38, 4); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 5, y + 4, 38, 1); }
      g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x, 10, 48, 2);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 5, 172, 38, 64);
    }
    g.fillStyle = '#c9a54a'; for (const x of [56, 70]) { g.beginPath(); g.arc(x, 128, 3.5, 0, 7); g.fill(); }
    return c;
  };
  TX.drawers = function () {
    const c = cv(128, 128), g = X(c);
    g.drawImage(TX.wood(), 0, 0, 128, 128);
    for (let i = 0; i < 3; i++) {
      const y = 6 + i * 40; g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(6, y, 116, 36);
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(6, y, 116, 2); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(6, y + 34, 116, 2);
      g.fillStyle = '#c9a54a'; g.beginPath(); g.arc(64, y + 18, 4, 0, 7); g.fill();
    }
    return c;
  };
  TX.books = function () {
    const c = cv(256, 256), g = X(c), r = R(21);
    g.fillStyle = '#2a1810'; g.fillRect(0, 0, 256, 256);
    const cols = ['#7a1f2b', '#1f4f7a', '#2f6a3f', '#8a6a1f', '#4a2a6a', '#a05030', '#d8c8a8', '#202020', '#6a2a2a'];
    for (let s = 0; s < 4; s++) {
      const base = s * 64 + 58; let x = 6;
      while (x < 248) {
        const w = 6 + r() * 12, h = 34 + r() * 18; if (r() < 0.08) { x += 10; continue; }
        g.fillStyle = cols[(r() * cols.length) | 0]; g.fillRect(x, base - h, w, h);
        g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 2, base - h + 5, w - 4, 2); g.fillRect(x + 2, base - 9, w - 4, 2);
        g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + w - 1, base - h, 1, h);
        x += w + 1;
      }
      g.fillStyle = '#5a3a24'; g.fillRect(0, base, 256, 6);
    }
    return c;
  };
  TX.fridge = function (img) {
    const c = cv(128, 256), g = X(c);
    g.fillStyle = '#e6e8e6'; g.fillRect(0, 0, 128, 256); speckle(g, 128, 256, 8, 3);
    g.fillStyle = '#9aa0a0'; g.fillRect(0, 84, 128, 3);
    g.fillStyle = '#b8bcbc'; g.fillRect(106, 20, 8, 50); g.fillRect(106, 100, 8, 90);
    if (img) { g.save(); g.translate(30, 120); g.rotate(-0.12); g.fillStyle = '#fff'; g.fillRect(-2, -2, 44, 52); g.drawImage(img, 0, 0, 40, 40); g.restore(); }
    g.fillStyle = '#e03a52'; heart(g, 70, 128, 16); g.fill(); heart(g, 22, 40, 12); g.fill();
    g.fillStyle = '#fff6b0'; g.fillRect(40, 30, 50, 34); g.fillStyle = '#7a2030'; g.font = '13px ' + HAND; g.fillText('Торт —', 44, 44); g.fillText('для Жаным', 42, 58);
    return c;
  };
  TX.cabinet = function () {
    const c = cv(128, 128), g = X(c);
    g.fillStyle = '#d9d4c8'; g.fillRect(0, 0, 128, 128);
    for (const x of [3, 66]) {
      g.fillStyle = '#e6e1d6'; rr(g, x, 4, 59, 120, 3); g.fill();                           // the door
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; rr(g, x, 4, 59, 120, 3); g.stroke();
      g.fillStyle = '#d3cdc0'; rr(g, x + 9, 14, 41, 100, 2); g.fill();                        // its sunk panel
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + 9, 14, 41, 2); g.fillRect(x + 9, 14, 2, 100);
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 9, 112, 41, 2); g.fillRect(x + 48, 14, 2, 100);
    }
    for (const x of [55, 70]) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + 1, 52, 3, 26); g.fillStyle = '#b9bec6'; g.fillRect(x, 50, 3, 26); g.fillStyle = '#eef0f3'; g.fillRect(x, 50, 1, 26); }
    speckle(g, 128, 128, 7, 21);
    return c;
  };
  TX.stone = function () {
    const c = cv(128, 128), g = X(c), r = R(31);
    g.fillStyle = '#8a8580'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 160; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.1)'; g.beginPath(); g.arc(r() * 128, r() * 128, 1 + r() * 6, 0, 7); g.fill(); }
    speckle(g, 128, 128, 20, 6);
    return c;
  };
  TX.bricks = function () {
    const c = cv(128, 128), g = X(c), r = R(41);
    g.fillStyle = '#3a2a24'; g.fillRect(0, 0, 128, 128);
    for (let y = 0, row = 0; y < 128; y += 16, row++) for (let x = (row % 2) * -16; x < 128; x += 32) { g.fillStyle = shade('#7a4a3a', (r() - 0.5) * 0.3); g.fillRect(x + 1, y + 1, 30, 14); }
    speckle(g, 128, 128, 20, 8);
    return c;
  };

  /* ---------------- story props ---------------- */
  function paper(g, w, h, col) {
    g.fillStyle = col || '#f4ead8'; g.fillRect(0, 0, w, h); speckle(g, w, h, 10, w + h);
  }
  TX.laptop = function () {
    const c = cv(256, 160), g = X(c);
    g.fillStyle = '#0d2342'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#1b4d8a'; g.fillRect(0, 0, 256, 26);
    g.fillStyle = '#fff'; g.font = '700 14px ' + UI; g.fillText('ГОСЗАКУПКИ', 10, 18);
    g.fillStyle = '#cfe0ff'; g.font = '13px ' + UI; g.fillText('Тендер №1509', 12, 50);
    g.font = '700 15px ' + UI; g.fillStyle = '#fff'; g.fillText('Поставка 1000 роз', 12, 74); g.fillText('для Аружан', 12, 94);
    g.fillStyle = '#20a060'; rr(g, 12, 108, 104, 30, 6); g.fill(); g.fillStyle = '#fff'; g.font = '700 16px ' + UI; g.fillText('ПОБЕДА', 30, 129);
    g.fillStyle = '#ff6a8a'; heart(g, 210, 116, 40); g.fill();
    return c;
  };
  TX.tv = function () {
    const c = cv(256, 160), g = X(c);
    const gr = g.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, '#30184a'); gr.addColorStop(1, '#120820'); g.fillStyle = gr; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#ffd23f'; g.font = '700 20px ' + UI; g.fillText('КАК ПРИГОТОВИТЬ', 18, 40); g.fillText('ДЕВУШКУ', 18, 64);
    g.fillStyle = '#fff'; g.font = '13px ' + UI; g.fillText('выпуск 1', 18, 86);
    g.fillStyle = '#9aa0a8'; g.beginPath(); g.ellipse(190, 120, 44, 14, 0, 0, 7); g.fill(); g.fillRect(146, 96, 88, 24); g.fillStyle = '#c0c6ce'; g.beginPath(); g.ellipse(190, 96, 44, 12, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(170 + i * 20, 74 - i * 6, 6, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < 160; y += 3) g.fillRect(0, y, 256, 1);
    return c;
  };
  TX.mirror = function () {
    const c = cv(128, 160), g = X(c);
    const gr = g.createLinearGradient(0, 0, 128, 160); gr.addColorStop(0, '#8d9aa6'); gr.addColorStop(0.5, '#b8c4cc'); gr.addColorStop(1, '#5d6a76'); g.fillStyle = gr; g.fillRect(0, 0, 128, 160);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(20, 0); g.lineTo(50, 0); g.lineTo(0, 70); g.lineTo(0, 30); g.fill();
    g.save(); g.translate(64, 70); g.rotate(-0.08); g.fillStyle = '#c4122f'; g.textAlign = 'center';
    g.font = '700 26px ' + HAND; g.fillText('ТЫ ТАКАЯ', 0, -8); g.fillText('СЛАДКАЯ', 0, 22); g.restore();
    g.strokeStyle = '#c4122f'; g.lineWidth = 4; heart(g, 64, 128, 34); g.stroke();
    g.strokeStyle = '#3a3a3a'; g.lineWidth = 6; g.strokeRect(0, 0, 128, 160);
    return c;
  };
  TX.poster = function () {
    const c = cv(128, 180), g = X(c);
    g.fillStyle = '#123a2a'; g.fillRect(0, 0, 128, 180);
    g.fillStyle = '#1d5a40'; for (let y = 0; y < 180; y += 20) g.fillRect(0, y, 128, 10);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '900 19px ' + UI; g.fillText('МЕССИ', 64, 34); g.font = '700 14px ' + UI; g.fillText('vs', 64, 52); g.font = '900 19px ' + UI; g.fillText('РОНАЛДУ', 64, 74);
    g.fillStyle = '#f4f4f4'; g.beginPath(); g.arc(64, 112, 22, 0, 7); g.fill(); g.fillStyle = '#111';
    for (const [dx, dy] of [[0, 0], [-13, -10], [13, -10], [-9, 13], [9, 13]]) { g.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; g.lineTo(64 + dx + Math.cos(a) * 5, 112 + dy + Math.sin(a) * 5); } g.fill(); }
    g.save(); g.translate(66, 160); g.rotate(-0.12); g.fillStyle = '#e8203a'; g.font = '700 22px ' + HAND; g.fillText('vs МАНСУР', 0, 0); g.restore();
    return c;
  };
  TX.banner = function () {
    const c = cv(256, 96), g = X(c);
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, 128, 96);
    for (let x = 128; x < 256; x += 16) { g.fillStyle = ((x / 16) % 2) ? '#a50044' : '#004d98'; g.fillRect(x, 0, 16, 96); }
    g.fillStyle = '#d4af37'; g.fillRect(0, 0, 256, 6); g.fillRect(0, 90, 256, 6);
    g.textAlign = 'center'; g.font = '900 24px ' + UI; g.fillStyle = '#1a1a1a'; g.fillText('РЕАЛ', 64, 58);
    g.fillStyle = '#fff'; g.fillText('БАРСА', 192, 58);
    g.fillStyle = '#d4af37'; g.beginPath(); g.arc(128, 48, 22, 0, 7); g.fill(); g.fillStyle = '#1a1a1a'; g.font = '700 14px ' + UI; g.fillText('или', 128, 53);
    return c;
  };
  TX.calendar = function () {
    const c = cv(128, 160), g = X(c);
    paper(g, 128, 160, '#f7f2ea');
    g.fillStyle = '#c4122f'; g.fillRect(0, 0, 128, 30); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 15px ' + UI; g.fillText('СЕНТЯБРЬ', 64, 21);
    g.fillStyle = '#333'; g.font = '10px ' + UI;
    for (let d = 1; d <= 30; d++) { const i = d - 1, x = 12 + (i % 7) * 17, y = 48 + ((i / 7) | 0) * 19; g.fillText(String(d), x + 4, y); }
    const i = 14, x = 12 + (i % 7) * 17 + 4, y = 48 + ((i / 7) | 0) * 19 - 4;
    g.strokeStyle = '#e8203a'; g.lineWidth = 2.5; heart(g, x, y, 20); g.stroke();
    g.fillStyle = '#e8203a'; g.font = '700 18px ' + HAND; g.fillText('НАШ ДЕНЬ', 64, 152);
    return c;
  };
  TX.ticket = function () {
    const c = cv(128, 64), g = X(c);
    paper(g, 128, 64, '#f2d36b');
    g.fillStyle = '#7a1020'; g.fillRect(0, 0, 128, 14); g.fillStyle = '#fff'; g.font = '700 10px ' + UI; g.textAlign = 'center'; g.fillText('КИНО · Asia Park', 64, 10);
    g.fillStyle = '#5a1a10'; g.font = '700 16px ' + HAND; g.fillText('Здесь всё', 64, 34); g.fillText('началось', 64, 52);
    g.setLineDash([3, 3]); g.strokeStyle = '#7a1020'; g.beginPath(); g.moveTo(100, 14); g.lineTo(100, 64); g.stroke(); g.setLineDash([]);
    return c;
  };
  TX.menu = function () {
    const c = cv(128, 160), g = X(c);
    paper(g, 128, 160, '#f7efe0');
    g.strokeStyle = '#a08040'; g.lineWidth = 3; g.strokeRect(6, 6, 116, 148);
    g.fillStyle = '#3a1a10'; g.textAlign = 'center'; g.font = '700 20px ' + UI; g.fillText('МЕНЮ', 64, 36);
    g.font = '14px ' + HAND; g.fillText('Сегодня:', 64, 66);
    g.fillStyle = '#b0122a'; g.font = '700 28px ' + HAND; g.fillText('Аружан', 64, 98);
    g.fillStyle = '#3a1a10'; g.font = '13px ' + HAND; g.fillText('на десерт —', 64, 124); g.fillText('тоже Аружан', 64, 140);
    return c;
  };
  TX.doormat = function () {
    const c = cv(192, 128), g = X(c);
    g.fillStyle = '#7a5a34'; g.fillRect(0, 0, 192, 128); speckle(g, 192, 128, 50, 4);
    g.strokeStyle = '#3a2a18'; g.lineWidth = 6; g.strokeRect(6, 6, 180, 116);
    g.fillStyle = '#2a1a0c'; g.textAlign = 'center'; g.font = '900 30px ' + UI; g.fillText('НЕ', 96, 56); g.fillText('УХОДИ', 96, 92);
    return c;
  };
  TX.keypad = function () {
    const c = cv(64, 96), g = X(c);
    g.fillStyle = '#2b2f36'; g.fillRect(0, 0, 64, 96); g.fillStyle = '#4a505a'; g.fillRect(2, 2, 60, 2);
    g.fillStyle = '#0f2a1c'; g.fillRect(8, 8, 48, 14); g.fillStyle = '#4cff9a'; g.font = '10px monospace'; g.fillText('_ _ _ _', 12, 19);
    g.fillStyle = '#c9ced6'; g.font = '700 9px ' + UI; g.textAlign = 'center';
    const k = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
    k.forEach((t, i) => { const x = 10 + (i % 3) * 16, y = 28 + ((i / 3) | 0) * 16; g.fillStyle = '#5a606a'; g.fillRect(x, y, 13, 13); g.fillStyle = '#e8ecf0'; g.fillText(t, x + 6.5, y + 10); });
    return c;
  };
  TX.windowNight = function () {
    const c = cv(128, 160), g = X(c), r = R(55);
    let gr = g.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, '#050a1f'); gr.addColorStop(0.65, '#1a2a5a'); gr.addColorStop(1, '#2c3d6e'); g.fillStyle = gr; g.fillRect(0, 0, 128, 160);
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.6) + ')'; g.fillRect(r() * 128, r() * 90, 1, 1); }
    gr = g.createRadialGradient(92, 34, 2, 92, 34, 30); gr.addColorStop(0, 'rgba(230,236,255,.9)'); gr.addColorStop(0.35, 'rgba(200,210,255,.35)'); gr.addColorStop(1, 'rgba(200,210,255,0)'); g.fillStyle = gr; g.fillRect(50, 0, 78, 80);
    g.fillStyle = '#eef2ff'; g.beginPath(); g.arc(92, 34, 10, 0, 7); g.fill();
    g.fillStyle = '#070b18';
    for (let i = 0; i < 6; i++) { const x = i * 24 + r() * 10, h = 40 + r() * 30; g.beginPath(); g.moveTo(x, 135); g.lineTo(x + 10, 135 - h); g.lineTo(x + 20, 135); g.fill(); }
    g.fillStyle = '#dfe6f5'; g.fillRect(0, 132, 128, 28);
    for (let i = 0; i < 50; i++) { g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(r() * 128, r() * 132, 0.6 + r() * 1.2, 0, 7); g.fill(); }
    g.fillStyle = '#e8e2d6'; g.fillRect(60, 0, 8, 160); g.fillRect(0, 76, 128, 8);
    g.strokeStyle = '#e8e2d6'; g.lineWidth = 8; g.strokeRect(0, 0, 128, 160);
    gr = g.createRadialGradient(0, 0, 0, 0, 0, 40); gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 40, 40);
    return c;
  };
  TX.curtain = function () {
    const c = cv(64, 128), g = X(c);
    for (let x = 0; x < 64; x++) { const k = Math.sin(x / 64 * Math.PI * 6); g.fillStyle = shade('#6a1428', k * 0.25); g.fillRect(x, 0, 1, 128); }
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(0,0,0,.3)'); gr.addColorStop(0.2, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
    return c;
  };
  TX.showerCurtain = function () {
    const c = cv(64, 128), g = X(c);
    for (let x = 0; x < 64; x++) { const k = Math.sin(x / 64 * Math.PI * 8); g.fillStyle = shade('#cfe4ee', k * 0.12); g.fillRect(x, 0, 1, 128); }
    g.fillStyle = 'rgba(230,80,120,.55)'; for (let y = 10; y < 128; y += 22) for (let x = 6; x < 64; x += 20) { heart(g, x + ((y / 22) % 2) * 10, y, 8); g.fill(); }
    return c;
  };
  TX.photoAtlas = function (imgs) {
    const cap = ['моя', 'моя!!', 'Жаным', '11.09', '15.09', 'навсегда', 'моё солнце', 'Махабатым', 'самая-самая', 'не отдам', 'Любимка', '04.10'];
    const c = cv(512, 640), g = X(c), r = R(99);
    for (let i = 0; i < 12; i++) {
      const x = (i % 4) * 128, y = ((i / 4) | 0) * 160;
      g.fillStyle = '#f6f2ea'; g.fillRect(x + 2, y + 2, 124, 156);
      const im = imgs[i % imgs.length]; if (im) g.drawImage(im, x + 10, y + 10, 108, 108);
      g.fillStyle = '#b0122a'; g.textAlign = 'center'; fit(g, cap[i], 104, 20, HAND); g.fillText(cap[i], x + 64, y + 146);
      if (r() < 0.5) { g.fillStyle = 'rgba(230,30,60,.8)'; heart(g, x + 110, y + 18, 18); g.fill(); }
    }
    return c;
  };
  TX.bigPhoto = function (img) {
    const c = cv(256, 320), g = X(c);
    const gr = g.createLinearGradient(0, 0, 256, 320); gr.addColorStop(0, '#d9b45a'); gr.addColorStop(0.5, '#8a6420'); gr.addColorStop(1, '#e8c870'); g.fillStyle = gr; g.fillRect(0, 0, 256, 320);
    g.fillStyle = '#3a2208'; g.fillRect(20, 20, 216, 280);
    if (img) g.drawImage(img, 24, 24, 208, 272);
    g.strokeStyle = '#f2d78a'; g.lineWidth = 3; g.strokeRect(10, 10, 236, 300);
    for (const [x, y] of [[14, 14], [242, 14], [14, 306], [242, 306]]) { g.fillStyle = '#f2d78a'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); }
    return c;
  };
  TX.note = function () {
    const c = cv(128, 96), g = X(c);
    paper(g, 128, 96, '#fbf5e6');
    g.strokeStyle = 'rgba(80,120,200,.35)'; g.lineWidth = 1; for (let y = 18; y < 96; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
    g.strokeStyle = 'rgba(220,60,80,.5)'; g.beginPath(); g.moveTo(16, 0); g.lineTo(16, 96); g.stroke();
    g.strokeStyle = '#2a2a6a'; g.lineWidth = 1.6; const r = R(3);
    for (let y = 28; y < 80; y += 12) { g.beginPath(); g.moveTo(22, y); for (let x = 22; x < 110; x += 6) g.lineTo(x, y - 2 - r() * 4); g.stroke(); }
    g.fillStyle = '#e8203a'; heart(g, 108, 80, 18); g.fill();
    return c;
  };
  TX.gift = function () {
    const c = cv(64, 64), g = X(c);
    g.fillStyle = '#b8122a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#f2c14e'; g.fillRect(27, 0, 10, 64); g.fillRect(0, 27, 64, 10);
    g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(0, 0, 64, 4); return c;
  };
  TX.heartBox = function () {
    const c = cv(64, 64), g = X(c);
    g.fillStyle = '#d8346a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffd6e2'; heart(g, 32, 34, 34); g.fill(); g.fillStyle = '#d8346a'; heart(g, 32, 34, 20); g.fill();
    g.fillStyle = '#f2c14e'; g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4); return c;
  };
  TX.toolbox = function () {
    const c = cv(64, 64), g = X(c);
    g.fillStyle = '#b0281e'; g.fillRect(0, 0, 64, 64); speckle(g, 64, 64, 18, 6);
    g.fillStyle = '#7a1a12'; g.fillRect(0, 20, 64, 3); g.fillStyle = '#c9ced6'; g.fillRect(28, 26, 8, 6); return c;
  };
  TX.cakeSide = function () {
    const c = cv(128, 64), g = X(c);
    g.fillStyle = '#f7d6e0'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#8a4a2a'; g.fillRect(0, 22, 128, 8); g.fillRect(0, 44, 128, 8);
    g.fillStyle = '#fff'; for (let x = 0; x < 128; x += 16) { g.beginPath(); g.arc(x + 8, 4, 7, 0, Math.PI); g.fill(); }
    return c;
  };
  TX.cakeTop = function () {
    const c = cv(128, 128), g = X(c);
    g.fillStyle = '#fff4f7'; g.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; g.fillStyle = '#d81e3a'; g.beginPath(); g.arc(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46, 7, 0, 7); g.fill(); }
    g.fillStyle = '#c4122f'; heart(g, 64, 66, 40); g.fill();
    return c;
  };
  TX.rugRound = function () {
    const c = cv(256, 256), g = X(c);
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#d47a92'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
    g.strokeStyle = '#f3c6d2'; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.stroke();
    g.fillStyle = '#f3c6d2'; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; heart(g, 128 + Math.cos(a) * 70, 128 + Math.sin(a) * 70, 22); g.fill(); }
    g.fillStyle = '#b8445e'; heart(g, 128, 130, 64); g.fill();
    speckle(g, 256, 256, 20, 9);
    return c;
  };
  TX.rugPersian = function () {
    const c = cv(256, 192), g = X(c);
    g.fillStyle = '#6a1420'; g.fillRect(0, 0, 256, 192);
    g.strokeStyle = '#d9b45a'; g.lineWidth = 6; g.strokeRect(10, 10, 236, 172);
    g.strokeStyle = '#1f3a6a'; g.lineWidth = 10; g.strokeRect(24, 24, 208, 144);
    g.fillStyle = '#1f3a6a'; g.beginPath(); g.moveTo(128, 50); g.lineTo(190, 96); g.lineTo(128, 142); g.lineTo(66, 96); g.closePath(); g.fill();
    g.fillStyle = '#d9b45a'; g.beginPath(); g.moveTo(128, 70); g.lineTo(164, 96); g.lineTo(128, 122); g.lineTo(92, 96); g.closePath(); g.fill();
    g.fillStyle = '#6a1420'; g.beginPath(); g.arc(128, 96, 10, 0, 7); g.fill();
    speckle(g, 256, 192, 22, 12);
    return c;
  };

  /* ---------------- sprites ---------------- */
  TX.glow = function () {
    const c = cv(64, 64), g = X(c), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  };
  TX.flame = function () {
    const c = cv(32, 64), g = X(c);
    const gr = g.createRadialGradient(16, 44, 1, 16, 40, 22); gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.35, '#ffd040'); gr.addColorStop(0.75, 'rgba(255,110,20,.8)'); gr.addColorStop(1, 'rgba(255,60,0,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(16, 2); g.bezierCurveTo(30, 30, 28, 60, 16, 62); g.bezierCurveTo(4, 60, 2, 30, 16, 2); g.fill(); return c;
  };
  TX.fire = function () {
    const c = cv(256, 64), g = X(c), r = R(8);
    for (let f = 0; f < 4; f++) {
      for (let k = 0; k < 7; k++) {
        const x = f * 64 + 10 + r() * 44, h = 24 + r() * 34, w = 8 + r() * 10;
        const gr = g.createLinearGradient(0, 64 - h, 0, 64); gr.addColorStop(0, 'rgba(255,80,0,0)'); gr.addColorStop(0.4, 'rgba(255,150,20,.9)'); gr.addColorStop(1, 'rgba(255,240,180,1)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(x, 64 - h); g.quadraticCurveTo(x + w, 64 - h * 0.4, x + w * 0.6, 64); g.lineTo(x - w * 0.6, 64); g.quadraticCurveTo(x - w, 64 - h * 0.4, x, 64 - h); g.fill();
      }
    }
    return c;
  };
  TX.heartSprite = function () {
    const c = cv(64, 64), g = X(c);
    g.shadowColor = 'rgba(255,40,80,.9)'; g.shadowBlur = 10; g.fillStyle = '#ff2d55'; heart(g, 32, 34, 40); g.fill();
    g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(24, 24, 5, 3, -0.6, 0, 7); g.fill(); return c;
  };
  TX.moonPatch = function () {
    const c = cv(64, 64), g = X(c);
    const gr = g.createRadialGradient(32, 32, 4, 32, 32, 34); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.8)'; g.fillRect(29, 0, 6, 64); g.fillRect(0, 29, 64, 6); return c;
  };
  TX.blob = function () {
    const c = cv(64, 64), g = X(c), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  };
  TX.needles = function () {
    const c = cv(64, 64), g = X(c), r = R(19);
    g.fillStyle = '#1f4a2a'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 260; i++) { g.strokeStyle = r() < 0.5 ? '#2d6a3a' : '#16361e'; g.lineWidth = 1; const x = r() * 64, y = r() * 64; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y + 4 + r() * 5); g.stroke(); }
    return c;
  };
  TX.phoneScreen = function () {
    const c = cv(64, 128), g = X(c);
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#ff8fb1'); gr.addColorStop(1, '#7a2a8a'); g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
    g.fillStyle = '#fff'; g.font = '700 16px ' + UI; g.textAlign = 'center'; g.fillText('23:59', 32, 40);
    g.fillStyle = 'rgba(255,255,255,.85)'; rr(g, 6, 60, 52, 22, 5); g.fill(); g.fillStyle = '#b0122a'; g.font = '8px ' + UI; g.fillText('Мансур:', 32, 69); g.fillText('ты где?', 32, 78);
    return c;
  };


  /* ---------------- version 3: clothes, clock, runner ---------------- */
  TX.jacket = function () {
    const c = cv(256, 256), g = X(c), r = R(61);
    g.fillStyle = '#272022'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.12)'; g.beginPath(); g.ellipse(r() * 256, r() * 256, 2 + r() * 9, 1 + r() * 4, r() * 3, 0, 7); g.fill(); }
    // the open front (u = 0.5): a light tee between two zipper edges
    g.fillStyle = '#e9e4dc'; g.beginPath(); g.moveTo(110, 0); g.lineTo(146, 0); g.lineTo(140, 256); g.lineTo(116, 256); g.fill();
    g.fillStyle = 'rgba(0,0,0,.14)'; for (let y = 10; y < 256; y += 9) g.fillRect(116, y, 24, 1);
    for (const [x0, x1] of [[110, 116], [146, 140]]) {
      g.strokeStyle = '#0d0a0b'; g.lineWidth = 5; g.beginPath(); g.moveTo(x0, 0); g.lineTo(x1, 256); g.stroke();
      g.strokeStyle = '#b8bcc2'; g.lineWidth = 1.5; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(x0, 0); g.lineTo(x1, 256); g.stroke(); g.setLineDash([]);
    }
    // lapels, pockets, seams, hem
    g.fillStyle = '#3a3033'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 18, 0); g.lineTo(128 + s * 52, 6); g.lineTo(128 + s * 40, 96); g.lineTo(128 + s * 14, 110); g.closePath(); g.fill(); }
    g.strokeStyle = '#0d0a0b'; g.lineWidth = 2.5;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 34, 168); g.lineTo(128 + s * 70, 158); g.stroke(); g.beginPath(); g.moveTo(128 + s * 92, 0); g.lineTo(128 + s * 92, 256); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 34, 171); g.lineTo(128 + s * 70, 161); g.stroke(); }
    g.fillStyle = '#171214'; g.fillRect(0, 236, 256, 20); g.fillStyle = 'rgba(255,255,255,.06)'; for (let x = 0; x < 256; x += 5) g.fillRect(x, 236, 2, 20);
    g.fillStyle = '#e9e4dc'; g.fillRect(116, 236, 24, 20);
    speckle(g, 256, 256, 10, 61);
    return c;
  };
  TX.leather = function () {
    const c = cv(64, 64), g = X(c), r = R(62);
    g.fillStyle = '#272022'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 90; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.14)'; g.beginPath(); g.ellipse(r() * 64, r() * 64, 2 + r() * 7, 1 + r() * 3, r() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(32, 0); g.lineTo(32, 64); g.stroke();
    speckle(g, 64, 64, 10, 62);
    return c;
  };
  TX.denim = function () {
    const c = cv(64, 128), g = X(c);
    g.fillStyle = '#2f4d7e'; g.fillRect(0, 0, 64, 128);
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 0.6; for (let i = -128; i < 64; i += 3) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke(); }
    const gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(0,0,0,.3)'); gr.addColorStop(0.5, 'rgba(160,190,235,.16)'); gr.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
    g.strokeStyle = 'rgba(214,168,90,.55)'; g.lineWidth = 1; g.setLineDash([3, 2]); g.beginPath(); g.moveTo(3, 0); g.lineTo(3, 128); g.stroke(); g.setLineDash([]);
    speckle(g, 64, 128, 16, 63);
    return c;
  };
  TX.clockFace = function () {
    const c = cv(128, 128), g = X(c);
    g.fillStyle = '#efe6cf'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#3a2a18'; g.lineWidth = 4; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke();
    g.fillStyle = '#3a2a18'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 13px ' + UI;
    ['XII', 'III', 'VI', 'IX'].forEach((t, i) => g.fillText(t, 64 + Math.sin(i * Math.PI / 2) * 42, 64 - Math.cos(i * Math.PI / 2) * 42));
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.arc(64 + Math.sin(a) * 51, 64 - Math.cos(a) * 51, i % 3 ? 1.6 : 0, 0, 7); g.fill(); }
    g.lineCap = 'round'; g.lineWidth = 4; g.beginPath(); g.moveTo(64, 64); g.lineTo(62, 34); g.stroke();      // almost midnight
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(64, 64); g.lineTo(60, 18); g.stroke();
    g.fillStyle = '#b0122a'; g.beginPath(); g.arc(64, 64, 4, 0, 7); g.fill();
    speckle(g, 128, 128, 10, 64);
    return c;
  };
  TX.runner = function () {
    const c = cv(128, 64), g = X(c);
    g.fillStyle = '#5a1420'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#c9a54a'; g.fillRect(0, 4, 128, 3); g.fillRect(0, 57, 128, 3);
    g.fillStyle = '#1f3a6a'; g.fillRect(0, 9, 128, 5); g.fillRect(0, 50, 128, 5);
    g.fillStyle = '#c9a54a'; for (const x of [32, 96]) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x + 18, 32); g.lineTo(x, 44); g.lineTo(x - 18, 32); g.closePath(); g.fill(); }
    g.fillStyle = '#5a1420'; for (const x of [32, 96]) { g.beginPath(); g.moveTo(x, 26); g.lineTo(x + 9, 32); g.lineTo(x, 38); g.lineTo(x - 9, 32); g.closePath(); g.fill(); }
    g.fillStyle = '#1f3a6a'; for (const x of [0, 64, 128]) { g.beginPath(); g.arc(x, 32, 5, 0, 7); g.fill(); }
    speckle(g, 128, 64, 22, 65);
    return c;
  };
})();
