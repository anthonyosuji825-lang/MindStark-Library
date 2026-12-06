// Server-side proxy for Project Gutenberg book content (Vercel function at /api/gutenberg).
//
// Gutenberg.org sends no CORS headers, so the browser cannot fetch book text
// directly. This function fetches it server-side, tries the usual file
// addresses itself, and lets Vercel's CDN cache the result so popular books
// open instantly the second time.
//
// Usage:
//   /api/gutenberg?id=1342            -> tries the known file addresses for that book
//   /api/gutenberg?url=<gutenberg url> -> fetches that one address
// The response header X-Book-Format says "html" or "text".

const HOSTS = ['www.gutenberg.org', 'gutenberg.org'];
const MAX_BYTES = 4.3 * 1024 * 1024; // Vercel functions cannot return more than ~4.5 MB

async function grab(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MindStarkReader/1.0)' },
      redirect: 'follow',
      signal: ctl.signal,
    });
    if (!r.ok) return null;
    const text = await r.text();
    return text && text.length > 200 ? text : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Expose-Headers', 'X-Book-Format');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }

  const id = String(req.query?.id || '');
  const target = req.query?.url;
  let candidates = [];

  if (id) {
    if (!/^\d{1,7}$/.test(id)) { res.status(400).json({ error: 'Invalid id.' }); return; }
    candidates = [
      { url: `https://www.gutenberg.org/cache/epub/${id}/pg${id}-images.html`, format: 'html' },
      { url: `https://www.gutenberg.org/cache/epub/${id}/pg${id}.html`, format: 'html' },
      { url: `https://www.gutenberg.org/files/${id}/${id}-h/${id}-h.htm`, format: 'html' },
      { url: `https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`, format: 'text' },
      { url: `https://www.gutenberg.org/files/${id}/${id}-0.txt`, format: 'text' },
    ];
  } else if (target) {
    let parsed;
    try { parsed = new URL(target); } catch (e) { res.status(400).json({ error: 'Invalid URL.' }); return; }
    // Only ever proxy Gutenberg: this must never become an open proxy.
    if (parsed.protocol !== 'https:' || !HOSTS.includes(parsed.hostname)) {
      res.status(403).json({ error: 'Only gutenberg.org URLs are allowed.' });
      return;
    }
    candidates = [{ url: parsed.toString(), format: /\.txt($|\?)/i.test(parsed.pathname) ? 'text' : 'html' }];
  } else {
    res.status(400).json({ error: 'Missing "id" or "url" query parameter.' });
    return;
  }

  let tooBig = false;
  for (const c of candidates) {
    const text = await grab(c.url);
    if (!text) continue;
    if (Buffer.byteLength(text) > MAX_BYTES) { tooBig = true; continue; }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('X-Book-Format', c.format);
    // Books never change: let the CDN and browsers keep them.
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400');
    res.status(200).send(text);
    return;
  }
  res.status(tooBig ? 413 : 502).json({ error: tooBig ? 'Book too large for the proxy.' : 'Could not fetch this book from Gutenberg.' });
};