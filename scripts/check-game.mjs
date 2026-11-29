import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { INITIAL_GPA, MAX_GPA, createGame, choose, advance, rollGrade, currentScene, resultCareer, createExample, leadingJob, pickScenes, slotCandidates, availableChoices } from '../public/game.js';
import { isOpen, isDirect, mergeJobs, directJobs, pickJobs } from '../public/jobs.js';
const content = JSON.parse(await readFile(new URL('../public/content.json', import.meta.url), 'utf8'));
const JOBS = ['ai', 'game', 'recommend', 'security', 'sre', 'public', 'backend', 'frontend', 'data', 'mobile'], EARLY = ['rider', 'leave', 'rest'];
const STUDY = ['study', 'making', 'teamwork', 'inquiry'], LIFE = ['money', 'stamina', 'mental'];
// 선택 실행: `node scripts/check-game.mjs <section>`으로 실패한 부분만 다시 확인할 수 있다. 섹션: content, replay, rules, paths, jobs, tracking
const only = process.argv[2];
const section = async (name, fn) => { if (!only || only === name) await fn(); };

await section('content', () => {
  assert.deepEqual(content.careers.map(item => item.id), [...JOBS, ...EARLY]);
  assert.equal(INITIAL_GPA, 3.5); assert.equal(MAX_GPA, 4.3);
  assert.deepEqual(content.stats.map(stat => stat.id), [...STUDY, ...LIFE], '공부4+생활3, 총 7스탯');
  for (const stat of content.stats) assert.deepEqual([stat.initial, stat.min, stat.max], [stat.id === 'stamina' ? 6 : LIFE.includes(stat.id) ? 5 : 0, 0, 10]);
  for (const [names, expected] of [[{}, '김컴공'], [{ surname: '박' }, '박컴공'], [{ givenName: '민수' }, '김민수'], [{ surname: ' ', givenName: ' ' }, '김컴공']]) assert.equal(createGame(content, names).profile.name, expected);
  // 16사건/64선택(진로 8사건 × 5, 일상 8사건 × 3), 학기별 진로·일상 각 두 후보
  assert.equal(content.scenes.length, 16);
  assert.equal(content.scenes.reduce((sum, scene) => sum + scene.choices.length, 0), 64);
  for (const scene of content.scenes) assert.equal(scene.choices.length, scene.kind === '진로' ? 5 : 3);
  for (const semester of content.semesters) {
    for (const [key, kind] of [['career', '진로'], ['life', '일상']]) {
      assert.equal(semester[key].length, 2);
      for (const id of semester[key]) { const scene = content.scenes.find(item => item.id === id); assert(scene && scene.kind === kind && scene.year === semester.year && scene.semester === semester.semester); }
    }
    const jobSet = id => content.scenes.find(scene => scene.id === id).choices.map(choice => choice.experience.job).sort().join();
    assert.equal(jobSet(semester.career[0]), jobSet(semester.career[1]), '같은 자리의 진로 후보는 같은 직무 묶음 보존');
    for (const id of semester.life) assert(content.scenes.find(scene => scene.id === id).choices.some(choice => Object.values(choice.effects).some(value => value > 0)), '일상 사건은 회복 기회 보존');
  }
  for (const scene of content.scenes) for (const choice of scene.choices) {
    for (const [id, amount] of Object.entries(choice.effects)) { assert(LIFE.includes(id), 'effects는 생활 3개만'); assert(Number.isInteger(amount) && amount !== 0 && Math.abs(amount) <= 3); }
    for (const [id, amount] of Object.entries(choice.aux || {})) { assert(STUDY.includes(id), 'aux는 공부 스탯만'); assert(Number.isInteger(amount) && amount > 0 && amount <= 2); }
    assert.equal(scene.kind === '진로', JOBS.includes(choice.experience.job));
  }
  assert(content.scenes.flatMap(scene => scene.choices).filter(choice => choice.aux).length >= 30, '공부 보조 효과 부여');
});

