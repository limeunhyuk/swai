# 조교·개발자를 위한 설치와 구현 안내

2026-12-11 문서 확인. 로컬 실행·게임·공개 결과 대체 저장 소스와 최종 구현 구조를 제공한다. 운영 실적은 [OPERATIONS.md](OPERATIONS.md), 실제 홍보는 [PROMOTION.md](PROMOTION.md)를 참고한다.

## 1. 백엔드 계정 없이 실행 (우선 권장)

Node.js 22 이상과 Git을 준비한다. 별도 npm 패키지 설치·빌드 과정은 없다.

```sh
git clone https://github.com/limeunhyuk/swai.git
cd swai
npm run dev
```

http://127.0.0.1:4173/ 를 연다. Windows는 `start.cmd`로도 실행한다. 종료는 Ctrl+C, 포트 충돌 시 PowerShell에서 `$env:PORT=4174`를 설정하고 다시 실행한다. HTML을 파일로 직접 열면 ES module·JSON 로딩이 막힐 수 있으므로 HTTP 서버를 쓴다.

**빠른 확인:** 홈의 「예시 이력서 먼저 보기」 → 잠시 뒤 엔딩 안내의 「엔딩 안내 닫기」 → 이력서·경험·직무·실제 채용공고를 확인한다. 직접 플레이할 때는 「3학년 시작하기」에서 최대8번 선택 후 결과를 확인한다. 엔딩 도감은 실제 플레이의 엔딩만 기록하며 예시 실행으로 채워지지 않는다.

로컬 HTTP 서버만으로 게임·결과·공유 이미지·도감이 작동한다. 공고는 로컬 스냅샷에 원격 조회 결과를 합치고 만료된 공고는 숨긴다. 원격 연결이 실패해도 로컬 공고로 표시할 수 있다. 공개 피드는 기존 공개 DB의 읽기가 가능할 때 실제 결과를 보여주며 실패 시 예시임을 표시한다. 로컬에서는 결과 공개·방문/의견 저장·운영 통계를 사용할 수 없다. `npm run dev`는 `.env`를 읽지 않으며 Netlify 함수를 실행하지 않는다.

| 로컬에서 보이는 상태 | 의미 / 확인 방법 |
| --- | --- |
| 「미리보기」·참여 현황의 대시 표시 | 운영 기록·집계를 차단한 정상 상태다. 게임 실행 오류가 아니다. |
| 「내 결과 공개하기」가 비활성화됨 | 로컬에서 운영 DB에 결과를 쓰지 않도록 막는다. |
| 실제 공고가 없거나 예시 피드가 보임 | 마감·원격 조회 실패에 따른 대체 화면이다. 개인 DB 키를 넣어야 게임이 실행되는 것은 아니다. |
| 페이지에 접속할 수 없음 | 터미널의 `Local:` 메시지와 주소를 확인한다. 포트 충돌 시 다른 `PORT`를 사용한다. |

## 2. 코드에서 기능을 따라가는 순서

| 파일 | 역할 / 수정 지점 |
| --- | --- |
| `public/index.html`, `public/styles.css`, `public/extras.css` | 화면 진입점·레이아웃·스타일 |
| `public/content.json` | 사건·선택·효과·직무·예시·공고 스냅샷 |
| `public/game.js` | 사건 추첨·상태 갱신·생활 0 조기 종료·직무 판정 |
| `public/app.js`, `public/character.js` | 화면 이동·학점 룰렛·결과 복원·캐릭터·카드 공유 |
| `public/jobs.js` | 공고 통합·직무/마감 조건·결과별 최대 2개 고정 |
| `public/supabase.js` | DB 공고/결과 조회·공개 RPC·기본 쓰기 origin 제한 |
| `public/results.js` | 공개 결과 기본 저장 + Sheets 대체 저장·합산 피드 |
| `public/tracking.js`, `public/record-schema.js` | 익명 이벤트·테스트 차단·기록 형식 |
| `netlify/functions/` | 방문 저장/집계·대체 결과 저장 프록시 |
| `supabase/`, `apps-script/` | DB 초기 SQL·마이그레이션·시트 서버 코드 |

