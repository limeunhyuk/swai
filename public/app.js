import { INITIAL_GPA, MAX_GPA, createGame, choose, advance, rollGrade, currentScene, resultCareer, createExample, leadingJob, allEffects, availableChoices } from './game.js';
import { createTracker, readLocal, writeLocal, makeId } from './tracking.js';
import { characterSvg, stageSvg, stageLabel, endingSvg, endingInner } from './character.js';
import { isPublishId } from './supabase.js';
import { createResults } from './results.js';
import { kstToday, isOpen, mergeJobs, directJobs, pickJobs } from './jobs.js';

const remote = createResults();
const app = document.querySelector('#app');
let content, state, tracker, recording = false;
let instantTimer, gradeTimer, noteOpen = '';
// 실행(run)별 피드백 입력·전송 상태. 도감 왕복·결과 재렌더에도 메모리에만 유지하며 저장·자동 재전송은 없다.
const feedbackRuns = new Map();
const runFeedback = id => { if (!feedbackRuns.has(id)) feedbackRuns.set(id, { text: '', email: '', pending: null, sending: false, message: '' }); return feedbackRuns.get(id); };
function syncFeedback(runId) {
  const form = document.querySelector('#feedback-form'); if (!form || form.dataset.run !== runId) return;
  const run = runFeedback(runId), textarea = form.querySelector('#feedback-text'), email = form.querySelector('#feedback-email');
  textarea.value = run.text; email.value = run.email; textarea.disabled = email.disabled = form.querySelector('#send-feedback').disabled = run.sending;
  document.querySelector('#character-count').textContent = textarea.value.length;
  document.querySelector('#feedback-status').textContent = run.message || '의견이나 이메일 중 하나만 남겨도 괜찮아요.';
}

// 결과 공개 상태(run별, 메모리). 발행 ID만 history snapshot에 남겨 새로고침·재시도에도 DB에서 한 행으로 합쳐지게 한다.
const publishRuns = new Map();
const publishRun = id => { if (!publishRuns.has(id)) publishRuns.set(id, { publishId: '', payload: null, sending: false, done: false, message: '' }); return publishRuns.get(id); };
const publishSnap = id => { const run = publishRuns.get(id); return run?.publishId ? { id: run.publishId, done: run.done } : undefined; };
const BLOCK_MESSAGE = { origin: '이 주소에서는 결과를 공개하지 않아요. 공개 저장은 실제 게임 주소에서만 돼요.', test: '테스트·미리보기로 열려 있어 결과를 공개하지 않아요.' };
// Supabase 공개 데이터: 공고(DB 우선, 실패·빈 값이면 content.json 기존 공고)와 최근 공개 결과 3개(없으면 예시 카드).
let remoteJobs = null, jobsSettled = false, jobsLoading = false, jobsFailedAt = 0, remoteFeed = [], feedStatus = 'loading', feedSeq = 0;

// 브라우저 기록: 결과·도감만 최소 스냅샷으로 history.state에 둔다. 게임 선택마다 항목을 쌓지 않고, 뒤로가기를 막지 않는다.
const plain = () => { if (history.state) history.replaceState(null, ''); };
const snapshot = () => ({
  view: 'result', scroll: 0, mode: state.mode, runId: state.runId, profile: state.profile, gender: gender(), scenes: state.scenes.map(scene => scene.id), stats: state.stats, end: state.end,
  history: state.history, experiences: state.experiences, grades: state.grades, gpa: state.gpa, careerId: state.career.id, publish: publishSnap(state.runId), jobs: jobPicks.get(state.runId), endingDismissed: Boolean(state.endingDismissed)
});
const saveScroll = () => { if (history.state?.view === 'result') history.replaceState({ ...history.state, scroll: Math.round(scrollY) }, ''); };
function restoreState(snap) {
  const scenes = snap.scenes?.map(id => content.scenes.find(scene => scene.id === id));
  const career = careerById(snap.careerId);
  if (!career || !scenes?.length || scenes.some(scene => !scene) || !snap.stats || !Array.isArray(snap.history)) return false;
  clearInterval(instantTimer); clearTimeout(gradeTimer);
  profile = { ...profile, gender: snap.gender === 'f' ? 'f' : 'm' };
  state = { screen: 'result', sceneIndex: scenes.length - 1, selected: true, mode: snap.mode, runId: snap.runId, profile: snap.profile, scenes, stats: snap.stats, end: snap.end, history: snap.history, experiences: snap.experiences || [], grades: snap.grades || [], gpa: snap.gpa, career, endingDismissed: Boolean(snap.endingDismissed) };
  if (!jobPicks.has(snap.runId) && Array.isArray(snap.jobs)) jobPicks.set(snap.runId, snap.jobs.filter(id => typeof id === 'string').slice(0, 2));
  if (isPublishId(snap.publish?.id)) { const run = publishRun(snap.runId); run.publishId ||= snap.publish.id; if (snap.publish.done) run.done = true; }
  // 전송 중 도감 등으로 이동해 결과 기록에 반영되지 못한 공개 상태를, 이 run의 현재 결과 기록에 동기화한다.
  const memory = publishRuns.get(snap.runId);
  if (memory?.publishId && history.state?.view === 'result' && history.state.runId === snap.runId && (history.state.publish?.id !== memory.publishId || Boolean(history.state.publish?.done) !== memory.done)) history.replaceState({ ...history.state, publish: publishSnap(snap.runId) }, '');
  return true;
}
// 기록 항목(history.state)에 맞는 화면을 다시 그린다. 완주·도감 획득·룰렛 등 진행 로직은 다시 실행하지 않는다.
function showFromHistory() {
  const saved = history.state;
  if (saved?.view === 'result' && restoreState(saved)) { showResult(saved.scroll || 0); return; }
  if (saved?.view === 'dex') { showDex(); return; }
  showStart();
}
window.addEventListener('popstate', () => { if (content) showFromHistory(); });
window.addEventListener('pagehide', saveScroll);
app.addEventListener('click', event => {
  const chip = event.target.closest('.note-chip'); if (!chip) return;
  noteOpen = noteOpen === chip.dataset.note ? '' : chip.dataset.note;
  const panel = chip.closest('.stats-panel');
  panel.querySelectorAll('.note-chip').forEach(item => item.setAttribute('aria-expanded', String(item.dataset.note === noteOpen)));
  panel.querySelectorAll('.note-panel').forEach(item => { item.hidden = item.id !== `note-${noteOpen}`; });
});
// 공고 클릭 기록: 공고 영역이 비동기로 교체되므로 위임으로 처리한다.
app.addEventListener('click', event => { const link = event.target.closest('[data-job]'); if (link && state?.screen === 'result') track('job_click', { job_id: link.dataset.job }); });
let participation, participationFailed = false, participationLoading = false, participationFetchedAt = 0;
let profile = { surname: '', givenName: '', gender: 'm' }; // gender: 캐릭터 모습 선택(m/f). 사용자 성별 정보가 아니다.
const gender = () => profile.gender;
// 앱 안 모션 설정: 직접 고른 값('on'/'off', 이 브라우저에만 저장)이 우선, 없으면 시스템 reduced-motion을 따른다.
const motionOn = () => { const saved = readLocal('swai.motion', ''); return saved === 'on' ? true : saved === 'off' ? false : !matchMedia('(prefers-reduced-motion: reduce)').matches; };
const applyMotion = () => { document.documentElement.dataset.motion = motionOn() ? 'on' : 'off'; };
const GAME_URL = 'https://savecs.netlify.app/';
const EXAMPLES = ['ai', 'sre', 'public'];
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const nameLabel = () => escape(state.profile.name);
const careerById = id => content.careers.find(item => item.id === id);
const profileLabel = () => careerById(leadingJob(state))?.label || '나의 준비 방향 찾기';
const semesterLabel = item => `${item.year}학년 ${item.semester}학기`;
const gpaLabel = value => Number(value).toFixed(2);
const statLabel = id => content.stats.find(stat => stat.id === id).label;
const track = (type, extra = {}) => tracker.event(type, { run_id: state.runId, mode: state.mode, ...extra });

