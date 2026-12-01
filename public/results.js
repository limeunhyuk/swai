// Supabase 우선 저장 + 선택적으로 연결하는 Google Sheets 대체 저장.
import { createSupabase, isPublishId } from './supabase.js';

export function createResults({ primary = createSupabase(), fetchImpl = globalThis.fetch?.bind(globalThis), timeoutMs = 15000 } = {}) {
  async function backup(payload) {
    const response = await fetchImpl('/.netlify/functions/results-backup', {
      method: payload ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' },
      ...(payload ? { body: JSON.stringify(payload) } : {}), signal: AbortSignal.timeout(timeoutMs)
    });
    const data = await response.json();
    if (!response.ok || data.ok !== true) throw new Error('backup unavailable');
    return data;
  }
  return {
    ...primary,
    async listResults() {
      const sources = await Promise.allSettled([primary.listResults(), backup().then(data => data.results)]);
      const rows = sources.filter(item => item.status === 'fulfilled' && Array.isArray(item.value)).flatMap(item => item.value);
      if (!rows.length && sources.every(item => item.status === 'rejected')) throw new Error('results unavailable');
      return rows.sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)).slice(0, 3);
    },
    async publish(payload, options) {
      if (primary.publishBlockReason(options?.mode) || !isPublishId(payload?.publishId)) throw new Error('blocked');
      const fields = { publishId: payload.publishId, name: payload.name, ending: payload.ending, summary: payload.summary };
      try { return await primary.publish(fields, options); }
      catch { await backup(fields); return true; }
    }
  };
}