await section('replay', () => {
  // 노출·재플레이: 직전 실제 본 칸의 절반(올림) 교체, 나머지 유지, 미도달 칸 추첨
  const first = pickScenes(content, () => 0.5).map(scene => scene.id), slots = slotCandidates(content);
  assert.equal(first.length, 8); first.forEach((id, index) => assert(slots[index].includes(id)));
  const changed = (a, b) => a.filter((id, index) => b[index] !== id).length;
  assert.equal(changed(first, pickScenes(content, () => 0.5, first, first).map(scene => scene.id)), 4);
  const partial = [first[0], first[1], first[2], null, null, null, null, null];
  assert.equal(changed(partial.slice(0, 3), pickScenes(content, () => 0.5, partial, first).map(scene => scene.id).slice(0, 3)), 2);
  assert.equal(pickScenes(content, () => 0.5, [first[0], ...Array(7).fill(null)], first)[0].id === first[0], false, '한 장면만 봤으면 그 한 장면을 바꾼다');
  const allA = content.semesters.flatMap(semester => [semester.career[0], semester.life[0]]);
  assert.deepEqual(pickScenes(content, () => 0, [], allA).map(scene => scene.id), content.semesters.flatMap(semester => [semester.career[1], semester.life[1]]), '아직 안 본 사건 우선');
});

await section('rules', () => {
  // 중복 선택 방지, 클램프, 생활 0 종료(동시 0 포함), 공부 0 무관, 동률
  const base = createGame(content, {}, () => 0.5), choice0 = currentScene(content, base).choices[0];
  const picked = choose(content, base, choice0.id);
  assert.strictEqual(choose(content, picked, choice0.id), picked); assert.strictEqual(advance(content, base), base); assert.strictEqual(choose(content, base, 'invalid'), base);
  const synth = (stats, effects) => { const state = createGame(content, {}, () => 0.5); state.stats = { ...state.stats, ...stats }; state.scenes[0] = { ...state.scenes[0], choices: [{ id: 'x', label: 'x', effects, feedback: 'x' }] }; return choose(content, state, 'x'); };
  assert.deepEqual([synth({ money: 10 }, { money: 3 }).stats.money, synth({ money: 1 }, { money: -3 }).stats.money], [10, 0]);
  const triple = synth({ money: 1, stamina: 1, mental: 1 }, { money: -1, stamina: -1, mental: -1 });
  assert.equal(triple.end.ending, 'rider'); assert.deepEqual(triple.end.reasons, ['money', 'stamina', 'mental']);
  assert.equal(synth({ stamina: 1, mental: 1 }, { stamina: -1, mental: -1 }).end.ending, 'leave');
  const mental = synth({ mental: 1 }, { mental: -1 });
  assert.equal(mental.end.ending, 'rest'); assert.equal(advance(content, mental).screen, 'result', '조기 종료는 학점 룰렛 생략');
  assert.equal(synth({}, { money: -1 }).end, null); assert.equal(synth({ study: 0 }, { study: -1 }).end, null, '공부 0은 엔딩 조건이 아님');
  // 회복 선택: 모든 기존 선택이 치명적일 때만 보이고, 생존하며 점수·경험 보상이 없다. 선택 뒤에도 보존되고 원래 위험 선택은 그대로 0 엔딩이다.
  const trap = createGame(content, {}, () => 0.5); trap.stats = { ...trap.stats, money: 1, stamina: 1, mental: 1 };
  trap.scenes[0] = { ...trap.scenes[0], choices: [{ id: 'a', label: 'a', effects: { money: -1 }, feedback: 'a' }, { id: 'b', label: 'b', effects: { stamina: -1 }, feedback: 'b' }, { id: 'c', label: 'c', effects: { mental: -1 }, feedback: 'c' }] };
  assert.deepEqual(availableChoices(content, trap).map(item => item.id), ['a', 'b', 'c', 'rest_skip']);
  assert.equal(choose(content, trap, 'a').end.ending, 'rider', '원래 위험 선택은 여전히 0 엔딩');
  const rested = choose(content, trap, 'rest_skip');
  assert.equal(rested.end, null); assert.deepEqual([rested.stats.money, rested.stats.stamina, rested.stats.mental], [1, 2, 2]);
  assert.deepEqual(STUDY.map(id => rested.stats[id]), [0, 0, 0, 0]); assert.equal(rested.experiences.length, 0); assert.equal(rested.sceneIndex, 0);
  assert(availableChoices(content, rested).some(item => item.id === 'rest_skip'), '선택 뒤에도 고른 선택 보존'); assert.equal(rested.history.at(-1).choiceId, 'rest_skip');
  assert.equal(availableChoices(content, createGame(content, {}, () => 0.5)).length, 5, '평소에는 회복 선택이 보이지 않음(진로 5선택)');
  const experience = jobs => ({ experiences: jobs.map(job => ({ job })) });
  assert.equal(leadingJob(experience(['ai', 'sre', 'ai', 'sre'])), 'sre'); assert.equal(leadingJob(experience(['sre', 'ai', 'ai'])), 'ai'); assert.equal(leadingJob(experience(['ai', 'game'])), 'game');
  // 학점 룰렛은 학업·탐구를 조금 반영하되 직무 판정은 experiences만 본다.
  const grade = study => rollGrade(content, { ...createGame(content), screen: 'grade', sceneIndex: 1, stats: { ...createGame(content).stats, study, inquiry: study } }, () => 0.5).gpa;
  assert(grade(10) > grade(0)); assert(grade(10) <= MAX_GPA);
});

