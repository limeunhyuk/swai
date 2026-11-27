// 코드로 그리는 도트 느낌 캐릭터. 진행 중에는 대기/집중/휴식 3종 모션을 CSS로 반복하고, 엔딩 13종은 소품이 다른 정지 그림이다.
const SKIN = '#f2c9a0', HAIR = '#3b2f4a', INK = '#111823', LEG = '#2a3447';
const r = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;

// gender: 'm' | 'f' (캐릭터 모습 선택, 머리 모양만 다름). closed: 눈 감김(휴식).
function figure(color, { arms = true, extra = '', gender = 'm', closed = false } = {}) {
  const longHair = gender === 'f' ? r(19, 14, 3, 18, HAIR) + r(42, 14, 3, 18, HAIR) + r(24, 12, 4, 3, HAIR) : '';
  const eyes = closed ? r(27, 22, 3, 1, INK) + r(35, 22, 3, 1, INK) : `<g class="ch-eyes">${r(27, 21, 3, 3, INK)}${r(35, 21, 3, 3, INK)}</g>`;
  return `<g class="ch-body">${r(23, 48, 7, 10, LEG)}${r(34, 48, 7, 10, LEG)}${r(20, 30, 24, 18, color)}
    ${arms ? `<g class="ch-arm ch-arm-l">${r(14, 32, 6, 14, color, 'opacity=".8"')}</g><g class="ch-arm ch-arm-r">${r(44, 32, 6, 14, color, 'opacity=".8"')}</g>` : ''}
    ${r(22, 14, 20, 16, SKIN)}${r(20, 8, 24, 8, HAIR)}${longHair}${eyes}${extra}</g>`;
}

const props = {
  ai: c => r(46, 8, 12, 12, c) + r(49, 11, 6, 6, INK) + r(44, 12, 2, 2, c) + r(58, 12, 2, 2, c),
  game: c => r(24, 38, 16, 8, INK) + r(27, 41, 5, 2, c) + r(29, 39, 1, 6, c) + r(35, 40, 2, 2, c) + r(38, 42, 2, 2, c),
  recommend: c => r(46, 6, 12, 15, '#ffffff', 'opacity=".25"') + r(48, 9, 12, 15, c) + r(52, 13, 4, 3, INK) + r(51, 16, 6, 3, INK),
  security: c => `<path d="M52 6 L60 9 V17 C60 22 56 25 52 27 C48 25 44 22 44 17 V9 Z" fill="${c}"/>` + r(50, 13, 4, 6, INK),
  sre: c => r(46, 6, 14, 6, '#334155') + r(46, 14, 14, 6, '#334155') + r(46, 22, 14, 6, '#334155') + r(49, 8, 2, 2, c) + r(49, 16, 2, 2, c) + r(49, 24, 2, 2, c),
  public: c => r(44, 8, 14, 18, '#f8fafc') + r(47, 12, 8, 2, c) + r(47, 17, 8, 2, c) + r(47, 22, 5, 2, c),
  // API 서버 → 데이터베이스
  backend: c => r(46, 4, 14, 9, '#334155') + r(49, 7, 4, 3, c) + r(54, 8, 3, 2, '#94a3b8') + r(52, 13, 2, 5, c) + r(46, 18, 14, 3, c) + r(46, 23, 14, 3, c),
  // 제목줄이 있는 웹 화면
  frontend: c => r(42, 6, 18, 14, '#f8fafc') + r(42, 6, 18, 4, c) + r(44, 12, 6, 6, c, 'opacity=".6"') + r(52, 12, 6, 2, '#334155') + r(52, 16, 6, 2, '#334155'),
  // 원본 → 정제 → 결과로 흐르는 데이터
  data: c => r(48, 4, 8, 4, c) + r(51, 8, 2, 3, '#94a3b8') + r(46, 11, 12, 5, '#334155') + r(48, 13, 8, 1, c) + r(51, 16, 2, 3, '#94a3b8') + r(48, 19, 8, 4, c),
  // 휴대폰
  mobile: c => r(45, 5, 12, 20, '#334155') + r(47, 8, 8, 12, c) + r(49, 22, 4, 1, '#94a3b8'),
  // 민트 헬멧·배달가방 + 간단한 스쿠터(바퀴 2개, 차체, 핸들)
  rider: c => r(20, 6, 24, 6, c) + r(18, 12, 28, 3, c) + r(44, 26, 12, 12, '#334155') + r(46, 30, 8, 2, c)
    + r(8, 52, 48, 4, '#475569') + r(14, 46, 30, 6, c) + r(44, 40, 3, 12, '#475569') + r(42, 38, 8, 3, '#475569')
    + r(10, 56, 10, 8, INK) + r(44, 56, 10, 8, INK) + r(13, 59, 4, 2, '#94a3b8') + r(47, 59, 4, 2, '#94a3b8'),
  leave: c => r(44, 40, 14, 14, c) + r(48, 37, 6, 3, INK) + r(47, 44, 8, 2, INK),
  rest: c => r(16, 36, 32, 14, c, 'opacity=".9"') + r(48, 6, 3, 3, '#e2e8f0') + r(53, 2, 4, 4, '#e2e8f0')
};

// 진행 중 모션: pose = idle | focus | rest
export function characterSvg(pose = 'idle', color = '#7fe4c5', gender = 'm') {
  const laptop = pose === 'focus' ? r(22, 46, 20, 3, '#94a3b8') + r(24, 38, 16, 8, INK) + r(26, 40, 12, 4, color, 'opacity=".7"') : '';
  const sleepMark = pose === 'rest' ? `<g class="ch-z">${r(46, 8, 4, 4, '#e2e8f0')}${r(51, 3, 5, 5, '#e2e8f0')}</g>` : '';
  return `<svg class="ch ${pose}" viewBox="0 0 64 64" role="img" aria-label="캐릭터" shape-rendering="crispEdges">${figure(color, { gender, closed: pose === 'rest' })}${laptop}${sleepMark}</svg>`;
}