// 브라우저에만 저장하는 개인 기록: 직전 판에서 본 사건(8칸), 지금까지 본 사건, 발견한 엔딩. 저장이 막혀도 게임은 진행된다.
const readList = key => { try { const value = JSON.parse(readLocal(key, '[]')); return Array.isArray(value) ? value : []; } catch { return []; } };
const writeList = (key, value) => writeLocal(key, JSON.stringify(value));
function markSeen(index, id) {
  const last = Array.from({ length: 8 }, (_, slot) => readList('swai.last')[slot] ?? null);
  last[index] = id; writeList('swai.last', last);
  const ever = readList('swai.seen'); if (!ever.includes(id)) writeList('swai.seen', [...ever, id]);
}
function recordEnding(id) { const found = readList('swai.dex'); if (!found.includes(id)) writeList('swai.dex', [...found, id]); }

function participationPanel() {
  const number = (period, key) => participation ? participation[period][key].toLocaleString('ko-KR') : '—';
  const note = tracker?.blocked ? '로컬·미리보기에서는 참여 현황을 불러오지 않아요.' : participationFailed ? '참여 현황을 불러오지 못했어요.' : participation ? '학생 수는 게임을 새로 시작한 횟수예요.' : '참여 현황을 불러오는 중이에요.';
  return `<section id="participation-counts" class="participation-counts" aria-label="오늘과 누적 참여 현황" aria-busy="${!tracker?.blocked && !participation && !participationFailed}"><div class="count-periods">${[['today', '오늘'], ['total', '누적']].map(([period, label]) => `<div class="count-period"><h2>${label}</h2><dl><div><dt>방문자</dt><dd>${number(period, 'visitors')}<small>명</small></dd></div><div><dt>학생</dt><dd>${number(period, 'students')}<small>명</small></dd></div></dl></div>`).join('')}</div><p class="counts-note" role="status">${note}</p></section>`;
}

async function loadParticipation() {
  if (tracker.blocked || participationLoading || Date.now() - participationFetchedAt < 60000) return;
  participationLoading = true;
  try {
    const response = await fetch('/.netlify/functions/stats', { signal: AbortSignal.timeout(15000) });
    const data = await response.json();
    if (!response.ok || data.ok !== true || !['today', 'total'].every(period => ['visitors', 'students'].every(key => Number.isSafeInteger(data[period]?.[key]) && data[period][key] >= 0))) throw new Error('Counts unavailable');
    participation = data; participationFailed = false;
  } catch { participationFailed = true; }
  finally {
    participationLoading = false; participationFetchedAt = Date.now();
    const panel = document.querySelector('#participation-counts');
    if (panel) panel.outerHTML = participationPanel();
  }
}

// 생활(돈·체력·멘탈)이 메인, 공부는 아래의 작은 누적 수치 한 줄이다. 내부 값/규칙은 그대로.
function statsPanel(changes = {}) {
  const deltaTag = id => {
    if (!Object.hasOwn(changes, id)) return '';
    const delta = changes[id];
    return `<span class="delta ${delta > 0 ? 'positive' : delta < 0 ? 'negative' : ''}">${delta > 0 ? '+' : ''}${delta}</span>`;
  };
  const life = content.stats.filter(stat => stat.group === '생활'), study = content.stats.filter(stat => stat.group === '공부');
  const NOTE_ROLE = { 학업: '기존 학점에 소폭 반영돼요.', 탐구: '기존 학점에 소폭 반영돼요.', 제작: '직무 점수가 아니라, 실제로 고른 선택과 이력서 경험 설명으로 남아요.', 협업: '직무 점수가 아니라, 실제로 고른 선택과 이력서 경험 설명으로 남아요.' };
  const noteRecords = id => state.history.map((entry, index) => ({ entry, index })).filter(({ entry }) => entry.changes?.[id] > 0).map(({ entry, index }) => {
    const choice = state.scenes[index]?.choices?.find(item => item.id === entry.choiceId) || state.scenes.flatMap(scene => scene.choices).find(item => item.id === entry.choiceId);
    return `<li><span>${entry.year}-${entry.semester}</span><p>${escape(entry.label)} <strong class="positive">+${entry.changes[id]}</strong>${choice?.experience ? `<small>이력서 경험 · ${escape(choice.experience.title)}</small>` : ''}</p></li>`;
  }).join('');
  const notePanel = stat => `<div class="note-panel" id="note-${escape(stat.id)}" ${noteOpen === stat.id ? '' : 'hidden'}><p class="note-role">${escape(stat.label)}: ${NOTE_ROLE[stat.label] || '선택 기록으로 남아요.'}</p>${noteRecords(stat.id) ? `<ul>${noteRecords(stat.id)}</ul>` : `<p class="note-empty">아직 ${escape(stat.label)} 경험이 없어요.</p>`}</div>`;
  return `<section class="stats-panel" aria-label="캐릭터 생활 값"><div class="stat-group"><h3>생활<span>지금의 생활 여력 · 0이 되면 이야기가 끝나요</span></h3><div class="stat-grid life">${life.map(stat => {
    const value = state.stats[stat.id];
    return `<div class="stat ${Object.hasOwn(changes, stat.id) ? 'changed' : ''} ${value === 0 ? 'zero' : value <= 2 ? 'low' : ''}"><span class="stat-label">${escape(stat.label)}</span><div class="stat-numbers"><strong>${value}</strong><span class="stat-max">/10</span>${deltaTag(stat.id)}</div><div class="stat-track" role="meter" aria-label="${escape(stat.label)}" aria-valuemin="0" aria-valuemax="10" aria-valuenow="${value}"><span style="width:${value * 10}%"></span></div></div>`;
  }).join('')}</div></div><div class="stat-group study-group"><h3>경험 노트<span>눌러서 쌓인 선택 보기</span></h3><div class="note-chips">${study.map(stat => `<button type="button" class="note-chip ${Object.hasOwn(changes, stat.id) ? 'changed' : ''}" data-note="${escape(stat.id)}" aria-expanded="${noteOpen === stat.id}" aria-controls="note-${escape(stat.id)}">${escape(stat.label)} <strong>${state.stats[stat.id]}</strong>${deltaTag(stat.id)}</button>`).join('')}</div>${study.map(notePanel).join('')}</div></section>`;
}

