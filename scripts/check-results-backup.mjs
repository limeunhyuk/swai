// 실제 네트워크·시트 쓰기 없음. 장애 전환과 저장 경계를 확인한다.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createResults } from '../public/results.js';
import handler, { validResult } from '../netlify/functions/results-backup.mjs';

const payload = { publishId: 'a'.repeat(32), name: '=민', ending: 'backend', summary: '=SUM(1,2)' };
const primary = { publishBlockReason: () => null, publish: async () => { throw new Error('paused'); }, listResults: async () => { throw new Error('paused'); } };
const calls = [];
const backupRow = { name: '민', ending: 'backend', summary: '경험', createdAt: '2026-12-01T01:00:00Z' };
const api = createResults({ primary, fetchImpl: async (url, options) => { calls.push({ url, options }); return Response.json({ ok: true, results: [backupRow] }); } });
await api.publish({ ...payload, email: 'excluded' }, { mode: 'play' });
await api.publish(payload, { mode: 'play' });
assert.deepEqual(JSON.parse(calls[0].options.body), payload);
assert.equal(calls[0].options.body, calls[1].options.body);
assert.deepEqual(await api.listResults(), [backupRow]);
let writes = 0;
const noBackup = async () => { writes++; throw new Error('should not call'); };
await createResults({ primary: { ...primary, publish: async () => true }, fetchImpl: noBackup }).publish(payload);
assert.equal(writes, 0);
for (const reason of ['example', 'origin', 'test']) {
  await assert.rejects(createResults({ primary: { ...primary, publishBlockReason: () => reason }, fetchImpl: noBackup }).publish(payload));
}
await assert.rejects(createResults({ primary, fetchImpl: noBackup }).publish({ ...payload, publishId: 'bad' }));
assert.equal(writes, 0);
const merged = await createResults({ primary: { ...primary, listResults: async () => [{ ...backupRow, name: '최근', createdAt: '2026-12-01T02:00:00Z' }] }, fetchImpl: async () => Response.json({ ok: true, results: [backupRow] }) }).listResults();
assert.deepEqual(merged.map(row => row.name), ['최근', '민']);
await assert.rejects(createResults({ primary, fetchImpl: async () => Response.json({ ok: false }, { status: 503 }) }).publish(payload));

assert.ok(validResult(payload));
assert.ok(!validResult({ ...payload, ending: 'unknown' }));
assert.ok(!validResult({ ...payload, name: ' ' }));
assert.ok(!validResult({ ...payload, summary: 'x'.repeat(201) }));
const savedEnv = { ...process.env }, originalFetch = globalThis.fetch;
try {
  delete process.env.RESULTS_BACKUP_URL;
  assert.equal((await handler(new Request('https://savecs.netlify.app/.netlify/functions/results-backup'))).status, 503);
  process.env.RESULTS_BACKUP_URL = 'https://script.google.com/macros/s/example/exec';
  process.env.RESULTS_BACKUP_TOKEN = 'server-secret';
  process.env.RESULTS_WRITE_ORIGIN = 'https://savecs.netlify.app';
  process.env.CONTEXT = 'production';
  const post = (origin, referer = origin) => new Request('https://savecs.netlify.app/.netlify/functions/results-backup', { method: 'POST', headers: { Origin: origin, Referer: referer }, body: JSON.stringify(payload) });
  globalThis.fetch = async (_url, options) => {
    const data = JSON.parse(options.body);
    assert.equal(data.token, 'server-secret');
    return Response.json({ ok: true, results: [{ ...backupRow, publishId: 'private', email: 'private' }] });
  };
  assert.equal((await handler(post('http://localhost:4173'))).status, 403);
  assert.equal((await handler(post('https://savecs.netlify.app', 'https://savecs.netlify.app/?preview=1'))).status, 403);
  assert.equal((await handler(post('https://savecs.netlify.app'))).status, 200);
  const listed = await (await handler(new Request('https://savecs.netlify.app/.netlify/functions/results-backup'))).json();
  assert.deepEqual(Object.keys(listed.results[0]).sort(), ['createdAt', 'ending', 'name', 'summary']);
} finally { globalThis.fetch = originalFetch; process.env = savedEnv; }

// Apps Script 본체를 모의 실행: 토큰 거부·RAW 저장·같은 ID 재전송 시 1행 유지.
const stored = [], props = { BACKUP_TOKEN: 'secret', SHEET_ID: 'book' };
const tab = {
  getLastRow: () => stored.length + 1,
  getRange: (start, col, count) => ({
    getValues: () => stored.slice(start - 2, start - 2 + count),
    createTextFinder: id => ({ matchEntireCell() { return this; }, useRegularExpression() { return this; }, findNext: () => stored.find(row => row[0] === id) })
  })
};
const context = vm.createContext({
  PropertiesService: { getScriptProperties: () => ({ getProperty: key => props[key] }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, hasLock: () => true, releaseLock() {} }) },
  SpreadsheetApp: { openById: () => ({ getSheetByName: () => tab }) },
  Sheets: { Spreadsheets: { Values: { append: (data, id, range, options) => { assert.equal(options.valueInputOption, 'RAW'); stored.push(...data.values); } } } },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: text => ({ setMimeType: () => JSON.parse(text) }) }
});
vm.runInContext(await readFile(new URL('../apps-script/results-backup.gs', import.meta.url), 'utf8'), context);
const run = data => context.doPost({ postData: { contents: JSON.stringify(data) } });
assert.equal(run({ token: 'wrong', action: 'publish', payload }).ok, false);
assert.equal(run({ token: 'secret', action: 'publish', payload }).ok, true);
assert.equal(run({ token: 'secret', action: 'publish', payload }).ok, true);
assert.equal(stored.length, 1);
assert.equal(stored[0][1], '=민');
const feed = run({ token: 'secret', action: 'list' });
assert.equal(feed.results[0].summary, '=SUM(1,2)');
assert.ok(!('publishId' in feed.results[0]));
console.log('results backup checks passed (stub only, no external writes)');
