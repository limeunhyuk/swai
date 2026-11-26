// fetch stub만 쓰는 Supabase 어댑터 검사. 실제 네트워크·외부 쓰기 없음.
import assert from 'node:assert/strict';
import { createSupabase, normalizeJob, WRITE_ORIGIN } from '../public/supabase.js';

const calls = [];
const stub = reply => async (url, options) => { calls.push({ url, options }); return reply(url, options); };
const ok = body => ({ ok: true, json: async () => body });
const loc = (origin, search = '') => ({ origin, search });
const row = (extra = {}) => ({ id: 'job-1', career_id: 'ai', payload: { company: 'A', title: 'T', description: 'D', conditions: ['c1', 'c2'], url: 'https://example.com/x', checkedAt: '2026-11-02', deadline: null, deadlineLabel: 'L' }, ...extra });

// GET: 필터/정렬/제한, apikey만 사용
{
  const api = createSupabase({ fetchImpl: stub(url => ok(url.includes('swai_jobs') ? [row(), row({ id: 'bad', payload: { ...row().payload, url: 'javascript:alert(1)' } }), row({ id: 'http', payload: { ...row().payload, url: 'http://example.com' } })] : [{ character_name: '민', ending_id: 'ai', experience_summary: '요약' }, { character_name: '', ending_id: 'ai', experience_summary: '' }])), location: loc('http://localhost') });
  const jobs = await api.listJobs(), results = await api.listResults();
  assert.deepEqual(jobs.map(job => job.id), ['job-1']);
  assert.match(calls[0].url, /active=eq\.true&order=sort_order\.asc/);
  assert.match(calls[1].url, /limit=3/);
  assert.ok(!calls[1].url.includes('publish_id'));
  assert.deepEqual(results, [{ name: '민', ending: 'ai', summary: '요약' }]);
  assert.ok(calls[0].options.headers.apikey && !('Authorization' in calls[0].options.headers));
  assert.ok(calls.every(call => !call.options.method)); // 읽기는 GET
}
// 실패 → throw(앱은 기존 공고·예시로 fallback)
for (const reply of [() => ({ ok: false, json: async () => [] }), () => ({ ok: true, json: async () => { throw new Error('bad json'); } }), () => ok({ not: 'array' })]) {
  await assert.rejects(createSupabase({ fetchImpl: stub(reply), location: loc('http://localhost') }).listJobs());
}
await assert.rejects(createSupabase({ fetchImpl: () => new Promise(() => {}), location: loc('http://localhost'), timeoutMs: 20 }).listResults(), /timeout/);
assert.equal(normalizeJob({ ...row(), payload: { ...row().payload, conditions: [] } }), null);

// 공개 차단: 예시/로컬/테스트 쿼리. 허용: 정확한 origin
{
  const mk = (location, fetchImpl) => createSupabase({ fetchImpl, location });
  assert.equal(mk(loc(WRITE_ORIGIN)).publishBlockReason('instant'), 'example');
  assert.equal(mk(loc('http://localhost:3000')).publishBlockReason('play'), 'origin');
  assert.equal(mk(loc('https://deploy-preview-1--savecs.netlify.app')).publishBlockReason('play'), 'origin');
  for (const q of ['?test=1', '?is_test=1', '?preview']) assert.equal(mk(loc(WRITE_ORIGIN, q)).publishBlockReason('play'), 'test');
  assert.equal(mk(loc(WRITE_ORIGIN)).publishBlockReason('play'), null);
  const before = calls.length;
  await assert.rejects(mk(loc('http://localhost'), stub(() => ok({ ok: true }))).publish({ publishId: mk().newPublishId(), name: 'a', ending: 'ai', summary: '' }, { mode: 'play' }));
  assert.equal(calls.length, before); // 차단되면 요청 자체가 없다
}

// 명시적 publish POST: 필드 최소화, 재시도는 같은 발행 ID
{
  calls.length = 0;
  const api = createSupabase({ fetchImpl: stub(() => ok({ ok: true, created: false })), location: loc(WRITE_ORIGIN) });
  const id = api.newPublishId();
  assert.match(id, /^[A-Za-z0-9_-]{32}$/); assert.notEqual(id, api.newPublishId());
  const payload = { publishId: id, name: '민', ending: 'rider', summary: '경험', email: 'x@y.z', visitor: 'v' };
  await api.publish(payload, { mode: 'play' }); await api.publish(payload, { mode: 'play' });
  assert.equal(calls.length, 2);
  for (const call of calls) {
    assert.equal(call.options.method, 'POST'); assert.match(call.url, /\/rpc\/swai_publish_result$/);
    assert.deepEqual(Object.keys(JSON.parse(call.options.body)).sort(), ['p_character_name', 'p_ending_id', 'p_experience_summary', 'p_publish_id']);
  }
  assert.equal(calls[0].options.body, calls[1].options.body);
  await assert.rejects(api.publish({ ...payload, publishId: 'short' }, { mode: 'play' }));
  await assert.rejects(createSupabase({ fetchImpl: stub(() => ok({ ok: false })), location: loc(WRITE_ORIGIN) }).publish(payload, { mode: 'play' }));
}
console.log('supabase adapter checks passed');
