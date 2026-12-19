/* Слишком влюблён — game flow: boot, logo, title, cutscenes, nights, quests, endings, saves. */
(function () {
  'use strict';
  const SLV = window.SLV, A = SLV.Audio, UI = SLV.UI, clamp = SLV.clamp;
  const $ = id => document.getElementById(id);
  const Q = location.search, DEBUG = /debug/.test(Q), NOLOOP = /noloop/.test(Q), QFORCE = (/[?&]q=(\w+)/.exec(Q) || [])[1];
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage off */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* storage off */ } }
  };
  function loadSettings() {
    const s = Object.assign({ sens: 1, bright: 1, vol: 0.85, qual: 'auto', voice: true }, store.get('slv_settings', {}));
    if (s.sv !== 3) { s.sv = 3; s.qual = 'auto'; s.sens = 1; s.vol = Math.max(s.vol, 0.85); }      // saved by the older version
    if (['auto', 'high', 'mid', 'low'].indexOf(s.qual) < 0) s.qual = 'auto';
    return s;
  }
  const G = SLV.G = {
    mode: 'boot', t: 0, prog: null, haveCake: false, cakeOut: null, light: false, chasing: false, munchT: 0, msgT: 70, busy: null,
    settings: loadSettings(), endings: store.get('slv_end', {}), sig: {}, shot: null, bellSide: [],
    near: null, target: null, marks: [], tasksOpen: false, voxPri: -1
  };
  let world, view, player, mansur, input, assets;

  const MSG = {
    phone: 'Жанымка, ты куда ушла? Я накрыл на стол. Не хватает только главного блюда.',
    lock1: 'Ты что, уходишь?! Без десерта?',
    lock2: 'Я слышу, как ты возишься с дверью… Иду обнимать!',
    night: ['', '', 'Прости, я не удержался. Давай ещё раз? Я буду нежнее. Наверное.', 'Ты такая вкусная… то есть красивая. Красивая!', 'Любовь окрыляет. И ускоряет.', 'Последняя ночь, Махабатым. Потом ты моя навсегда.'],
    random: ['Твоя фотка на стене улыбается мне. А ты?', 'Я посчитал: ты весишь как 300 пирожков. Идеально.', 'Кстати, кто лучший футболист? Подсказка: он сейчас ищет тебя.',
      'Если найду — съем. Если не найду — всё равно найду.', 'Я не злой. Я просто голодный от любви.', 'Не читай мой дневник. Там личное. И рецепт.', 'Что-то со мной не так с того ужина… Но мне нравится!']
  };
  const HIDE_LABEL = { wardrobe: 'в шкаф', bed: 'под кровать', curtain: 'за шторку' };
  const DOORS0 = { d_bed: false, d_bath: true, d_shrine: false, d_study: true, d_bedbath: false, d_shrstudy: true, d_kitchen: true, d_living: false, d_storage: false };
  const SHOTS = {
    title: { cam: [22.0, 1.5, 6.7, 0, 0.03], sway: 0.25, m: { x: 22.0, z: 3.1, ang: -Math.PI / 2, state: 'idle', peek: true } },
    good: { cam: [36.2, 1.55, 19.2, Math.PI - 0.12, 0.0], sway: 0.1, m: { x: 37.0, z: 22.3, ang: -Math.PI / 2, state: 'idle', lookAt: true }, door: true },
    'true': { cam: [16.5, 1.5, 19.7, Math.PI - 0.4, 0.04], sway: 0.1, m: { x: 16.0, z: 22.35, ang: -Math.PI / 2, state: 'idle', pose: 'calm', utensils: false, lookAt: true } },
    perfect: { cam: [16.5, 1.5, 19.9, Math.PI - 0.4, 0.04], sway: 0.1, m: { x: 16.0, z: 22.35, ang: -Math.PI / 2, state: 'idle', pose: 'gift', utensils: false, lookAt: true } },
    bad: { cam: [16.3, 1.55, 20.9, Math.PI - 0.42, 0.08], sway: 0.05, m: { x: 16.0, z: 22.35, ang: -Math.PI / 2, state: 'caught', lookAt: true }, red: true }
  };

  /* ---------------- boot ---------------- */
  // never wait on a frame forever: a hidden or throttled page gets no animation frames
  const nextFrame = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 120); });
  function progress(p, txt) { $('loadBar').style.width = p + '%'; if (txt) $('loadTxt').textContent = txt; }
  function loadImg(src) { return new Promise(res => { const im = new Image(); let done = false; const fin = v => { if (!done) { done = true; res(v); } }; im.onload = () => fin(im); im.onerror = () => fin(null); setTimeout(() => fin(null), 12000); im.src = src; }); }
  const SRC = window.SLV_ASSETS || {};
  const src = name => SRC[name] || ('img/' + name);

  let booted = false;
  async function boot(data) {
    if (booted) return; booted = true;
    try {
      if (!window.THREE) throw new Error('не загрузился 3D-движок, проверь интернет');
      progress(8, 'Загрузка… зажигаем свечи');
      A.loadVoice(SLV.VOICE, f => SRC[f] || f);
      if (document.fonts && document.fonts.load) {
        await Promise.race([Promise.all(['700 20px Caveat', '500 20px Rubik', '900 20px Rubik', '40px "Rubik Wet Paint"', '700 20px Cinzel'].map(f => document.fonts.load(f).catch(() => null))), new Promise(r => setTimeout(r, 2500))]);
      }
      progress(22, 'Загрузка… развешиваем фотографии');
      const names = ['mansur_head.png', 'mansur_face.png', 'big.jpg'].concat(Array.from({ length: 12 }, (_, i) => 'ph' + String(i + 1).padStart(2, '0') + '.jpg'));
      let done = 0;
      const imgs = await Promise.all(names.map(n => loadImg(src(n)).then(im => { progress(22 + (++done / names.length) * 28); return im; })));
      if (!imgs[1]) throw new Error('не загрузилась картинка лица');
      assets = { mansurHead: imgs[0], face: imgs[1], big: imgs[2], photos: imgs.slice(3).filter(Boolean) };
      await nextFrame();
      progress(55, 'Загрузка… строим дом');
      world = new SLV.World(SLV.buildLayout());
      await nextFrame();
      view = new SLV.View($('gl'), world, assets);
      progress(80, 'Загрузка… Мансур точит вилку');
      await nextFrame();
      player = new SLV.Player(world);
      mansur = new SLV.Mansur(world, 'easy');
      input = new SLV.Input($('touch'), $('joy'));
      A.occl = (x, z) => !world.los(player.x, player.z, x, z);
      applySettings(); resize();
      view.setCamera(SLV.START.x, 1.6, SLV.START.z, SLV.START.yaw, 0);
      try { view.renderer.compile(view.scene, view.camera); } catch (e) { /* compile lazily */ }
      try { view.warm(); } catch (e) { /* textures upload on first use */ }
      view.frame(0, 0.016, mView(), null);
      UI.init(assets); bindUI();
      progress(100, 'Готово');
      await nextFrame();
      if (DEBUG) debugApi();
      if (!NOLOOP) requestAnimationFrame(loop);
      if (data && data.mode === 'play' && data.prog) { $('loading').style.display = 'none'; restoreHot(data); }
      else if (DEBUG) { $('loading').style.display = 'none'; showTitle(); }
      else { G.mode = 'tap'; $('loading').classList.add('ready'); $('loadGo').onclick = () => { gesture(); $('loading').style.display = 'none'; splash(); }; }
    } catch (e) {
      progress(100, 'Не получилось запустить игру: ' + (e && e.message ? e.message : e));
      console.error(e);
    }
  }
  function splash() {
    G.mode = 'splash'; UI.only('splash'); A.logo();
    setTimeout(() => { if (G.mode === 'splash') showTitle(); }, 3500);
    $('splash').onclick = () => { if (G.mode === 'splash') showTitle(); };
  }

  /* ---------------- picture quality ---------------- */
  // "auto" starts sharp and steps down while the phone cannot keep up
  const QL = [{ pr: 2, sh: true }, { pr: 1.6, sh: true }, { pr: 1.6, sh: false }, { pr: 1.3, sh: false }];
  const gov = { lvl: clamp((store.get('slv_ql', 0) | 0) - 1, 0, QL.length - 1), acc: 0, n: 0, bad: 0, warm: 3 };
  function quality() {
    const d = window.devicePixelRatio || 1, q = QFORCE || G.settings.qual;
    if (q === 'high') return { pr: Math.min(d, 2), sh: true };
    if (q === 'mid') return { pr: Math.min(d, 1.3), sh: true };
    if (q === 'low') return { pr: Math.min(d, 0.9), sh: false };
    const L = QL[gov.lvl]; return { pr: Math.min(d, L.pr), sh: L.sh };
  }
  function govern(real) {
    if (QFORCE || G.settings.qual !== 'auto' || document.hidden) return;
    if (gov.warm > 0) { gov.warm -= real; gov.acc = gov.n = 0; return; }
    if (real > 0.3) return;                                    // a hitch, not the steady rate
    gov.acc += real; gov.n++;
    if (gov.acc < 1.2) return;
    const avg = gov.acc / gov.n; gov.acc = gov.n = 0;
    if (avg <= 0.027) { gov.bad = 0; return; }
    // plainly too slow: act at once; borderline: only if it stays that way
    if (avg < 0.042 && ++gov.bad < 2) return;
    gov.bad = 0;
    const d = window.devicePixelRatio || 1, same = (a, b) => Math.min(d, QL[a].pr) === Math.min(d, QL[b].pr) && QL[a].sh === QL[b].sh;
    let l = gov.lvl, steps = avg > 0.07 ? 2 : 1;
    while (steps > 0 && l < QL.length - 1) { l++; if (!same(l, gov.lvl) && (steps === 1 || !same(l, l - 1) || l === QL.length - 1)) steps--; }
    while (l < QL.length - 1 && same(l, gov.lvl)) l++;
    if (same(l, gov.lvl)) return;
    gov.lvl = l; gov.warm = 1.5; store.set('slv_ql', l); resize();
  }

  /* ---------------- settings ---------------- */
  function applySettings() {
    const s = G.settings;
    if (input) input.sens = s.sens;
    if (view) view.setBrightness(s.bright);
    A.setVolume(s.vol); A.voice = s.voice;
    $('sSens').value = s.sens; $('sBright').value = s.bright; $('sVol').value = s.vol; $('sQual').value = s.qual; $('sVoice').checked = s.voice;
    store.set('slv_settings', s);
  }
  // On a phone held upright the whole game is drawn turned on its side, so it is always played in landscape.
  const TOUCH = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
  function resize() {
    const iw = innerWidth, ih = innerHeight, rot = TOUCH && ih > iw * 1.05, W = rot ? ih : iw, H = rot ? iw : ih;
    const st = $('stage'), root = document.documentElement;
    st.style.width = W + 'px'; st.style.height = H + 'px'; st.style.transform = rot ? 'translateX(' + iw + 'px) rotate(90deg)' : 'none';
    root.style.setProperty('--vw', W / 100 + 'px'); root.style.setProperty('--vh', H / 100 + 'px');
    root.classList.toggle('rot', rot); root.classList.toggle('portrait', H > W); root.classList.toggle('short', H <= 480); root.classList.toggle('tiny', H <= 430);
    SLV.stage = { rot, W, H, iw };
    if (view) { const q = quality(); view.setShadows(q.sh); view.resize(W, H, q.pr); }
  }
  resize();

  /* ---------------- menus ---------------- */
  function bindUI() {
    $('bPlay').onclick = () => { gesture(); UI.screen('diff', true); };
    $('bCont').onclick = () => { gesture(); const p = store.get('slv_save', null); if (p) { G.prog = fixProg(p); A.title(false); UI.screen('title', false); tryFullscreen(); startNight(G.prog.night); } };
    $('bHow').onclick = () => UI.screen('how', true);
    $('bSet').onclick = () => openSettings();
    $('dEasy').onclick = () => newGame('easy');
    $('dHard').onclick = () => newGame('hard');
    $('pResume').onclick = () => resume();
    $('pSet').onclick = () => openSettings();
    $('pHow').onclick = () => UI.screen('how', true);
    $('pDiary').onclick = () => UI.pages(G.prog, () => {});
    $('pMenu').onclick = () => { save(); UI.screen('pause', false); showTitle(); };
    $('pauseBtn').onclick = () => pause();
    $('eAgain').onclick = () => { gesture(); UI.screen('ending', false); showTitle(); UI.screen('diff', true); };
    $('eMenu').onclick = () => showTitle();
    $('rotOk').onclick = () => { $('rotate').classList.remove('on'); };
    $('cineSkip').onclick = e => { e.stopPropagation(); endCine(); };
    $('cine').onclick = () => { if (G.mode === 'cine' && G.cine.t > 0.6) nextShot(); };
    const S = G.settings;
    $('sSens').oninput = e => { S.sens = +e.target.value; applySettings(); };
    $('sBright').oninput = e => { S.bright = +e.target.value; applySettings(); };
    $('sVol').oninput = e => { S.vol = +e.target.value; applySettings(); };
    $('sQual').onchange = e => { S.qual = e.target.value; if (S.qual === 'auto') { gov.lvl = 0; gov.warm = 2; gov.bad = 0; store.set('slv_ql', 0); } applySettings(); resize(); };
    $('sVoice').onchange = e => { S.voice = e.target.checked; applySettings(); if (!S.voice) A.hush(); };
    const btn = (id, key) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); gesture(); input.press(key); });
    btn('bAct', 'act'); btn('bCrouch', 'crouch'); btn('bTorch', 'torch'); btn('bCake', 'cake'); btn('bRun', 'run'); btn('prompt', 'act');
    $('goal').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); G.tasksOpen = !G.tasksOpen; if (G.prog) refreshHud(true); });
    addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.mode === 'play') pause(); A.suspend(true); } else if (G.mode !== 'pause') A.suspend(false); });
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement && G.mode !== 'play') { input.unlock(); return; }
      if (!document.pointerLockElement && G.mode === 'play' && input && !input.touchMode && G.hadLock) pause();
      if (document.pointerLockElement) G.hadLock = true;
    });
    const first = () => { if (G.mode === 'pause' || G.mode === 'tap' || G.mode === 'boot') return; gesture(); if (G.mode === 'title') A.title(true); };
    document.addEventListener('pointerdown', first, true); document.addEventListener('keydown', first, true);
    // phones only let sound start from the end of a touch
    const wake = () => { if (G.mode !== 'boot' && G.mode !== 'tap' && G.mode !== 'pause') A.init(); };
    document.addEventListener('touchend', wake, true); document.addEventListener('click', wake, true);
    document.addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('.btn, .diffs button, .pages button, #pauseBtn'); if (b) A.ui(); }, true);
    UI.onClose = id => { if (id === 'settings' && G.mode === 'title') A.title(true); };
  }
  function gesture() { A.init(); }
  function openSettings() { UI.screen('settings', true); }
  function resetFx() {
    $('black').style.opacity = '0'; $('fade').style.opacity = '0'; $('am').classList.remove('on'); UI.vignette(0); UI.hideOv(''); UI.cine('', false);
    view.camera.zoom = 1; view.camera.updateProjectionMatrix(); view.setScare(0);
  }
  function showTitle() {
    G.mode = 'title'; UI.hud(false); input.enabled = false; input.frozen = false; input.release(); input.unlock(); $('rotate').classList.remove('on');
    G.busy = null; G.near = null; G.target = null; G.marks = []; resetFx();
    A.suspend(false); A.stopAll(); A.hush(); A.title(true); UI.clearMsgs();
    const p = store.get('slv_save', null), c = $('bCont');
    c.hidden = !p; if (p) c.textContent = 'Продолжить · ночь ' + p.night;
    UI.endBadges(G.endings);
    world.doors.forEach(d => { d.open = false; d.anim = 0; });
    view.setTorch(false); view.setNight(1); view.hideCake(); view.setItem('teaCup', false);
    G.shot = SHOTS.title; G.shotT = 0;
    UI.only('title');
  }

  /* ---------------- progress & saves ---------------- */
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function placeItems() {
    const place = { c_night2: 'p1' };
    const spots = shuffle(SLV.CONTAINERS.map(c => c.id).filter(id => id !== 'c_night2'));
    ['p2', 'p3', 'p4', 'p5', 'p6', 'tea', 'lemon', 'honey'].forEach((it, i) => { place[spots[i]] = it; });
    return place;
  }
  function newProg(diff) {
    return {
      v: 2, diff, night: 1, phone: false, key: false, cutters: false, padlock: false, chain: false, code: false, digits: {}, answers: {}, wrong: 0, hints: {}, cakeNight: 0,
      doors: Object.assign({}, DOORS0), place: placeItems(), searched: {}, pages: {}, ingr: {}, recipe: false, teaReady: false, caught: 0
    };
  }
  function fixProg(p) {
    const n = newProg(p.diff === 'hard' ? 'hard' : 'easy');
    return Object.assign(n, p, { v: 2, digits: p.digits || {}, answers: p.answers || {}, hints: p.hints || {}, doors: Object.assign({}, DOORS0, p.doors || {}), place: p.place || n.place, searched: p.searched || {}, pages: p.pages || {}, ingr: p.ingr || {} });
  }
  function save() { if (G.prog && G.mode !== 'ending') store.set('slv_save', G.prog); }
  function newGame(diff) {
    gesture(); UI.screen('diff', false); UI.screen('title', false); A.title(false);
    G.prog = newProg(diff); store.set('slv_save', G.prog);
    tryFullscreen();
    startCine();
  }
  function tryFullscreen() {
    if (!input.touchMode) return;
    try {
      const d = document.documentElement, r = d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : null;
      if (r && r.then) r.then(() => { try { const o = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (o && o.catch) o.catch(() => {}); } catch (e) { /* no lock */ } }).catch(() => {});
    } catch (e) { /* fullscreen refused */ }
  }

  /* ---------------- the opening cutscene ---------------- */
  function startCine() {
    G.mode = 'cine'; G.cine = { i: -1, t: 0 }; UI.hud(false); A.drone(true);
    world.doors.forEach(d => { d.open = false; d.anim = 0; });
    nextShot();
  }
  function nextShot() {
    const c = G.cine; c.i++; c.t = 0;
    const s = SLV.TEXT.cine[c.i];
    if (!s) { endCine(); return; }
    G.shot = s.cam ? { cam: s.cam, drift: s.drift, m: s.m, red: s.red } : null; G.shotT = 0;
    $('black').style.opacity = s.cam ? '0' : '1';
    UI.cine(s.t, true); UI.vignette(s.red ? 0.6 : 0);
    if (s.red) { A.jumpscare(); UI.flash(); } else if (c.i > 0) A.paper();
  }
  function endCine() {
    if (G.mode !== 'cine') return;
    UI.cine('', false); UI.vignette(0); G.shot = null;
    startNight(1);
    setTimeout(() => { $('black').style.opacity = '0'; }, 300);
  }

  /* ---------------- nights ---------------- */
  function applyWorld(restore) {
    const p = G.prog;
    world.doors.forEach(d => { if (d.front) { d.open = false; d.anim = 0; return; } d.open = !!p.doors[d.id]; d.anim = d.open ? 1 : 0; });
    if (!restore) { const b = world.doorById.d_bed; b.open = false; b.anim = 0; p.doors.d_bed = false; }
    ['phone', 'key', 'cutters', 'padlock', 'chain', 'code'].forEach(k => view.setItem(k, !!p[k]));
    SLV.NOTES.forEach(n => view.setItem(n.id, !!p.digits[n.id]));
    view.setItem('teaCup', false); view.setItem('kettle', canBrew());
    view.hideCake(); G.cakeOut = null; view.setNight(p.night);
  }
  function canBrew() { const p = G.prog; return !!(p && p.recipe && !p.teaReady && p.ingr.tea && p.ingr.lemon && p.ingr.honey); }
  function startNight(n, restore) {
    const p = G.prog; p.night = n;
    G.shot = null; G.busy = null; G.near = null; G.target = null; input.frozen = false; resetFx();
    applyWorld(!!restore);
    G.haveCake = restore ? !!restore.cake : false;
    player.reset(SLV.START.x, SLV.START.z, SLV.START.yaw);
    if (restore && restore.pos) { player.x = restore.pos[0]; player.z = restore.pos[1]; player.yaw = restore.pos[2]; player.pitch = restore.pos[3] || 0; }
    if (restore && restore.hid && SLV.HIDES[restore.hid]) player.hide(restore.hid);
    G.light = p.phone; view.setTorch(G.light);
    mansur.setDiff(p.diff); mansur.night = n; mansur.wrong = p.wrong;
    mansur.reset(SLV.MANSUR_START.x, SLV.MANSUR_START.z, n === 1 && !p.phone ? 9999 : 7);
    if (restore && restore.m) { mansur.x = restore.m[0]; mansur.z = restore.m[1]; mansur.state = 'patrol'; mansur.t = 0; }
    G.graceT = 0; G.chasing = false; G.munchT = 0; G.msgT = 60 + Math.random() * 40; G.sig = {}; G.escFade = G.escDone = false; G.mExtra = null; G.voxPri = -1;
    G.bellSide = SLV.BELLS.map(b => Math.sign((b.orient === 'v' ? player.x : player.z) - b.line) || 1);
    A.chase(false); A.heartbeat(0); A.hush();
    UI.setNight(n, SLV.NIGHTS); UI.clearMsgs();
    save();
    if (restore) { enterPlay(); pause(); return; }
    const txt = n === 1 ? 'Выберись из дома — или пойми, что с ним случилось. Сначала найди телефон: он на тумбочке у кровати.' : SLV.TEXT.nights[n];
    G.mode = 'card'; UI.hud(false);
    UI.card('Ночь ' + n, txt, input.touchMode ? 'Коснись, чтобы начать' : 'Нажми, чтобы начать', () => enterPlay(), DEBUG ? 1 : 0);
  }
  function enterPlay() {
    G.mode = 'play'; UI.only(null); UI.hud(true, input.touchMode); input.enabled = true; input.clearPressed(); input.lock();
    A.init(); A.drone(true); A.ambient(true); A.listener(player.x, player.z, player.yaw);
    gov.warm = Math.max(gov.warm, 2.5);
    const p = G.prog;
    if (p.night === 1 && !p.phone) UI.hint(SLV.TEXT.hints.start);
    if (p.night > 1 && p.phone) setTimeout(() => { if (G.mode === 'play') UI.toast(MSG.night[p.night]); }, 2500);
    if (p.night >= 2) once('bells');
    if (!input.touchMode && !G.hadLock && !input.lockFailed) UI.hint('Кликни по экрану, чтобы смотреть мышью');
    refreshHud(true);
  }
  function pause() {
    if (G.mode !== 'play') return;
    G.mode = 'pause'; input.enabled = false; input.release(); input.unlock(); A.suspend(true); A.hush();
    const p = G.prog;
    $('pauseInfo').textContent = 'Ночь ' + p.night + ' из ' + SLV.NIGHTS + ' · ' + SLV.DIFF[p.diff].name + ' Мансур';
    $('pDiary').textContent = 'Дневник (' + SLV.DIARY.filter(d => p.pages[d.id]).length + ' из 6)';
    UI.screen('pause', true);
  }
  function resume() {
    gesture(); A.suspend(false); ['pause', 'settings', 'how', 'modal'].forEach(s => UI.screen(s, false));
    G.mode = 'play'; input.enabled = true; input.clearPressed(); input.lock(); gov.warm = Math.max(gov.warm, 1.5); refreshHud(true);
  }
  function restoreHot(d) { G.prog = fixProg(d.prog); startNight(G.prog.night, { pos: d.pos, m: d.m, hid: d.hid, cake: d.cake }); }

  /* ---------------- loop ---------------- */
  let last = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const real = last ? (now - last) / 1000 : 0.016; last = now;
    // a slow frame is played as several short steps, so the game keeps its real speed
    const dt = clamp(real, 0.001, 0.1), n = Math.max(1, Math.ceil(dt / 0.034));
    for (let i = 0; i < n; i++) step(dt / n);
    if (G.mode !== 'boot' && G.mode !== 'tap' && G.mode !== 'splash' && G.mode !== 'card') {
      render(dt);
      if (G.mode === 'play' || G.mode === 'title' || G.mode === 'cine') govern(real);
    }
  }
  function step(dt) {
    G.t += dt; G.shotT = (G.shotT || 0) + dt;
    UI.tick(dt);
    if (G.mode === 'play') playStep(dt);
    else if (G.mode === 'escape') escapeStep(dt);
    else if (G.mode === 'caught') caughtStep(dt);
    else if (G.mode === 'cure') cureStep(dt);
    else if (G.mode === 'cine') { G.cine.t += dt; const s = SLV.TEXT.cine[G.cine.i]; if (s && G.cine.t > s.dur) nextShot(); }
    for (const d of world.doors) { const tgt = d.open ? 1 : 0, sp = d.front ? 1.1 : 2.6; if (d.anim !== tgt) d.anim = tgt > d.anim ? Math.min(tgt, d.anim + dt * sp) : Math.max(tgt, d.anim - dt * sp); }
  }
  function mView(extra) {
    return Object.assign({ x: mansur.x, z: mansur.z, ang: mansur.ang, state: mansur.state, moving: mansur.moving, speed: mansur.speed, sees: mansur.sees, visible: true }, extra || {});
  }
  function render(dt) {
    const S = G.shot;
    if (S) {
      const t = G.shotT, c = S.cam, d = S.drift || [0, 0, 0], sw = S.sway || 0;
      view.setCamera(c[0] + d[0] * t + Math.sin(t * 0.3) * sw * 0.2, c[1] + d[1] * t + Math.sin(t * 0.5) * sw * 0.05, c[2] + d[2] * t, c[3] + Math.sin(t * 0.22) * sw * 0.1, c[4], 0);
      const m = S.m ? Object.assign({ moving: false, speed: 0, visible: true }, S.m) : { visible: false, x: 0, z: 0, ang: 0 };
      if (S.m && S.m.peek) m.lookAt = Math.sin(t * 0.45 - 1) > 0.55;
      if (G.marks.length) { G.marks = []; UI.marks(null); }
      view.frame(G.t, dt, m, { on: false });
      return;
    }
    const c = player.camera();
    let yaw = c[3], pitch = c[4], x = c[0], y = c[1], z = c[2];
    if (G.mode === 'caught') { const k = Math.max(0, 1 - G.cT / 1.4) * 0.05; yaw += (Math.random() - 0.5) * k; pitch += (Math.random() - 0.5) * k; }
    view.setCamera(x, y, z, yaw, pitch, c[5]);
    placeMarks();
    const d = Math.hypot(mansur.x - player.x, mansur.z - player.z);
    view.frame(G.t, dt, mView(G.mExtra), {
      on: G.mode === 'play' || G.mode === 'modal' || G.mode === 'pause', phone: G.prog && G.prog.phone, hidden: !!player.hidden, light: G.light, bob: player.bob, moving: player.moving,
      pitchLag: clamp(-player.pitch, -0.5, 0.8), danger: clamp(1 - d / 12, 0, 1), cake: G.haveCake, tea: G.prog && G.prog.teaReady, touch: input.touchMode
    });
  }
  // the dots over everything she can use from where she stands
  function placeMarks() {
    if (G.mode !== 'play' || G.busy || player.hidden || !G.near) { if (G.marks.length) { G.marks = []; UI.marks(null); } return; }
    view.syncCam();
    const out = [], W = view.vw, H = view.vh;
    for (const c of G.near) {
      const q = view.project(c.mx !== undefined ? c.mx : c.x, c.my !== undefined ? c.my : c.y, c.mz !== undefined ? c.mz : c.z);
      if (q[2] < 0.12 || q[0] < 12 || q[0] > W - 12 || q[1] < 12 || q[1] > H - 12) continue;
      out.push({ x: q[0], y: q[1], depth: q[2], pr: clamp(view.focal * (c.size || 0.4) / q[2], 40, 150), c, hot: c === G.target, dim: !!c.dim && c !== G.target });
    }
    out.sort((a, b) => (b.hot - a.hot) || (a.depth - b.depth));
    if (out.length > 7) out.length = 7;
    G.marks = out; UI.marks(out);
  }

  function playStep(dt) {
    const p = G.prog;
    if (input.take('escape') || input.take('keyp')) { pause(); return; }
    const busy = G.busy; input.frozen = !!busy;
    const kCrouch = input.take('keyc') || input.take('controlleft') || input.take('crouch'), kTorch = input.take('keyf') || input.take('torch');
    const kCake = input.take('keyq') || input.take('cake'), kRun = input.take('run'), act = input.take('keye') || input.take('enter') || input.take('act');
    if (!busy) {
      if (kCrouch && !player.hidden) { player.crouch = !player.crouch; A.click(); }
      if (kTorch) toggleTorch();
      if (kCake) throwCake();
      if (kRun && !player.hidden) { input.runOn = !input.runOn && !player.exhausted && !player.crouch; A.click(); if (input.runOn) once('runBtn'); else if (player.crouch) UI.sub('', 'Сидя не побегаешь — сначала встань.', 2.2); }
    }
    // Aruzhan
    const surf = SLV.SURFACE[world.roomAt(player.x, player.z)] || 'wood';
    for (const e of player.update(dt, input)) {
      if (e.type === 'step') { A.step(e.kind, surf); if (e.noise) noise(player.x, player.z, e.noise); }
      if (e.type === 'squeak') { A.squeak(); noise(player.x, player.z, e.noise, 'loud'); once('squeak'); }
      if (e.type === 'tired') { input.runOn = false; UI.sub('', 'Выдохлась… Нужно отдышаться.', 2.6); }
    }
    if (player.exhausted || player.crouch) input.runOn = false;
    A.listener(player.x, player.z, player.yaw);
    bells();
    if (busy) {
      input.taps.length = 0;
      busy.t += dt; busy.snd -= dt; if (busy.snd <= 0) { busy.snd = busy.every; busy.sound(); }
      UI.prompt(null); UI.busy(clamp(busy.t / busy.dur, 0, 1), busy.label);
      if (busy.t >= busy.dur) { G.busy = null; input.frozen = false; UI.busy(null); busy.done(); }
    } else {
      const near = G.near = player.hidden ? null : inReach(candidates());
      const tgt = G.target = player.hidden ? EXIT : crossTarget(near);
      UI.prompt(tgt ? tgt.label : null);
      let tap, used = false;
      while ((tap = input.takeTap())) if (!used && G.mode === 'play' && !G.busy) used = tapAt(tap[0], tap[1]);
      if (!used && act && tgt && G.mode === 'play' && !G.busy) tgt.act();
    }
    if (G.mode !== 'play') return;
    // Mansur
    if (p.night === 1 && !p.phone && mansur.state === 'grace') { G.graceT += dt; if (G.graceT > SLV.DIFF[p.diff].grace1) mansur.t = 0; }
    const P = { x: player.x, z: player.z, hidden: !!player.hidden, hideId: player.hidden, crouch: player.crouch, running: player.running, light: G.light && !player.hidden };
    for (const e of mansur.update(dt, P)) mansurEvent(e);
    if (G.mode !== 'play') return;
    if (p.phone && (G.msgT -= dt) <= 0) { G.msgT = 75 + Math.random() * 50; UI.toast(SLV.pick(MSG.random)); }
    if (G.munchT > 0) { G.munchT -= dt; if (mansur.state === 'eat' && G.munchT <= 0) { G.munchT = 1.1; A.munch(mansur.x, mansur.z, !world.los(player.x, player.z, mansur.x, mansur.z)); } }
    if (p.phone && !p.hints.hide) for (const id in SLV.HIDES) { const h = SLV.HIDES[id]; if (Math.hypot(h.use[0] - player.x, h.use[1] - player.z) < 2.5) { once('hide'); break; } }
    refreshHud(false);
  }
  function bells() {
    const p = G.prog;
    SLV.BELLS.forEach((b, i) => {
      const along = b.orient === 'v' ? player.z : player.x, across = b.orient === 'v' ? player.x : player.z;
      const side = Math.sign(across - b.line) || G.bellSide[i];
      if (side !== G.bellSide[i]) {
        G.bellSide[i] = side;
        if (p.night >= b.night && !player.hidden && !player.crouch && along > b.s0 && along < b.s1) { A.bells(); noise(player.x, player.z, 12, 'loud'); if (mansur.state !== 'grace') say('bells'); }
      }
    });
  }
  function once(key) { const p = G.prog; if (p.hints[key]) return; p.hints[key] = 1; UI.hint(SLV.TEXT.hints[key]); }
  function noise(x, z, r, kind) { if (r > 0) mansur.hear(x, z, r, kind); }
  function alertMansur(x, z) {
    const st = mansur.state;
    if (st === 'chase' || st === 'eat' || st === 'gotoCake' || st === 'caught' || st === 'summon') return;
    if (st === 'grace') mansur.state = 'patrol';
    mansur.investigate(x, z, true);
  }
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* no vibration */ } }

  /* ---------------- Mansur's voice ---------------- */
  const LINES_X = { empty: ['Хм… пусто.'], melody: ['Это наша мелодия?! Я иду!'], cure: ['Жаным?.. А почему я с вилкой? И что это за слюнявчик?!'] };
  const VOX_PRI = { patrol: 0, hear: 1, lost: 1, bells: 1, door: 1, empty: 1, night: 2, cake: 2, chase: 2, melody: 2, tea: 3, cure: 3, found: 3, wrongq: 3, caught: 4 };
  const lastLine = {};
  // a recorded line, heard from where he stands (or right at her ear), with a subtitle
  function say(cat, o) {
    o = o || {};
    const lines = SLV.TEXT.lines[cat] || LINES_X[cat]; if (!lines) return;
    const d = Math.hypot(mansur.x - player.x, mansur.z - player.z), pri = VOX_PRI[cat] || 0;
    if (!o.force && d > 20) return;
    if (!A.speaking()) G.voxPri = -1;
    if (pri <= G.voxPri && !o.force) return;                  // he does not talk over himself
    let i = Math.floor(Math.random() * lines.length);
    if (lines.length > 1 && i === lastLine[cat]) i = (i + 1) % lines.length;
    lastLine[cat] = i;
    const key = cat + ':' + i, v = SLV.VOICE[key];
    if (!o.quiet) UI.sub('Мансур', lines[i], v ? v.d + 1.1 : 3.8);
    if (A.say(key, o.ear ? {} : { x: mansur.x, z: mansur.z, occ: !world.los(player.x, player.z, mansur.x, mansur.z) })) G.voxPri = pri;
  }
  function mansurEvent(e) {
    const occ = () => !world.los(player.x, player.z, mansur.x, mansur.z);
    switch (e.type) {
      case 'step': A.mstep(mansur.x, mansur.z, occ(), e.run); break;
      case 'door': {
        const c = e.door.center;
        A.door(c.x, c.z, true, !world.los(player.x, player.z, c.x, c.z)); G.prog.doors[e.door.id] = true;
        if (mansur.state !== 'chase' && Math.hypot(c.x - player.x, c.z - player.z) < 9) say('door');
        break;
      }
      case 'say': if (G.mode === 'play') say(e.cat, { force: e.cat === 'wrongq' || e.cat === 'night' }); break;
      case 'notice': if (!player.hidden) A.notice(); break;
      case 'chase':
        G.chasing = true; A.chase(true); once('run'); buzz(60);
        // on a phone, with the gentle Mansur, she breaks into a run by herself
        if (input.touchMode && G.prog.diff === 'easy' && !player.exhausted && !player.crouch && !player.hidden) input.runOn = true;
        break;
      case 'lost': G.chasing = false; A.chase(false); break;
      case 'eat': G.chasing = false; A.chase(false); G.munchT = 0.01; break;
      case 'ate': view.hideCake(); G.cakeOut = null; break;
      case 'check': if (!e.found) { A.door(mansur.x, mansur.z, true, occ()); say('empty'); } break;
      case 'arrived': if (G.mode === 'cure' && !G.cure.at) G.cure.at = G.cure.t; break;
      case 'catch': caught(); break;
    }
  }

  /* ---------------- what she can use ---------------- */
  const EXIT = { label: 'Выйти', act: () => unhide() };
  // everything in the house that reacts, wherever she stands
  function candidates() {
    const p = G.prog, list = [];
    const add = (x, y, z, r, label, act, o) => { const c = { x, y, z, r, label, act }; if (o) Object.assign(c, o); list.push(c); return c; };
    if (!p.phone) { const q = SLV.ITEMS.phone.pos; add(q[0], q[1], q[2], 1.7, 'Взять телефон', takePhone, { pri: -0.5, size: 0.3 }); }
    for (const n of SLV.NOTES) add(n.pos[0], n.pos[1], n.pos[2], n.floor ? 1.6 : 1.7, p.digits[n.id] ? 'Перечитать записку' : 'Прочитать записку', () => readNote(n), { size: 0.3 });
    if (!p.key) { const q = SLV.ITEMS.key.pos; add(q[0], q[1] + 0.05, q[2], 1.8, 'Открыть шкатулку', openKeyBox, { size: 0.3 }); }
    if (!p.cutters) { const q = SLV.ITEMS.cutters.pos; add(q[0], q[1] + 0.1, q[2], 1.7, 'Открыть ящик с инструментами', openToolbox); }
    { const q = SLV.ITEMS.fridge.pos; add(q[0], q[1], q[2], 1.7, G.haveCake || G.cakeOut || p.cakeNight === p.night ? 'Открыть холодильник' : 'Взять торт', openFridge, { size: 0.5 }); }
    { const q = SLV.ITEMS.door.pos; add(q[0], q[1], q[2], 2.0, 'Осмотреть дверь', openDoorPanel, { noLos: true, pri: -0.4, frontDoor: true, size: 0.6 }); }
    if (p.phone) for (const c of SLV.CONTAINERS) if (!p.searched[c.id]) add(c.pos[0], c.y || 0.6, c.pos[1], 1.6, c.label, () => search(c), { pri: 0.05, size: 0.5 });
    if (p.recipe && !p.teaReady) add(SLV.KETTLE[0], 1.08, SLV.KETTLE[1], 1.7, canBrew() ? 'Заварить чай' : 'Чайник', brew, { pri: -0.2, size: 0.3 });
    if (p.teaReady) add(SLV.TEA_SPOT[0], 0.86, SLV.TEA_SPOT[1], 3.0, 'Поставить чай и позвать Мансура', startCure, { pri: -0.6, wide: true, noLos: true, size: 0.5 });
    for (const d of world.doors) if (!d.front) { const h = view.doorPoint(d); add(d.center.x, 1.05, d.center.z, 2.0, d.open ? 'Закрыть дверь' : 'Открыть дверь', () => toggleDoor(d), { door: d, mx: h[0], my: h[1], mz: h[2], size: 0.55 }); }
    for (const id in SLV.HIDES) { const h = SLV.HIDES[id]; add(h.use[0], 1, h.use[1], 1.45, 'Спрятаться ' + (id === 'h_locker' ? 'в шкафчик' : HIDE_LABEL[h.kind]), () => hide(id), { pri: -0.2, mx: h.eye[0], my: h.kind === 'bed' ? 0.32 : 1.15, mz: h.eye[2], size: 0.6 }); }
    for (const f of SLV.FLAVOR) add(f[0], f[1], f[2], 1.8, 'Осмотреть', () => { UI.sub('', f[3], 4.5); A.paper(); }, { pri: 0.25, dim: true, size: 0.3 });
    return list;
  }
  // those close enough and not behind a wall
  function inReach(list) {
    const out = [];
    for (const c of list) {
      const dx = c.x - player.x, dz = c.z - player.z, d = Math.hypot(dx, dz);
      if (d > c.r) continue;
      if (c.door) {
        if (d < 0.55) continue;                                // not while she stands in the doorway
        const dr = c.door, side = dr.orient === 'h' ? Math.sign(player.z - dr.line) || 1 : Math.sign(player.x - dr.line) || 1;
        const tx = dr.orient === 'h' ? c.x : c.x + side * 0.3, tz = dr.orient === 'h' ? c.z + side * 0.3 : c.z;
        if (!world.los(player.x, player.z, tx, tz)) {
          // from behind its own open panel the doorway is hidden, but the panel itself is right there
          const px = c.mx - player.x, pz = c.mz - player.z, pd = Math.hypot(px, pz);
          if (!(dr.open && pd > 0.25 && pd < 1.7 && world.los(player.x, player.z, c.mx - px / pd * 0.22, c.mz - pz / pd * 0.22))) continue;
        }
      } else if (!c.noLos && d > 0.2 && !world.los(player.x, player.z, c.x - dx / d * 0.18, c.z - dz / d * 0.18)) continue;
      c.d = d; c.dx = dx; c.dz = dz; out.push(c);
    }
    return out;
  }
  // the one she is looking at
  function crossTarget(near) {
    const [fx, fz] = player.forward();
    let best = null, bs = 1e9;
    for (const c of near) {
      const ang = c.d < 0.4 ? 0 : Math.acos(clamp((c.dx * fx + c.dz * fz) / c.d, -1, 1));
      if (ang > (c.wide ? 1.2 : c.d < 0.9 ? 1.0 : 0.6)) continue;
      const s = ang * 1.4 + c.d * 0.3 + (c.pri || 0);
      if (s < bs) { bs = s; best = c; }
    }
    return best;
  }
  function findTarget() { return player.hidden ? EXIT : crossTarget(inReach(candidates())); }
  // a finger (or the mouse) on a door or a thing
  function tapAt(x, y) {
    if (G.mode !== 'play' || G.busy || player.hidden) return false;
    let best = null, bs = 1e9;
    for (const m of G.marks) { const d = Math.hypot(m.x - x, m.y - y) / m.pr; if (d < 1 && d < bs) { bs = d; best = m.c; } }
    if (G.near && (!best || bs > 0.45)) {                     // a door is big: anywhere on its panel counts
      const hit = view.pickDoor(x, y, 3.2);
      if (hit) { const c = G.near.find(c => (hit.door.front ? c.frontDoor : c.door === hit.door)); if (c) best = c; }
    }
    if (!best) return false;
    UI.ripple(x, y); buzz(12); best.act();
    return true;
  }

  /* ---------------- interactions ---------------- */
  function startBusy(dur, label, done, sound, every) { G.busy = { t: 0, dur, label, done, snd: 0, sound: sound || (() => A.rummage()), every: every || 0.22 }; input.frozen = true; UI.prompt(null); }
  function takePhone() {
    const p = G.prog; p.phone = true; view.setItem('phone', true); A.pickup();
    G.light = true; view.setTorch(true); A.torch();
    UI.toast(MSG.phone); once('phone'); setTimeout(() => { if (G.mode === 'play') once('search'); }, 5000);
    setTimeout(() => { if (G.mode === 'play') { once('door'); once('bracelet'); } }, 14000);
    if (mansur.state === 'grace') mansur.t = Math.min(mansur.t, 1.5);
    save(); refreshHud(true);
  }
  function toggleTorch() { if (!G.prog.phone || player.hidden) return; G.light = !G.light; view.setTorch(G.light); A.torch(); refreshHud(true); }
  function search(c) {
    once('busy'); noise(c.pos[0], c.pos[1], 4.5);
    startBusy(1.5, 'Ищу…', () => {
      const p = G.prog, it = p.place[c.id]; p.searched[c.id] = 1;
      noise(c.pos[0], c.pos[1], 3.5);
      if (!it) { UI.sub('', c.empty, 4.2); A.paper(); }
      else if (it[0] === 'p') {
        const page = SLV.DIARY.find(d => d.id === it); p.pages[it] = 1; A.paper(); A.pickup();
        const n = SLV.DIARY.filter(d => p.pages[d.id]).length;
        if (page.recipe) p.recipe = true;
        openModal();
        UI.diary(page, n, () => { closeModal(); if (page.recipe) { once('recipe'); view.setItem('kettle', canBrew()); } else once('diary'); if (n === 6) UI.sub('', 'Весь дневник собран. Теперь ты знаешь, что с ним случилось.', 4.5); refreshHud(true); });
      } else {
        p.ingr[it] = 1; A.pickup();
        UI.sub('', SLV.INGR[it] + '! ' + (p.recipe ? 'То, что нужно для противоядия.' : 'Зачем он это спрятал?.. Пригодится.'), 4.2);
        view.setItem('kettle', canBrew());
      }
      save(); refreshHud(true);
    });
  }
  function brew() {
    const p = G.prog;
    if (!canBrew()) { const miss = Object.keys(SLV.INGR).filter(k => !p.ingr[k]).map(k => SLV.INGR[k].toLowerCase()); UI.sub('', 'Для противоядия не хватает: ' + miss.join(', ') + '.', 4); A.click(); return; }
    noise(SLV.KETTLE[0], SLV.KETTLE[1], 5); A.click();
    startBusy(5, 'Чайник закипает…', () => {
      p.teaReady = true; view.setItem('kettle', false); A.kettle(); noise(SLV.KETTLE[0], SLV.KETTLE[1], 13, 'loud');
      UI.sub('', 'Чайник свистит на весь дом! Чай готов — неси его в столовую.', 4.5); once('tea'); save(); refreshHud(true);
    }, () => A.bubble(), 0.3);
  }
  function readNote(n) {
    const p = G.prog, first = !p.digits[n.id];
    p.digits[n.id] = 1; view.setItem(n.id, true); A.paper();
    let wrongNow = false;
    openModal();
    UI.note(n, p, (ok, k) => {
      p.answers[n.id] = { ok, k };
      if (ok) A.pickup(); else { wrongNow = true; p.wrong++; mansur.wrong = p.wrong; A.buzz(); }
      save();
    }, () => {
      closeModal();
      if (wrongNow) { UI.flash(); mansur.know(player.x, player.z); for (const e of mansur.events.splice(0)) mansurEvent(e); }
      if (first) refreshHud(true);
    });
  }
  function openKeyBox() {
    const p = G.prog; p.key = true; view.setItem('key', true); A.pickup();
    A.musicBox(true);
    const q = SLV.ITEMS.key.pos;
    setTimeout(() => { if (G.mode === 'play') say('melody', { force: true }); }, 900);
    alertMansur(q[0], q[2]); mansur.events.length = 0;
    UI.hint('Ключ у тебя! Но шкатулка играет очень громко…');
    save(); refreshHud(true);
  }
  function openToolbox() {
    const p = G.prog; p.cutters = true; view.setItem('cutters', true); A.pickup(); A.chain();
    const q = SLV.ITEMS.cutters.pos; noise(q[0], q[2], 8, 'loud');
    UI.hint('Кусачки! Цепочка больше не проблема.');
    save(); refreshHud(true);
  }
  function openFridge() {
    const p = G.prog;
    if (G.haveCake || G.cakeOut || p.cakeNight === p.night) { UI.sub('', 'Пусто. Только записка: «Самое вкусное в этом доме — не в холодильнике».', 4); A.fridge(); return; }
    G.haveCake = true; p.cakeNight = p.night; A.fridge(); once('cake'); save(); refreshHud(true);
  }
  function throwCake() {
    if (!G.haveCake || player.hidden) return;
    const [fx, fz] = player.forward(), q = { x: player.x, z: player.z };
    world.move(q, fx * 1.1, fz * 1.1, 0.25);
    G.haveCake = false; G.cakeOut = { x: q.x, z: q.z };
    view.placeCake(q.x, q.z); A.thud();
    mansur.placeCake(q.x, q.z); for (const e of mansur.events.splice(0)) mansurEvent(e);
    refreshHud(true);
  }
  function toggleDoor(d) {
    d.open = !d.open; G.prog.doors[d.id] = d.open;
    A.door(undefined, undefined, d.open); noise(d.center.x, d.center.z, d.open ? 5.5 : 4.5);
  }
  function hide(id) {
    player.hide(id); A.hide(); G.light && view.setTorch(false); input.runOn = false;
    const h = SLV.HIDES[id]; UI.hideOv(h.kind === 'bed' ? 'bed' : h.kind === 'curtain' ? 'curtain' : 'wardrobe');
    noise(h.use[0], h.use[1], 1.6);
  }
  function unhide() { if (!player.hidden) return; player.unhide(); A.hide(); UI.hideOv(''); view.setTorch(G.light); }

  /* ---------------- the front door ---------------- */
  function openModal() { G.mode = 'modal'; input.enabled = false; input.release(); input.unlock(); UI.prompt(null); UI.marks(null); G.marks = []; }
  function closeModal() { if (G.mode !== 'modal') return; G.mode = 'play'; input.enabled = true; input.clearPressed(); input.lock(); }
  function openDoorPanel() {
    const p = G.prog;
    openModal();
    const lockDone = () => {
      save(); refreshHud(true);
      const n = (p.padlock ? 1 : 0) + (p.chain ? 1 : 0) + (p.code ? 1 : 0);
      if (n === 3) { UI.screen('modal', false); closeModal(); startEscape(); return true; }
      if (n === 1) setTimeout(() => UI.toast(MSG.lock1), 1200); else if (n === 2) setTimeout(() => UI.toast(MSG.lock2), 1200);
      UI.door(p, api); return false;
    };
    const api = {
      padlock() { p.padlock = true; view.setItem('padlock', true); A.unlock(); noise(37, 23.5, 11, 'loud'); lockDone(); },
      chain() { p.chain = true; view.setItem('chain', true); A.chain(); noise(37, 23.5, 11, 'loud'); lockDone(); },
      code(v) {
        if (v === SLV.CODE) { p.code = true; view.setItem('code', true); A.unlock(); noise(37, 23.5, 6); setTimeout(lockDone, 350); return true; }
        A.buzz(); noise(37, 23.5, 12, 'loud'); return false;
      },
      beep() { A.beep(); },
      close() { closeModal(); }
    };
    UI.door(p, api);
  }
  function startEscape() {
    G.mode = 'escape'; G.escT = 0; input.enabled = false; input.release(); input.unlock();
    if (player.hidden) unhide();
    UI.hud(false); UI.clearMsgs();
    world.doorById.front.open = true;
    A.chase(false); A.drone(false); A.heartbeat(0); A.hush(); A.wind(); A.door(undefined, undefined, true);
    view.setTorch(G.light);
  }
  function escapeStep(dt) {
    G.escT += dt; const t = G.escT, k = Math.min(1, dt * 3);
    player.yaw += SLV.angleWrap(Math.PI - player.yaw) * k; player.pitch += (0.02 - player.pitch) * k; player.crouch = false;
    player.eyeH += (SLV.PLAYER.eye - player.eyeH) * k;
    if (t < 1.2) { const dx = 37 - player.x, dz = 22.7 - player.z, d = Math.hypot(dx, dz); if (d > 0.05) { const s = Math.min(d, 3.2 * dt); player.x += dx / d * s; player.z += dz / d * s; } }
    else { player.z += 2.6 * dt; player.x += (37 - player.x) * k; }
    player.moving = true; player.bob += dt * 7;
    if (t > 1.5 && !G.escFade) { G.escFade = true; $('fade').style.opacity = '1'; }
    if (t > 3.6 && !G.escDone) { G.escDone = true; ending('good'); setTimeout(() => { $('fade').style.opacity = '0'; }, 400); }
  }

  /* ---------------- the antidote ---------------- */
  function startCure() {
    const p = G.prog;
    G.mode = 'cure'; G.cure = { t: 0, at: 0, step: 0 }; input.enabled = false; input.release(); input.unlock();
    UI.hud(false); UI.clearMsgs(); UI.cine('', true); $('cineSkip').style.display = 'none';
    view.setItem('teaCup', true); p.teaServed = true; view.setTorch(false);
    A.chase(false); A.heartbeat(0); A.hush(); A.bells();
    world.doors.forEach(d => { if (!d.front) d.open = true; });
    mansur.summon(SLV.DINNER_STAND[0], SLV.DINNER_STAND[1]);
    G.shot = { cam: [13.5, 1.45, 20.5, Math.PI + 0.92, 0.0], sway: 0.1, live: true }; G.shotT = 0;
    UI.cine('— Мансур! Ужин готов! — крикнула ты и спряталась за буфетом.');
  }
  function cureStep(dt) {
    const c = G.cure; c.t += dt;
    for (const e of mansur.update(dt, { x: 0, z: 0, gone: true })) mansurEvent(e);
    if (!c.at && c.t > 16) { mansur.x = SLV.DINNER_STAND[0]; mansur.z = SLV.DINNER_STAND[1]; mansur.path = null; c.at = c.t; }
    const far = !c.at;
    G.shot.m = { x: mansur.x, z: mansur.z, ang: far ? mansur.ang : -Math.PI / 2, state: 'idle', moving: far && mansur.moving, speed: mansur.speed, pose: c.step >= 1 && c.step < 3 ? 'drink' : c.step >= 3 ? 'calm' : undefined, utensils: c.step < 1, hearts: c.step < 3, lookAt: c.step >= 3 };
    if (far) { if (c.step === 0 && c.t > 3.5 && !c.said) { c.said = true; UI.cine('Шаги. Он идёт на запах.'); } return; }
    const t = c.t - c.at;
    if (c.step === 0 && t > 0.6) { c.step = 1; UI.cine('— Чем это пахнет?.. Чай? Она заварила мне чай?..'); A.sip(); say('tea', { force: true, quiet: true, ear: true }); }
    if (c.step === 1 && t > 5.0) { c.step = 2; A.sip(); UI.cine('Он сделал глоток. Потом ещё один.'); }
    if (c.step === 2 && t > 8) { c.step = 3; A.thud(); A.musicBox(false, true); UI.cine('— Жаным?.. А почему я с вилкой? И что это за слюнявчик?!'); say('cure', { force: true, quiet: true, ear: true }); }
    if (c.step === 3 && t > 13) { c.step = 4; $('fade').style.opacity = '1'; }
    if (c.step === 4 && t > 15.1) {
      c.step = 5; $('cineSkip').style.display = '';
      const p = G.prog, perfect = SLV.NOTES.every(n => p.answers[n.id] && p.answers[n.id].ok);
      ending(perfect ? 'perfect' : 'true'); setTimeout(() => { $('fade').style.opacity = '0'; }, 300);
    }
  }

  /* ---------------- caught: he grabs her ---------------- */
  function caught() {
    if (G.mode !== 'play') return;
    G.mode = 'caught'; G.cT = 0; G.cDone = false; G.busy = null; input.frozen = false;
    input.enabled = false; input.release(); input.unlock();
    if (player.hidden) { const h = SLV.HIDES[player.hidden]; player.hidden = null; player.x = h.out[0]; player.z = h.out[1]; UI.hideOv(''); }
    player.crouch = false; player.eyeH = SLV.PLAYER.eye; player.moving = false;
    let dx = mansur.x - player.x, dz = mansur.z - player.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { dx = -Math.sin(player.yaw); dz = -Math.cos(player.yaw); d = 1; }
    dx /= d; dz /= d;
    player.yaw = Math.atan2(-dx, -dz); player.pitch = 0.1;
    const dist = clamp(d, 0.62, 0.8);
    mansur.x = player.x + dx * dist; mansur.z = player.z + dz * dist; mansur.ang = Math.atan2(-dz, -dx); mansur.moving = false; mansur.speed = 0;
    G.mExtra = { lookAt: true };
    G.prog.caught = (G.prog.caught || 0) + 1;
    A.chase(false); A.heartbeat(0); A.hush(); A.jumpscare();
    UI.prompt(null); UI.busy(null); UI.hud(false); UI.vignette(0.85); UI.flash();
    view.setTorch(false); view.setScare(1); view.hand.show = 0;
    buzz([80, 40, 160]);
    setTimeout(() => { if (G.mode === 'caught') { $('am').classList.add('on'); say('caught', { force: true, quiet: true, ear: true }); } }, 420);
  }
  function caughtStep(dt) {
    G.cT += dt;
    const z = 1 + Math.min(1, G.cT / 0.35) * 0.55 + Math.sin(G.cT * 30) * 0.02;
    view.camera.zoom = z; view.camera.updateProjectionMatrix();
    if (G.cT > 2.0) $('black').style.opacity = '1';
    if (G.cT > 2.6 && !G.cDone) {
      G.cDone = true; G.mExtra = null;
      const p = G.prog;
      if (p.night >= SLV.NIGHTS) { resetFx(); ending('bad'); }
      else { p.night++; save(); startNight(p.night); }
    }
  }

  /* ---------------- endings ---------------- */
  const ENDINGS = {
    good: {
      title: 'Побег',
      text: 'Дверь распахнулась, в лицо ударил снег. Ты свободна! Мансур остался на пороге с вилкой в руке: «Жанымка… а ужин?..» Телефон вибрирует: «Вернись. Я люблю тебя на 1000%». Он всё ещё сам не свой. Говорят, в доме спрятан его дневник — и способ вернуть прежнего Мансура…',
      coupon: 'Свидание твоей мечты', couponSub: 'Любое — на твой выбор. Срок действия: навсегда.'
    },
    'true': {
      title: 'Вместе', color: '#ff8fb1',
      text: 'Вилка звякнула об пол. Зелье отпустило. «Прости, Жаным. Я хотел любить тебя ещё сильнее — и выпил весь флакон. А оказалось, сильнее уже некуда». Он снимает слюнявчик и обнимает тебя. По-настоящему. Не кусая.',
      coupon: 'Свидание твоей мечты + одно любое желание', couponSub: 'За то, что не сбежала, а спасла.'
    },
    perfect: {
      title: 'Идеальная пара', color: '#f2c14e',
      text: 'Ты вспомнила всё — Asia Park, скамейку 11 сентября, браслет — и вылечила его чаем, который завариваешь только ты. Мансур протягивает коробку из-под ёлки: «Такую девушку не едят. Такую берегут». Это лучшая концовка. Ты прошла игру полностью.',
      coupon: 'Свидание мечты + желание + десерт', couponSub: 'Десерт, который никто не съест раньше тебя.'
    },
    bad: {
      title: 'Мансур тебя съел',
      text: '…Шучу. Он просто обнял тебя так крепко, что ты уже не смогла вырваться. Пять ночей — и он так и не отпустил. «Ну всё, теперь ты моя навсегда». Попробуй ещё раз: в доме спрятан дневник, а в нём — способ его вылечить.'
    }
  };
  function ending(kind) {
    G.mode = 'ending'; input.enabled = false; input.release(); input.unlock(); UI.hud(false); UI.clearMsgs(); UI.cine('', false); $('rotate').classList.remove('on');
    $('am').classList.remove('on'); $('black').style.opacity = '0'; view.hand.show = 0;
    G.endings[kind] = 1; if (kind === 'perfect') G.endings['true'] = 1; store.set('slv_end', G.endings); store.del('slv_save');
    A.stopAll(); A.hush();
    const S = SHOTS[kind]; G.shot = S; G.shotT = 0; G.mExtra = null;
    world.doorById.front.open = !!S.door; if (S.door) world.doorById.front.anim = 1;
    view.setTorch(false); view.setItem('teaCup', kind === 'true' || kind === 'perfect'); UI.vignette(S.red ? 0.5 : 0);
    view.setScare(0); view.camera.zoom = 1; view.camera.updateProjectionMatrix();
    UI.ending(Object.assign({}, ENDINGS[kind]));
    if (kind !== 'bad') setTimeout(() => A.musicBox(false, true), 500);
  }

  /* ---------------- HUD ---------------- */
  const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c);
  function chips() {
    const p = G.prog, out = [];
    if (!p.phone) return out;
    if (p.key && !p.padlock) out.push('Ключ');
    if (p.cutters && !p.chain) out.push('Кусачки');
    if (!p.code && SLV.NOTES.some(n => p.digits[n.id])) out.push('Код ' + SLV.NOTES.map(n => (p.digits[n.id] ? n.digit : '_')).join(' '));
    const np = SLV.DIARY.filter(d => p.pages[d.id]).length; if (np) out.push('Дневник ' + np + '/6');
    if (!p.teaReady) for (const k in SLV.INGR) if (p.ingr[k]) out.push(k === 'tea' ? 'Чай' : SLV.INGR[k]);
    if (p.teaReady) out.push('Чай-противоядие');
    if (G.haveCake) out.push('Торт');
    return out;
  }
  // the next sensible thing to do, in one line
  function objective() {
    const p = G.prog;
    if (!p.phone) return 'Найди телефон: он на тумбочке у кровати';
    if (p.teaReady) return 'Отнеси чай в столовую и поставь на стол';
    if (canBrew()) return 'Завари противоядие: чайник на кухне';
    const nd = SLV.NOTES.filter(n => p.digits[n.id]).length, np = SLV.DIARY.filter(d => p.pages[d.id]).length, need = [];
    if (!p.padlock && !p.key) need.push('ключ');
    if (!p.chain && !p.cutters) need.push('кусачки');
    if (!p.code && nd < 4) need.push((4 - nd) + ' ' + plural(4 - nd, 'цифра', 'цифры', 'цифр') + ' кода');
    if (!need.length) return 'Всё для побега есть — иди к входной двери';
    if (p.recipe) { const miss = Object.keys(SLV.INGR).filter(k => !p.ingr[k]).map(k => (k === 'tea' ? 'чай' : SLV.INGR[k].toLowerCase())); if (miss.length) return 'Для противоядия найди: ' + miss.join(', ') + '. Или готовь побег'; }
    if (!p.key && !p.cutters && !nd && !np) return 'Обыщи дом: записки, комоды, коробки. Точки показывают, что можно открыть';
    return 'Для побега нужно: ' + need.join(', ') + (np < 6 ? '. Дневник: ' + np + ' из 6' : '');
  }
  function awareness() {
    const st = mansur.state;
    if (st === 'chase') return ['chase', 'Погоня! Беги и прячься'];
    if (st === 'gotoCake' || st === 'eat') return ['cake', 'Отвлёкся на торт'];
    if (mansur.sees && mansur.notice > 0.02) return ['see', 'Он тебя замечает!', mansur.notice / mansur.d.notice];
    if (st === 'investigate') return ['sus', 'Услышал шум — идёт проверить'];
    if (st === 'search') return ['sus', mansur.checking ? 'Проверяет укрытие' : 'Ищет тебя'];
    return [null];
  }
  function refreshHud(force) {
    const p = G.prog;
    if (force) { UI.inv(chips()); UI.goal(objective()); UI.tasks(p, G.tasksOpen); }
    const sigB = [p.phone, G.light, G.haveCake, player.crouch, !!player.hidden, input.runOn].join('|');
    if (force || sigB !== G.sig.btn) { G.sig.btn = sigB; UI.mbtns({ phone: p.phone, light: G.light, cake: G.haveCake, crouch: player.crouch, hidden: !!player.hidden, run: input.runOn }); }
    const d = Math.hypot(mansur.x - player.x, mansur.z - player.z), k = clamp(1 - d / 12, 0, 1);
    const chase = mansur.state === 'chase';
    const kb = Math.round(k * 50) / 50; if (force || kb !== G.sig.br) { G.sig.br = kb; UI.bracelet(kb); }
    UI.vignette(chase ? 0.5 + 0.18 * Math.sin(G.t * 9) : k * 0.32);
    A.heartbeat(chase ? 1 : (d < 9 && mansur.state !== 'grace' ? (1 - d / 9) * 0.8 : 0));
    UI.stamina(player.stamina, player.stamina < 99.5, player.exhausted);
    const aw = awareness(); UI.aware(aw[0], aw[1], aw[2]);
    if (aw[0] === 'sus' || aw[0] === 'see') once('eye');
  }

  /* ---------------- hot reload state & debug ---------------- */
  function snapshot() {
    if (!G.prog || ['play', 'pause', 'modal', 'card', 'caught', 'escape'].indexOf(G.mode) < 0) return { v: 2, mode: 'menu' };
    return { v: 2, mode: 'play', prog: G.prog, pos: [player.x, player.z, player.yaw, player.pitch], hid: player.hidden, m: [mansur.x, mansur.z], cake: G.haveCake };
  }
  function debugApi() {
    window.SLVD = {
      G, gov, get world() { return world; }, get view() { return view; }, get player() { return player; }, get mansur() { return mansur; }, input,
      quick(diff, night) { A.title(false); G.prog = newProg(diff || 'easy'); startNight(night || 1); enterPlay(); },
      tp(x, z, yaw, pitch) { player.x = x; player.z = z; if (yaw !== undefined) player.yaw = yaw; if (pitch !== undefined) player.pitch = pitch; },
      give(k) { G.prog[k] = true; view.setItem(k, true); if (k === 'phone') { G.light = true; view.setTorch(true); } refreshHud(true); },
      step(n, dt) { for (let i = 0; i < (n || 1); i++) step(dt || 1 / 30); },
      render() { render(1 / 30); },
      target() { const t = findTarget(); return t ? t.label : null; },
      act() { const t = findTarget(); if (t) t.act(); return t ? t.label : null; },
      tap(x, y) { return tapAt(x, y); },
      marks() { return G.marks.map(m => ({ x: Math.round(m.x), y: Math.round(m.y), pr: Math.round(m.pr), label: m.c.label, hot: m.hot })); },
      say(cat, o) { say(cat, o); }, quality, objective, chips, awareness,
      door() { openDoorPanel(); }, escape() { startEscape(); }, caught() { caught(); }, cure() { startCure(); }, ending, pause, resume, showTitle, newGame, splash, startCine,
      state() { return { mode: G.mode, night: G.prog && G.prog.night, m: [mansur.x.toFixed(2), mansur.z.toFixed(2), mansur.state], p: [player.x.toFixed(2), player.z.toFixed(2)] }; }
    };
  }

  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) { try { hot.snapshot(snapshot); } catch (e) { /* no hot reload */ } }
  if (hot && hot.ready) { try { hot.ready(boot); } catch (e) { /* boot below */ } setTimeout(() => boot({}), 1500); } else boot((hot && hot.data) || {});
})();
