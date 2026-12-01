// Supabase 최소 어댑터(의존성 없음). 공개 설정값만 쓰며 비밀키·로그인·Edge Function은 쓰지 않는다.
// 아래 origin 검사는 실수로 로컬·미리보기에서 저장하는 일을 막는 편의 장치일 뿐 보안 경계가 아니다. 실제 방어는 DB의 RLS·권한·제약이다.
const BASE_URL = 'https://mjwosuuosdjjwboeviti.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_SWed16IkytN35WrkaLwQ9A_hGZx0xa6';
export const WRITE_ORIGIN = 'https://savecs.netlify.app';
const TEST_PARAMS = ['test', 'is_test', 'preview'];
const PUBLISH_ID = /^[A-Za-z0-9_-]{32}$/;
export const isPublishId = value => typeof value === 'string' && PUBLISH_ID.test(value);

const text = (value, max) => typeof value === 'string' && value.length > 0 && value.length <= max;

function safeUrl(value) {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''; } catch { return ''; }
}

// DB 한 행 → 앱이 쓰는 공고 객체. 필드·URL이 맞지 않으면 null(해당 공고만 건너뛴다).
export function normalizeJob(row) {
  const data = row?.payload;
  if (!row || !text(row.id, 64) || !text(row.career_id, 32) || !data || typeof data !== 'object') return null;
  const url = safeUrl(data.url);
  const conditions = Array.isArray(data.conditions) ? data.conditions.filter(item => typeof item === 'string') : [];
  if (!url || !conditions.length || !text(data.company, 100) || !text(data.title, 200) || !text(data.description, 500) || !text(data.checkedAt, 20) || !text(data.deadlineLabel, 100)) return null;
  return { id: row.id, careerId: row.career_id, company: data.company, title: data.title, description: data.description, conditions, url, checkedAt: data.checkedAt, deadline: data.deadline ?? null, deadlineLabel: data.deadlineLabel, ...(data.fit === 'adjacent' ? { fit: 'adjacent' } : {}), ...(typeof data.startDate === 'string' ? { startDate: data.startDate } : {}) };
}

export function createSupabase({ fetchImpl = globalThis.fetch?.bind(globalThis), location = globalThis.location, timeoutMs = 6000 } = {}) {
  async function request(path, options = {}) {
    if (!fetchImpl) throw new Error('fetch unavailable');
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    let timer;
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => { controller?.abort(); reject(new Error('timeout')); }, timeoutMs); });
    try {
      // publishable key는 JWT가 아니므로 apikey 헤더로만 보낸다(Authorization: Bearer 사용 안 함).
      const call = fetchImpl(BASE_URL + path, { ...options, signal: controller?.signal, headers: { apikey: PUBLISHABLE_KEY, Accept: 'application/json', ...options.headers } })
        .then(response => { if (!response.ok) throw new Error('http'); return response.json(); });
      call.catch(() => {});
      return await Promise.race([call, timeout]);
    } finally { clearTimeout(timer); }
  }

  // 결과 공개(쓰기)를 막아야 하는 이유. 없으면 null. 'example'은 예시 결과, 'origin'은 실제 게임 주소가 아닌 곳, 'test'는 테스트/미리보기 표시.
  function publishBlockReason(mode) {
    if (mode === 'instant') return 'example';
    if (!location || location.origin !== WRITE_ORIGIN) return 'origin';
    const params = new URLSearchParams(location.search || '');
    return TEST_PARAMS.some(name => params.has(name)) ? 'test' : null;
  }

  async function listJobs() {
    const rows = await request('/rest/v1/swai_jobs?select=id,career_id,payload,sort_order&active=eq.true&order=sort_order.asc');
    if (!Array.isArray(rows)) throw new Error('shape');
    return rows.map(normalizeJob).filter(Boolean);
  }

  // 공개된 최신 결과 3개. 발행 ID 등 다른 열은 요청하지도, DB가 허용하지도 않는다.
  async function listResults() {
    const rows = await request('/rest/v1/swai_results?select=character_name,ending_id,experience_summary,created_at&order=created_at.desc&limit=3');
    if (!Array.isArray(rows)) throw new Error('shape');
    return rows.filter(row => row && text(row.character_name, 32) && text(row.ending_id, 32) && typeof row.experience_summary === 'string' && row.experience_summary.length <= 200)
      .map(row => ({ name: row.character_name, ending: row.ending_id, summary: row.experience_summary, ...(row.created_at ? { createdAt: row.created_at } : {}) }));
  }

  function newPublishId() {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(24)); // 24바이트 → 32자 URL-safe
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // payload: { publishId, name, ending, summary }. 같은 publishId 재시도는 DB가 한 행만 남긴다.
  async function publish(payload, { mode } = {}) {
    if (publishBlockReason(mode)) throw new Error('blocked');
    if (!isPublishId(payload?.publishId)) throw new Error('id');
    const result = await request('/rest/v1/rpc/swai_publish_result', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_publish_id: payload.publishId, p_character_name: payload.name, p_ending_id: payload.ending, p_experience_summary: payload.summary })
    });
    if (result?.ok !== true) throw new Error('rejected');
    return true;
  }

  return { publishBlockReason, listJobs, listResults, newPublishId, publish };
}
