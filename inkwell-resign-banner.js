/* Shown inside the Inkwell writing page:
   - while a resignation is in its notice period: a banner with the end date and a link to manage it
   - otherwise: a "Creator account" button (a tab at the right of the ribbon in the story workspace on desktop; floating bottom-left in the blog workspace; at the foot of the chapters sheet on phones).
   All text is set with textContent; nothing from the database is ever treated as HTML. */
(function () {
  function start() {
    if (!window._sb) return document.addEventListener('supabase:ready', start, { once: true });
    window._sb.auth.getUser().then(function (res) {
      var user = res && res.data && res.data.user;
      if (!user) return;
      window._sb.from('inkwell_creators').select('id').eq('user_id', user.id).maybeSingle().then(function (c) {
        if (!c || !c.data) return;
        window._sb.from('inkwell_resignations').select('status,effective_at').eq('user_id', user.id).in('status', ['notice', 'completed']).maybeSingle().then(function (r) {
          show(r && r.data);
        }, function () {});
      }, function () {});
    }, function () {});
  }

  function css(el, s) { el.style.cssText = s; return el; }

  function show(r) {
    var a;
    if (r) {
      var done = r.status === 'completed';
      var bar = css(document.createElement('div'), 'position:sticky;top:0;z-index:90;background:#8a2a1a;color:#fff;font:600 .85rem/1.4 "DM Sans",sans-serif;padding:.6rem 1rem;text-align:center');
      bar.setAttribute('role', 'status');
      bar.append(document.createTextNode(done
        ? 'You have resigned as a creator. Your tools are switched off. '
        : 'You have resigned. Your tools are off and your work comes down on ' + new Date(r.effective_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) + '. '));
      a = document.createElement('a');
      a.href = 'inkwell-resign.html'; a.textContent = done ? 'View details' : 'Manage or cancel';
      css(a, 'color:#fff;text-decoration:underline');
      bar.append(a);
      document.body.insertBefore(bar, document.body.firstChild);
      return;
    }
    a = document.createElement('a');
    a.href = 'inkwell-resign.html'; a.id = 'ca-link'; a.className = 'ca-link';
    a.setAttribute('aria-label', 'Creator account and resignation');
    var ic = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ic.setAttribute('width', '16'); ic.setAttribute('height', '16'); ic.setAttribute('viewBox', '0 0 24 24'); ic.setAttribute('fill', 'none');
    ic.setAttribute('stroke', 'currentColor'); ic.setAttribute('stroke-width', '2'); ic.setAttribute('stroke-linecap', 'round'); ic.setAttribute('stroke-linejoin', 'round'); ic.setAttribute('aria-hidden', 'true');
    ['M20 21v-1a6 6 0 0 0-6-6h-4a6 6 0 0 0-6 6v1', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'].forEach(function (d) {
      var pa = document.createElementNS('http://www.w3.org/2000/svg', 'path'); pa.setAttribute('d', d); ic.appendChild(pa);
    });
    var lb = document.createElement('span'); lb.textContent = 'Creator account';
    a.append(ic, lb);

    var st = document.createElement('style');
    st.textContent = '.ca-link{display:inline-flex;align-items:center;gap:.45rem;font:600 .82rem "DM Sans",sans-serif;color:var(--brown,#3b2a1a);background:var(--card-bg,#fff);border:1px solid var(--border-bright,rgba(200,150,62,.45));padding:.5rem .95rem;border-radius:50px;text-decoration:none;white-space:nowrap;transition:background .15s,color .15s,border-color .15s}' +
      '.ca-link:hover,.ca-link:focus-visible{background:var(--gold,#c8963e);border-color:var(--gold,#c8963e);color:#fff;outline:none}' +
      '.ca-link.ca-float{position:fixed;left:.9rem;bottom:.8rem;z-index:30;box-shadow:0 4px 14px rgba(59,42,26,.18)}' +
      '.ca-link.ca-ribbon{margin-left:auto;flex-shrink:0}' +
      '@media(max-width:600px){.ca-link{min-height:40px}}';
    document.head.appendChild(st);
    document.body.append(a);

    // Story workspace on desktop: a tab at the right of the ribbon. Blog workspace and phones: floating at the bottom left.
    var mq = window.matchMedia('(min-width:768px)');
    function place() {
      var ribbon = document.getElementById('ws-tabs');
      var inRibbon = mq.matches && ribbon && !ribbon.hidden && !document.body.classList.contains('blogs-mode');
      if (inRibbon) { if (a.parentNode !== ribbon) ribbon.appendChild(a); a.className = 'ca-link ca-ribbon'; }
      else {
        var foot = mq.matches ? null : document.querySelector('.sidebar-panel .panel-footer');
        if (foot && !document.body.classList.contains('blogs-mode')) { if (a.parentNode !== foot) foot.appendChild(a); a.className = 'ca-link ca-row'; }
        else { if (a.parentNode !== document.body) document.body.appendChild(a); a.className = 'ca-link ca-float'; }
      }
    }
    place();
    if (mq.addEventListener) mq.addEventListener('change', place);
    new MutationObserver(place).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    var rb = document.getElementById('ws-tabs');
    if (rb) new MutationObserver(place).observe(rb, { attributes: true, attributeFilter: ['hidden', 'class'] });
  }

  start();
})();