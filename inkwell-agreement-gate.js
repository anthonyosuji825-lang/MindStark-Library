/* Creator Agreement prompt for the Inkwell writing page.
   If the signed-in creator has not accepted the current version of the agreement, show a short summary with an
   Accept button (and a bar they can come back to). The database refuses to submit a book or publish a post until
   the agreement is accepted, so this is the place where they do it. All text is set with textContent. */
(function () {
  var version = null, modal = null, bar = null;

  function el(tag, css, text) { var n = document.createElement(tag); if (css) n.style.cssText = css; if (text != null) n.textContent = text; return n; }

  function start() {
    if (!window._sb) return document.addEventListener('supabase:ready', start, { once: true });
    window._sb.auth.getUser().then(function (res) {
      var user = res && res.data && res.data.user; if (!user) return;
      window._sb.from('inkwell_creators').select('id').eq('user_id', user.id).maybeSingle().then(function (c) {
        if (!c || !c.data) return;
        window._sb.rpc('inkwell_has_accepted_agreement').then(function (r) {
          if (!r || r.error || r.data === true) return;
          window._sb.rpc('inkwell_agreement_version').then(function (v) {
            if (!v || v.error || !v.data) return;
            version = v.data;
            showBar();
            var seen = false; try { seen = sessionStorage.getItem('ms_agreement_later') === '1'; } catch (e) {}
            if (!seen) openModal();
          }, function () {});
        }, function () {});
      }, function () {});
    }, function () {});
  }

  function showBar() {
    bar = el('div', 'background:#7a4a0c;color:#fff;font:600 .85rem/1.4 "DM Sans",sans-serif;padding:.55rem 1rem;text-align:center');
    bar.setAttribute('role', 'status');
    bar.append(document.createTextNode('Please accept the Creator Agreement to send books for review or publish posts. '));
    var b = el('button', 'background:none;border:0;color:#fff;text-decoration:underline;font:inherit;cursor:pointer;padding:0', 'Review and accept');
    b.type = 'button'; b.addEventListener('click', openModal);
    bar.append(b);
    document.body.insertBefore(bar, document.body.firstChild);
  }

  function closeModal(later) {
    if (later) { try { sessionStorage.setItem('ms_agreement_later', '1'); } catch (e) {} }
    if (modal) { modal.remove(); modal = null; }
  }

  function openModal() {
    if (modal) return;
    modal = el('div', 'position:fixed;inset:0;z-index:3000;background:rgba(20,12,5,.62);display:flex;align-items:center;justify-content:center;padding:1rem');
    modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', 'Creator Agreement');
    var box = el('div', 'background:var(--card-bg,#fff);color:var(--text,#2c1e0f);border:1px solid var(--border-bright,rgba(200,150,62,.4));border-radius:20px;max-width:480px;width:100%;max-height:90vh;overflow:auto;padding:1.6rem;font-family:"DM Sans",sans-serif;box-shadow:0 30px 80px rgba(0,0,0,.4)');
    box.append(el('div', 'font:900 1.35rem "Playfair Display",serif;color:var(--brown,#3b2a1a);margin-bottom:.3rem', 'Creator Agreement'));
    box.append(el('div', 'font-size:.82rem;color:var(--muted,#7a6652);margin-bottom:.9rem', 'Version ' + version));
    var ul = el('ul', 'padding-left:1.1rem;display:grid;gap:.4rem;font-size:.9rem;margin-bottom:1rem');
    ['You keep ownership of your work.',
     'Books are exclusive to MindStark while published; blog posts are not.',
     'Publish only original work and follow the content rules.',
     'You can resign any time: 30 days\u2019 notice for writers, 7 for bloggers.',
     'Earnings, when they start, go to your MindStark Wallet.'].forEach(function (t) { ul.append(el('li', '', t)); });
    box.append(ul);
    var link = el('a', 'color:var(--gold,#c8963e);font-size:.9rem', 'Read the full agreement');
    link.href = 'inkwell-agreement.html'; link.target = '_blank'; link.rel = 'noopener';
    box.append(link);

    var row = el('label', 'display:flex;gap:.6rem;align-items:flex-start;font-size:.9rem;margin:1rem 0');
    var cb = el('input', 'margin-top:.3rem;accent-color:#c8963e'); cb.type = 'checkbox';
    row.append(cb, el('span', '', 'I have read the Creator Agreement and I agree to it.'));
    box.append(row);

    var msg = el('div', 'font-size:.85rem;color:#b4321f;min-height:1.2em;margin-bottom:.4rem');
    msg.setAttribute('role', 'alert');
    var actions = el('div', 'display:flex;gap:.7rem;flex-wrap:wrap');
    var ok = el('button', 'border:0;border-radius:50px;padding:.7rem 1.4rem;font:600 .9rem "DM Sans",sans-serif;background:#3b2a1a;color:#f5f0e8;cursor:pointer', 'Accept');
    ok.type = 'button'; ok.disabled = true; ok.style.opacity = '.5';
    var later = el('button', 'border:1px solid rgba(200,150,62,.4);border-radius:50px;padding:.7rem 1.2rem;font:600 .9rem "DM Sans",sans-serif;background:transparent;color:inherit;cursor:pointer', 'Later');
    later.type = 'button';
    cb.addEventListener('change', function () { ok.disabled = !cb.checked; ok.style.opacity = cb.checked ? '1' : '.5'; });
    later.addEventListener('click', function () { closeModal(true); });
    ok.addEventListener('click', function () {
      ok.disabled = true; msg.textContent = '';
      window._sb.rpc('inkwell_accept_agreement', { p_version: version }).then(function (r) {
        if (r && r.error) { msg.textContent = r.error.message || 'Could not record your acceptance.'; ok.disabled = !cb.checked; return; }
        closeModal(false); if (bar) { bar.remove(); bar = null; }
      }, function () { msg.textContent = 'Could not reach the server. Try again.'; ok.disabled = !cb.checked; });
    });
    actions.append(ok, later);
    box.append(msg, actions);
    modal.append(box);
    modal.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(true); });
    document.body.append(modal);
    cb.focus();
  }

  start();
})();