function showStart() {
  clearInterval(instantTimer);
  clearTimeout(gradeTimer); plain();
  app.innerHTML = `<section class="start-screen"><div class="eyebrow"><span class="status-dot"></span> CAMPUS LIFE SIMULATOR</div>
    <h1 tabindex="-1">컴공으로<br><span>살아남기<span class="cursor" aria-hidden="true">_</span></span></h1>
    <section class="hook" aria-label="신입 개발자 공고 변화"><p class="hook-main">신입 개발자 공고, 절반 넘게 줄었다. <strong>53.5%</strong></p>
      <p class="hook-basis">국내 대형 플랫폼 · 2022년 월평균 → 2025년 1월 신입 개발자 공고</p>
      <details class="hook-details"><summary>기준·출처</summary><p class="hook-meta">53.5% · 국내 한 플랫폼 신입 개발자 공고 · 2022 월평균 → 2025.01 · 2026-10-20 · <a href="https://korean-labor-market-after-ai.vercel.app/" target="_blank" rel="noopener noreferrer">원문</a></p><p class="hook-meta">약 65% · SignalFire 추적 주요 테크기업 신졸·초급 채용 · 2019 대비 · 2026-06-22 · <a href="https://www.signalfire.com/blog/signalfire-state-of-talent-report-2026" target="_blank" rel="noopener noreferrer">원문</a></p></details>
      <p class="hook-promise">게임 속 경험에서, 현실의 진로 탐색으로.</p></section>
    <p class="intro">3학년의 시작부터 졸업까지.<br>과제도, 연애도, 취업 준비도 내 선택대로.</p>
    <div class="home-actions"><div><button class="primary" id="setup-button">3학년 시작하기 <span aria-hidden="true">→</span></button><p>4학기, 8번의 선택으로 나만의 대학 생활과 이력서를 만들어요.</p></div><div class="bonus-action"><button class="secondary instant-button" id="instant-button">예시 이력서 먼저 보기 <span aria-hidden="true">↗</span></button><p>예시 이력서와 추천 직무, 채용공고를 먼저 구경할 수 있어요.</p></div></div>
    <button class="text-button dex-open" id="dex-button">엔딩 도감 보기</button>
    ${participationPanel()}<p class="local-notice">${recording ? '방문·플레이 흐름을 기록해요.' : '미리보기 · 현재는 체험 기록과 의견을 저장할 수 없어요.'}</p></section>`;
  document.querySelector('#instant-button').addEventListener('click', showInstant);
  document.querySelector('#setup-button').addEventListener('click', () => { showSetup(); focusHeading(); });
  document.querySelector('#dex-button').addEventListener('click', openDex);
  loadParticipation();
}

// 도감은 현재 화면(홈/결과) 위에 기록 항목 하나만 추가한다. 돌아가기는 브라우저 뒤로가기와 같다.
function openDex() {
  saveScroll();
  history.pushState({ view: 'dex' }, '');
  showDex(); focusHeading();
}

function showDex() {
  clearInterval(instantTimer); clearTimeout(gradeTimer);
  const found = readList('swai.dex');
  const tag = item => `<span class="dex-tag">${item.kind === 'job' ? '직무 엔딩' : '조기 엔딩'}</span>`;
  app.innerHTML = `<section class="start-screen"><p class="eyebrow">ENDING DEX</p><h1 tabindex="-1">엔딩 도감</h1><p class="muted">${found.filter(id => careerById(id)).length} / ${content.careers.length}개 발견 · 이 브라우저에만 저장돼요. 브라우저 데이터를 지우면 사라지고 다른 기기와는 이어지지 않아요.</p><div class="dex-grid">${content.careers.map(item => found.includes(item.id)
    ? `<article class="dex-card">${endingSvg(item.id, item.color, false, gender())}<h3>${escape(item.label)}</h3>${tag(item)}</article>`
    : `<article class="dex-card locked">${endingSvg(item.id, item.color, true, gender())}<h3>???</h3>${tag(item)}</article>`).join('')}</div><button class="text-button" id="home-button">돌아가기</button></section>`;
  document.querySelector('#home-button').addEventListener('click', () => {
    // 도감 항목이 이 앱에서 열린 경우 뒤로 가서 홈/결과를 복원한다. 직접 열린 항목이면 홈으로 간다.
    if (history.state?.view === 'dex' && history.length > 1) history.back(); else { showStart(); focusHeading(); }
  });
}

function showSetup() {
  plain();
  app.innerHTML = `<section class="start-screen"><p class="eyebrow">MY CAMPUS LIFE</p><h1 tabindex="-1">나의 3학년 시작</h1><form id="profile-form" class="setup-card"><h2>이름을 정해주세요</h2><div class="name-fields"><div><label class="field-label" for="surname">성 <span>선택</span></label><input id="surname" name="surname" maxlength="12" placeholder="김" value="${escape(profile.surname)}" autocomplete="off"></div><div><label class="field-label" for="given-name">이름 <span>선택</span></label><input id="given-name" name="givenName" maxlength="20" placeholder="컴공" value="${escape(profile.givenName)}" autocomplete="off"></div></div><p class="field-note">비워둔 칸은 ‘김’과 ‘컴공’으로 채워져요.</p><fieldset class="character-pick"><legend>캐릭터</legend><div class="gender-options"><label class="gender-option"><input type="radio" name="gender" value="m" ${profile.gender !== 'f' ? 'checked' : ''}><span>남</span></label><label class="gender-option"><input type="radio" name="gender" value="f" ${profile.gender === 'f' ? 'checked' : ''}><span>여</span></label></div></fieldset><div class="starting-grade"><div><span>지금까지의 누적 학점</span><strong>${gpaLabel(INITIAL_GPA)} <small>/ ${MAX_GPA}</small></strong></div><p>1~2학년을 마쳤어요.<br>이제 3학년 1학기를 시작해요.</p></div><button class="primary" id="start-button">3학년 시작하기 <span aria-hidden="true">→</span></button></form><button class="text-button" id="home-button">처음으로</button></section>`;
  document.querySelector('#home-button').addEventListener('click', () => { showStart(); focusHeading(); });
  document.querySelectorAll('input[name="gender"]').forEach(input => input.addEventListener('change', () => { profile = { ...profile, gender: input.value }; }));
  document.querySelector('#profile-form').addEventListener('submit', event => {
    event.preventDefault(); const form = event.currentTarget; if (!form.reportValidity()) return;
    const data = new FormData(form); profile = { surname: data.get('surname'), givenName: data.get('givenName'), gender: data.get('gender') === 'f' ? 'f' : 'm' };
    // 직전 판의 노출 이력으로 사건을 고른 뒤, 이번 판의 이력을 새로 시작한다.
    state = { ...createGame(content, profile, Math.random, readList('swai.last'), readList('swai.seen')), runId: makeId() };
    writeList('swai.last', Array(8).fill(null)); noteOpen = '';
    track('start'); showPlay(); focusHeading();
  });
}

