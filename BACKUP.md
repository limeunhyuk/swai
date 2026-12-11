# 독립 Google Sheets 공개 결과 대체 저장

문서 정리: 2026-12-11. 구현·계정 연결·공개 배포는 완료되었고, 아래 실제 연결 확인은 2026-12-07 기준이다. 이전 배포 전 404·검증 대기 문구는 완료된 이력으로 정리했다.

## 연결 상태와 시험 범위

| 구분 | 확인된 내용 |
| --- | --- |
| 코드 | 기본 DB 공개 저장 실패 시 전용 Sheets API로 동일 발행 ID·결과를 전송 |
| 계정 설정 | 독립 Apps Script 웹앱과 시트 생성, Netlify URL·Secret 토큰·운영 origin 설정 완료 |
| 공개 배포 | 2026-12-01의 1d4da9b에 포함. 이후 최종 제품 배포 55bf355에도 포함 |
| 실제 읽기 | 2026-12-07 공개 GET 200·ok=true·결과 0개 확인 |
| 기본 DB와 병합 | 각 저장소의 결과를 읽어 서버 시각 기준 최신 3개 표시 |
| 모의 검사 | 실패 전환·로컬/예시/테스트 차단·동일 ID 재시도 검사 통과 |
| 실제 대체 쓰기 | 별도 운영 테스트는 수행하지 않음. 읽기 성공만으로 쓰기 완료를 주장하지 않음 |

이 경로는 장애 시 새 공개 결과를 받는 대체 저장소다. 기존 Supabase 전체 결과 복제·자동 복원·두 저장소 간 동기화 기능은 아니다. 방문·의견 수집용 기존 시트와도 별개다.

## 연결 확인 이력

- 2026-12-01 배포 전에는 새 함수가 공개되지 않아 GET 404였다.
- 같은 날 1d4da9b를 공개한 뒤 GET 200·정상 응답으로 전용 시트 읽기 연결을 확인했다. 이후 71e4333·55bf355 제품 배포가 이어졌고 게시 잠금·자동빌드 중지를 유지했다.
- 2026-12-07 기본 DB 읽기와 대체 시트 GET 정상 응답을 다시 확인했다. 이 문서 갱신에서는 네트워크·테스트 쓰기를 실행하지 않았다.

## 한 번만 설정

