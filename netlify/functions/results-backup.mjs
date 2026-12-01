// 전용 Apps Script로만 전달한다. 기존 방문/의견 시트와 연결하지 않는다.
const ENDINGS = new Set(['ai', 'game', 'recommend', 'security', 'sre', 'public', 'backend', 'frontend', 'data', 'mobile', 'rider', 'leave', 'rest']);
export function validResult(p) {
  return p && typeof p.publishId === 'string' && /^[A-Za-z0-9_-]{32}$/.test(p.publishId) && typeof p.name === 'string' && p.name.trim().length > 0 && p.name.length <= 32 && ENDINGS.has(p.ending) && typeof p.summary === 'string' && p.summary.length <= 200;
}
export default async function handler(request) {
  const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  if (!['GET', 'POST'].includes(request.method)) return json({ ok: false }, 405);
  const origin = process.env.RESULTS_WRITE_ORIGIN || 'https://savecs.netlify.app';
  const site = new URL(request.url);
  if (request.method === 'POST' && (site.origin !== origin || request.headers.get('Origin') !== origin || ['deploy-preview', 'branch-deploy', 'dev'].includes(process.env.CONTEXT))) return json({ ok: false }, 403);
  let payload;
  if (request.method === 'POST') {
    const body = await request.text();
    if (body.length > 3000) return json({ ok: false }, 413);
    try { payload = JSON.parse(body); } catch { return json({ ok: false }, 400); }
    if (!validResult(payload)) return json({ ok: false }, 400);
    const referrer = request.headers.get('Referer');
    try { if (referrer && ['test', 'is_test', 'preview'].some(key => new URL(referrer).searchParams.has(key))) return json({ ok: false }, 403); } catch { return json({ ok: false }, 400); }
    payload = { publishId: payload.publishId, name: payload.name.trim(), ending: payload.ending, summary: payload.summary };
  }
  let target;
  try {
    target = new URL(process.env.RESULTS_BACKUP_URL);
    if (target.protocol !== 'https:' || target.hostname !== 'script.google.com' || !target.pathname.endsWith('/exec') || !process.env.RESULTS_BACKUP_TOKEN) throw new Error();
  } catch { return json({ ok: false, code: 'not_configured' }, 503); }
  try {
    const response = await fetch(target, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(12000), body: JSON.stringify({ token: process.env.RESULTS_BACKUP_TOKEN, action: payload ? 'publish' : 'list', payload }) });
    const data = await response.json();
    if (!response.ok || data.ok !== true) throw new Error();
    if (payload) return json({ ok: true });
    if (!Array.isArray(data.results)) throw new Error();
    const results = data.results.filter(row => row && typeof row.name === 'string' && row.name.length <= 32 && ENDINGS.has(row.ending) && typeof row.summary === 'string' && row.summary.length <= 200 && Number.isFinite(Date.parse(row.createdAt)))
      .slice(0, 3).map(({ name, ending, summary, createdAt }) => ({ name, ending, summary, createdAt }));
    return json({ ok: true, results });
  } catch { return json({ ok: false, code: 'unavailable' }, 502); }
}
