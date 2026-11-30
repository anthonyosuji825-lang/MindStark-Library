/* Shown inside the Inkwell writing page:
   - while a resignation is in its notice period: a banner with the end date and a link to manage it
   - otherwise: a small "Creator account" link that leads to the resignation page.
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
    a.href = 'inkwell-resign.html'; a.textContent = 'Creator account';
    a.setAttribute('aria-label', 'Creator account and resignation');
    css(a, 'position:fixed;left:.8rem;bottom:.7rem;z-index:30;font:600 .72rem "DM Sans",sans-serif;color:#7a6652;background:rgba(255,255,255,.85);border:1px solid rgba(200,150,62,.3);padding:.3rem .7rem;border-radius:50px;text-decoration:none;opacity:.8');
    document.body.append(a);
  }

  start();
})();
