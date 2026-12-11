<div align="center">

# 컴공으로 살아남기

**대학 생활의 선택이, 나만의 경험과 진로로 이어지는 웹게임**

컴퓨터공학과 3학년부터 졸업까지.<br>
공부와 프로젝트, 생활 사이에서 선택하고 경험을 쌓아<br>
캐릭터 이력서와 개발 직무, 실제 채용 공고를 만나보세요.

[**지금 플레이하기 ↗**](https://savecs.netlify.app/) · [빠른 실행](#빠른-실행) · [설치·구현 가이드](REPRODUCE.md) · [기술 구조](#아키텍처)

<br>
<img src="docs/icons/html5.svg" width="30" height="30" alt="HTML5"> &nbsp;
<img src="docs/icons/css.svg" width="30" height="30" alt="CSS"> &nbsp;
<img src="docs/icons/javascript.svg" width="30" height="30" alt="JavaScript"> &nbsp;
<img src="docs/icons/netlify.svg" width="30" height="30" alt="Netlify"> &nbsp;
<img src="docs/icons/supabase.svg" width="30" height="30" alt="Supabase"> &nbsp;
<img src="docs/icons/googleappsscript.svg" width="30" height="30" alt="Google Apps Script"> &nbsp;
<img src="docs/icons/googlesheets.svg" width="30" height="30" alt="Google Sheets">

HTML · CSS · JavaScript · Netlify · Supabase · Apps Script · Google Sheets

</div>

---

## 프로젝트 소개

개발 직무의 이름만 읽는 것보다, 직접 고른 활동이 어떤 경험과 직무로 이어지는지 가볍게 탐색할 수 있도록 만들었습니다. 대학 생활을 짧은 선택형 게임으로 구성하고, 플레이에서 쌓은 경험을 캐릭터 이력서와 직무 소개, 채용 공고로 연결합니다.

연세대학교 SWAI 수업에서 개발한 발표용 프로토타입입니다. 직무 추천은 사전 작성한 콘텐츠와 선택 규칙을 사용합니다.

<p align="center">
  <img src="docs/screenshots/home.png" height="300" alt="게임 시작과 예시 이력서를 선택하는 홈 화면"> &nbsp;
  <img src="docs/screenshots/resume.png" height="300" alt="선택한 경험과 학점이 담기는 캐릭터 이력서 예시">
</p>

<p align="center"><sub>홈에서 직접 플레이하거나 예시를 선택하면 캐릭터 이력서·직무·실제 공고로 이어집니다.</sub></p>

## 빠른 실행

**Node.js 22 이상과 Git만 있으면 됩니다.** npm 패키지 설치·빌드·개인 API 키·환경변수 설정 없이 게임을 실행할 수 있습니다.

```sh
git clone https://github.com/limeunhyuk/swai.git
cd swai
npm run dev
```

브라우저에서 **http://127.0.0.1:4173/** 를 엽니다. Windows에서는 `start.cmd`로도 실행할 수 있습니다. 종료는 터미널에서 `Ctrl+C`입니다.

| 확인 목적 | 시작 위치 |
| --- | --- |
| 화면과 기능을 빠르게 보기 | 홈 → **예시 이력서 먼저 보기** → 엔딩 안내 닫기 → 이력서·직무·공고 |
| 직접 선택해 보기 | 홈 → **3학년 시작하기** → 이름·캐릭터 → 최대 8번 선택 |
| 코드와 백엔드 구성 확인 | [REPRODUCE.md](REPRODUCE.md)의 코드 안내와 자기 계정 연결 절차 |

로컬에서도 게임·예시·도감·결과 이미지 저장이 동작합니다. 로컬의 결과 공개·방문/의견 저장·운영 통계는 차단되며, 별도 백엔드 설정은 실행의 필수 조건이 아닙니다.

## 플레이 경험

**대학 생활 선택 → 생활 스탯과 경험 변화 → 엔딩 → 캐릭터 이력서 → 직무·공고 탐색**

| 경험 | 구현 |
| --- | --- |
| 선택마다 달라지는 대학 생활 | 16개 사건에서 한 판 최대 8번 선택. 돈·체력·멘탈에 따라 생활을 관리합니다. |
| 나의 선택이 담긴 결과물 | 정상 직무 10개와 조기 엔딩 3개. 실제로 선택한 활동이 경험 이력서에 남습니다. |
| 게임 이후의 진로 탐색 | 직무 설명과 관련 공고, 엔딩 도감, 결과 카드 이미지 저장·링크 공유를 제공합니다. |
| 다른 플레이어와의 연결 | 공개 버튼을 누른 결과를 피드에서 확인합니다. 예시 카드는 실제 공개 결과와 구분합니다. |

## 아키텍처

![기술별 블록과 데이터 흐름으로 보는 시스템 아키텍처](docs/architecture.png)

[원본 SVG 보기](docs/architecture.svg)

| 계층 | 사용 기술 | 역할 |
| --- | --- | --- |
| 프런트엔드 | HTML · CSS · JavaScript | 게임 상태·화면 전환·캐릭터·결과 카드 렌더링 |
| 콘텐츠 | JSON · 규칙 기반 로직 | 사건·선택 효과·직무·공고 스냅샷 관리 |
| 호스팅·서버 | Netlify CDN · Functions · Node.js | 정적 파일 제공·외부 저장 API 중계·방문 집계 |
| 기본 DB | Supabase · PostgreSQL | 공고 조회·명시적으로 공개한 결과 저장 |
| 대체 저장·분석 | Apps Script · Google Sheets | 공개 결과의 대체 저장 경로와 기존 방문·의견 분석 |

## 구현에서 중요하게 본 점

- **게임과 백엔드의 분리:** 게임 규칙과 결과 생성은 브라우저에서 실행합니다. 원격 조회가 실패해도 로컬 공고와 표시된 예시를 사용해 탐색을 이어갑니다.
- **경험과 결과의 일관성:** 실제로 고른 활동만 이력서에 반영합니다. 결과 화면을 다시 열 때 선택한 공고와 화면 상태를 복원합니다.
- **공개 의사와 데이터 목적의 구분:** 공개 버튼을 눌렀을 때만 이름·직무·경험 요약을 보냅니다. 공개 피드와 방문·의견 분석은 별도의 저장 경로를 사용합니다.
- **백엔드 휴면 대비:** 기본 DB 저장 실패 시 독립 Google Sheets로 넘기는 경로를 구현했습니다. 두 저장소의 결과를 함께 읽도록 구성했습니다.

> 2026-12-07 공개 사이트의 예시 이력서·실제 공고·공개 피드와 DB 읽기 연결을 확인했습니다. Supabase와 대체 저장의 상태·휴면 대응은 [SUPABASE.md](SUPABASE.md)·[BACKUP.md](BACKUP.md)에 정리했습니다. 공고는 확인 시점의 참고 데이터이며 마감된 공고는 숨깁니다.

## 최종 관측 결과

2026-12-07 집계 기준입니다. 게임은 정상 직무 10개·조기 엔딩 3개와 결과 공개·엔딩 도감·이미지 저장·링크 공유까지 구현했습니다.

| 지표 | 전체 누적 | 기말 버전 |
| --- | ---: | ---: |
| 고유 방문 브라우저 | 494 | 107 |
| 게임 시작 / 정상 완주 판수 | 332 / 231 | 81 / 43 |
| 공고 클릭 횟수 | 152 | 21 |
| 다른 날 재방문 브라우저 | 20 | 3 |
| 2판 이상 플레이한 브라우저 | 35 | 13 |

공개 결과는 총 7건이며 고유 공유자 수와는 다릅니다. 홍보 이력은 삭제된 게시글 2건과 QR 1항목을 포함한 누적 21건입니다. 같은 채널의 중간·기말 재홍보를 각각 셉니다. 실제 참여와 공고 탐색을 관찰했지만 기말 다른 날 재방문은 2.8%여서 장기 이용을 입증한 것은 아닙니다. [홍보 증빙](PROMOTION.md)과 [집계·가설 검정·한계](OPERATIONS.md)에 근거를 정리했습니다.

## 문서 안내

| 문서 | 내용 |
| --- | --- |
| [REPRODUCE.md](REPRODUCE.md) | 설치·실행·코드 구조·전체 서비스 재현 |
| [OPERATIONS.md](OPERATIONS.md) | 상세 게임 규칙·기록 분석·홍보 링크·검사·운영 이력 |
| [SUPABASE.md](SUPABASE.md) / [BACKUP.md](BACKUP.md) | 기본 DB와 대체 저장 설정·현재 연결 상태 |
| [JOBS.md](JOBS.md) | 공고 데이터 구성·확인 시점·필터링 |
| [PROMOTION.md](PROMOTION.md) | 실제 홍보 21건·원문 증빙·집계 기준 |
| [SETUP.md](SETUP.md) / [SHEETS.md](SHEETS.md) | 방문·의견 저장 연결과 시트 열 계약 |

<sub>저장소 코드와 공개 사이트의 배포 버전은 다를 수 있습니다. 기술 아이콘: [Simple Icons](docs/icons/README.md).</sub>
