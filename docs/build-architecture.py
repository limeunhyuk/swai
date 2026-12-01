"""Build the self-contained architecture SVG from local Simple Icons assets."""
from pathlib import Path
from html import escape
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent
COLORS = {'html5': '#e34f26', 'css': '#663399', 'javascript': '#dfb317',
          'netlify': '#089eaa', 'supabase': '#249e6b', 'googlesheets': '#218b55',
          'googleappsscript': '#4285f4', 'postgresql': '#416b93', 'nodedotjs': '#539e43'}
parts = []
def add(value): parts.append(value)
def text(x, y, value, size=18, color='#53647c', weight=400, spacing=None):
    extra = f' letter-spacing="{spacing}"' if spacing else ''
    add(f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}" font-weight="{weight}"{extra}>{escape(value)}</text>')
def rect(x, y, w, h, fill='#fff', stroke='#e0e6ee', radius=18, shadow=False):
    effect = ' filter="url(#shadow)"' if shadow else ''
    add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{radius}" fill="{fill}" stroke="{stroke}"{effect}/>')
def icon(name, x, y, size=32):
    node = ET.parse(ROOT / 'icons' / f'{name}.svg').getroot()
    add(f'<g transform="translate({x} {y}) scale({size/24})" fill="{COLORS[name]}">')
    for path in node.iter('{http://www.w3.org/2000/svg}path'):
        add(f'<path d="{escape(path.attrib["d"], quote=True)}"/>')
    add('</g>')
def pill(x, y, w, label, bg='#edf2f8', color='#53647c'):
    rect(x, y, w, 28, bg, bg, 14)
    text(x+12, y+19, label, 12, color, 700)
def connector(path, color='#8b9ab1', dashed=False):
    dash = ' stroke-dasharray="7 6"' if dashed else ''
    marker = 'amberArrow' if dashed else 'arrow'
    add(f'<path d="{path}" fill="none" stroke="{color}" stroke-width="2.2"{dash} marker-end="url(#{marker})"/>')

add('''<svg xmlns="http://www.w3.org/2000/svg" width="1360" height="1000" viewBox="0 0 1360 1000" role="img" aria-labelledby="title desc">
<title id="title">컴공으로 살아남기 시스템 아키텍처</title>
<desc id="desc">브라우저의 정적 게임과 Netlify CDN, Supabase 기본 저장소, Netlify Functions를 거치는 Apps Script와 Google Sheets 대체 저장 및 분석 경로.</desc>
<defs>
<pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.7" fill="#dce3ed"/></pattern>
<filter id="shadow" x="-15%" y="-15%" width="130%" height="140%"><feDropShadow dx="0" dy="4" stdDeviation="9" flood-color="#253957" flood-opacity="0.05"/></filter>
<marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1 L9 5 L1 9" fill="none" stroke="#8b9ab1" stroke-width="1.6"/></marker>
<marker id="amberArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M1 1 L9 5 L1 9" fill="none" stroke="#c28d30" stroke-width="1.6"/></marker>
</defs>
<rect width="1360" height="1000" rx="24" fill="#f5f7fb"/>
<rect width="1360" height="1000" rx="24" fill="url(#grid)"/>
<g font-family="Malgun Gothic,Apple SD Gothic Neo,sans-serif">''')
pill(40, 32, 177, 'SYSTEM ARCHITECTURE', '#e6edf8', '#496995')
text(40, 106, '선택은 브라우저에서, 데이터는 목적에 맞게.', 32, '#192c48', 700)
text(40, 143, '컴공으로 살아남기  /  Static web game + optional backend services', 17)
pill(1095, 34, 225, 'STATIC-FIRST · NO AI API', '#e7f4ed', '#307652')

# Client: all game rules and rendering remain local.
rect(40, 194, 390, 568, shadow=True)
pill(64, 216, 88, '01 CLIENT')
text(64, 278, '브라우저', 27, '#192c48', 700)
for name, x in [('html5', 276), ('css', 322), ('javascript', 368)]: icon(name, x, 249, 30)
text(64, 308, 'HTML · CSS · JavaScript', 16)
rect(64, 334, 342, 124, '#f2f5fb', '#e4eaf4', 12)
text(82, 365, '게임 엔진 + 콘텐츠', 19, '#293f61', 700)
text(82, 395, '16사건 · 최대 8선택 · 13엔딩', 17)
text(82, 426, 'game.js  +  content.json', 16, '#72809a')
rect(64, 474, 342, 109, '#f2f5fb', '#e4eaf4', 12)
text(82, 505, '결과물 + 공개 액션', 19, '#293f61', 700)
text(82, 535, '경험 이력서 · 직무 · 공고 · 카드 공유', 16)
text(82, 561, '버튼을 누른 결과만 공개 저장', 15, '#72809a')
rect(64, 599, 342, 137, '#edf6f2', '#deede5', 12)
text(82, 630, '브라우저에 남는 상태', 19, '#306851', 700)
text(82, 660, 'localStorage  →  도감 · 직전 판', 16)
text(82, 689, 'history.state  →  결과 화면 복원', 16)
text(82, 716, 'DB 연결 없이도 플레이 가능', 15, '#498068')

