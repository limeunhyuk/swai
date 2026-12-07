# Supabase 휴면 대비: 독립 Google Sheets 대체 저장

## 제출 후 읽기 연결 확인 (2026-12-07)

- 공개 `GET /.netlify/functions/results-backup`은 HTTP200·`ok=true`·결과0개였다. 기본 Supabase도 공고·공개 결과 읽기에 성공했다. 테스트 결과를 저장하지 않았다.
- 대체 저장이 실제로 쓰기 가능한지는 별도 운영 쓰기로 확인하지 않았으므로, 읽기 연결 성공을 모든 장애 상황의 저장 보장으로 해석하지 않는다. 아래12/01 항목은 당시 배포·설정 이력이다.

## 준비된 것과 남은 것 (2026-12-01)

- **최신 공개 상태:** 사용자 승인으로 `1d4da9b`를 한 번 빌드·게시했다(배포 ID `6b0e220a4205af12083c5867`). 새 공개본 **Published & locked**, Build status **Stopped**를 각각 확인했다. 공개 `GET /.netlify/functions/results-backup`은 HTTP200·`ok=true`·결과0개로 성공했다. 올바른 서버 토큰으로 Apps Script와 시트를 읽는 경로까지 확인됐고 운영 테스트 행은 추가하지 않았다. 실제 결과 쓰기는 여전히 미시험이다. 아래 배포 전 점검·404·검증 대기는 이전 시점의 이력이다.

- **배포 전 설정 점검:** Netlify 실제 UI에서 Production의 `RESULTS_BACKUP_URL`이 사용자가 제공한 `/exec` 주소와 일치하고 `RESULTS_WRITE_ORIGIN=https://savecs.netlify.app`임을 확인했다. `RESULTS_BACKUP_TOKEN`은 Production에 존재하며 Secret·Functions scope가 적용되어 있다. 원문은 읽을 수 없어 Google 쪽 토큰과의 정확한 일치·실제 시트 연결은 아직 확인 전이다. 자동빌드 중지와 공개본8019c2f 게시 잠금도 확인했다. 이번 점검에서 배포·외부 쓰기는 하지 않았다.

- **구현:** DB 공개 저장 실패 시 전용 Sheets API로 같은 결과 전송. 공개 피드는 두 저장소를 각각 조회하여 서버 시각 기준 최신 3개를 합산한다. 둘 다 실패하면 앱의 표시된 예시 카드가 나온다. 공고는 기존 로컬 스냅샷을 유지한다.
- **사용자 설정 완료·공개 검증 대기:** 사용자가 Apps Script 웹앱을 배포하고 Netlify 환경변수 3개 입력을 마쳤다고 알렸다. 시트와 프로젝트 파일은 Google Drive의 `연세대/3학년/2학기/SWAI`에 정리했다. 잘못된 토큰의 POST 조회는 `{"ok":false}`로 거절됨을 확인했지만, 마지막 공개 사이트의 새 함수 조회는 HTTP 404였다. 새 코드 공개 배포·올바른 토큰으로 시트 조회·실제 쓰기 확인은 아직 미완료다.
- 이것은 **장애 시 새 결과를 받는 대체 저장소**다. Supabase 기존 결과 전체를 복제하는 백업이나 자동 복원 장치는 아니다. 기존 방문/의견 시트에는 새 열이나 행을 추가하지 않는다.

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