function showInstant() {
  if (document.querySelector('#instant-status')) return;
  plain();
  // 예시는 노출 이력·도감에 반영하지 않는다.
  const raw = Number(readLocal('swai.example', '0'));
  const index = Number.isSafeInteger(raw) && raw >= 0 ? raw % EXAMPLES.length : 0;
  writeLocal('swai.example', (index + 1) % EXAMPLES.length);
  state = { ...createExample(content, EXAMPLES[index]), runId: makeId() }; track('instant_start');
  app.innerHTML = '<section class="instant-loading"><p class="eyebrow">PREVIEW</p><h1 tabindex="-1">예시 대학 생활을<br>준비하고 있어요</h1><p id="instant-status" role="status">3학년 1학기 실행중…</p><div class="loading-track" id="instant-progress" role="progressbar" aria-label="예시 준비 진행률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="25" aria-valuetext="25%"><span style="width:25%"></span></div></section>'; focusHeading();
  let term = 0;
  const step = pct => { const bar = document.querySelector('#instant-progress'); if (!bar) return; bar.setAttribute('aria-valuenow', pct); bar.setAttribute('aria-valuetext', pct + '%'); bar.firstElementChild.style.width = pct + '%'; };
  instantTimer = setInterval(() => {
    term++;
    step(Math.min(100, Math.round((term + 1) * 100 / content.semesters.length)));
    if (term === content.semesters.length) { clearInterval(instantTimer); track('instant_view'); showResult(); focusHeading(); }
    else document.querySelector('#instant-status').textContent = semesterLabel(content.semesters[term]) + ' 실행중…';
  }, 1000); // 모션 설정과 무관하게 4학기 × 1초 = 4초
}

// 선택 전에 생활 효과를 보여준다. 선택하면 0이 되는 값은 미리 표시한다.
function direction(effects) {
  return Object.entries(effects).map(([id, effect]) => {
    const reaches0 = content.stats.find(stat => stat.id === id).group === '생활' && state.stats[id] + effect <= 0;
    return `<span class="effect ${effect > 0 ? 'positive' : 'negative'}" aria-label="${escape(statLabel(id))} ${effect > 0 ? '+' : ''}${effect}${reaches0 ? ' (0이 되어 이야기가 끝나요)' : ''}">${escape(statLabel(id))} ${(effect > 0 ? '↑' : '↓').repeat(Math.abs(effect))}${reaches0 ? ' (0 도달)' : ''}</span>`;
  }).join('');
}

function gradeChart() {
  const grades = [{ label: '2학년', gpa: INITIAL_GPA }, ...state.grades.map(item => ({ label: `${item.year}-${item.semester}`, gpa: item.gpa }))];
  const points = grades.map((item, index) => ({ ...item, x: 24 + index * 78, y: 88 - (item.gpa - 3.3) / 1.2 * 64 }));
  const description = grades.map(item => `${item.label} ${gpaLabel(item.gpa)}`).join(', ');
  return `<div class="gpa-chart"><svg viewBox="0 0 360 120" role="img" aria-label="누적 학점 변화: ${description}"><line class="gpa-baseline" x1="24" y1="99" x2="336" y2="99"/><polyline class="gpa-line" points="${points.map(item => `${item.x},${item.y}`).join(' ')}"/>${points.map(item => `<circle class="gpa-point" cx="${item.x}" cy="${item.y}" r="3"/><text class="gpa-value" x="${item.x}" y="${item.y - 12}">${gpaLabel(item.gpa)}</text><text class="gpa-term" x="${item.x}" y="117">${item.label}</text>`).join('')}</svg></div>`;
}

function showPlay() {
  plain();
  const scene = currentScene(content, state), entry = state.selected ? state.history.at(-1) : undefined;
  const choices = availableChoices(content, state);
  const selected = entry && choices.find(choice => choice.id === entry.choiceId);
  const termEnd = (state.sceneIndex + 1) % 2 === 0;
  if (state.mode === 'game' && !state.selected) markSeen(state.sceneIndex, scene.id);
  const pose = !state.selected ? 'idle' : scene.kind === '진로' ? 'focus' : 'rest';
  const poseLabel = { idle: '잠깐 생각 중', focus: '집중해서 하는 중', rest: '숨을 돌리는 중' }[pose];
  app.innerHTML = `<section class="play-screen"><div class="stage" id="stage">${stageSvg(scene)}<div class="stage-actor">${characterSvg(pose, undefined, gender())}</div></div><p class="stage-caption">${semesterLabel(scene)} ${stageLabel(scene)} · ${poseLabel}</p><div class="player-line"><span class="mini-profile"><span aria-hidden="true">&lt;/&gt;</span>${nameLabel()}</span><span>${escape(profileLabel())}</span></div>
    <div class="semester-heading"><div><p class="eyebrow">MY CAMPUS LIFE</p><h1 tabindex="-1">${semesterLabel(scene)}</h1></div><span class="step-count"><strong>${state.sceneIndex % 2 + 1}</strong> / 2</span></div>
    <div class="semester-track" aria-label="총 8번 중 ${state.history.length}번 선택 완료">${state.scenes.map((item, index) => `<span class="${index < state.history.length ? 'done' : ''} ${index === state.sceneIndex ? 'current' : ''}"></span>`).join('')}</div>
    <div class="gpa-strip"><span>누적 학점 <strong>${gpaLabel(state.gpa)}</strong> / ${MAX_GPA}</span><span>쌓은 경험 ${state.experiences.length}개</span></div>${statsPanel(entry?.changes)}    <section class="scene-card" aria-labelledby="scene-title"><div class="scene-meta"><span class="badge">${escape(scene.kind)}</span><span>EPISODE ${String(state.sceneIndex + 1).padStart(2, '0')}</span></div><h2 id="scene-title">${escape(scene.title)}</h2><p class="scene-text">${escape(scene.prompt)}</p><p class="scene-hint">${state.selected ? '나의 선택이 대학 생활에 남았어요.' : '이 상황에서 나는 어떻게 할까?'}</p>
    <div class="choices">${choices.map((choice, index) => `<button class="choice ${choice.rescue ? 'rescue' : ''} ${choice.id === selected?.id ? 'is-selected' : ''}" data-choice="${choice.id}" ${state.selected ? 'disabled' : ''}><span class="choice-letter" aria-hidden="true">${choice.id === selected?.id ? '✓' : String.fromCharCode(65 + index)}</span><span class="choice-body"><span class="choice-label">${escape(choice.label)}</span><span class="effects">${state.selected ? '' : direction(allEffects(choice))}</span></span></button>`).join('')}</div>
    ${selected ? `<div class="feedback" role="status"><p class="feedback-label">이번 선택으로</p><p>${escape(selected.feedback)}</p><div class="actual-changes">${Object.entries(entry.changes).map(([id, delta]) => `<span class="effect ${delta > 0 ? 'positive' : delta < 0 ? 'negative' : ''}">${escape(statLabel(id))} ${delta > 0 ? '+' : ''}${delta}${delta !== allEffects(selected)[id] ? ' (한계값 도달)' : ''}</span>`).join('')}</div>${selected.experience ? `<p class="experience-earned">+ 이력서에 ‘${escape(selected.experience.title)}’ 추가</p>` : ''}</div>
    ${state.end ? `<div class="end-banner" role="alert"><strong>이야기가 여기서 일찍 끝나요.</strong><ul>${state.end.reasons.map(id => `<li>${escape(statLabel(id))}이(가) 0이 되었어요.</li>`).join('')}</ul></div>` : ''}
    <button class="primary" id="next-button">${state.end ? '결과 보기' : termEnd ? '학기 마무리 · 학점 룰렛' : '다음 이야기'} <span aria-hidden="true">→</span></button>` : ''}</section><p class="play-note">${state.sceneIndex + 1} / 8개의 순간 · 생활 값이 0이 되면 이야기가 일찍 끝날 수 있어요.</p></section>`;
  document.querySelectorAll('[data-choice]').forEach(button => button.addEventListener('click', () => {
    const next = choose(content, state, button.dataset.choice); if (next === state) return; state = next;
    if (state.history.length === 1) track('first_choice', { choice_id: button.dataset.choice });
    showPlay(); document.querySelector('#next-button').focus({ preventScroll: true });
    document.querySelector('#next-button').scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }));
  document.querySelector('#next-button')?.addEventListener('click', () => {
    state = advance(content, state);
    if (state.screen === 'result') finish(); else if (state.screen === 'grade') showGrade(); else showPlay();
    focusHeading();
  });
}

