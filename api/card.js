// card.js: the contact card as a real file at a real address, /card/Marcel-Mordarski.vcf?c=<id>.<key>. An iPhone offers "Create New Contact" for such a
// file, but may ignore one that is made inside the page. The only server code of the site: it asks the script behind the form, which hands out the card of a
// request he has approved and nothing else, and passes it on. It keeps nothing. The script's address is the one in content/site.json (backend/test.mjs compares them).
const API = process.env.API || 'https://script.google.com/macros/s/AKfycbwOTz0kg4blUAu8njTXZhNN_Z6nVPP3R33n52I-QywCukLtt2t38vThK-fuMbvxghH5lQ/exec';
export default async function card(req, res) {
  const [id, key] = String(new URL(req.url, 'https://mordar.ski/').searchParams.get('c') || '').split('.'); let s = {}; res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex');
  try { if (id && key) s = await (await fetch(API, { method: 'POST', body: JSON.stringify({ a: 'state', id, key }) })).json(); } catch { s = { state: 'later' }; }
  if (s.state !== 'approved' || !s.vcf) { res.statusCode = s.state === 'later' ? 503 : 404; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.end(s.state === 'later' ? 'The card did not arrive. Go back and try again.' : 'This card is no longer here. Ask again at https://mordar.ski/#contact'); }
  res.statusCode = 200; res.setHeader('Content-Type', 'text/vcard; charset=utf-8'); res.setHeader('Content-Disposition', 'inline; filename="Marcel Mordarski.vcf"'); res.end(s.vcf);
}
