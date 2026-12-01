import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { rollGrade } from '../public/game.js';

const source = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
const start = source.indexOf('function showGrade() {');
const gradeSource = source.slice(start, source.indexOf('\n// 직무별 참고 공고', start));
for (const reduced of [true, false]) {
  let finish, duration, rolls = 0;
  const classes = new Set(), nodes = new Map();
  const reel = { isConnected: true, classList: { add: name => classes.add(name) } };
  const node = selector => {
    if (selector === '#grade-reel') return reel;
    if (selector === '.roulette-card') return { getBoundingClientRect: () => ({ top: 0, bottom: 10 }) };
    if (!nodes.has(selector)) nodes.set(selector, { textContent: '', innerHTML: '', addEventListener() {}, focus() {} });
    return nodes.get(selector);
  };
  const state = { screen: 'grade', sceneIndex: 1, scenes: [{ year: 3, semester: 1 }, { year: 3, semester: 1 }], stats: { study: 0, inquiry: 0 }, gpa: 3.5, grades: [] };
  const context = vm.createContext({
    state, content: {}, app: { innerHTML: '' }, MAX_GPA: 4.3, plain() {},
    semesterLabel: () => '3학년 1학기', gpaLabel: x => x.toFixed(2), motionOn: () => !reduced,
    document: { querySelector: node }, requestAnimationFrame: fn => fn(), innerHeight: 100,
    rollGrade: (...args) => { rolls++; return rollGrade(...args); },
    setTimeout: (fn, ms) => { finish = fn; duration = ms; return 1; }
  });
  vm.runInContext(gradeSource + '\nshowGrade();', context);
  assert(classes.has('rolling'), '양쪽 모드 모두 연속 회전');
  assert.equal(classes.has('gentle'), reduced, '동작 줄이기는 느린 회전');
  assert.equal(duration, 800);
  finish();
  assert.equal(rolls, 1);
  assert.equal(context.state.grades.length, 1);
  assert.match(node('#grade-result').innerHTML, /continue-button/);
}
console.log('PASS · 룰렛 두 모드 연속 회전·저동작 느린 속도·800ms 뒤 학점 1회 반영');
