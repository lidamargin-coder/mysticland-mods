(function () {
  'use strict';

  var JSON_URL = 'https://raw.githubusercontent.com/lidamargin-coder/mysticland-mods/main/launcher.json';
  var URL_PREFIX = 'https://raw.githubusercontent.com/lidamargin-coder/';

  // ---------- версия, размер и контрольная сумма из launcher.json ----------
  fetch(JSON_URL, { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
    .then(function (j) {
      if (j.version) document.getElementById('ver').textContent = 'версия ' + j.version;
      if (j.size) document.getElementById('size').textContent = (j.size / 1048576).toFixed(1).replace('.', ',') + ' МБ';
      if (j.sha256) document.getElementById('sha').textContent = 'SHA-256 ' + j.sha256;
      if (typeof j.url === 'string' && j.url.indexOf(URL_PREFIX) === 0) {
        document.querySelectorAll('.js-download').forEach(function (a) { a.href = j.url; });
      }
    })
    .catch(function () {
      document.getElementById('sha').textContent = 'сумма есть в launcher.json в репозитории сборки';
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
  var note = document.querySelector('.copied');
  var timer = 0;
  document.querySelectorAll('[data-ip]').forEach(function (b) {
    b.addEventListener('click', function () {
      var label = b.querySelector('span') || b;
      var before = label.textContent;
      function say(done) {
        note.textContent = done ? 'Адрес скопирован: ' + b.dataset.ip : 'Не удалось скопировать. Адрес: ' + b.dataset.ip;
        if (done) label.textContent = 'Скопировано';
        clearTimeout(timer);
        timer = setTimeout(function () { note.textContent = ''; }, 4000);
        setTimeout(function () { if (label.textContent === 'Скопировано') label.textContent = before; }, 2000);
      }
      if (label.textContent === 'Скопировано') return;
      copyText(b.dataset.ip).then(function () { say(true); }, function () { say(false); });
    });
  });

  // ---------- просмотр скриншотов ----------
  var box = document.getElementById('lightbox');
  var shots = Array.prototype.slice.call(document.querySelectorAll('.shot'));
  var cur = 0;
  function show(i) {
    cur = (i + shots.length) % shots.length;
    var img = shots[cur].querySelector('img');
    var big = document.getElementById('lb-img');
    big.src = img.currentSrc || img.src;
    big.alt = img.alt;
    document.getElementById('lb-cap').textContent = shots[cur].parentElement.querySelector('figcaption').textContent;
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
})();
