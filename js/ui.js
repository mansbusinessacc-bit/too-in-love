/* Слишком влюблён — DOM screens, HUD, notes and the door panel. */
(function () {
  'use strict';
  const SLV = window.SLV, $ = id => document.getElementById(id);
  const UI = SLV.UI = {};
  const SCREENS = ['splash', 'title', 'how', 'diff', 'settings', 'card', 'pause', 'modal', 'ending'];
  let subT = 0, toastT = 0, hintT = 0, hintQ = [], flashT = 0;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
  UI.el = el;
  const HEART = 'M10 17.5C3 12.5 1 9.6 1 6.6 1 4 3 2 5.5 2c1.8 0 3.3 1 4.5 2.6C11.2 3 12.7 2 14.5 2 17 2 19 4 19 6.6c0 3-2 5.9-9 10.9z';

  UI.init = function (A) {
    UI.A = A;
    $('toastImg').src = A.mansurHead.src;
    const beads = $('braceletBeads'); let s = '';
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; s += '<circle cx="' + (20 + Math.cos(a) * 13).toFixed(1) + '" cy="' + (20 + Math.sin(a) * 13).toFixed(1) + '" r="3.4" fill="#8a6a7a"/>'; }
    beads.innerHTML = s;
    UI.beads = beads.querySelectorAll('circle');
    document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { const sc = b.closest('.screen'); UI.screen(sc.id, false); if (UI.onClose) UI.onClose(sc.id); }));
  };
  UI.screen = function (id, on) { $(id).classList.toggle('on', !!on); };
  UI.isOn = id => $(id).classList.contains('on');
  UI.only = function (id) { SCREENS.forEach(s => UI.screen(s, s === id)); };
  UI.hud = function (on, touch) {
    $('hud').classList.toggle('on', !!on);
    $('mb').classList.toggle('on', !!on && !!touch);
    $('touch').classList.toggle('on', !!on);
    $('prompt').querySelector('kbd').style.display = touch ? 'none' : '';
    if (!on) { UI.prompt(null); UI.busy(null); $('hideOv').className = ''; }
  };
  UI.setNight = function (n, total) {
    $('nightTxt').textContent = 'Ночь ' + n;
    let s = '';
    for (let i = 1; i <= total; i++) s += '<svg viewBox="0 0 20 20"><path d="' + HEART + '" fill="' + (i < n ? '#4a3540' : '#ff2d55') + '"/></svg>';
    $('lives').innerHTML = s;
  };
  UI.tasks = function (p, cake, mini) {
    const t = $('tasks'); t.textContent = '';
    if (!p.phone) { t.appendChild(el('div', 'h', 'Найди телефон')); t.appendChild(el('div', 'row', 'Он на тумбочке у кровати')); return; }
    const row = (ok, txt) => { t.appendChild(el('div', 'row' + (ok ? ' ok' : ''), (ok ? '✓ ' : '○ ') + txt)); };
    t.appendChild(el('div', 'h', 'Путь 1: сбежать'));
    row(p.padlock, 'Замок' + (p.padlock ? ' открыт' : p.key ? ': ключ есть' : ': нужен ключ'));
    row(p.code, 'Код' + (p.code ? ' введён' : ': ' + SLV.NOTES.map(n => p.digits[n.id] ? n.digit : '_').join(' ')));
    row(p.chain, 'Цепочка' + (p.chain ? ' снята' : p.cutters ? ': кусачки есть' : ': нужны кусачки'));
    const np = SLV.DIARY.filter(d => p.pages[d.id]).length;
    t.appendChild(el('div', 'h', 'Путь 2: вылечить'));
    row(np === 6, 'Дневник: ' + np + ' из 6');
    if (p.recipe) {
      if (p.teaReady) row(false, 'Поставь чай на стол в столовой');
      else if (p.ingr.tea && p.ingr.lemon && p.ingr.honey) row(false, 'Завари чай на кухне');
      else row(false, 'Найди: ' + Object.keys(SLV.INGR).map(k => (p.ingr[k] ? '✓' : '') + SLV.INGR[k].toLowerCase().replace('пакетик чая', 'чай')).join(', '));
    }
    if (cake) t.appendChild(el('div', 'row', '◆ Торт в руках'));
    t.classList.toggle('mini', !!mini);
  };
  UI.busy = function (k, label) {
    const b = $('busy'); if (k === null) { b.classList.remove('on'); return; }
    b.classList.add('on'); b.firstElementChild.textContent = label; b.querySelector('b').style.width = (k * 100).toFixed(0) + '%';
  };
  UI.cine = function (text, on) { $('cine').classList.toggle('on', !!on); const t = $('cineTxt'); if (text !== undefined) t.textContent = text || ''; };
  UI.diary = function (page, count, onClose) {
    const m = $('modal'); m.textContent = '';
    const box = el('div', 'note diary'); m.appendChild(box);
    box.appendChild(el('h3', '', 'ДНЕВНИК МАНСУРА · ' + page.title.toUpperCase()));
    box.appendChild(el('p', '', page.text));
    box.appendChild(el('div', 'cnt', 'Найдено страниц: ' + count + ' из 6'));
    const rb = el('div', 'row-btns'), close = el('button', 'btn', 'Закрыть'); rb.appendChild(close); box.appendChild(rb);
    close.onclick = () => { UI.screen('modal', false); onClose(); };
    UI.screen('modal', true); setTimeout(() => close.focus(), 50);
  };
  UI.pages = function (prog, onClose) {
    const m = $('modal'); m.textContent = '';
    const box = el('div', 'door'); m.appendChild(box);
    box.appendChild(el('h2', '', 'Дневник Мансура'));
    const list = el('div', 'pages'); box.appendChild(list);
    const n = SLV.DIARY.filter(d => prog.pages[d.id]).length;
    SLV.DIARY.forEach(d => { const b = el('button', '', prog.pages[d.id] ? d.title + ' — ' + d.text.slice(0, 44) + '…' : d.title + ' — не найдена'); b.disabled = !prog.pages[d.id]; b.onclick = () => UI.diary(d, n, () => UI.pages(prog, onClose)); list.appendChild(b); });
    const rb = el('div', 'row-btns'), close = el('button', 'btn ghost', 'Назад'); rb.appendChild(close); box.appendChild(rb);
    close.onclick = () => { UI.screen('modal', false); onClose(); };
    UI.screen('modal', true);
  };
  UI.prompt = function (label, touch) {
    const p = $('prompt');
    if (!label) { p.classList.remove('on'); $('cross').classList.remove('on'); $('bAct').disabled = true; $('bActTxt').textContent = 'Действие'; return; }
    p.querySelector('span').textContent = label; p.classList.add('on'); $('cross').classList.add('on');
    $('bAct').disabled = false; $('bActTxt').textContent = label.split(' ')[0];
  };
  UI.sub = function (who, text, dur) {
    const s = $('sub'); s.textContent = '';
    if (who) { s.appendChild(el('b', '', who + ': ')); }
    s.appendChild(document.createTextNode(text)); s.classList.add('on'); subT = dur || 3.6;
  };
  UI.toast = function (text) { $('toastTxt').textContent = text; $('toast').classList.add('on'); toastT = 5.5; };
  UI.hint = function (text) { if (hintQ.indexOf(text) < 0) hintQ.push(text); };
  UI.flash = function () { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = '0.55'; flashT = 0.08; };
  UI.tick = function (dt) {
    if (subT > 0 && (subT -= dt) <= 0) $('sub').classList.remove('on');
    if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
    if (flashT > 0 && (flashT -= dt) <= 0) { const f = $('flash'); f.style.transition = 'opacity .6s'; f.style.opacity = '0'; }
    if (hintT > 0) { if ((hintT -= dt) <= 0) $('hint').classList.remove('on'); }
    else if (hintQ.length && !UI.isOn('modal')) { $('hint').textContent = hintQ.shift(); $('hint').classList.add('on'); hintT = 5; }
  };
  UI.clearMsgs = function () { subT = toastT = hintT = 0; hintQ = []; ['sub', 'toast', 'hint'].forEach(i => $(i).classList.remove('on')); };
  UI.bracelet = function (k) {
    const c = k > 0.02 ? 'rgb(' + (138 + 117 * k | 0) + ',' + (106 - 60 * k | 0) + ',' + (122 - 40 * k | 0) + ')' : '#8a6a7a';
    UI.beads.forEach(b => b.setAttribute('fill', c));
    $('bracelet').style.filter = k > 0.05 ? 'drop-shadow(0 0 ' + (3 + k * 10).toFixed(1) + 'px rgba(255,45,85,' + (0.4 + k * 0.6).toFixed(2) + '))' : '';
  };
  UI.vignette = function (k) { $('vig').style.opacity = k.toFixed(3); };
  UI.stamina = function (v, show, tired) { const s = $('stam'); s.classList.toggle('on', !!show); s.classList.toggle('tired', !!tired); s.firstElementChild.style.width = v.toFixed(1) + '%'; };
  UI.hideOv = function (kind) { $('hideOv').className = kind || ''; };
  UI.mbtns = function (o) {
    $('bTorch').hidden = !o.phone; $('bTorch').classList.toggle('on', !!o.light);
    $('bCake').hidden = !o.cake; $('bCrouch').classList.toggle('on', !!o.crouch);
    $('bCrouch').lastChild.textContent = o.hidden ? 'Присесть' : o.crouch ? 'Встать' : 'Присесть';
  };

  /* ---- night card ---- */
  UI.card = function (h, p, small, done, autoMs) {
    $('cardH').textContent = h; $('cardP').textContent = p; $('cardS').textContent = small || 'Нажми, чтобы начать';
    UI.only('card');
    let t = null, closed = false;
    const go = () => { if (closed) return; closed = true; clearTimeout(t); $('card').onclick = null; UI.screen('card', false); done(); };
    setTimeout(() => { $('card').onclick = go; }, 450);
    if (autoMs) t = setTimeout(go, autoMs);
  };

  /* ---- the note with a question ---- */
  UI.note = function (n, prog, onAnswer, onClose) {
    const m = $('modal'); m.textContent = '';
    const box = el('div', 'note'); m.appendChild(box);
    box.appendChild(el('p', '', n.text));
    const dg = el('div', 'digit'); const b = el('b', '', n.digit); dg.appendChild(b);
    dg.appendChild(el('span', '', 'Цифра кода №' + (n.idx + 1) + ' из 4. Под ней приписка:')); box.appendChild(dg);
    box.appendChild(el('div', 'q', n.q));
    const opts = el('div', 'opts'); box.appendChild(opts);
    const react = el('p', 'react'); react.hidden = true;
    const rb = el('div', 'row-btns'); const close = el('button', 'btn', 'Закрыть'); rb.appendChild(close);
    box.appendChild(react); box.appendChild(rb);
    const prev = prog.answers[n.id];
    const mark = (k) => { [...opts.children].forEach((o, j) => { o.disabled = true; if (j === n.ok) o.classList.add('right'); else if (j === k) o.classList.add('wrong'); }); };
    n.opts.forEach((o, k) => {
      const bt = el('button', '', o); opts.appendChild(bt);
      bt.onclick = () => {
        if (opts.dataset.done) return; opts.dataset.done = '1';
        const ok = k === n.ok; mark(k);
        react.textContent = ok ? n.right : n.wrong[Math.min(n.wrong.length - 1, k < n.ok ? k : k - 1)];
        react.hidden = false; onAnswer(ok, k);
      };
    });
    if (prev) { opts.dataset.done = '1'; mark(prev.k); react.textContent = prev.ok ? n.right : 'Ты ответила неправильно. Он это запомнил.'; react.hidden = false; }
    close.onclick = () => { UI.screen('modal', false); onClose(); };
    UI.screen('modal', true);
    setTimeout(() => { (prev ? close : opts.firstChild).focus(); }, 50);
  };

  /* ---- the front door panel ---- */
  UI.door = function (prog, api) {
    const m = $('modal'); m.textContent = '';
    const box = el('div', 'door'); m.appendChild(box);
    box.appendChild(el('h2', '', 'Входная дверь'));
    box.appendChild(el('p', '', 'Три замка. Всё, что открывается, — громко. Мансур услышит.'));
    const locks = el('div', 'locks'); box.appendChild(locks);
    const card = (done, title, desc, btnTxt, can, fn) => {
      const c = el('div', 'lock' + (done ? ' done' : '')); c.appendChild(el('b', '', (done ? '✓ ' : '') + title)); c.appendChild(el('span', '', desc));
      if (!done && btnTxt) { const b = el('button', 'btn', btnTxt); b.disabled = !can; b.onclick = fn; c.appendChild(b); }
      locks.appendChild(c); return c;
    };
    card(prog.padlock, 'Навесной замок', prog.padlock ? 'Открыт' : prog.key ? 'Ключ из шкатулки подойдёт' : 'Нужен ключ. Где Мансур хранит самое дорогое?', 'Открыть ключом', prog.key, () => api.padlock());
    card(prog.chain, 'Цепочка', prog.chain ? 'Снята' : prog.cutters ? 'Кусачки справятся' : 'Нужны кусачки. Инструменты обычно в кладовке.', 'Перекусить', prog.cutters, () => api.chain());
    const code = card(prog.code, 'Кодовый замок', prog.code ? 'Код подошёл' : 'Мансур раскидал по дому записки, в каждой по цифре. Уже есть: ' + SLV.NOTES.map(n => prog.digits[n.id] ? n.digit : '_').join(' '), null);
    if (!prog.code) {
      let val = '';
      const disp = el('div', 'disp', '_ _ _ _'); code.appendChild(disp);
      const pad = el('div', 'pad'); code.appendChild(pad);
      const draw = () => { disp.classList.remove('bad'); disp.textContent = (val + '____').slice(0, 4).split('').join(' '); };
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', 'OK'].forEach(k => {
        const b = el('button', '', k); pad.appendChild(b);
        b.onclick = () => {
          if (k === '⌫') { val = val.slice(0, -1); draw(); api.beep(); return; }
          if (k === 'OK') { if (val.length < 4) return; if (!api.code(val)) { disp.classList.add('bad'); disp.textContent = 'НЕТ'; val = ''; setTimeout(draw, 700); } return; }
          if (val.length < 4) { val += k; draw(); api.beep(); }
        };
      });
    }
    const rb = el('div', 'row-btns'); const close = el('button', 'btn ghost', 'Отойти от двери'); rb.appendChild(close); box.appendChild(rb);
    close.onclick = () => { UI.screen('modal', false); api.close(); };
    UI.screen('modal', true);
  };

  UI.ending = function (o) {
    $('endH').textContent = o.title; $('endH').style.color = o.color || 'var(--red)';
    $('endText').textContent = o.text;
    const x = $('endExtra'); x.textContent = '';
    if (o.coupon) {
      const c = el('div', 'coupon'); c.appendChild(el('small', '', 'КУПОН')); c.appendChild(el('b', '', o.coupon)); c.appendChild(el('div', '', o.couponSub || ''));
      c.appendChild(el('div', 'hand', '— Мансур')); x.appendChild(c);
    }
    UI.only('ending');
  };
  UI.endBadges = function (got) {
    const e = $('ends'); e.textContent = '';
    e.appendChild(el('div', '', 'Концовки:'));
    [['good', 'Побег'], ['true', 'Вместе'], ['perfect', 'Идеальная пара'], ['bad', 'Съедена']].forEach(([k, n]) => e.appendChild(el('span', got[k] ? 'got' : '', got[k] ? n : '???')));
  };
  UI.grain = function () {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), id = g.createImageData(128, 128);
    for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    g.putImageData(id, 0, 0); $('grain').style.backgroundImage = 'url(' + c.toDataURL() + ')';
  };
})();
