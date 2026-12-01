// Vercel serverless function: /api/delete-account
//
// Deletes the signed-in person's whole MindStark account (library, Inkwell, Connect, Wallet, Arena).
// It runs with the service key, so it is strict:
//   1. the caller must be signed in, and must type their own email address;
//   2. the database lists anything that blocks deletion (Wallet balance, active membership, creator, admin, Connect room owner);
//   3. their uploaded files are removed from storage first, then the database function deletes the data and the account.
// If the files cannot be removed, nothing else is touched, so the person can simply try again.
//
// Environment variables (already set for the Paystack functions): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

const json = (res, status, body) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).end(JSON.stringify(body));
};

module.exports = async (req, res) => {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });

  const SB_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SB_URL || !SB_KEY) return json(res, 500, { error: 'Service not configured (missing environment variables).' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const typed = body && typeof body.confirm_email === 'string' ? body.confirm_email.trim().toLowerCase() : '';

  // 1) Who is calling?
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return json(res, 401, { error: 'Please sign in first.' });
  const uRes = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${token}` } });
  if (!uRes.ok) return json(res, 401, { error: 'Your sign-in has expired. Please sign in again.' });
  const user = await uRes.json().catch(() => null);
  if (!user || !user.id || !user.email) return json(res, 401, { error: 'Please sign in first.' });
  if (typed !== String(user.email).toLowerCase()) return json(res, 400, { error: 'Type your account email exactly to confirm.' });

  const hdr = { apikey: SB_KEY, 'Content-Type': 'application/json' };
  if (!SB_KEY.startsWith('sb_')) hdr.Authorization = `Bearer ${SB_KEY}`;
  const rpc = (name, args) => fetch(`${SB_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers: hdr, body: JSON.stringify(args) });

  try {
    // 2) Anything in the way?
    const bRes = await rpc('account_deletion_blockers', { p_user: user.id });
    if (!bRes.ok) return json(res, 500, { error: 'Could not check your account. Please try again.' });
    const blockers = await bRes.json();
    if (Array.isArray(blockers) && blockers.length) return json(res, 409, { error: 'Your account cannot be deleted yet.', blockers });

    // 3) Their files, from every storage bucket
    const fRes = await rpc('account_storage_objects', { p_user: user.id });
    if (!fRes.ok) return json(res, 500, { error: 'Could not list your files. Please try again.' });
    const files = await fRes.json();
    const byBucket = {};
    (Array.isArray(files) ? files : []).forEach(f => { (byBucket[f.bucket_id] = byBucket[f.bucket_id] || []).push(f.name); });
    for (const bucket of Object.keys(byBucket)) {
      const names = byBucket[bucket];
      for (let i = 0; i < names.length; i += 100) {
        const dRes = await fetch(`${SB_URL}/storage/v1/object/${encodeURIComponent(bucket)}`, {
          method: 'DELETE', headers: hdr, body: JSON.stringify({ prefixes: names.slice(i, i + 100) }),
        });
        if (!dRes.ok) return json(res, 502, { error: 'Could not remove your files. Nothing has been deleted. Please try again.' });
      }
    }

    // 4) The data and the account itself (the database checks the blockers again)
    const xRes = await rpc('account_delete_data', { p_user: user.id });
    if (!xRes.ok) {
      const t = await xRes.text().catch(() => '');
      if (t.includes('BLOCKED')) return json(res, 409, { error: 'Your account cannot be deleted yet.' });
      return json(res, 500, { error: 'Could not delete your account. Please try again or email support@mindstarklibrary.com.' });
    }
    return json(res, 200, { deleted: true });
  } catch (e) {
    return json(res, 500, { error: 'Something went wrong. Please try again.' });
  }
};
