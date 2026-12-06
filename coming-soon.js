/*
═══════════════════════════════════════════════════════════════
  MindStark Library — Coming Soon slider (Browse page)
  coming-soon.js

  Cards come from the inkwell_coming_soon table, which the editorial
  team manages on inkwell-coming-soon.html. Nothing is hardcoded.
  The database only returns live entries that have not been released
  yet, so a card drops off by itself after its release date.

  Loaded by supabase.js on browse.html. Until real data arrives the
  section stays hidden (supabase.js adds #cs-prehide), so no stale
  cards ever flash on screen.
═══════════════════════════════════════════════════════════════
*/
(function () {
  'use strict';

  var section = document.querySelector('.coming-soon-section');
  var oldWrap = section && section.querySelector('.cs-track-wrap');
  if (!section || !oldWrap) return;

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
                'August', 'September', 'October', 'November', 'December'];

  /* Covers: a file this site uploaded, or a plain file name in the site root. */
  var COVER_OK = [
    /^https:\/\/wgcpuohwyarhjlndmnlj\.supabase\.co\/storage\/v1\/object\/public\/inkwell-files\/coming-soon\/[\w.\-]+$/,
    /^[\w\-]+\.(png|jpe?g|webp|gif)$/i
  ];

  function dateLabel(iso, monthOnly) {
    var p = String(iso || '').split('-');
    if (p.length !== 3) return '';
    var y = +p[0], m = +p[1] - 1, d = +p[2];
    if (!(m >= 0 && m < 12)) return '';
    return monthOnly ? MONTHS[m] + ' ' + y : d + ' ' + MONTHS[m].slice(0, 3) + ' ' + y;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function buildCard(b) {
    var card = el('div', 'cs-card');
    var cover = el('div', 'cs-cover');

    var okCover = b.cover_url && COVER_OK.some(function (re) { return re.test(b.cover_url); });
    if (okCover) {
      var img = document.createElement('img');
      img.src = b.cover_url;
      img.alt = b.title;
      img.loading = 'eager';   /* covers are small, so load the whole row at once */
      img.decoding = 'async';
      img.onerror = function () { img.style.display = 'none'; cover.classList.add('cs-noimg'); };
      cover.appendChild(img);
    } else {
      cover.classList.add('cs-noimg');
    }
    cover.appendChild(el('span', 'cs-fallback-title', b.title));
    cover.appendChild(el('span', 'cs-ribbon', '★ Original'));
    var when = dateLabel(b.release_date, b.month_only);
    if (when) cover.appendChild(el('span', 'cs-date-pill', when));

    var info = el('div', 'cs-info');
    if (b.genres) info.appendChild(el('div', 'cs-genre', b.genres));
    info.appendChild(el('div', 'cs-book-title', b.title));
    if (b.author) info.appendChild(el('div', 'cs-author', b.author));
    if (b.description) info.appendChild(el('div', 'cs-synopsis', b.description));

    card.appendChild(cover);
    card.appendChild(info);
    return card;
  }

  /* Small style add-on for covers that have no picture yet. */
  var css = document.createElement('style');
  css.textContent =
    '.cs-fallback-title{display:none}' +
    '.cs-cover.cs-noimg{background:linear-gradient(145deg,#5c3a2a,#2b1d10);display:flex;align-items:center;justify-content:center;padding:1.2rem;text-align:center}' +
    '.cs-cover.cs-noimg .cs-fallback-title{display:block;font-family:"Playfair Display",serif;font-weight:900;font-size:1.05rem;line-height:1.25;color:#f5f0e8}';
  document.head.appendChild(css);

  /* ── Slider (same behaviour as before: sliding row, dots, 4s autoplay, swipe) ── */
  function mount(books) {
    var oldPrev = document.getElementById('csPrev');
    var oldNext = document.getElementById('csNext');
    var oldDots = document.getElementById('csDots');

    /* Replace the old nodes so the old hardcoded slider's listeners go with them. */
    var wrap = el('div', 'cs-track-wrap');
    var track = el('div', 'cs-track');
    track.id = 'csTrack';
    books.forEach(function (b) { track.appendChild(buildCard(b)); });
    wrap.appendChild(track);
    oldWrap.replaceWith(wrap);

    var prevBtn = oldPrev.cloneNode(true);
    var nextBtn = oldNext.cloneNode(true);
    oldPrev.replaceWith(prevBtn);
    oldNext.replaceWith(nextBtn);
    var dotsEl = el('div', 'cs-dots');
    dotsEl.id = 'csDots';
    if (oldDots) oldDots.replaceWith(dotsEl); else section.appendChild(dotsEl);

    var cards = track.querySelectorAll('.cs-card');
    var total = cards.length;
    var gap = 20, current = 0, visible = 1, cardW = 220, timer = null;

    function measure() {
      cardW = cards[0] ? cards[0].getBoundingClientRect().width || 220 : 220;
      var w = wrap.getBoundingClientRect().width;
      visible = Math.max(1, Math.floor((w + gap) / (cardW + gap)));
    }
    function buildDots() {
      dotsEl.innerHTML = '';
      var pages = Math.ceil(total / visible);
      for (var i = 0; i < pages; i++) {
        (function (page) {
          var d = el('button', 'cs-dot' + (page === 0 ? ' active' : ''));
          d.setAttribute('aria-label', 'Slide ' + (page + 1));
          d.addEventListener('click', function () { goTo(page * visible); });
          dotsEl.appendChild(d);
        })(i);
      }
    }
    function goTo(idx) {
      var maxPage = Math.max(0, Math.ceil(total / visible) - 1);
      var page = Math.max(0, Math.min(Math.floor(idx / visible), maxPage));
      current = page * visible;
      track.style.transform = 'translateX(-' + (current * (cardW + gap)) + 'px)';
      prevBtn.disabled = current === 0;
      nextBtn.disabled = current + visible >= total;
      var dots = dotsEl.querySelectorAll('.cs-dot');
      for (var i = 0; i < dots.length; i++) dots[i].classList.toggle('active', i === page);
    }
    function recalc() {
      measure();
      buildDots();
      goTo(current);
      /* Nothing to slide through: hide arrows and dots. */
      var single = total <= visible;
      prevBtn.parentElement.style.visibility = single ? 'hidden' : '';
      dotsEl.style.display = single ? 'none' : '';
    }
    function next() { goTo(current + visible >= total ? 0 : current + visible); }
    function startAuto() {
      stopAuto();
      if (total > visible && !matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(next, 4000);
    }
    function stopAuto() { if (timer) { clearInterval(timer); timer = null; } }

    prevBtn.addEventListener('click', function () { goTo(current - visible); });
    nextBtn.addEventListener('click', function () { goTo(current + visible); });
    wrap.addEventListener('mouseenter', stopAuto);
    wrap.addEventListener('mouseleave', startAuto);
    var tx = 0;
    track.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; }, { passive: true });
    track.addEventListener('touchend', function (e) {
      var diff = tx - e.changedTouches[0].clientX;
      if (Math.abs(diff) > 40) goTo(diff > 0 ? current + visible : current - visible);
    });
    document.addEventListener('visibilitychange', function () { document.hidden ? stopAuto() : startAuto(); });
    window.addEventListener('resize', function () { recalc(); startAuto(); });

    recalc();
    startAuto();
  }

  function reveal() {
    var hide = document.getElementById('cs-prehide');
    if (hide) hide.remove();
  }

  function load() {
    window._sb
      .from('inkwell_coming_soon')
      .select('id,title,author,genres,description,cover_url,release_date,month_only')
      .order('release_date', { ascending: true })
      .then(function (res) {
        var books = res && res.data;
        if (res.error || !books || !books.length) return;   /* nothing live: the section stays hidden */
        mount(books);
        reveal();
      })
      .catch(function () { /* section stays hidden */ });
  }

  /* supabase.js creates window._sb once the SDK has loaded. */
  if (window._sb) load();
  else document.addEventListener('supabase:ready', load, { once: true });
})();