function finish() {
  state = { ...state, career: resultCareer(content, state) };
  recordEnding(state.career.id);
  if (!state.end) track('complete'); // 조기 엔딩은 8선택 완주가 아니므로 완주 이벤트를 보내지 않는다(새 이벤트 없음).
  showResult();
}

function showGrade() {
  plain();
  const scene = state.scenes[state.sceneIndex];
  app.innerHTML = `<section class="grade-screen"><p class="eyebrow">SEMESTER COMPLETE</p><h1 tabindex="-1">${semesterLabel(scene)} 끝!</h1><p class="muted">두 번의 선택 뒤, 이번 학기 성적표가 도착했어요.</p><div class="roulette-card"><div class="roulette-pointer" aria-hidden="true">▼</div><div class="roulette-window"><div id="grade-reel" class="grade-reel" aria-hidden="true">3.5<br>3.0<br>4.0<br>3.2<br>3.5</div></div><p id="grade-status" role="status">지금 누적 학점은 ${gpaLabel(state.gpa)} / ${MAX_GPA}</p></div><div id="grade-result"></div><p class="play-note">학점은 결과 직무 판정에 쓰이지 않아요.</p></section>`;
  // 화면이 실제로 그려지고 룰렛이 뷰포트에 들어온 뒤에 돌리기 시작한다. rollGrade는 타이머에서 정확히 1회만 실행된다.
  const reel = document.querySelector('#grade-reel'), reduced = !motionOn();
  document.querySelector('#grade-status').textContent = '이번 학기를 정리하는 중…';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!reel.isConnected) return;
    const box = document.querySelector('.roulette-card').getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight) document.querySelector('.roulette-card').scrollIntoView({ block: 'nearest', behavior: 'instant' });
    const reducedNumbers = ['3.50', '3.00', '4.00', '3.20'];
    let reducedStep = 0, stepTimer;
    if (reduced) {
      // 동작 줄이기에서도 진행이 보이도록 수직 회전 대신 숫자만 천천히 바꾼다.
      reel.classList.add('stepping');
      reel.textContent = reducedNumbers[reducedStep++];
      stepTimer = setInterval(() => {
        if (!reel.isConnected) { clearInterval(stepTimer); return; }
        reel.textContent = reducedNumbers[reducedStep++ % reducedNumbers.length];
      }, 200);
    } else reel.classList.add('rolling');
    gradeTimer = setTimeout(() => {
      clearInterval(stepTimer);
      if (!reel.isConnected) return;
      state = rollGrade(content, state);
      const grade = state.grades.at(-1), delta = Math.round((grade.gpa - grade.previous) * 100) / 100;
      document.querySelector('.roulette-window').innerHTML = `<strong class="grade-number">${gpaLabel(grade.gpa)}</strong>`;
      document.querySelector('#grade-status').innerHTML = `누적 학점 <strong>${gpaLabel(grade.gpa)} / ${MAX_GPA}</strong> <span class="${delta >= 0 ? 'positive' : 'negative'}">(${delta > 0 ? '+' : ''}${delta.toFixed(2)})</span>`;
      document.querySelector('#grade-result').innerHTML = `<div class="grade-history">${state.grades.map(item => `<span>${semesterLabel(item)}<strong>${gpaLabel(item.gpa)}</strong></span>`).join('')}</div><p class="muted grade-comment">${delta >= 0 ? '이번 학기의 경험이 쌓였어요. 다음 순간도 내 선택으로.' : '조금 내려가도 괜찮아요. 대학 생활은 학점만으로 채워지지 않으니까요.'}</p><button class="primary" id="continue-button">${state.sceneIndex === state.scenes.length - 1 ? '나의 이력서 보기' : '다음 학기 시작하기'} <span aria-hidden="true">→</span></button>`;
      document.querySelector('#continue-button').addEventListener('click', () => {
        state = advance(content, state);
        if (state.screen === 'result') finish(); else showPlay();
        focusHeading();
      });
      document.querySelector('#continue-button').focus({ preventScroll: true });
    }, 800);
  }));
}

// 직무별 참고 공고: content.json의 최신 확인 스냅샷과 원격 공고를 id로 합쳐 유효한 직접 공고(인접 직무 제외)만 후보로 둔다.
// 조기 엔딩은 reference 직무의 직접 공고를 안내한다. 규칙 함수는 jobs.js에 있다.
function jobsFor(career) {
  const local = content.careers.flatMap(item => (item.jobs || []).map(job => ({ ...job, careerId: item.id })));
  const merged = mergeJobs(local, remoteJobs, { checkedAt: content.jobsCheckedAt || '', careerIds: content.careers.map(item => item.id) });
  const today = kstToday(), open = merged.filter(job => isOpen(job, today, content.jobsTargetDate || ''));
  const source = career.reference ? careerById(career.reference) : career;
  return { jobs: source ? directJobs(source.id, open) : [], note: career.reference && source ? `이 엔딩의 참고 직무는 ${source.label}예요.` : '' };
}
// 결과 화면에 보일 공고(최대 2개)는 run별로 한 번 고르고 history snapshot에 ID만 남긴다. 유효한 기존 선택은 유지하고 빠진 칸만 보충한다.
const jobPicks = new Map();
// 복원된 선택 중 지금 후보에 없는 ID는 원격 조회가 확정(jobsSettled)되기 전까지 보류로 두고 지우지 않는다. 보류 칸은 보충하지 않으며 카드도 그리지 않는다.
function pickedJobs(career) {
  const { jobs: all, note } = jobsFor(career), kept = jobPicks.get(state.runId) || [];
  const pending = jobsSettled ? [] : kept.filter(id => !all.some(job => job.id === id));
  const known = pickJobs(all, kept.filter(id => !pending.includes(id)), Math.random, 2 - pending.length);
  const ids = [...kept.filter(id => pending.includes(id) || known.includes(id)), ...known.filter(id => !kept.includes(id))].slice(0, 2);
  jobPicks.set(state.runId, ids);
  if (history.state?.view === 'result' && history.state.runId === state.runId && history.state.jobs?.join() !== ids.join()) history.replaceState({ ...history.state, jobs: ids }, '');
  return { jobs: ids.map(id => all.find(job => job.id === id)).filter(Boolean), total: all.length, note, pending: pending.length };
}
function jobsInner(career) {
  const { jobs, total, note, pending } = pickedJobs(career);
  return `<div class="section-heading"><h2 id="jobs-title">실제 채용공고</h2><span>${total > jobs.length ? `전체 ${total}개 중 ${jobs.length}개` : `${jobs.length}개`}</span></div>${note ? `<p class="job-ref">${escape(note)}</p>` : ''}${pending ? '<p class="muted">골라 둔 공고 일부를 확인하는 중이에요.</p>' : jobs.length ? '' : '<p class="muted">이번에 확인한 공고 중 이 직무에 연결할 수 있는 모집 공고가 없어요.</p>'}${jobs.map(job => `<a class="job-card" href="${escape(job.url)}" target="_blank" rel="noopener noreferrer" data-job="${escape(job.id)}"><div class="job-top"><span class="job-company">${escape(job.company)}</span><span class="badge">${escape(job.conditions[0])}</span></div><h3>${escape(job.title)}</h3><p>${escape(job.description)}</p><p class="job-conditions">${escape(job.conditions.slice(1).join(' · '))}</p><p class="job-date">${escape(job.deadlineLabel)} · ${escape(job.checkedAt)} 확인</p><span class="job-link">공고 원문 보기 <span aria-hidden="true">↗</span></span></a>`).join('')}<p class="muted jobs-note">${escape(content.jobsCheckedAt || '')}에 확인한 공고 중 최대 2개를 골라 참고용으로 보여드려요. 마감일이 바뀌거나 조기 종료될 수 있으니 접수 여부와 조건은 원문에서 확인해주세요.</p>`;
}
// 비동기 응답은 지금 화면의 같은 run 영역에만 반영한다. 전체 결과 화면은 다시 그리지 않는다.
function refreshJobs() {
  const section = document.querySelector('#jobs-section');
  if (section && state?.screen === 'result' && section.dataset.run === state.runId) section.innerHTML = jobsInner(state.career);
}
async function loadJobs() {
  if (jobsSettled || jobsLoading || Date.now() - jobsFailedAt < 30000) return;
  jobsLoading = true;
  try { const jobs = await remote.listJobs(); jobsSettled = true; if (jobs.length) remoteJobs = jobs; refreshJobs(); if (jobs.length) refreshFeed(); } // 빈 목록도 조회 확정이다. 실패는 확정하지 않고 보류를 유지한다.
  catch { jobsFailedAt = Date.now(); }
  finally { jobsLoading = false; }
}

