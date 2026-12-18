module.exports = async function handler(req, res) {
  const rawTarget = String((req.query && req.query.url) || '').trim();
  if (!/^https?:\/\//i.test(rawTarget)) {
    return res.status(400).json({ ok: false, error: 'Invalid spreadsheet URL' });
  }
  try {
    const upstream = await fetch(rawTarget, {
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (!upstream.ok) {
      return res.status(upstream.status).json({ ok: false, error: `HTTP ${upstream.status} while fetching spreadsheet` });
    }
    const cType = upstream.headers.get('content-type') || 'application/octet-stream';
    const buf = Buffer.from(new Uint8Array(await upstream.arrayBuffer()));
    res.setHeader('Content-Type', cType);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(buf);
  } catch (err) {
    return res.status(502).json({ ok: false, error: `Could not reach Google Sheets (${err.message}).` });
  }
};