# Static distribution, separate from API traffic.
rect(480, 194, 370, 230, shadow=True)
icon('netlify', 506, 220, 35)
text(555, 246, 'Netlify CDN', 25, '#192c48', 700)
pill(506, 266, 121, '02 DELIVERY', '#e7f5f6', '#27818a')
text(506, 322, '정적 파일 배포', 21, '#293f61', 700)
text(506, 354, 'public/ → 게임 · 스타일 · 폰트 · JSON', 16)
text(506, 390, 'GitHub 소스와 공개 배포 버전은 별도 관리', 14, '#72809a')
connector('M480 310 H438')

# Primary database, called directly by the browser.
rect(900, 194, 420, 230, '#fff', '#d5e9df', shadow=True)
icon('supabase', 926, 220, 35)
text(976, 246, 'Supabase', 25, '#192c48', 700)
pill(926, 266, 133, '03 PRIMARY DB', '#e8f5ed', '#307652')
icon('postgresql', 1251, 224, 33)
text(926, 324, '공고 + 공개 결과', 21, '#293f61', 700)
text(926, 355, 'Data API 조회 · 결과 공개 RPC', 17)
text(926, 390, 'PostgreSQL · RLS · 공개 열 제한', 16, '#72809a')
connector('M430 445 H1110 V432')
rect(673, 432, 217, 27, '#f5f7fb', '#f5f7fb', 6)
text(688, 451, '브라우저에서 직접 API 호출', 14, '#62748c')

# Server-side integration boundary.
rect(480, 491, 370, 271, shadow=True)
icon('netlify', 506, 515, 29)
icon('nodedotjs', 807, 515, 23)
text(549, 539, 'Netlify Functions', 23, '#192c48', 700)
text(506, 568, '서버 비밀값 보관 · 외부 API 중계', 16)
rect(506, 592, 318, 58, '#fff6e5', '#efdbb3', 10)
text(522, 617, 'results-backup', 17, '#936821', 700)
text(522, 638, '기본 DB 저장 실패 시 대체 경로', 13, '#a57b38')
rect(506, 668, 318, 65, '#edf6f9', '#d9eaf0', 10)
text(522, 695, 'record / stats', 17, '#36788b', 700)
text(522, 719, '방문·의견 수집 / 공개 집계', 14, '#5e8996')
connector('M430 621 H472')

# Two independent Apps Script projects and Sheets destinations.
rect(900, 491, 420, 271, '#fff', '#e4e3db', shadow=True)
icon('googleappsscript', 926, 515, 31)
text(972, 540, 'Apps Script', 23, '#192c48', 700)
pill(1173, 519, 122, '04 STORAGE', '#f1effa', '#70648d')
text(926, 569, '독립 웹앱 2개 → 각각의 시트로 저장', 16)
rect(926, 599, 174, 137, '#fff8ec', '#f1e2c5', 12)
icon('googlesheets', 942, 615, 28)
text(981, 637, '결과 백업', 17, '#936821', 700)
text(942, 671, 'results', 17, '#293f61', 700)
text(942, 697, '공개 결과 대체 저장', 14)
text(942, 720, '발행 ID 중복 방지', 13, '#9b845c')
rect(1116, 599, 178, 137, '#edf7f2', '#dceee3', 12)
icon('googlesheets', 1132, 615, 28)
text(1171, 637, '방문 분석', 17, '#307652', 700)
text(1132, 671, 'tab_master', 16, '#293f61', 700)
text(1132, 696, 'tab_final', 16, '#293f61', 700)
text(1132, 720, '기존 수집 경로 유지', 13, '#62856f')
connector('M850 621 H892', '#c28d30', True)
connector('M850 700 H892')

# Design rationale, with a small, explicit implementation-state link.
rect(40, 802, 1280, 130, '#eaf0f8', '#dee6f2', 18)
for x, number, title, line in [(64, '01', '게임과 서버의 분리', '백엔드 장애가 플레이 중단으로 이어지지 않게'), (490, '02', '명시적 공개', '사용자가 선택한 이름·직무·경험 요약만 저장'), (920, '03', '저장 목적의 분리', '공개 결과와 방문·의견 분석 데이터를 분리')]:
    text(x, 835, number, 14, '#7d92b2', 700)
    text(x, 868, title, 20, '#293f61', 700)
    text(x, 900, line, 14)
text(40, 970, '실선  기본 데이터 흐름     ·     점선  결과 저장 실패 시 대체 경로', 14, '#72809a')
text(878, 970, '구현 구조 기준 · 운영 연결 상태는 BACKUP.md 참고', 14, '#72809a')
add('</g></svg>')
(ROOT / 'architecture.svg').write_text('\n'.join(parts), encoding='utf-8')
print('Built docs/architecture.svg')
