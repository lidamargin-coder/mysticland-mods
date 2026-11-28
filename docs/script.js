(function () {
  'use strict';

  var JSON_URL = 'https://raw.githubusercontent.com/lidamargin-coder/mysticland-mods/main/launcher.json';
  var URL_PREFIX = 'https://raw.githubusercontent.com/lidamargin-coder/';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- версия, размер и контрольная сумма из launcher.json ----------
  fetch(JSON_URL, { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
    .then(function (j) {
      if (j.version) document.getElementById('ver').textContent = j.version;
      if (j.size) document.getElementById('size').textContent = Math.round(j.size / 1024) + ' КБ';
      if (j.sha256) document.getElementById('sha').textContent = 'SHA-256 ' + j.sha256;
      if (typeof j.url === 'string' && j.url.indexOf(URL_PREFIX) === 0) {
        document.querySelectorAll('.js-download').forEach(function (a) { a.href = j.url; });
      }
    })
    .catch(function () {
      document.getElementById('sha').textContent = 'сумма доступна в launcher.json в репозитории сборки';
    });

  // ---------- копирование адреса сервера ----------
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, fail) {
      var t = document.createElement('textarea');
      t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy') ? ok() : fail(); } catch (e) { fail(e); }
      document.body.removeChild(t);
    });
  }
  var note = document.getElementById('copied');
  ['copy-ip', 'copy-ip2'].forEach(function (id) {
    var b = document.getElementById(id);
    if (!b) return;
    b.addEventListener('click', function () {
      copyText(b.dataset.ip).then(function () {
        note.textContent = 'Адрес сервера скопирован: ' + b.dataset.ip;
      }, function () {
        note.textContent = 'Не удалось скопировать. Адрес: ' + b.dataset.ip;
      });
      clearTimeout(b._t);
      b._t = setTimeout(function () { note.textContent = ''; }, 4000);
    });
  });

  // ---------- пиксельные иконки карточек ----------
  var ICONS = {
    play: ['..X.....', '..XX....', '..XXX...', '..XXXX..', '..XXXX..', '..XXX...', '..XX....', '..X.....'],
    update: ['...XX...', '...XX...', '...XX...', '.XXXXXX.', '..XXXX..', '...XX...', 'XXXXXXXX', 'XXXXXXXX'],
    chip: ['XXXXXXXX', 'X......X', 'X.XXXX.X', 'X.X..X.X', 'X.XXXX.X', 'X......X', 'XXXXXXXX', '........'],
    grid: ['XXX.XXX.', 'XXX.XXX.', 'XXX.XXX.', '........', 'XXX.XXX.', 'XXX.XXX.', 'XXX.XXX.', '........'],
    bars: ['.......X', '.......X', '.....X.X', '.....X.X', '...X.X.X', '...X.X.X', '.X.X.X.X', '.X.X.X.X'],
    user: ['..XXXX..', '..XXXX..', '..XXXX..', '...XX...', '.XXXXXX.', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX'],
    skin: ['..XXXX..', '..X..X..', '..XXXX..', 'XXXXXXXX', 'X.XXXX.X', 'X.XXXX.X', '..X..X..', '..X..X..'],
    doc: ['XXXXXX..', 'X....XX.', 'X.XX.XXX', 'X....XXX', 'X.XXXX.X', 'X......X', 'X.XXXX.X', 'XXXXXXXX']
  };
  document.querySelectorAll('.px[data-ico]').forEach(function (el) {
    var map = ICONS[el.dataset.ico];
    if (!map) return;
    var r = '';
    map.forEach(function (row, y) {
      for (var x = 0; x < 8; x++) if (row[x] === 'X') r += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>';
    });
    el.innerHTML = '<svg viewBox="0 0 8 8" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">' + r + '</svg>';
  });

  // ---------- просмотр скриншотов ----------
  var box = document.getElementById('lightbox');
  var shots = Array.prototype.slice.call(document.querySelectorAll('.shot'));
  var cur = 0;
  function show(i) {
    cur = (i + shots.length) % shots.length;
    var img = shots[cur].querySelector('img');
    var cap = shots[cur].closest('figure').querySelector('figcaption');
    document.getElementById('lb-img').src = img.currentSrc || img.src;
    document.getElementById('lb-img').alt = img.alt;
    var s = cap && cap.querySelector('strong'), d = cap && cap.querySelector('span');
    document.getElementById('lb-cap').textContent = s && d ? s.textContent + ' — ' + d.textContent : img.alt;
  }
  if (box && box.showModal) {
    shots.forEach(function (b, i) { b.addEventListener('click', function () { show(i); box.showModal(); }); });
    box.querySelector('.lb-close').addEventListener('click', function () { box.close(); });
    box.querySelector('.lb-prev').addEventListener('click', function () { show(cur - 1); });
    box.querySelector('.lb-next').addEventListener('click', function () { show(cur + 1); });
    box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') show(cur - 1);
      if (e.key === 'ArrowRight') show(cur + 1);
    });
  }

  // ---------- пиксельная сцена на первом экране (как фон лаунчера) ----------
  var cv = document.getElementById('scene');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var W = 0, H = 0, CELL = 20, t0 = performance.now(), running = false, visible = true;

  function Rnd(seed) {
    var s = seed >>> 0;
    return { next: function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s >>> 8; }, in: function (n) { return this.next() % n; } };
  }
  function rgb(r, g, b) { return 'rgb(' + r + ',' + g + ',' + b + ')'; }
  function mix(a, b, k) { return rgb(Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)); }
  function R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }

  function island(cx, y0, widths, cell, seed) {
    var rnd = Rnd(seed);
    var mid = [rgb(18, 122, 95), rgb(18, 122, 95), rgb(15, 106, 85)];
    var deep = [rgb(11, 74, 71), rgb(11, 74, 71), rgb(14, 90, 85), rgb(8, 55, 54)];
    widths.forEach(function (w, r) {
      var y = y0 + r * cell;
      for (var c = 0; c < w; c++) {
        var x = cx - w * cell / 2 + c * cell, col;
        if (r === 0) col = rgb(34, 199, 146);
        else if (r === 1 && (c < 2 || c >= w - 2 || rnd.in(100) < 18)) col = rgb(34, 199, 146);
        else if (r <= 2) col = mid[rnd.in(3)];
        else col = deep[rnd.in(4)];
        R(x, y, cell, cell, col);
      }
      if (r === 0) for (var c2 = 0; c2 < w; c2 += 3) R(cx - w * cell / 2 + c2 * cell, y, cell, Math.round(cell / 3), rgb(95, 227, 182));
    });
  }

  function crystal(cx, base, widths, cell, glow) {
    var b = mix([76, 141, 255], [120, 170, 255], glow), hi = mix([141, 182, 255], [220, 235, 255], glow);
    var n = widths.length;
    widths.forEach(function (w, k) {
      var y = base - (n - k) * cell, x = cx - w * cell / 2;
      R(x, y, w * cell, cell, b);
      if (w >= 2) R(x, y, cell, cell, hi);
      if (w >= 3) R(x + (w - 1) * cell, y, cell, cell, rgb(47, 111, 237));
    });
  }

  function ground() {
    var cell = CELL, tr = Rnd(17), cols = Math.ceil(W / cell) + 1, back = [4], front = [2], i, r;
    for (i = 1; i < cols; i++) {
      r = tr.in(5); back[i] = Math.max(3, Math.min(5, back[i - 1] + (r === 0 ? -1 : (r === 4 ? 1 : 0))));
      r = tr.in(4); front[i] = Math.max(2, Math.min(3, front[i - 1] + (r === 0 ? 1 : (r === 1 ? -1 : 0))));
    }
    for (i = 0; i < cols; i++) R(i * cell, H - back[i] * cell, cell, back[i] * cell, rgb(10, 51, 53));
    return { front: front, cols: cols, tr: tr };
  }
  function groundFront(g) {
    var cell = CELL, i, k;
    for (i = 0; i < g.cols; i++) {
      var top = H - g.front[i] * cell;
      R(i * cell, top, cell, cell, rgb(31, 180, 135));
      R(i * cell, top + cell, cell, cell, rgb(15, 106, 85));
      R(i * cell, top + 2 * cell, cell, H - top - 2 * cell, rgb(10, 63, 62));
    }
    for (k = 0; k < Math.ceil(g.cols / 8); k++) { i = g.tr.in(g.cols); R(i * cell, H - g.front[i] * cell, cell / 2, Math.round(cell * 0.3), rgb(79, 221, 176)); }
    for (k = 0; k < Math.ceil(g.cols / 20); k++) { i = g.tr.in(g.cols); R(i * cell + 4, H - g.front[i] * cell + 2 * cell + 4, Math.round(cell * 0.6), Math.round(cell * 0.6), rgb(76, 141, 255)); }
    return g;
  }

  var STARS = [[.07, .10], [.17, .06], [.26, .20], [.38, .08], [.5, .05], [.6, .2], [.82, .07], [.93, .18], [.12, .36], [.46, .3], [.05, .55], [.96, .5], [.24, .6], [.47, .62], [.7, .1], [.98, .3], [.33, .45], [.74, .4]];
  var SPARKS = [[.84, 0, 0], [.88, 1, .2], [.93, 2, .45], [.78, 1, .6], [.97, 0, .8], [.72, 2, .3]];
  var SPARK_COL = [[43, 217, 159], [76, 141, 255], [141, 245, 208]];

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    var u = CELL / 20, i;
    // звёзды
    var sr = Rnd(5);
    STARS.forEach(function (s, idx) {
      var sz = sr.in(3) ? 4 : 6, a = 30 + sr.in(3) * 18;
      var tw = 0.5 + 0.5 * Math.sin(t * (0.9 + 0.31 * (idx % 5)) + idx * 1.9);
      ctx.globalAlpha = Math.min(1, a / 100 * (0.35 + 1.05 * tw));
      R(s[0] * W, s[1] * H, sz * u, sz * u, rgb(191, 239, 221));
    });
    ctx.globalAlpha = 1;
    // облака
    [[.82, 120, 90, 16, 7], [.52, 98, 70, 14, 4]].forEach(function (c) {
      var span = W + 240, x = ((c[0] * W + 120 + t * c[4]) % span) - 120;
      x = Math.round(x / 2) * 2;
      R(x, c[1] * u, c[2] * u, c[3] * u, rgb(20, 70, 112));
      R(x + c[2] * u / 4, c[1] * u - c[3] * u, c[2] * u * 5 / 9, c[3] * u, rgb(20, 70, 112));
    });
    // острова
    var b1 = Math.round(Math.sin(t * 6.283 / 5.2) * 5), b2 = Math.round(Math.sin(t * 6.283 / 4.3 + 1.7) * 4);
    island(W * 0.955, 70 + b1, [5, 5, 4, 3, 2, 1], Math.round(10 * u), 9);
    if (W >= 900) island(W * 0.52, 36 + b2, [6, 6, 5, 4, 3, 2, 1], Math.round(8 * u), 3);
    // земля и кристаллы
    var g = ground();
    var glow = 0.5 + 0.5 * Math.sin(t * 1.7), cell14 = Math.round(14 * u), cell12 = Math.round(12 * u);
    var base = H - 3 * CELL + 6;
    var cx = W * 0.8;
    crystal(cx, base, [1, 2, 3, 3, 3, 3, 3, 2, 1], cell14, glow);
    crystal(cx + 44 * u, base, [1, 2, 2, 2, 2, 1], cell12, 1 - glow);
    crystal(cx - 44 * u, base, [1, 2, 2, 2, 1], cell12, glow);
    groundFront(g);
    // искры
    SPARKS.forEach(function (s, k) {
      var ph = (t * 0.28 + k * 0.143 + s[2]) % 1, a = Math.sin(Math.PI * ph);
      ctx.globalAlpha = Math.max(0, a);
      var c = SPARK_COL[s[1]];
      R(s[0] * W, base - 20 - ph * 150 * u, 8 * u, 8 * u, rgb(c[0], c[1], c[2]));
    });
    ctx.globalAlpha = 1;
  }

  function resize() {
    var r = cv.parentElement.getBoundingClientRect();
    W = cv.width = Math.max(1, Math.round(r.width));
    H = cv.height = Math.max(1, Math.round(r.height));
    CELL = W < 640 ? 14 : 20;
    draw((performance.now() - t0) / 1000);
  }

  var last = 0;
  function frame(now) {
    if (!running) return;
    if (now - last > 32) { last = now; draw((now - t0) / 1000); }
    requestAnimationFrame(frame);
  }
  function start() { if (!reduce && !running && visible && !document.hidden) { running = true; requestAnimationFrame(frame); } }
  function stop() { running = false; }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; visible ? start() : stop(); }).observe(cv.parentElement);
  }
  resize();
  start();
})();
