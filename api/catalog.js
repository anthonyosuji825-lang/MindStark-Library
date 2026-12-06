// Cached proxy for the Gutendex book catalogue (Vercel function at /api/catalog).
//
// Gutendex is a free community service and is often slow. Browsers calling it
// directly wait on it every time. Here Vercel's CDN keeps each answer for an
// hour (and serves a stale copy while refreshing), so most visitors get the
// catalogue instantly and a Gutendex hiccup no longer reaches readers.
//
// Usage: /api/catalog?languages=en&sort=popular&topic=horror&page=2

const ALLOWED = ['languages', 'sort', 'search', 'topic', 'page', 'ids', 'mime_type', 'author_year_start', 'author_year_end', 'copyright'];

async function tryFetch(url, ms) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'MindStarkLibrary/1.0', Accept: 'application/json' }, signal: ctl.signal });
    if (!r.ok) return null;
    const data = await r.json();
    return data && Array.isArray(data.results) ? data : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }

  const params = new URLSearchParams();
  for (const k of ALLOWED) {
    const v = req.query?.[k];
    if (typeof v === 'string' && v.length < 200) params.set(k, v);
  }
  const url = 'https://gutendex.com/books/?' + params.toString();

  const data = (await tryFetch(url, 7000)) || (await tryFetch(url, 2500));
  if (!data) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: 'The catalogue is not answering right now.' });
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400');
  res.status(200).json(data);
};
