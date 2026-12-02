/* "Report" pop-up for Inkwell comments, blog posts and books.
   Any element with data-report-type="comment|blog|book" and data-report-id="<uuid>" opens it when clicked
   (works for buttons added later, because the click is caught on the document).
   Reports go to the database function inkwell_report_content(); the admin team reviews them in inkwell-admin.html.
   All text is set with textContent. */
(function () {
  var REASONS = [
    ['harassment', 'Harassment or bullying'],
    ['hate', 'Hate or discrimination'],
    ['sexual', 'Sexual or explicit content'],
    ['violence', 'Violence or threats'],
    ['spam', 'Spam or scam'],
    ['copyright', 'Copyright, or not their own work'],
    ['personal_info', 'Shares private information'],
    ['other', 'Something else']
  ];
  var LABEL = { comment: 'comment', blog: 'post', book: 'book' };
  var modal = null, lastFocus = null;

  function el(tag, css, text) { var n = document.createElement(tag); if (css) n.style.cssText = css; if (text != null) n.textContent = text; return n; }

  function injectStyle() {
    if (document.getElementById('ms-report-style')) return;
    var st = document.createElement('style'); st.id = 'ms-report-style';
    st.textContent = '.rp-btn{background:none;border:0;color:var(--muted,#7a6652);cursor:pointer;font:inherit;font-size:.74rem;padding:.2rem .4rem;border-radius:6px;text-decoration:underline;text-underline-offset:2px}' +
      '.rp-btn:hover,.rp-btn:focus-visible{color:var(--gold,#c8963e)}.rp-btn[disabled]{opacity:.55;cursor:default;text-decoration:none}' +
      '@media(max-width:600px){.rp-btn{min-height:36px;padding:.3rem .6rem}}';
    document.head.appendChild(st);
  }

  function toast(msg) {
    if (typeof window.showToast === 'function') return window.showToast(msg);
    if (typeof window.toast === 'function') return window.toast(msg);
    var t = el('div', 'position:fixed;left:50%;bottom:1.5rem;transform:translateX(-50%);background:#3b2a1a;color:#f5f0e8;padding:.7rem 1.2rem;border-radius:50px;font:600 .85rem "DM Sans",sans-serif;z-index:4000');
    t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3500);
  }

  function close() {
    if (modal) { modal.remove(); modal = null; }
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }

  function open(type, id, trigger) {
    if (modal || !LABEL[type] || !id) return;
    lastFocus = trigger || document.activeElement;
    if (!window._sb) { toast('Please try again in a moment.'); return; }
    window._sb.auth.getUser().then(function (res) {
      var user = res && res.data && res.data.user;
      if (!user) { build(type, id, trigger, false); return; }
      build(type, id, trigger, true);
    }, function () { toast('Could not check your sign-in.'); });
  }

  function build(type, id, trigger, signedIn) {
    modal = el('div', 'position:fixed;inset:0;z-index:3500;background:rgba(20,12,5,.62);display:flex;align-items:center;justify-content:center;padding:1rem');
    modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', 'Report this ' + LABEL[type]);
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
    modal.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    var box = el('div', 'background:var(--card-bg,#fff);color:var(--text,#2c1e0f);border:1px solid var(--border-bright,rgba(200,150,62,.4));border-radius:20px;max-width:440px;width:100%;max-height:90vh;overflow:auto;padding:1.5rem;font-family:"DM Sans",sans-serif;box-shadow:0 30px 80px rgba(0,0,0,.4)');
    box.append(el('div', 'font:900 1.25rem "Playfair Display",serif;color:var(--brown,#3b2a1a);margin-bottom:.35rem', 'Report this ' + LABEL[type]));

    if (!signedIn) {
      box.append(el('p', 'font-size:.9rem;line-height:1.6;margin:.4rem 0 1rem', 'Please sign in to send a report. It helps us stop people abusing the report button.'));
      var a = el('a', 'display:inline-block;border-radius:50px;padding:.65rem 1.3rem;font:600 .9rem "DM Sans",sans-serif;background:#3b2a1a;color:#f5f0e8;text-decoration:none', 'Sign in');
      a.href = 'signin.html';
      var c = el('button', 'margin-left:.6rem;border:1px solid rgba(200,150,62,.4);border-radius:50px;padding:.65rem 1.1rem;font:600 .9rem "DM Sans",sans-serif;background:transparent;color:inherit;cursor:pointer', 'Close');
      c.type = 'button'; c.addEventListener('click', close);
      box.append(a, c); modal.append(box); document.body.append(modal); a.focus(); return;
    }

    var intro = el('p', 'font-size:.85rem;line-height:1.6;margin:.2rem 0 .9rem;color:var(--muted,#7a6652)', 'Tell us what is wrong. Our team reviews reports. The person will not be told who reported them. See the ');
    var g = el('a', 'color:var(--gold,#c8963e)', 'community guidelines'); g.href = 'inkwell-guidelines.html'; g.target = '_blank'; g.rel = 'noopener';
    intro.append(g, document.createTextNode('.'));
    box.append(intro);

    var fs = el('fieldset', 'border:0;padding:0;margin:0 0 .8rem;display:grid;gap:.15rem');
    var lg = el('legend', 'position:absolute;left:-9999px', 'Reason'); fs.append(lg);
    var chosen = null;
    REASONS.forEach(function (r) {
      var row = el('label', 'display:flex;gap:.6rem;align-items:center;font-size:.9rem;padding:.35rem .2rem;cursor:pointer');
      var rb = el('input', 'accent-color:#c8963e'); rb.type = 'radio'; rb.name = 'ms-report-reason'; rb.value = r[0];
      rb.addEventListener('change', function () { chosen = r[0]; ok.disabled = false; ok.style.opacity = '1'; });
      row.append(rb, el('span', '', r[1])); fs.append(row);
    });
    box.append(fs);

    var ta = el('textarea', 'width:100%;min-height:70px;border:1px solid rgba(200,150,62,.4);border-radius:10px;padding:.6rem;font:inherit;font-size:.88rem;background:transparent;color:inherit;resize:vertical');
    ta.maxLength = 500; ta.placeholder = 'More details (optional)'; ta.setAttribute('aria-label', 'More details');
    box.append(ta);

    var msg = el('div', 'font-size:.85rem;min-height:1.2em;margin:.5rem 0;color:#b4321f'); msg.setAttribute('role', 'alert');
    var actions = el('div', 'display:flex;gap:.7rem;flex-wrap:wrap');
    var ok = el('button', 'border:0;border-radius:50px;padding:.7rem 1.4rem;font:600 .9rem "DM Sans",sans-serif;background:#3b2a1a;color:#f5f0e8;cursor:pointer;opacity:.5', 'Send report');
    ok.type = 'button'; ok.disabled = true;
    var cancel = el('button', 'border:1px solid rgba(200,150,62,.4);border-radius:50px;padding:.7rem 1.2rem;font:600 .9rem "DM Sans",sans-serif;background:transparent;color:inherit;cursor:pointer', 'Cancel');
    cancel.type = 'button'; cancel.addEventListener('click', close);
    ok.addEventListener('click', function () {
      if (!chosen) return;
      ok.disabled = true; msg.textContent = '';
      window._sb.rpc('inkwell_report_content', { p_type: type, p_id: id, p_reason: chosen, p_details: ta.value.trim() || null }).then(function (r) {
        if (r && r.error) { msg.textContent = r.error.message || 'Could not send your report.'; ok.disabled = false; return; }
        if (trigger && trigger.nodeType === 1) { trigger.textContent = 'Reported'; trigger.disabled = true; }
        close();
        toast(r && r.data === 'already' ? 'You have already reported this.' : 'Thank you. We will review your report.');
      }, function () { msg.textContent = 'Could not reach the server. Try again.'; ok.disabled = false; });
    });
    actions.append(ok, cancel); box.append(msg, actions); modal.append(box); document.body.append(modal);
    fs.querySelector('input').focus();
  }

  injectStyle();
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-report-type]');
    if (!b || b.disabled) return;
    e.preventDefault();
    open(b.getAttribute('data-report-type'), b.getAttribute('data-report-id'), b);
  });
  window.msReport = { open: open };
})();