플레이의 큰 흐름은 `app.js`의 입력 → `game.js`의 상태 변화 → 엔딩·경험으로 결과 렌더링이다. 직무는 진로 선택별 대표 직무의 최다 득표, 동점은 최근 선택으로 결정한다. 학점·공부 스탯으로 직무를 판정하지 않는다. 이름·공개할 경험 요약은 「내 결과 공개하기」를 눌러야 전송된다. 실제 AI 호출·자동 크롤링·로그인·사용자 계정은 없다.

## 3. 자기 계정으로 전체 서비스 재현

1. **Supabase:** 새 프로젝트의 SQL Editor에서 `supabase/setup.sql` 실행 후 `supabase/careers-jobs-20261127.sql`도 실행한다. 기존 테이블은 초기 SQL 재실행만으로 check 제약이 갱신되지 않는다. 상세는 [SUPABASE.md](SUPABASE.md).
2. `public/supabase.js`의 `BASE_URL`, `PUBLISHABLE_KEY`, `WRITE_ORIGIN`을 자신의 프로젝트 URL·publishable key·최종 HTTPS 사이트 origin으로 교체한다. publishable key만 브라우저에 넣고 service role/secret key는 넣지 않는다.
3. **Netlify:** 자신의 Git 저장소를 연결하고 publish directory=`public`, functions directory=`netlify/functions`, build command는 비운다. 저장소의 `netlify.toml`을 사용한다. 정적 파일만 따로 호스팅해도 게임은 실행되지만 Netlify 함수 기능은 사용할 수 없다.
4. **공개 결과 대체 저장:** [BACKUP.md](BACKUP.md)의 독립 시트 생성·Apps Script 배포·환경변수 설정을 따른다. Supabase 없이 이 경로만 연결해도 공개 결과를 읽고 저장할 수 있다(기본 DB 실패 대기 시간은 발생한다).
5. **방문·의견 분석:** `APPS_SCRIPT_URL`은 기존 수업용 저장소 전용이며 새 계정에서 자동으로 만들어지지 않는다. 별도 소유 시트와 호환 API가 없다면 비워 두어 분석 기능을 끈다. 기존 설명은 [SETUP.md](SETUP.md), 열 계약은 [SHEETS.md](SHEETS.md). **기존 기록용 서버의 전체 소스는 이 저장소에 포함되지 않아 분석 서버까지 완전 자동 재구축되지는 않는다.** 결과 대체 저장은 독립된 전체 소스를 제공한다.
6. 새 사이트의 `RESULTS_WRITE_ORIGIN` 환경변수도 2번과 같은 origin으로 설정한다. 후행 `/` 없이 쓴다. 도메인을 바꿀 때 두 곳을 함께 갱신한다.

이 저장소의 기존 사이트는 자동빌드 중지·게시 잠금 상태로 관리한다. GitHub push는 기존 사이트 배포가 아니다. 별도 운영 승인 없이 잠금을 풀지 않는다. 새 계정으로 재현할 때도 의도한 버전을 한 번 배포하고 설정을 확인한다.

## 4. 관련 부분만 검사

```sh
node scripts/check-supabase.mjs
node scripts/check-results-backup.mjs
```

외부 요청 없이 어댑터·대체 저장의 실패 전환·쓰기 차단·중복 방지를 stub으로 확인한다. 게임 로직을 수정했을 때만 `node scripts/check-game.mjs`를 한 번 실행한다(대표 9경로+예시 3개). 스타일·문서만 바꿨다면 전체 검사는 필요 없다. `check-live-connection.mjs`는 실제 시트에 행을 추가하므로 일반 설치 확인으로 실행하지 않는다.

## 5. 장기 포트폴리오 운용 한계

정적 게임은 Supabase 휴면과 독립이다. 공고는 2026-11-27 스냅샷이므로 시간이 지나면 만료되어 비어 있을 수 있다. 실제 채용 기능의 최신성을 유지하려면 데이터를 갱신해야 한다. Sheets 대체 저장을 연결하면 공개 결과는 DB 휴면 중에도 저장할 수 있지만 Google 권한·실행 할당량·Netlify 사용 한도까지 무제한 보장하는 것은 아니다. 현재 연결/시험 상태는 [BACKUP.md](BACKUP.md)를 기준으로 본다.
