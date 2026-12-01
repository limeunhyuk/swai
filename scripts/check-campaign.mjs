import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { campaignByCode, campaignPath, sourceForUrl } from '../public/campaigns.js';
import { validateRecord } from '../netlify/functions/record.mjs';

// 새 경로의 분류와 서버 저장값을 함께 확인한다. 기존 중간 경로는 유지한다.
for (const code of ['f2','e9','e10','e11','e12','e13','i1','q1']) {
  assert.equal(campaignPath(campaignByCode(code)), '/' + code);
  assert.equal(sourceForUrl(new URL('https://savecs.netlify.app/' + code)), code);
  assert.equal(validateRecord({ kind: 'event', event_type: 'visit', event_id: 'event-1',
    visitor_id: 'visitor-1', visit_id: 'visit-1', source: 'wrong', content_version: 'test', campaign_code: code }).source, code);
}
assert.equal(sourceForUrl(new URL('https://savecs.netlify.app/f1')), 'fm');
assert.equal(sourceForUrl(new URL('https://savecs.netlify.app/e1')), 'ev');

// 실제 홍보 대응표를 건드리지 않는 임시 작업 폴더에서 등록·동결 규칙을 검사한다.
const root = await mkdtemp(join(tmpdir(), 'swai-campaign-check-'));
await mkdir(join(root, 'public')); await mkdir(join(root, 'scripts'));
await writeFile(join(root, 'package.json'), '{"type":"module"}');
for (const file of ['public/campaigns.js','scripts/add-campaign.mjs']) await copyFile(new URL('../' + file, import.meta.url), join(root, file));
const invoke = (...args) => spawnSync(process.execPath, [join(root, 'scripts/add-campaign.mjs'), ...args], { encoding: 'utf8' });
assert.notEqual(invoke('c1','kakao','chat-unspecified','-','-','1').status, 0, 'c1 호환 주소를 새 게시물로 재사용 금지');
assert.equal(invoke('e01','everytime','yonsei-free','20261103','0900','1').status, 0);
const first = await readFile(join(root, 'public/campaigns.js'), 'utf8');
assert(first.includes('20261103'));
assert.notEqual(invoke('e01','everytime','yonsei-free','20261104','1900','2').status, 0, '확정한 코드를 새 글에 재사용 금지');
assert.equal(await readFile(join(root, 'public/campaigns.js'), 'utf8'), first);
assert.notEqual(invoke('e04','everytime','yonsei-free','20260230','0900','1').status, 0);
assert.notEqual(invoke('e04','everytime','yonsei-free','20261103','2500','1').status, 0);
assert.equal(invoke('e04','everytime','yonsei-free','20261103','1900','2').status, 0);
const table = await readFile(join(root, 'PROMOTION.md'), 'utf8');
assert(table.includes('/r/e04') && table.includes('1900') && table.includes('미게시'));
assert.equal(invoke('d6','dcinside','web-game','-','-','2').status, 0, '게시 전에도 예약 가능');
assert.equal(invoke('d6','dcinside','programming','-','-','2').status, 1, '예약 출처 변경 차단');
assert.equal(invoke('d6','dcinside','web-game','20261103','1200','2','https://example.test/post/1').status, 0);
assert.equal(invoke('d6','dcinside','web-game','20261103','1200','2','https://example.test/post/2').status, 1, '확정 원문 재사용 차단');
assert((await readFile(join(root, 'PROMOTION.md'), 'utf8')).includes('https://savecs.netlify.app/d6'));
assert.equal(invoke('i1','instagram','savecsapp','20261201','2200','1','https://example.test/instagram/1').status, 0);
assert.equal(invoke('q1','qr','poster','20261201','2200','1').status, 0);
const finalModule = await import(pathToFileURL(join(root, 'public/campaigns.js')));
assert.equal(finalModule.campaignSource(finalModule.campaignByCode('i1')), 'i1', '게시 정보 등록 후에도 기말 source 유지');
console.log('PASS · 임시 폴더의 홍보 코드 등록·재사용 차단·날짜/시각 검사·관리표 생성');
