import { sourceForUrl, campaignForUrl } from './campaigns.js';

const memory = new Map();
export function readLocal(key, fallback = '') {
  try { return localStorage.getItem(key) ?? memory.get(key) ?? fallback; }
  catch { return memory.get(key) ?? fallback; }
}
export function writeLocal(key, value) {
  memory.set(key, String(value));
  try { localStorage.setItem(key, String(value)); } catch { /* 저장 차단 시 현재 페이지에서만 기억한다. */ }
}
export const makeId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), value => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'[value & 63]).join('');
export function createTracker(version) {
  const params = new URL(location.href).searchParams;
  const campaign = campaignForUrl(new URL(location.href));
  let visitor = readLocal('swai.visitor');
  if (!visitor) { visitor = makeId(); writeLocal('swai.visitor', visitor); }
  // 로컬 주소와 test/preview 모드는 기록을 전송하지 않는다(운영 시트 오염 방지). 저장된 척하지 않는다.
  const blocked = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(location.hostname) || params.get('test') === '1' || params.get('preview') === '1';
  const context = { visitor_id: visitor, visit_id: makeId(), content_version: version,
    landing_url: location.origin + location.pathname + new URL(location.href).search,
    device: /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
    source: sourceForUrl(new URL(location.href)),
    campaign_code: campaign?.code || '',
    referer: typeof document === 'undefined' ? '' : document.referrer,
    is_test: blocked };
  async function send(payload) {
    if (blocked) throw new Error('로컬·테스트에서는 저장하지 않음');
    const response = await fetch('/.netlify/functions/record', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(25000), keepalive: true });
    const result = await response.json();
    if (!response.ok || !result.ok || result.id !== (payload.event_id || payload.feedback_id)) throw new Error('저장 실패');
    return result;
  }
  let ready;
  function available() {
    return ready ||= (async () => {
      if (blocked) return false;
      try {
        const response = await fetch('/.netlify/functions/record', { signal: AbortSignal.timeout(4000) });
        const result = await response.json();
        return response.ok && result.enabled === true;
      }
      catch { return false; }
    })();
  }
  return { context, blocked,
    available,
    event(type, extra = {}) {
      const payload = { ...context, ...extra, kind: 'event', event_type: type, event_id: makeId() };
      return (async () => {
        if (!await available()) return;
        // 기존 insert API는 중복 방지 기능이 없어 응답 유실 때 자동으로 다시 쓰지 않는다.
        try { await send(payload); } catch { /* 다시 쓰지 않고 게임 진행을 계속한다. */ }
      })();
    },
    feedback(payload) { return send({ ...context, ...payload, kind: 'feedback' }); }
  };
}
