export const INITIAL_GPA = 3.5;
export const MAX_GPA = 4.3;
const LIFE_ORDER = ['money', 'stamina', 'mental'];

// 선택의 생활 효과(effects)와 공부 보조 효과(aux)를 합친 값. 0 종료·직무 판정은 생활 값만 사용한다.
export const allEffects = choice => ({ ...choice.effects, ...choice.aux });

export function currentScene(content, state) {
  return state.scenes[state.sceneIndex];
}

// 진로 선택의 대표 직무를 +1씩 세고, 최다 횟수·동점이면 가장 최근 경험이 대표가 된다. 학점·생활 값은 보지 않는다.
export function leadingJob(state) {
  const count = {}, last = {};
  state.experiences.forEach((item, index) => { if (item.job) { count[item.job] = (count[item.job] || 0) + 1; last[item.job] = index; } });
  return Object.keys(count).sort((a, b) => count[b] - count[a] || last[b] - last[a])[0] || '';
}

export function endingId(content, state) {
  if (state.end) return state.end.ending;
  return leadingJob(state) || content.careers.find(item => item.kind === 'job').id;
}

export function resultCareer(content, state) {
  const id = endingId(content, state);
  return content.careers.find(item => item.id === id);
}

export const slotCandidates = content => content.semesters.flatMap(semester => [semester.career, semester.life]);

