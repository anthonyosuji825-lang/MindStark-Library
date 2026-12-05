/* MindStark genres: the one list every page uses.
   To add or rename a genre, edit the LIST below and nothing else.
   A book can carry 1 to 3 genres (the first is its main genre).
   Row: [label, topic, icon, group, gutenbergWord]
     label         what readers and writers see
     topic         the value Browse uses for the button (and ?subject= links)
     group         'F' fiction, 'N' non-fiction, 'O' other (still a normal genre)
     gutenbergWord the word the free Project Gutenberg catalogue understands, when it differs from topic */
(function () {
  var MAX = 3;
  var LIST = [
    ['Romance', 'romance', '💛', 'F'],
    ['Mystery', 'mystery', '🔍', 'F'],
    ['Thriller', 'thriller', '⚡', 'F'],
    ['Crime', 'crime', '🕵️', 'F', 'detective and mystery'],
    ['Horror', 'horror', '👻', 'F'],
    ['Fantasy', 'fantasy', '🐉', 'F'],
    ['Sci-Fi', 'science fiction', '🚀', 'F'],
    ['Dystopian', 'dystopian', '🏚️', 'F', 'dystopia'],
    ['Supernatural', 'supernatural', '🔮', 'F'],
    ['Adventure', 'adventure', '⚔️', 'F'],
    ['Action', 'action', '💥', 'F', 'adventure'],
    ['Historical', 'historical', '🏰', 'F', 'historical fiction'],
    ['Literary Fiction', 'literary fiction', '🖋️', 'F', 'fiction'],
    ['Drama', 'drama', '🎬', 'F'],
    ['Comedy', 'comedy', '😂', 'F', 'humor'],
    ['Young Adult', 'young adult', '🌱', 'F', 'juvenile fiction'],
    ['Short Stories', 'short stories', '📝', 'F'],
    ['African Literature', 'african literature', '🥁', 'F', 'africa'],
    ['Classics', 'classics', '🏺', 'F', 'fiction'],
    ['Children', 'children', '🧒', 'O'],
    ['Poetry', 'poetry', '🎭', 'O'],
    ['Biography', 'biography', '📜', 'N'],
    ['Memoir', 'memoir', '🪞', 'N', 'biography'],
    ['History', 'history', '🌍', 'N'],
    ['Science', 'science', '🔬', 'N'],
    ['Philosophy', 'philosophy', '🤔', 'N'],
    ['Self-Help', 'self-help', '🌟', 'N', 'conduct of life'],
    ['Business', 'business', '💼', 'N'],
    ['Religion & Spirituality', 'religion', '🕊️', 'N'],
    ['Health & Wellness', 'health', '🩺', 'N'],
    ['Technology', 'technology', '💻', 'N'],
    ['Education', 'education', '🎓', 'N'],
    ['Politics', 'politics', '🏛️', 'N'],
    ['Travel', 'travel', '🧭', 'N'],
    ['Art & Culture', 'art', '🎨', 'N'],
    ['Cooking', 'cooking', '🍳', 'N'],
    ['Sports', 'sports', '🏅', 'N']
  ].map(function (r) { return { label: r[0], topic: r[1], icon: r[2], group: r[3], gb: r[4] || r[1] }; });

  /* Browse topics that also match another genre word (the History button also finds "Historical" books) */
  var ALSO = { history: ['Historical'] };

  var byLabel = {}, byTopic = {};
  LIST.forEach(function (g) { byLabel[g.label.toLowerCase()] = g; byTopic[g.topic] = g; });

  function labels() { return LIST.map(function (g) { return g.label; }); }

  /* Clean a list coming from the page or the database: known labels only, no repeats, at most MAX */
  function clean(arr) {
    var out = [];
    (arr || []).forEach(function (x) {
      var g = byLabel[String(x || '').trim().toLowerCase()];
      var v = g ? g.label : String(x || '').trim();     // keep an unknown old label rather than lose it
      if (v && out.indexOf(v) < 0) out.push(v);
    });
    return out.slice(0, MAX);
  }

  /* The genres of a book row: the new list if it has one, otherwise the old single genre */
  function of(book) {
    if (!book) return [];
    if (Array.isArray(book.genres) && book.genres.length) return clean(book.genres);
    return book.genre ? [String(book.genre)] : [];
  }

  /* Which Inkwell genre labels does a Browse topic stand for? */
  function labelsForTopic(topic) {
    var t = String(topic || '').toLowerCase();
    if (!t) return [];
    if (t === 'fiction') return LIST.filter(function (g) { return g.group === 'F'; }).map(function (g) { return g.label; });
    var g = byTopic[t], out = g ? [g.label] : [];
    (ALSO[t] || []).forEach(function (l) { out.push(l); });
    return out;
  }

  /* The word to send to Project Gutenberg for a Browse topic */
  function gutenbergWord(topic) {
    var t = String(topic || '').toLowerCase();
    return byTopic[t] ? byTopic[t].gb : topic;
  }

  /* ── Picker: 1 to 3 genres, shown as chips with an "Add genre" list ── */
  function injectStyle() {
    if (document.getElementById('msg-style')) return;
    var st = document.createElement('style'); st.id = 'msg-style';
    st.textContent =
      '.gpick{position:relative;display:block}' +
      '.gpick-row{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center}' +
      '.gpick-chip{display:inline-flex;align-items:center;gap:.35rem;padding:.3rem .45rem .3rem .75rem;border-radius:50px;border:1px solid var(--border-bright,rgba(200,150,62,.45));background:color-mix(in srgb,var(--gold,#c8963e) 14%,transparent);color:var(--text,#2c1e0f);font:600 .8rem "DM Sans",sans-serif}' +
      '.gpick-chip button{border:0;background:none;color:inherit;cursor:pointer;font-size:1rem;line-height:1;padding:.05rem .25rem;border-radius:50%;opacity:.7}' +
      '.gpick-chip button:hover,.gpick-chip button:focus-visible{opacity:1;background:rgba(200,150,62,.25);outline:none}' +
      '.gpick-chip.main::after{content:"main";font-size:.62rem;text-transform:uppercase;letter-spacing:.06em;opacity:.6;margin-left:.1rem}' +
      '.gpick-add{border:1px dashed var(--border-bright,rgba(200,150,62,.55));background:transparent;color:var(--muted,#7a6652);cursor:pointer;padding:.32rem .8rem;border-radius:50px;font:600 .8rem "DM Sans",sans-serif}' +
      '.gpick-add:hover,.gpick-add:focus-visible{color:var(--gold-deep,#9a6f1f);border-color:var(--gold,#c8963e);outline:none}' +
      '.gpick-hint{font-size:.72rem;color:var(--muted,#7a6652);margin-top:.4rem}' +
      '.gpick-pop{position:absolute;z-index:60;left:0;top:calc(100% + 4px);width:min(300px,86vw);max-height:300px;display:flex;flex-direction:column;background:var(--card-bg,#fff);color:var(--text,#2c1e0f);border:1px solid var(--border-bright,rgba(200,150,62,.45));border-radius:14px;box-shadow:0 18px 48px rgba(20,12,5,.28);overflow:hidden}' +
      '.gpick-pop[hidden]{display:none}' +
      '.gpick-pop input{border:0;border-bottom:1px solid var(--border,rgba(200,150,62,.25));padding:.65rem .85rem;font:inherit;font-size:.88rem;background:transparent;color:inherit;outline:none}' +
      '.gpick-list{overflow:auto;padding:.3rem}' +
      '.gpick-grp{font:700 .66rem "DM Sans",sans-serif;text-transform:uppercase;letter-spacing:.09em;color:var(--muted,#7a6652);padding:.55rem .6rem .2rem}' +
      '.gpick-opt{display:flex;align-items:center;gap:.5rem;width:100%;text-align:left;border:0;background:none;color:inherit;padding:.45rem .6rem;border-radius:8px;font:500 .86rem "DM Sans",sans-serif;cursor:pointer}' +
      '.gpick-opt:hover,.gpick-opt:focus-visible{background:color-mix(in srgb,var(--gold,#c8963e) 14%,transparent);outline:none}' +
      '.gpick-opt[aria-pressed="true"]{font-weight:700}' +
      '.gpick-opt[aria-pressed="true"]::after{content:"✓";margin-left:auto;color:var(--gold-deep,#9a6f1f)}' +
      '.gpick-opt[disabled]{opacity:.4;cursor:not-allowed}' +
      '.gpick.is-disabled{opacity:.7;pointer-events:none}' +
      '.gpick.is-disabled .gpick-add,.gpick.is-disabled .gpick-chip button{display:none}';
    document.head.appendChild(st);
  }

  function mk(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  function picker(el, opts) {
    opts = opts || {};
    injectStyle();
    var max = opts.max || MAX, sel = [], off = false;
    el.classList.add('gpick');
    el.textContent = '';
    var row = mk('div', 'gpick-row'), hint = mk('div', 'gpick-hint');
    var add = mk('button', 'gpick-add', '+ Add genre'); add.type = 'button'; add.setAttribute('aria-haspopup', 'listbox'); add.setAttribute('aria-expanded', 'false');
    var pop = mk('div', 'gpick-pop'); pop.hidden = true;
    var q = mk('input'); q.type = 'text'; q.placeholder = 'Search genres…'; q.setAttribute('aria-label', 'Search genres'); q.autocomplete = 'off';
    var list = mk('div', 'gpick-list'); list.setAttribute('role', 'listbox');
    pop.append(q, list);
    el.append(row, hint, pop);

    function fire() { el.dispatchEvent(new Event('change', { bubbles: true })); }
    function close() { pop.hidden = true; add.setAttribute('aria-expanded', 'false'); }
    function paintList() {
      var f = q.value.trim().toLowerCase();
      list.textContent = '';
      [['F', 'Fiction'], ['N', 'Non-fiction'], ['O', 'Other']].forEach(function (grp) {
        var items = LIST.filter(function (g) { return g.group === grp[0] && (!f || g.label.toLowerCase().indexOf(f) >= 0); });
        if (!items.length) return;
        list.appendChild(mk('div', 'gpick-grp', grp[1]));
        items.forEach(function (g) {
          var on = sel.indexOf(g.label) >= 0;
          var b = mk('button', 'gpick-opt'); b.type = 'button'; b.setAttribute('role', 'option'); b.setAttribute('aria-pressed', on ? 'true' : 'false');
          b.append(mk('span', '', g.icon), mk('span', '', g.label));
          if (!on && sel.length >= max) b.disabled = true;
          b.addEventListener('click', function () { toggle(g.label); paintList(); });
          list.appendChild(b);
        });
      });
      if (!list.firstChild) list.appendChild(mk('div', 'gpick-grp', 'No match'));
    }
    function paint() {
      row.textContent = '';
      sel.forEach(function (l, i) {
        var c = mk('span', 'gpick-chip' + (i === 0 && sel.length > 1 ? ' main' : ''));
        c.appendChild(mk('span', '', l));
        var x = mk('button', '', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Remove ' + l);
        x.addEventListener('click', function () { toggle(l); });
        c.appendChild(x); row.appendChild(c);
      });
      if (sel.length < max) row.appendChild(add);
      hint.textContent = sel.length
        ? sel.length + ' of ' + max + (sel.length > 1 ? ' · the first one is the main genre' : '')
        : 'Pick at least 1 and up to ' + max + '.';
      el.classList.toggle('is-disabled', off);
    }
    function toggle(l) {
      var i = sel.indexOf(l);
      if (i >= 0) sel.splice(i, 1); else if (sel.length < max) sel.push(l); else return;
      paint(); fire();
      if (sel.length >= max) close();
    }
    add.addEventListener('click', function () {
      if (off) return;
      if (!pop.hidden) { close(); return; }
      q.value = ''; paintList(); pop.hidden = false; add.setAttribute('aria-expanded', 'true'); q.focus();
    });
    q.addEventListener('input', paintList);
    pop.addEventListener('keydown', function (e) { if (e.key === 'Escape') { close(); add.focus(); } });
    document.addEventListener('pointerdown', function (e) { if (!pop.hidden && !el.contains(e.target)) close(); });

    el.getGenres = function () { return sel.slice(); };
    el.setGenres = function (arr) { sel = clean(arr).slice(0, max); paint(); close(); };
    Object.defineProperty(el, 'disabled', { get: function () { return off; }, set: function (v) { off = !!v; if (off) close(); paint(); }, configurable: true });
    paint();
    return el;
  }

  window.MSGenres = { MAX: MAX, LIST: LIST, labels: labels, clean: clean, of: of, labelsForTopic: labelsForTopic, gutenbergWord: gutenbergWord, picker: picker };
})();
