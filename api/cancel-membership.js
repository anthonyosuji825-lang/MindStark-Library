// Vercel serverless function: /api/cancel-membership
//
// Lets a signed-in member see whether their plan renews automatically, and switch automatic renewal off.
// Only MONTHLY plans renew (they are Paystack subscription plans); annual plans are a single payment.
// Switching renewal off does not end the membership: the member keeps what they paid for until membership_expiry.
//
// POST { action: 'status' }  -> { auto_renew: true|false }
// POST { action: 'cancel' }  -> { cancelled: <how many>, auto_renew: false }
//
// Only subscriptions on MindStark's own two plan codes are ever touched (the Paystack account is shared with MegaDen).
// Environment variables are the same as /api/paystack: PAYSTACK_SECRET_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

const PLAN_CODES = ['PLN_aeqae7wjuied7u7', 'PLN_aw1ukn48zxz1gpo'];   // Reader Pro monthly, Scholar monthly

const json = (res, status, body) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).end(JSON.stringify(body));
};

module.exports = async (req, res) => {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });

  const SECRET = process.env.PAYSTACK_SECRET_KEY;
  const SB_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SECRET || !SB_URL || !SB_KEY) return json(res, 500, { error: 'Payment service not configured (missing environment variables).' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const action = body && body.action;
  if (action !== 'status' && action !== 'cancel') return json(res, 400, { error: 'Invalid request' });

  // Who is calling?
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return json(res, 401, { error: 'Please sign in first.' });
  const uRes = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${token}` } });
  if (!uRes.ok) return json(res, 401, { error: 'Your sign-in has expired. Please sign in again.' });
  const user = await uRes.json().catch(() => null);
  if (!user || !user.id || !user.email) return json(res, 401, { error: 'Please sign in first.' });

  const ps = (path, opts = {}) => fetch('https://api.paystack.co' + path, {
    ...opts, headers: { Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' },
  });
  const data = async r => { const p = await r.json().catch(() => ({})); return p && p.data; };

  try {
    // Their Paystack customer record (none means they never paid, so nothing renews)
    const cRes = await ps(`/customer/${encodeURIComponent(String(user.email).toLowerCase())}`);
    if (cRes.status === 404) return json(res, 200, { auto_renew: false, cancelled: 0 });
    if (!cRes.ok) return json(res, 502, { error: 'We could not reach the payment service. Try again in a moment.' });
    const customer = await data(cRes);
    if (!customer || !customer.id) return json(res, 200, { auto_renew: false, cancelled: 0 });

    // Their active subscriptions, on our own plans only
    const lRes = await ps(`/subscription?customer=${encodeURIComponent(customer.id)}&perPage=50`);
    if (!lRes.ok) return json(res, 502, { error: 'We could not reach the payment service. Try again in a moment.' });
    const list = (await data(lRes)) || [];
    const mine = [];
    for (const s of list) {
      if (!s || s.status !== 'active' || !s.subscription_code) continue;
      const dRes = await ps(`/subscription/${encodeURIComponent(s.subscription_code)}`);
      if (!dRes.ok) return json(res, 502, { error: 'We could not reach the payment service. Try again in a moment.' });
      const d = await data(dRes);
      const code = d && d.plan && (d.plan.plan_code || d.plan);
      const owner = d && d.customer && String(d.customer.email || '').toLowerCase();
      if (d && d.status === 'active' && PLAN_CODES.includes(code) && owner === String(user.email).toLowerCase()) mine.push(d);
    }

    if (action === 'status') return json(res, 200, { auto_renew: mine.length > 0 });

    let cancelled = 0;
    for (const d of mine) {
      const xRes = await ps('/subscription/disable', { method: 'POST', body: JSON.stringify({ code: d.subscription_code, token: d.email_token }) });
      const x = await xRes.json().catch(() => ({}));
      if (!xRes.ok || x.status === false) return json(res, 502, { error: 'We could not switch off renewal. Please try again or email support@mindstarklibrary.com.', cancelled });
      cancelled++;
    }
    return json(res, 200, { cancelled, auto_renew: false });
  } catch (e) {
    return json(res, 502, { error: 'We could not reach the payment service. Try again in a moment.' });
  }
};