1. Google 계정으로 새 독립 [Apps Script 프로젝트](https://script.google.com/)를 만들고 `apps-script/results-backup.gs` 전체를 붙여넣는다. 기존 `doGet` 기록 스크립트와 합치지 않는다.
2. 편집기 왼쪽 **서비스 + → Google Sheets API**를 추가한다(식별자 `Sheets`). 표준 Google Cloud 프로젝트를 연결했다면 그 프로젝트에서도 Google Sheets API를 활성화한다. RAW 입력에 필요하다.
3. 함수 목록에서 `setupBackup`을 한 번 실행하고 본인 계정의 권한을 승인한다. Drive에 **SWAI 공개 결과 백업**이 생성된다. 기본 공개 공유는 하지 않는다. 같은 프로젝트에서 재실행해도 기존 시트/토큰은 유지한다.
4. 프로젝트 설정 → 스크립트 속성에서 `SHEET_ID`, `BACKUP_TOKEN`을 확인한다. 시트는 `https://docs.google.com/spreadsheets/d/시트ID/edit`에서 소유자가 관리한다. 토큰을 README·브라우저 코드·Git에 복사하지 않는다.
5. 배포 → 새 배포 → **웹 앱**, 실행 사용자 **나**, 액세스 권한 **모든 사용자**로 배포한다. 계정/조직 정책이 익명 웹앱을 막으면 이 방식은 사용할 수 없다. `/dev`가 아닌 `/exec` URL을 복사한다. 익명 접근이 가능해도 요청 본문의 서버 토큰이 맞아야 읽기/쓰기를 처리한다.
6. Netlify 사이트 환경변수에 아래를 저장한다. 로컬 `.env`에만 넣어서는 운영에 적용되지 않는다.

| 변수 | 값 |
| --- | --- |
| `RESULTS_BACKUP_URL` | 새 전용 Apps Script `/exec` URL |
| `RESULTS_BACKUP_TOKEN` | 스크립트 속성 `BACKUP_TOKEN`과 같은 값 |
| `RESULTS_WRITE_ORIGIN` | `https://savecs.netlify.app` 또는 본인 사이트 origin |
| `APPS_SCRIPT_URL` | 기존 방문/의견 수집 전용. 위 URL로 덮어쓰지 않는다 |

7. 새 코드와 환경변수를 반영해 배포한다. 기존 사이트는 사용자 승인된 배포 때만 반영한다. 스크립트 코드 수정 후에는 Apps Script 배포 관리에서 새 버전으로 갱신해야 한다.

## 동작 확인

- 로컬 `node scripts/check-results-backup.mjs`: 네트워크·운영 쓰기 없이 실패 전환/차단/같은 ID 재시도 검사.
- 연결 후 `GET /.netlify/functions/results-backup`: 정상은 `{ "ok": true, "results": [...] }`, 미설정은 HTTP 503, 외부 연결 실패는 502. 비밀 토큰·발행 ID·시트 ID는 반환하지 않는다.
- 운영 저장 확인은 별도 필요 시 실제 공개 의사를 가진 결과 하나만 사용한다. 현재는 수행하지 않았다. Supabase가 정상일 때 공개 버튼을 누르면 기본 DB에 저장하므로 **이 버튼의 성공만으로 Sheets 쓰기가 검증되지는 않는다.** 휴면 상황은 로컬 stub 검사로 확인했다.

## 저장 계약과 한계

전용 `results` 탭은 `publish_id / name / ending / summary / created_at` 5열이다. 발행 ID는 서버 간 중복 방지용이고 공개 조회에는 포함하지 않는다. 잠금 안에서 ID 조회와 저장을 수행한다. Sheets API의 `valueInputOption=RAW`로 사용자 문자열이 수식이 되지 않도록 한다. 공개 내용은 이름·직무·경험 요약·서버 시각뿐이다. 이메일·IP·방문 ID·전체 선택 기록은 보내지 않는다.

예시·로컬·테스트는 클라이언트에서 공개를 차단한다. 프록시는 쓰기 origin·미리보기 context·입력 형식·길이와 referrer의 테스트 표기를 추가로 확인한다. Origin은 위조 가능하므로 인증 수단이 아니며, 익명 공개 기능은 실제 플레이 증명/완전한 스팸 방지를 제공하지 않는다. 토큰은 Apps Script 직접 호출을 제한하는 서버 비밀이다.

두 저장소는 자동 동기화하지 않는다. Supabase가 **저장했지만 응답이 유실된 경우**, Sheets에도 같은 결과가 남아 피드에 두 번 보일 수 있다. 각 저장소 안에서는 같은 발행 ID가 중복되지 않지만 서로 간 원자적 중복 방지는 보장하지 않는다. 기존 DB의 발행 ID는 공개 조회를 막아 두었으므로 이를 풀어서 중복을 제거하지 않는다. 공개 결과 삭제는 소유자가 각 저장소에서 수행한다.

Supabase 요청 실패 확인에 최대 약 6초, 뒤이어 대체 저장 요청에 최대 약 15초가 걸릴 수 있다. Google 권한 만료·할당량 초과·Netlify 장애 시에도 실패할 수 있으며 성공 확인 없이 저장됐다고 표시하지 않는다. 자동 keep-alive·정기 방문 작업은 만들지 않았다.

## 근거

- [Supabase 무료 프로젝트 휴면 정책](https://supabase.com/kb/faqs/platform/free-project-pausing): 일주일간 DB 활동이 적은 무료 프로젝트는 일시 정지될 수 있다.
- [Apps Script 웹앱 배포](https://developers.google.com/apps-script/guides/web), [할당량](https://developers.google.com/apps-script/guides/services/quotas).
- [Sheets API ValueInputOption](https://developers.google.com/workspace/sheets/api/reference/rest/v4/ValueInputOption): RAW는 값을 파싱하지 않고 저장한다.