const FEED_NOTE = {
  ok: '공개 버튼을 누른 사람들의 최근 결과예요.',
  loading: '다른 참여자의 결과를 불러오는 중이라 예시 카드를 먼저 보여드려요. 실제 사람의 기록이 아니에요.',
  empty: '',
  failed: '공개된 결과를 불러오지 못해 예시 카드를 보여드려요. 실제 사람의 기록이 아니에요.'
};
// 엔딩에 연결된 대표 공고 1개(이미 받은 공고·기존 공고 재사용). 사용자가 고르거나 지원한 공고가 아니다.
function feedJob(endingId) {
  const job = jobsFor(careerById(endingId)).jobs[0];
  let href = '';
  try { const url = new URL(job?.url); if (url.protocol === 'https:' || url.protocol === 'http:') href = url.href; } catch { /* 링크 없음 */ }
  if (!job || !href) return '<p class="feed-job muted">연결된 공고가 아직 없어요.</p>';
  return `<div class="feed-job"><a href="${escape(href)}" target="_blank" rel="noopener noreferrer"><strong>${escape(job.company)}</strong><span class="feed-job-title">${escape(job.title)}</span><span class="feed-job-arrow" aria-hidden="true">↗</span></a></div>`;
}
function feedInner(career) {
  const real = feedStatus === 'ok';
  const cards = real
    ? remoteFeed.map(item => { const ending = careerById(item.ending); return `<div class="feed-card">${endingSvg(item.ending, ending.color)}<div class="feed-body"><p class="feed-name"><strong>${escape(item.name)}</strong></p><p class="feed-role">${escape(ending.label)}</p>${feedJob(item.ending)}</div></div>`; }).join('')
    : content.feedExamples.filter(item => item.ending !== career.id).slice(0, 3).map(item => {
      const ending = careerById(item.ending);
      return `<div class="feed-card">${endingSvg(item.ending, ending.color)}<div class="feed-body"><p class="feed-name"><strong>${escape(item.name)}</strong><span class="example-badge">예시</span></p><p class="feed-role">${escape(ending.label)}</p>${feedJob(item.ending)}</div></div>`;
    }).join('');
  return `<div class="section-heading"><h2 id="feed-title">다른 사람의 결과</h2><span>${real ? 'LATEST' : 'EXAMPLES'}</span></div><div class="feed-list">${cards}</div>${FEED_NOTE[feedStatus] ? `<p class="muted jobs-note">${FEED_NOTE[feedStatus]}</p>` : ''}`;
}
function refreshFeed() {
  const live = document.querySelector('#feed-live');
  if (live && state?.screen === 'result' && live.dataset.run === state.runId) live.innerHTML = feedInner(state.career);
}
async function loadFeed() {
  const seq = ++feedSeq; // 가장 최근 요청만 반영(공개 직후 갱신이 오래된 응답에 덮이지 않게)
  try {
    const rows = (await remote.listResults()).filter(item => careerById(item.ending));
    if (seq !== feedSeq) return;
    remoteFeed = rows; feedStatus = rows.length ? 'ok' : 'empty';
  } catch { if (seq !== feedSeq) return; remoteFeed = []; feedStatus = 'failed'; }
  refreshFeed();
}

function publishBox() {
  if (state.mode === 'instant') return '';
  return `<div class="publish-box" id="publish-box" data-run="${escape(state.runId)}"><button class="secondary" id="publish-button" type="button">내 결과 공개하기</button><p class="muted jobs-note">누르면 캐릭터 이름, 결과 직무, 경험 요약이 다른 사람에게 보여요. 의견·이메일·전체 선택 기록은 보내지 않아요. 공개 뒤에는 이 화면에서 지울 수 없고, 누르기 전에는 아무것도 공개 저장하지 않아요.</p><p id="publish-status" class="form-status" role="status"></p></div>`;
}
function syncPublish(runId) {
  const box = document.querySelector('#publish-box'); if (!box || box.dataset.run !== runId) return;
  const run = publishRun(runId), button = box.querySelector('#publish-button'), reason = remote.publishBlockReason(state.mode);
  button.disabled = run.sending || run.done || Boolean(reason);
  button.textContent = run.done ? '결과를 공개했어요' : run.sending ? '공개하는 중…' : '내 결과 공개하기';
  box.querySelector('#publish-status').textContent = run.message || (reason ? BLOCK_MESSAGE[reason] || '' : '');
}
async function publishResult(runId) {
  const run = publishRun(runId); if (run.sending || run.done || state?.runId !== runId) return;
  if (remote.publishBlockReason(state.mode)) { syncPublish(runId); return; }
  if (!run.publishId) {
    run.publishId = remote.newPublishId();
    if (history.state?.view === 'result' && history.state.runId === runId) history.replaceState({ ...history.state, publish: publishSnap(runId) }, '');
  }
  run.payload ||= { publishId: run.publishId, name: state.profile.name, ending: state.career.id, summary: state.experiences.map(item => item.title).join(' · ').slice(0, 200) };
  run.sending = true; run.message = ''; syncPublish(runId);
  try {
    await remote.publish(run.payload, { mode: state.mode });
    run.done = true; run.message = '공개했어요. 아래 목록에서 확인할 수 있어요.';
    if (history.state?.view === 'result' && history.state.runId === runId) history.replaceState({ ...history.state, publish: publishSnap(runId) }, '');
    loadFeed();
  } catch { run.message = '공개 응답을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'; }
  finally { run.sending = false; syncPublish(runId); }
}

