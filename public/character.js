// 코드로 그리는 도트 느낌 캐릭터. 진행 중에는 대기/집중/휴식 3종 모션을 CSS로 반복하고, 엔딩 9종은 소품이 다른 정지 그림이다.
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
export function stageSvg() {
  const win = (x, y, on) => r(x, y, 6, 6, on ? '#f2cf8f' : '#3b5068');
  const grid = (x0, y0, cols, rows, dx, dy, seed) => Array.from({ length: cols * rows }, (_, i) => win(x0 + (i % cols) * dx, y0 + Math.floor(i / cols) * dy, (i * seed) % 3 === 0)).join('');
  const tree = x => r(x + 7, 34, 4, 14, '#6b4a2f') + r(x, 20, 18, 8, '#2f6b4f') + r(x + 3, 14, 12, 6, '#2f6b4f') + r(x + 3, 28, 12, 6, '#2f6b4f');
  const body = r(0, 0, 320, 48, '#1b2738') + r(0, 36, 320, 12, '#223249')
    + r(12, 14, 72, 34, '#2b3b52') + grid(20, 20, 4, 2, 16, 12, 2) + r(44, 38, 8, 10, '#1b2738')
    + r(124, 22, 72, 26, '#34475f') + grid(132, 26, 4, 1, 16, 12, 1) + r(156, 36, 8, 12, '#1b2738')
    + r(208, 8, 92, 40, '#2b3b52') + grid(216, 14, 5, 3, 16, 12, 1) + r(252, 38, 8, 10, '#1b2738')
    + tree(94) + tree(302)
    + r(0, 48, 320, 16, '#46604a') + r(0, 48, 320, 2, '#5a7a5a') + r(0, 54, 320, 8, '#57606c') + Array.from({ length: 16 }, (_, i) => r(i * 20 + 4, 58, 8, 1, '#7a838f')).join('')
    + r(200, 42, 18, 2, '#8a6a45') + r(202, 44, 2, 4, '#6b4a2f') + r(214, 44, 2, 4, '#6b4a2f');
  return `<svg class="stage-bg" viewBox="0 0 320 64" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false" shape-rendering="crispEdges">${body}</svg>`;
}

// 엔딩별 정지 그림
export function endingSvg(id, color = '#7fe4c5', hidden = false, gender = 'm') {
  const prop = props[id]?.(color) || '';
  const art = `<svg class="ch ending-art ${hidden ? 'silhouette' : ''}" viewBox="0 0 64 64" role="img" aria-label="${hidden ? '아직 만나지 못한 캐릭터' : '엔딩 캐릭터'}" shape-rendering="crispEdges">${figure(color, { arms: id !== 'rest', extra: '', gender })}${prop}</svg>`;
  return art;
}

// 공유 이미지에 넣을 정지 그림의 내부 요소(중첩 svg로 사용)
export const endingInner = (id, color, gender = 'm') => figure(color, { arms: id !== 'rest', gender }) + (props[id]?.(color) || '');
