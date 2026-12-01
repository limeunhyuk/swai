<div align="center">

# 컴공으로 살아남기

**대학 생활의 선택이, 나만의 경험과 진로로 이어지는 웹게임**

컴퓨터공학과 3학년부터 졸업까지.<br>
공부와 프로젝트, 생활 사이에서 선택하고 경험을 쌓아<br>
캐릭터 이력서와 개발 직무, 실제 채용 공고를 만나보세요.

[**지금 플레이하기 ↗**](https://savecs.netlify.app/) · [설치·구현 가이드](REPRODUCE.md) · [기술 구조](#아키텍처)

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

> 대체 저장 코드는 로컬 모의 검사를 통과했고, 2026-12-01 공개 배포 후 Google Sheets 연결 조회에도 성공했습니다. 실제 공개 결과 쓰기는 아직 시험하지 않았습니다. 자세한 상태와 한계는 [BACKUP.md](BACKUP.md)를 참고하세요. 공고는 확인 시점의 참고 데이터이며, 마감된 공고는 숨깁니다.

## 로컬에서 실행하기

Node.js 22 이상이 필요합니다. 별도 패키지 설치나 빌드 없이 실행합니다.

```sh
git clone https://github.com/limeunhyuk/swai.git
cd swai
npm run dev
```

브라우저에서 **http://127.0.0.1:4173/** 를 엽니다. Windows에서는 `start.cmd`로도 실행할 수 있습니다. 로컬에서는 운영 데이터 저장을 차단합니다.

조교·개발자가 전체 구현을 따라가려면 **[설치·구현 가이드](REPRODUCE.md)**를 확인하세요. 코드별 역할과 자기 계정의 DB·호스팅 연결 순서까지 정리했습니다.

## 문서 안내

| 문서 | 내용 |
| --- | --- |
| [REPRODUCE.md](REPRODUCE.md) | 설치·실행·코드 구조·전체 서비스 재현 |
| [OPERATIONS.md](OPERATIONS.md) | 상세 게임 규칙·기록 분석·홍보 링크·검사·운영 이력 |
| [SUPABASE.md](SUPABASE.md) / [BACKUP.md](BACKUP.md) | 기본 DB와 대체 저장 설정·현재 연결 상태 |
| [JOBS.md](JOBS.md) | 공고 데이터 구성·확인 시점·필터링 |
| [AGENTS.md](AGENTS.md) | AI가 이 저장소를 수정하기 전에 읽을 작업 안내 |

**AI로 개발을 이어갈 때는 [AGENTS.md](AGENTS.md)부터 읽어 주세요.** 기능·운영 상세는 해당 문서로 연결하고, README는 프로젝트 소개 중심으로 유지합니다.

<sub>저장소 코드와 공개 사이트의 배포 버전은 다를 수 있습니다. 기술 아이콘: [Simple Icons](docs/icons/README.md).</sub>