async function saveCard(career, status) {
  // 허용되는 이름은 최대 32자(전각 기준 폭 약 288px at 9px)라 카드 폭(약 310px) 안에 들어가도록 글자 크기만 줄인다.
  const cardName = state.profile.name;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="900" viewBox="0 0 360 450"><rect width="360" height="450" fill="#111823"/><rect x="12" y="12" width="336" height="426" rx="20" fill="none" stroke="${career.color}" stroke-width="2"/><text x="180" y="52" fill="#9fb0c3" font-size="${cardName.length > 16 ? 9 : cardName.length > 10 ? 12 : 14}" text-anchor="middle" font-family="sans-serif">${escape(cardName)}</text><svg x="80" y="70" width="200" height="200" viewBox="0 0 64 64" shape-rendering="crispEdges">${endingInner(career.id, career.color, gender())}</svg><text x="180" y="315" fill="#ffffff" font-size="26" font-weight="700" text-anchor="middle" font-family="sans-serif">${escape(career.label)}</text><text x="180" y="350" fill="${career.color}" font-size="13" text-anchor="middle" font-family="sans-serif">${escape(career.line)}</text><text x="180" y="420" fill="#9fb0c3" font-size="12" text-anchor="middle" font-family="sans-serif">컴공으로 살아남기 · savecs</text></svg>`;
  try {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const image = new Image(); image.src = url; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = 720; canvas.height = 900;
    canvas.getContext('2d').drawImage(image, 0, 0); URL.revokeObjectURL(url);
    const blob = await new Promise((resolve, reject) => canvas.toBlob(item => item ? resolve(item) : reject(new Error('이미지 변환 실패')), 'image/png'));
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'swai-result-card.png'; link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    status.textContent = '카드 이미지를 저장했어요.';
  } catch { status.textContent = '이미지를 저장하지 못했어요. 잠시 뒤 다시 시도해주세요.'; }
}

// 이력서 경험: 실제 선택한 경험 최대 3개만 요약으로 보이고, 전체는 접힌 목록에 시간순 그대로 둔다(원배열은 변형하지 않는다).
function pickExperiences(list, career) {
  const withJob = list.filter(item => item.job);
  const pool = career.kind === 'job' ? [...withJob.filter(item => item.job === career.id), ...withJob.filter(item => item.job !== career.id)] : withJob;
  const chosen = new Set((pool.length ? pool : list).slice(0, 3));
  return list.filter(item => chosen.has(item));
}
function experienceBlock(list, career) {
  if (!list.length) return '<p>아직 등록한 경험이 없어요.</p>';
  const meta = item => `${item.year}-${item.semester} · ${escape(item.type)}`;
  const cards = pickExperiences(list, career).map(item => `<li class="exp-card"><h4>${escape(item.title)}</h4>${item.detail ? `<p class="exp-detail">${escape(item.detail)}</p>` : ''}</li>`).join('');
  const all = list.map(item => `<li><p class="exp-meta">${meta(item)}</p><p class="exp-all-title">${escape(item.title)}</p>${item.detail ? `<p class="exp-detail">${escape(item.detail)}</p>` : ''}</li>`).join('');
  return `<p class="exp-lead">선택에서 남긴 주요 경험</p><ul class="exp-cards">${cards}</ul><details class="exp-all"><summary>전체 경험 ${list.length}개 보기</summary><ol>${all}</ol></details>`;
}

// 원래 결과 카드는 제자리에 두고 같은 내용을 중앙 팝업으로 안내한다. 닫은 결과는 복원해도 다시 띄우지 않는다.
function openEndingDialog() {
  if (state.endingDismissed) return;
  const runId = state.runId, dialog = document.createElement('dialog');
  dialog.className = 'ending-dialog';
  dialog.setAttribute('aria-labelledby', 'ending-dialog-title');
  dialog.innerHTML = '<button class="ending-close" type="button" aria-label="엔딩 안내 닫기">×</button>';
  const card = document.querySelector('.result-screen > .career-card').cloneNode(true);
  card.querySelector('h3').id = 'ending-dialog-title';
  dialog.append(card);
  document.querySelector('.result-screen').append(dialog);
  dialog.querySelector('.ending-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (state.runId !== runId) return;
    state.endingDismissed = true;
    if (history.state?.view === 'result' && history.state.runId === runId) history.replaceState({ ...history.state, endingDismissed: true }, '');
  });
  requestAnimationFrame(() => { if (dialog.isConnected && state.screen === 'result') dialog.showModal(); });
}

// restoreScroll: 숫자면 기록에서 복원한 결과(진행 로직·트래킹·도감 기록은 다시 하지 않는다). 없으면 새 결과로 현재 기록 항목에 스냅샷을 남긴다.
function showResult(restoreScroll) {
  const restored = typeof restoreScroll === 'number';
  if (!restored) history.replaceState(snapshot(), '');
  const career = state.career;
  const instant = state.mode === 'instant';
  const early = Boolean(state.end);
  const lastEntry = state.history.at(-1);
  app.innerHTML = `<section class="result-screen"><p class="eyebrow">MY NEXT CHAPTER</p><div class="graduation-heading"><h1 tabindex="-1">${instant ? '미리 만나보는<br>예시 이력서' : early ? '이야기가<br>일찍 끝났어요.' : '대학 생활이<br>한 장의 이력서가 되었어요.'}</h1><p class="muted">${instant ? '미리 준비한 캐릭터의 예시예요. 직접 선택하면 다른 기록이 남아요.' : early ? `${nameLabel()}의 ${state.history.length}번의 선택은 그대로 남았어요.` : `8번의 선택으로 남긴 ${nameLabel()}의 기록`}</p></div>
    <article class="resume" aria-labelledby="resume-title"><div class="resume-top"><div><p class="resume-kicker">CURRICULUM VITAE</p><h2 id="resume-title">${nameLabel()}</h2><p>컴퓨터공학 전공 · ${early ? '재학 중' : '졸업'}</p></div><span class="resume-seal">${early ? 'TO BE<br>CONTINUED' : 'CLASS<br>COMPLETE'}</span></div>
    <section class="resume-section"><h3>학력</h3><div class="resume-education"><div><strong>${early ? '컴퓨터공학과 재학' : '컴퓨터공학 학사'}</strong><p>${early ? `${semesterLabel(lastEntry)}까지 진행` : '4학년 2학기 수료'}</p></div><div class="resume-gpa"><strong>${gpaLabel(state.gpa)}</strong><span> / ${MAX_GPA}</span></div></div>${gradeChart()}</section>
    <section class="resume-section"><h3>경험 · 프로젝트</h3>${experienceBlock(state.experiences, career)}</section><p class="resume-footnote">실제로 고른 경험만 담았어요</p></article>
    <details class="history"><summary>내 선택과 생활 보기 <span>${state.history.length}개의 순간</span></summary>${statsPanel()}<ol>${state.history.map(entry => `<li><span>${entry.year}-${entry.semester}</span><p>${escape(entry.label)}</p></li>`).join('')}</ol></details>
    <section class="career-card"><p class="eyebrow">${career.kind === 'job' ? 'CAREER PATH' : 'EARLY ENDING'}</p><h2>${career.kind === 'job' ? '졸업 후 닮은 캐릭터' : '이번 이야기의 끝'}</h2><div class="ending-hero">${endingSvg(career.id, career.color, false, gender())}<div>${career.label !== career.title ? `<p class="career-family">${escape(career.label)}</p>` : ''}<h3>${escape(career.title)}</h3></div></div><div class="career-field"><span>${career.kind === 'job' ? '함께 탐색할 취업 분야' : '엔딩 조건'}</span><strong>${escape(career.field)}</strong>${early ? `<p class="end-reasons">${state.end.reasons.map(id => `${escape(statLabel(id))} 0`).join(' / ')}</p>` : ''}${early && state.end.reasons.length > 1 ? '<p class="ref-note">동시에 0이 되어 돈 → 체력 → 멘탈 순서로 대표 엔딩을 정했어요.</p>' : ''}</div><p>${escape(career.description)}</p><p class="career-notice">${career.kind === 'job' ? '선택한 경험과 닮은 캐릭터의 후일담이에요. 적성 검사나 합격을 보증하지 않아요.' : '쌓은 경험은 사라지지 않아요. 아래 참고 직무와 공고도 그대로 살펴볼 수 있어요.'}</p></section>
    <section class="jobs" id="jobs-section" data-run="${escape(state.runId)}" aria-labelledby="jobs-title">${jobsInner(career)}</section>
    <button class="primary replay-button" id="replay-button" data-replay="top">${instant ? '직접 나의 대학생활 만들어보기' : '다른 대학생활 만들어보기'} <span aria-hidden="true">↻</span></button>
    <section class="feed-section" aria-labelledby="feed-title"><div id="feed-live" data-run="${escape(state.runId)}">${feedInner(career)}</div>${publishBox()}</section>
    <section class="share-section" aria-labelledby="share-title"><h2 id="share-title">결과 카드 공유</h2><p class="muted">캐릭터·엔딩명·짧은 문구만 담아요. 게임 링크는 이 결과를 다시 불러오는 링크가 아니에요.</p><div class="share-actions"><button class="secondary" id="save-card" type="button"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>카드 이미지 저장</button><button class="secondary" id="copy-link" type="button"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>게임 링크 복사</button></div><p id="share-status" class="form-status" role="status"></p></section>
    <section class="suggestions" aria-labelledby="feedback-title"><h2 id="feedback-title">어떤 대학 생활이었나요?</h2><p class="muted">기억에 남은 순간이나 더 있었으면 하는 이야기를 남겨주세요.</p><form id="feedback-form" data-run="${escape(state.runId)}"><label for="feedback-text" class="sr-only">의견 (선택)</label><textarea id="feedback-text" maxlength="1000" rows="4" placeholder="연애 사건이 더 있었으면 좋겠어요…" aria-describedby="feedback-limit"></textarea>
    <label class="field-label email-label" for="feedback-email">이메일 <span>선택 · 입력하지 않아도 돼요</span></label><input id="feedback-email" name="email" type="email" maxlength="254" placeholder="name@example.com" autocomplete="email"><div class="feedback-actions"><span id="feedback-limit"><span id="character-count">0</span> / 1,000자</span><button class="secondary" id="send-feedback" type="submit">보내기 <span aria-hidden="true">↗</span></button></div><p id="feedback-status" class="form-status" role="status">의견이나 이메일 중 하나만 남겨도 괜찮아요.</p></form></section>
    <button class="text-button dex-open" id="dex-link">엔딩 도감 보기 (${readList('swai.dex').filter(id => careerById(id)).length} / ${content.careers.length})</button>
    <button class="primary replay-button" id="replay-bottom" data-replay="bottom">${instant ? '직접 나의 대학생활 만들어보기' : '다른 대학생활 만들어보기'} <span aria-hidden="true">↻</span></button></section>`;
  document.querySelector('#publish-button')?.addEventListener('click', () => publishResult(state.runId));
  syncPublish(state.runId); loadJobs(); loadFeed();
  const shareStatus = document.querySelector('#share-status');
  document.querySelector('#save-card').addEventListener('click', () => saveCard(career, shareStatus));
  document.querySelector('#copy-link').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(GAME_URL); shareStatus.textContent = '게임 링크를 복사했어요.'; }
    catch { shareStatus.textContent = `복사하지 못했어요. 주소: ${GAME_URL}`; }
  });
  document.querySelector('#dex-link').addEventListener('click', openDex);
  const textarea = document.querySelector('#feedback-text'), email = document.querySelector('#feedback-email'), runId = state.runId, mode = state.mode, run = runFeedback(runId);
  syncFeedback(runId);
  textarea.addEventListener('input', () => { run.text = textarea.value; document.querySelector('#character-count').textContent = textarea.value.length; });
  email.addEventListener('input', () => { run.email = email.value; });
  document.querySelector('#feedback-form').addEventListener('submit', async event => {
    event.preventDefault(); if (run.sending) return;
    const text = run.text.trim(), address = run.email.trim();
    if (!text && !address) { run.message = '의견이나 이메일 중 하나를 입력해주세요.'; syncFeedback(runId); return; }
    if (!recording) { run.message = '지금은 의견을 저장할 수 없어요. 작성한 내용은 그대로 두었어요.'; syncFeedback(runId); return; }
    if (!run.pending || run.pending.text !== text || run.pending.email !== address) run.pending = { feedback_id: makeId(), run_id: runId, mode, text, email: address };
    run.sending = true; run.message = '의견을 보내고 있어요…'; syncFeedback(runId);
    try { await tracker.feedback(run.pending); run.text = ''; run.email = ''; run.pending = null; run.message = '보내주셔서 감사합니다. 잘 저장했어요.'; }
    catch { run.message = '저장 응답을 확인하지 못했어요. 입력한 내용은 그대로 두었어요.'; }
    finally { run.sending = false; syncFeedback(runId); }
  });
  document.querySelectorAll('[data-replay]').forEach(button => button.addEventListener('click', () => { if (instant) showSetup(); else showStart(); focusHeading(); }));
  if (restored) requestAnimationFrame(() => window.scrollTo({ top: restoreScroll, behavior: 'instant' }));
  openEndingDialog();
}

function focusHeading() { window.scrollTo({ top: 0, behavior: 'instant' }); document.querySelector('main h1')?.focus({ preventScroll: true }); }
try {
  const response = await fetch('/content.json'); if (!response.ok) throw new Error('Content unavailable');
  content = await response.json(); tracker = createTracker(content.version); applyMotion(); showFromHistory();
  document.querySelector('#brand-home').addEventListener('click', () => { showStart(); focusHeading(); });
  tracker.available().then(enabled => {
    recording = enabled; if (enabled) tracker.event('visit');
    const notice = document.querySelector('.local-notice'); if (notice && enabled) notice.textContent = '방문·플레이 흐름을 기록해요.';
  });
} catch {
  app.innerHTML = '<section class="setup-card"><h1>새 학기를 불러오지 못했어요.</h1><p>연결을 확인하고 다시 시도해주세요.</p><button class="primary" id="reload">다시 불러오기</button></section>';
  document.querySelector('#reload').addEventListener('click', () => window.location.reload());
} finally { app.setAttribute('aria-busy', 'false'); }