// 가로 캠퍼스 배경: 정수 픽셀 사각형과 한정 팔레트만 쓴 평면 장면(자체 제작). 중앙 약 100칸이 좁은 화면에서도 보인다.
// 실내 장면 4종(교실·컴퓨터실·사무실·자취방). 사건 id에 맞춰 소수 배경을 재사용한다.
const PLACE_OF = { c31a: 'lab', c31b: 'classroom', c32a: 'classroom', c32b: 'lab', c41a: 'office', c41b: 'office', c42a: 'lab', c42b: 'office', l31a: 'room', l31b: 'room', l32a: 'classroom', l32b: 'room', l41a: 'room', l41b: 'classroom', l42a: 'classroom', l42b: 'room' };
const PLACE_LABEL = { classroom: '교실', lab: '컴퓨터실', office: '사무실', room: '자취방' };
const placeOf = scene => PLACE_OF[scene?.id ?? scene] || 'classroom';
export const stageLabel = scene => PLACE_LABEL[placeOf(scene)];

export function stageSvg(scene) {
  const place = placeOf(scene);
  const floor = (wall, ground) => r(0, 0, 320, 64, wall) + r(0, 44, 320, 20, ground) + r(0, 44, 320, 2, '#0d141d33');
  const win = (x, y, w, h) => r(x, y, w, h, '#3b5068') + r(x + 2, y + 2, w - 4, h - 4, '#7fa6c9') + r(x + w / 2 - 1, y, 2, h, '#3b5068') + r(x, y + h / 2 - 1, w, 2, '#3b5068');
  const desk = (x, w) => r(x, 40, w, 3, '#8a6a45') + r(x + 2, 43, 2, 12, '#6b4a2f') + r(x + w - 4, 43, 2, 12, '#6b4a2f');
  const monitor = (x, y) => r(x, y, 22, 14, INK) + r(x + 2, y + 2, 18, 10, '#3d8f7c') + r(x + 9, y + 14, 4, 4, '#475569') + r(x + 5, y + 18, 12, 2, '#475569');
  const scenes = {
    classroom: floor('#2b3b52', '#4a5666') + r(96, 8, 128, 30, '#6b4a2f') + r(99, 11, 122, 24, '#2f5a4a') + r(106, 16, 40, 2, '#dfe7e2') + r(106, 22, 56, 2, '#dfe7e2') + r(106, 28, 28, 2, '#dfe7e2') + r(200, 36, 14, 2, '#f2cf8f')
      + win(14, 10, 44, 24) + win(262, 10, 44, 24) + desk(10, 52) + desk(262, 48) + r(24, 34, 18, 6, '#f8fafc') + r(272, 34, 18, 6, '#f8fafc'),
    lab: floor('#1b2738', '#3a4756') + win(138, 8, 44, 22) + desk(8, 76) + desk(236, 76) + monitor(20, 20) + monitor(54, 20) + monitor(248, 20) + monitor(282, 20)
      + r(8, 54, 10, 3, '#475569') + r(300, 54, 10, 3, '#475569') + r(100, 14, 34, 18, '#223249') + r(104, 18, 26, 2, '#7fe4c5') + r(104, 24, 18, 2, '#f2cf8f'),
    office: floor('#34475f', '#566273') + win(14, 8, 72, 28) + r(112, 12, 28, 18, '#f8fafc') + r(116, 16, 20, 2, '#94a3b8') + r(116, 22, 14, 2, '#94a3b8') + r(228, 12, 8, 8, '#f8fafc') + r(230, 14, 4, 4, INK)
      + desk(222, 90) + monitor(236, 20) + monitor(270, 20) + r(196, 34, 14, 10, '#2f6b4f') + r(201, 40, 4, 8, '#6b4a2f') + r(24, 38, 40, 6, '#475569'),
    room: floor('#2e3350', '#6b5a4a') + win(118, 8, 44, 24) + r(172, 14, 4, 4, '#f2cf8f') + r(8, 32, 78, 14, '#7a8fc0') + r(8, 26, 14, 8, '#e2e8f0') + r(8, 46, 78, 4, '#4a5a86') + r(10, 50, 4, 6, '#334155') + r(80, 50, 4, 6, '#334155')
      + desk(226, 70) + monitor(250, 20) + r(236, 34, 12, 6, '#94a3b8') + r(300, 24, 6, 16, '#f2cf8f') + r(298, 40, 10, 2, '#475569')
  };
  return `<svg class="stage-bg" viewBox="0 0 320 64" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false" shape-rendering="crispEdges">${scenes[place]}</svg>`;
}

// 엔딩별 정지 그림
export function endingSvg(id, color = '#7fe4c5', hidden = false, gender = 'm') {
  const prop = props[id]?.(color) || '';
  const art = `<svg class="ch ending-art ${hidden ? 'silhouette' : ''}" viewBox="0 0 64 64" role="img" aria-label="${hidden ? '아직 만나지 못한 캐릭터' : '엔딩 캐릭터'}" shape-rendering="crispEdges">${figure(color, { arms: id !== 'rest', extra: '', gender })}${prop}</svg>`;
  return art;
}

// 공유 이미지에 넣을 정지 그림의 내부 요소(중첩 svg로 사용)
export const endingInner = (id, color, gender = 'm') => figure(color, { arms: id !== 'rest', gender }) + (props[id]?.(color) || '');