// 대표 9경로: 정상 6직무(ai·security·backend·frontend·data·mobile)·조기 3종을 수치 손계산으로 정한 고정 선택 목록으로 실행한다(random 0.5 → 각 자리의 두 번째 후보).
await section('paths', () => {
  function play(ids) {
    let state = createGame(content, {}, () => 0.5);
    for (const [index, id] of ids.entries()) {
      state = advance(content, choose(content, state, id));
      if (state.screen === 'grade') { state = rollGrade(content, state, () => 0.5); assert(state.gpa <= MAX_GPA); state = advance(content, state); }
      if (state.screen === 'result') return { state, steps: index + 1 };
    }
    return { state, steps: ids.length };
  }
  for (const [ending, ids] of [
    ['backend', ['c31b_1', 'l31b_2', 'c32b_4', 'l32b_3', 'c41b_4', 'l41b_3', 'c42b_2', 'l42b_2']],
    ['frontend', ['c31b_4', 'l31b_2', 'c32b_1', 'l32b_3', 'c41b_5', 'l41b_3', 'c42b_1', 'l42b_2']],
    ['data', ['c31b_1', 'l31b_2', 'c32b_5', 'l32b_3', 'c41b_5', 'l41b_3', 'c42b_4', 'l42b_2']],
    ['mobile', ['c31b_5', 'l31b_2', 'c32b_1', 'l32b_3', 'c41b_2', 'l41b_3', 'c42b_5', 'l42b_2']],
    ['security', ['c31b_1', 'l31b_2', 'c32b_1', 'l32b_3', 'c41b_1', 'l41b_3', 'c42b_2', 'l42b_1']],
    ['ai', ['c31b_1', 'l31b_2', 'c32b_1', 'l32b_3', 'c41b_5', 'l41b_3', 'c42b_1', 'l42b_2']]
  ]) {
    const { state, steps } = play(ids);
    assert.equal(steps, 8); assert.equal(state.end, null); assert.equal(state.screen, 'result'); assert.equal(resultCareer(content, state).id, ending);
    assert.equal(state.history.length, 8); assert.equal(state.grades.length, 4); assert.equal(state.experiences.length, 8); assert.strictEqual(advance(content, state), state);
  }
  for (const [ending, steps, ids] of [
    ['rider', 4, ['c31b_1', 'l31b_3', 'c32b_3', 'l32b_1']],
    ['leave', 4, ['c31b_2', 'l31b_1', 'c32b_3', 'l32b_2']],
    ['rest', 8, ['c31b_3', 'l31b_2', 'c32b_2', 'l32b_3', 'c41b_5', 'l41b_3', 'c42b_2', 'l42b_3']] // 마지막 선택에서 0
  ]) {
    const result = play(ids);
    assert.equal(result.state.screen, 'result'); assert.equal(result.steps, steps); assert.equal(result.state.history.length, steps);
    assert.equal(resultCareer(content, result.state).id, ending); assert.deepEqual(result.state.end.reasons, [LIFE.find(id => result.state.stats[id] === 0)]);
  }
});

