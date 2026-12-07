#!/usr/bin/env python3
"""
MindStark Library: apply the new logo everywhere.

Run from the repo root (the folder that holds index.html), AFTER copying the
image files from the kit into that same folder:

    python apply-brand.py --dry-run     # shows what would change, writes nothing
    python apply-brand.py               # does it

What it does
  1. Every *.html page: replaces the old favicon / apple-touch-icon / og:image /
     twitter tags with the new set (one block between <!-- brand:start --> and
     <!-- brand:end -->). Each page keeps its own og:title, og:description,
     og:type, og:url and theme-color. Missing og tags get a sensible default.
  2. index.html: adds the logo mark to the footer.
Safe to run again: a second run changes nothing. Review with `git diff`.
"""
import re, sys, pathlib

DOMAIN = "https://mind-stark-library.vercel.app"
DRY = "--dry-run" in sys.argv
ROOT = pathlib.Path(".")

REQUIRED = ["favicon.ico", "favicon-16x16.png", "favicon-32x32.png",
            "apple-touch-icon.png", "logo.svg", "og-image.png"]

START, END = "<!-- brand:start -->", "<!-- brand:end -->"

# legacy tags we replace (anything else in <head> is left alone)
LEGACY = [
    r'<link\b[^>]*\brel=["\'](?:shortcut\s+)?icon["\'][^>]*>',
    r'<link\b[^>]*\brel=["\']apple-touch-icon[^>]*>',
    r'<meta\b[^>]*\bproperty=["\']og:image(?::[a-z_]+)?["\'][^>]*>',
    r'<meta\b[^>]*\bname=["\']twitter:(?:card|image|image:alt)["\'][^>]*>',
]


def has(html, pattern):
    return re.search(pattern, html, re.I) is not None


def page_url(name):
    return DOMAIN + "/" if name == "index.html" else f"{DOMAIN}/{name}"


def esc(s):
    return s.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;")


def build_block(html, name, nl):
    lines = [
        START,
        '<link rel="icon" href="/favicon.ico" sizes="48x48">',
        '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
        '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
        '<link rel="icon" type="image/svg+xml" href="/logo.svg">',
        '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
        '<meta property="og:site_name" content="MindStark Library">',
        f'<meta property="og:image" content="{DOMAIN}/og-image.png">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        '<meta property="og:image:alt" content="MindStark Library logo: three stacked books with a gold star">',
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:image" content="{DOMAIN}/og-image.png">',
    ]
    # defaults only where the page has none of its own
    if not has(html, r'property=["\']og:type["\']'):
        lines.append('<meta property="og:type" content="website">')
    if not has(html, r'property=["\']og:url["\']'):
        lines.append(f'<meta property="og:url" content="{page_url(name)}">')
    if not has(html, r'property=["\']og:title["\']'):
        t = re.search(r"<title[^>]*>(.*?)</title>", html, re.I | re.S)
        title = re.sub(r"\s+", " ", t.group(1)).strip() if t else "MindStark Library"
        lines.append(f'<meta property="og:title" content="{esc(title)}">')
    if not has(html, r'property=["\']og:description["\']'):
        d = re.search(r'<meta\b[^>]*name=["\']description["\'][^>]*content=(["\'])(.*?)\1', html, re.I | re.S)
        desc = re.sub(r"\s+", " ", d.group(2)).strip() if d else "MindStark Library: read, write and discover books."
        desc = desc.replace("&amp;", "&")   # esc() below re-encodes it once
        lines.append(f'<meta property="og:description" content="{esc(desc)}">')
    lines.append(END)
    return nl.join(lines)


def patch_head(html, name):
    nl = "\r\n" if "\r\n" in html else "\n"
    if not re.search(r"<head\b", html, re.I):
        return html, "skipped (no <head>)"
    had_block = START in html
    if had_block:
        html = re.sub(re.escape(START) + r".*?" + re.escape(END), "@@BRAND@@", html, flags=re.S)
    else:
        for pat in LEGACY:
            html = re.sub(pat + r"[ \t]*\r?\n?", "", html, flags=re.I)
    block = build_block(html.replace("@@BRAND@@", ""), name, nl)
    if had_block:
        return html.replace("@@BRAND@@", block), "refreshed"
    m = re.search(r"<meta\b[^>]*charset[^>]*>", html, re.I)
    if m:
        pos = m.end()
    else:
        pos = re.search(r"<head\b[^>]*>", html, re.I).end()
    return html[:pos] + nl + block + html[pos:], "updated"


# ── footer logo on the home page ─────────────────────────────────────────
FOOT_CSS_ANCHOR = ".foot-brand .logo-main{color:var(--cream)}"
FOOT_CSS = (".foot-logo{display:flex;align-items:center;gap:.85rem;text-decoration:none}"
            ".foot-logo img{width:52px;height:52px;border-radius:12px;flex:none}")
FOOT_OLD = '<a href="index.html" class="logo"><span class="logo-main">MindStark</span><span class="logo-sub">Library</span></a>\n        <p>A sanctuary'
FOOT_NEW = ('<a href="index.html" class="foot-logo" aria-label="MindStark Library home">'
            '<img src="logo.svg" width="52" height="52" alt="">'
            '<span class="logo"><span class="logo-main">MindStark</span><span class="logo-sub">Library</span></span></a>\n        <p>A sanctuary')


def patch_footer(html):
    if "foot-logo" in html:
        return html, "footer logo already there"
    nl_fix = html.replace("\r\n", "\n")
    crlf = nl_fix != html
    h = nl_fix
    if FOOT_CSS_ANCHOR not in h or FOOT_OLD not in h:
        return html, "WARNING: footer markup not found, footer left unchanged"
    h = h.replace(FOOT_CSS_ANCHOR, FOOT_CSS_ANCHOR + "\n" + FOOT_CSS, 1)
    h = h.replace(FOOT_OLD, FOOT_NEW, 1)
    return (h.replace("\n", "\r\n") if crlf else h), "footer logo added"


def main():
    missing = [f for f in REQUIRED if not (ROOT / f).exists()]
    if missing:
        print("Copy these files from the logo kit into this folder first:\n  " + "\n  ".join(missing))
        sys.exit(1)
    changed = 0
    for p in sorted(ROOT.glob("*.html")):
        raw = p.read_bytes()
        try:
            html = raw.decode("utf-8")
        except UnicodeDecodeError:
            print(f"  {p.name:32} skipped (not UTF-8)"); continue
        new, status = patch_head(html, p.name)
        notes = [status]
        if p.name == "index.html":
            new, fnote = patch_footer(new)
            notes.append(fnote)
        if new != html:
            changed += 1
            if not DRY:
                p.write_bytes(new.encode("utf-8"))
        print(f"  {p.name:32} {'; '.join(notes) if new != html else 'no change'}")
    print(f"\n{changed} file(s) {'would change' if DRY else 'changed'}." + ("  (dry run: nothing written)" if DRY else "  Review with: git diff"))


if __name__ == "__main__":
    main()