// last: 직전 판에서 실제로 본 사건 id(8칸, 못 본 칸은 null). ever: 지금까지 본 사건 id.
// 직전에 본 칸의 절반(올림)을 다른 후보로 바꾸고 나머지는 유지한다. 못 본 칸은 추첨하며 안 본 사건을 우선한다.
export function pickScenes(content, random = Math.random, last = [], ever = []) {
  const slots = slotCandidates(content), seenNow = new Set(ever);
  const shuffled = items => { const list = [...items]; for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  const valid = index => slots[index].includes(last[index]);
  const seenSlots = slots.map((_, index) => index).filter(valid);
  const other = index => slots[index].find(id => id !== last[index]);
  const swap = new Set(shuffled(seenSlots).sort((a, b) => Number(seenNow.has(other(a))) - Number(seenNow.has(other(b)))).slice(0, Math.ceil(seenSlots.length / 2)));
  const ids = slots.map((pair, index) => {
    if (valid(index)) return swap.has(index) ? other(index) : last[index];
    const fresh = pair.filter(id => !seenNow.has(id));
    const pool = fresh.length === 1 ? fresh : pair;
    return pool[Math.floor(random() * pool.length)];
  });
  return ids.map(id => content.scenes.find(scene => scene.id === id));
}

export function createGame(content, profile = {}, random = Math.random, last = [], ever = []) {
  const scenes = pickScenes(content, random, last, ever);
  const surname = (profile.surname || '').trim() || '김';
  const givenName = (profile.givenName || '').trim() || '컴공';
  return {
    screen: 'play', sceneIndex: 0, scenes, mode: 'game',
    profile: { ...profile, surname, givenName, name: surname + givenName }, selected: false, end: null,
    stats: Object.fromEntries(content.stats.map(stat => [stat.id, stat.initial])),
    history: [], experiences: [], grades: [], gpa: INITIAL_GPA
  };
}

// 기회를 포기하고 쉬어가는 비치명적 선택: 기존 선택이 모두 0(조기 엔딩)이 되는 사건에서만 보인다. 직무·공부 점수와 이력서 경험은 없다.
export const REST_CHOICE = { id: 'rest_skip', rescue: true, label: '이번 일은 넘기고 잠깐 쉰다', effects: { stamina: 1, mental: 1 }, feedback: '이번 기회는 놓쳤지만, 잠깐 숨을 돌렸다.' };

// 지금 보여줄 선택지. 선택 뒤에는 방금 고른 선택(picked)을 보존해 화면이 사라지지 않게 한다.
export function availableChoices(content, state) {
  const scene = currentScene(content, state);
  if (state.selected) return state.picked?.rescue ? [...scene.choices, state.picked] : scene.choices;
  if (state.screen !== 'play') return scene.choices;
  return scene.choices.every(choice => applyChoice(content, state, scene, choice).end) ? [...scene.choices, REST_CHOICE] : scene.choices;
}

// 계산과 화면이 같은 규칙을 사용한다. 선택 후에는 다음 이야기까지 다시 반영하지 않는다.
export function choose(content, state, choiceId) {
  if (state.screen !== 'play' || state.selected) return state;
  const scene = currentScene(content, state);
  const choice = availableChoices(content, state).find(item => item.id === choiceId);
  return choice ? applyChoice(content, state, scene, choice) : state;
}

function applyChoice(content, state, scene, choice) {
  const stats = { ...state.stats };
  const changes = {};
  for (const [id, effect] of Object.entries(allEffects(choice))) {
    const definition = content.stats.find(stat => stat.id === id);
    stats[id] = Math.max(definition.min, Math.min(definition.max, stats[id] + effect));
    changes[id] = stats[id] - state.stats[id];
  }
  // 선택 직후 생활 값이 하나라도 0이면 즉시 종료한다. 동시 0은 모두 기록하고 돈→체력→멘탈 순으로 대표를 정한다.
  const zeros = LIFE_ORDER.filter(id => stats[id] === 0);
  const end = zeros.length ? { reasons: zeros, ending: content.careers.find(item => item.reason === zeros[0]).id } : null;
  return {
    ...state, selected: true, stats, end, picked: choice,
    experiences: choice.experience ? [...state.experiences, { ...choice.experience, year: scene.year, semester: scene.semester }] : state.experiences,
    history: [...state.history, {
      sceneId: scene.id, year: scene.year, semester: scene.semester,
      choiceId: choice.id, label: choice.label, feedback: choice.feedback, changes
    }]
  };
}

export function advance(content, state) {
  if (state.screen === 'grade') {
    if (state.grades.length !== Math.floor(state.sceneIndex / 2) + 1) return state;
    return state.sceneIndex === state.scenes.length - 1
      ? { ...state, screen: 'result' }
      : { ...state, screen: 'play', sceneIndex: state.sceneIndex + 1, selected: false };
  }
  if (state.screen !== 'play' || !state.selected) return state;
  if (state.end) return { ...state, screen: 'result' };
  if ((state.sceneIndex + 1) % 2 === 0) return { ...state, screen: 'grade' };
  return { ...state, sceneIndex: state.sceneIndex + 1, selected: false };
}

// 시연용 누적 평점. 학업 스탯을 조금 반영하며 직무·엔딩 판정에는 쓰지 않는다.
export function rollGrade(content, state, random = Math.random) {
  const semester = Math.floor(state.sceneIndex / 2);
  if (state.screen !== 'grade' || state.grades.length !== semester) return state;
  const base = [3.60, 3.55, 3.77, 3.94][semester];
  const gpa = Math.round(Math.min(MAX_GPA, base + (state.stats.study + state.stats.inquiry * 0.3) * 0.012 + (random() - 0.5) * 0.04) * 100) / 100;
  const scene = state.scenes[state.sceneIndex];
  return { ...state, gpa, grades: [...state.grades, { year: scene.year, semester: scene.semester, gpa, previous: state.gpa }] };
}

// 보기 편한 결과를 위한 예시. 같은 규칙으로 만들되 노출 이력·도감·기록 전송에는 쓰지 않는다.
export function createExample(content, jobId) {
  let state = createGame(content, {}, () => 0.5);
  const lowest = stats => Math.min(...LIFE_ORDER.map(id => stats[id]));
  const net = choice => Object.values(choice.effects).reduce((sum, value) => sum + value, 0);
  for (let index = 0; index < 8; index++) {
    const scene = currentScene(content, state);
    // 목표 직무를 우선하고, 없으면 아직 고르지 않은 직무를 골라 동점으로 뒤집히지 않게 한다.
    const rank = choice => choice.experience.job === jobId ? -1 : state.experiences.filter(item => item.job === choice.experience.job).length;
    const options = scene.kind === '진로'
      ? [...scene.choices].sort((a, b) => rank(a) - rank(b) || lowest(choose(content, state, b.id).stats) - lowest(choose(content, state, a.id).stats) || net(b) - net(a))
      : [...scene.choices].sort((a, b) => { const x = choose(content, state, a.id).stats, y = choose(content, state, b.id).stats; return lowest(y) - lowest(x) || y.stamina - x.stamina || net(b) - net(a); });
    const choice = options.find(item => !choose(content, state, item.id).end) || options[0];
    state = advance(content, choose(content, state, choice.id));
    if (state.screen === 'grade') state = advance(content, rollGrade(content, state, () => 0.5));
  }
  return { ...state, mode: 'instant', career: resultCareer(content, state) };
}