// UI 예시 3개(ai/sre/public): 생활 3개만 위험 최소값으로 보고, 노출·도감에는 쓰지 않는 예시 상태를 만든다.
await section('paths', () => {
  for (const job of ['ai', 'sre', 'public']) {
    const example = createExample(content, job);
    assert.equal(example.mode, 'instant'); assert.equal(example.profile.name, '김컴공'); assert.equal(example.history.length, 8); assert.equal(example.end, null); assert.equal(example.career.id, job);
  }
});

await section('jobs', () => {
  // 공고 풀 29개(2026-11-27 확인): 직무별 개수·직접 공고 2개 이상·원문 조건·형식, 그리고 순수 선택 함수의 소수 단언
  assert.equal(content.jobsCheckedAt, '2026-11-27'); assert.equal(content.jobsTargetDate, '2026-12-11');
  const local = content.careers.flatMap(item => (item.jobs || []).map(job => ({ ...job, careerId: item.id })));
  assert.equal(local.length, 29); assert.equal(new Set(local.map(job => job.id)).size, 29, '같은 공고 중복 배치 없음');
  assert.deepEqual(Object.fromEntries(JOBS.map(id => [id, local.filter(job => job.careerId === id).length])), { ai: 3, game: 2, recommend: 4, security: 4, sre: 5, public: 2, backend: 3, frontend: 2, data: 2, mobile: 2 });
  assert.deepEqual(local.filter(job => !isDirect(job)).map(job => job.id).sort(), ['ebiztech-cloud-new', 'elice-cloud-fullstack', 'elice-devops', 'oliveyoung-recommend-infra', 'upstage-enterprise-intern']);
  for (const career of content.careers) {
    assert(career.title && career.field && career.hint && career.line && career.color);
    if (career.kind === 'early') assert(content.careers.find(item => item.id === career.reference && item.kind === 'job'));
    else assert(directJobs(career.id, local).length >= 2, '직무마다 직접 공고 2개 이상');
  }
  for (const job of local) {
    assert.match(job.url, /^https:\/\//); assert.equal(job.checkedAt, content.jobsCheckedAt); assert(Array.isArray(job.conditions) && job.conditions.length === 3 && job.deadlineLabel);
    assert(job.deadline === null || /^\d{4}-\d{2}-\d{2}$/.test(job.deadline)); assert('careerId' in job && !('careerId' in content.careers.find(item => item.id === job.careerId).jobs.find(item => item.id === job.id)), 'careerId는 직무 배열 위치로만 표현');
  }
  assert.match(local.find(job => job.id === 'ksponco-it-replacement').deadlineLabel, /2026\.12\.11 13:00/); assert.match(local.find(job => job.id === 'tacss-system-engineer').deadlineLabel, /2026\.12\.17 10:00/);
  // 유효 기준: 날짜 단위(당일 마감 유효), 목표일 전 마감·지난 마감 제외, 미기재는 열림
  assert.equal(isOpen({ deadline: '2026-12-11' }, '2026-12-11', '2026-12-11'), true); assert.equal(isOpen({ deadline: '2026-12-11' }, '2026-12-12', '2026-12-11'), false);
  assert.equal(isOpen({ deadline: '2026-12-10' }, '2026-11-27', '2026-12-11'), false); assert.equal(isOpen({ deadline: null }, '2026-12-11', '2026-12-11'), true);
  assert.equal(isOpen({ deadline: null, startDate: '2026-12-01' }, '2026-11-27'), false);
  // 합치기: 오래된 원격 무시, 더 최신 원격이 로컬을 대체한 뒤 필터(만료된 최신 원격이 로컬을 되살리지 않음), 모르는 직무 무시
  const careerIds = JOBS, a = { id: 'x', careerId: 'ai', checkedAt: '2026-11-27', deadline: null }, options = { checkedAt: '2026-11-27', careerIds };
  assert.deepEqual(mergeJobs([a], [{ ...a, careerId: 'sre', checkedAt: '2026-11-02' }], options), [a]);
  assert.equal(mergeJobs([a], [{ ...a, title: 'new', checkedAt: '2026-11-28' }], options)[0].title, 'new'); assert.equal(mergeJobs([a], [{ ...a, title: 'same' }], options)[0].title, undefined, '확인일 동률은 로컬');
  assert.equal(mergeJobs([a], [{ ...a, checkedAt: '2026-11-28', deadline: '2026-11-01' }], options).filter(job => isOpen(job, '2026-11-27')).length, 0);
  assert.equal(mergeJobs([a], [{ id: 'y', careerId: 'unknown', checkedAt: '2026-11-28' }], options).length, 1);
  // 선택: 직접 공고만, 최대 2개·중복 없음, 유효한 기존 선택은 유지하고 빠진 칸만 보충
  const sre = directJobs('sre', local), ai = directJobs('ai', local);
  assert.deepEqual(pickJobs(sre, [], () => 0.99).sort(), ['daangn-cluster-sre', 'elice-sre']); assert.equal(pickJobs(directJobs('public', local), [], () => 0).length, 2);
  assert.deepEqual(pickJobs(ai, [], () => 0), ['upstage-agents', 'upstage-agent-workflows']);
  assert.deepEqual(pickJobs(ai, ['elice-agent-platform'], () => 0), ['elice-agent-platform', 'upstage-agents'], '유효한 기존 선택 유지');
  assert.deepEqual(pickJobs(ai, ['gone', 'elice-agent-platform', 'elice-agent-platform'], () => 0), ['elice-agent-platform', 'upstage-agents'], '빠진 선택만 중복 없이 보충');
  assert.deepEqual(pickJobs(ai.slice(0, 1), undefined, () => 0), ['upstage-agents'], '후보가 모자라면 가능한 수만');
  assert.deepEqual(pickJobs(ai, ['upstage-agents'], () => 0, 1), ['upstage-agents'], '보류 칸이 있으면 남은 칸 수만큼만 보충');
});

await section('tracking', async () => {
  // 로컬·테스트 기록 차단: fetch stub만 사용하며 원격 요청은 없다.
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
  const { createTracker } = await import('../public/tracking.js');
  let calls = 0; globalThis.fetch = async () => { calls++; return Response.json({ enabled: true }); };
  const trackerAt = href => { Object.defineProperty(globalThis, 'location', { value: new URL(href), configurable: true, writable: true }); return createTracker('check'); };
  for (const href of ['http://localhost:4173/', 'http://127.0.0.1:4173/', 'http://[::1]:4173/', 'https://savecs.netlify.app/?test=1', 'https://savecs.netlify.app/?preview=1']) {
    const tracker = trackerAt(href); assert.equal(tracker.blocked, true); assert.equal(await tracker.available(), false); await tracker.event('visit');
    await assert.rejects(tracker.feedback({ feedback_id: 'f', run_id: 'r', text: 't', email: '' }));
  }
  assert.equal(calls, 0, '로컬·테스트는 어떤 요청도 보내지 않음');
  assert.equal(await trackerAt('https://savecs.netlify.app/').available(), true); assert.equal(calls, 1);
});

console.log(`PASS${only ? ` (${only})` : ''} · 대표 9경로(정상6/조기3)+UI 예시3 · 정상 직무10·공고29·7스탯(공부4+생활3)·16사건/64선택·재플레이/노출·동률·마지막선택0·동시0·중복선택 방지·클램프·로컬 기록 차단(원격 요청 0) (대량 조합 검사 없음)`);
