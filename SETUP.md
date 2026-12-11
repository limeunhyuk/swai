# 방문·의견 저장 연결

최종 문서 확인: 2026-12-11. 현재 구현은 저장 형식 3이며, 2026-11-02의 초기 URL/JSON 기록 방식과 혼동하지 않는다. 게임만 실행할 때는 이 연결이 필요 없다. [빠른 실행](REPRODUCE.md)을 먼저 참고한다.

## 현재 구조와 확인 범위

브라우저의 tracking.js → 같은 사이트의 /.netlify/functions/record → 기존 Google Apps Script의 GET/JSONP insert → tab_master/tab_final 구조다. 서버는 JSONP를 실행하지 않고 JSON을 파싱하며 success와 반환 데이터가 요청에 맞을 때만 성공으로 응답한다.

기존 수업 시트의 열 확장은 2026-11-02 완료했고 형식 3을 사용한다. 2026-12-07 집계에 실제 방문·게임·공고 클릭 기록이 사용됐다. 과거의 ‘IP unknown 고정·추적 정보를 URL에 저장·새 열 없음’ 설명은 초기 형식에 해당하며 현재 방식이 아니다. [SHEETS.md](SHEETS.md)에 정확한 20/22열 계약을 정리했다.

## 새 운영 환경 연결

1. 별도 소유 시트에 tab_master·tab_final 탭과 [열 계약](SHEETS.md)을 준비한다.
2. action=insert, table, data(JSON), callback을 받는 호환 Apps Script 웹앱을 준비한다. 응답은 success: true와 저장한 data를 반환해야 한다. 기존 기록용 Apps Script 전체 서버 소스는 저장소에 없으며, 열 확장 도구만 제공한다. 따라서 자기 서버 API를 따로 준비해야 한다는 재현 범위 제한이 있다.
3. Netlify Functions 환경변수 APPS_SCRIPT_URL에 자신의 /exec URL을 설정하고 의도한 버전을 배포한다. 서버 주소는 Git에 넣지 않는다. .env.example은 변수 이름 참고용이다.
4. 운영 origin에서만 기록을 허용한다. 로컬·테스트·미리보기는 차단된 정상 상태다. 단순 로컬 서버는 .env를 읽거나 Netlify 함수를 실행하지 않는다.

개별 방문자의 Google 로그인은 필요 없다. 시트를 소유·관리하는 Google 계정 권한과 공개 웹앱에 기록하는 호출은 다른 절차다. 기존 운영 시트의 URL을 복제 프로젝트에 재사용하지 않는다.

## 저장하는 항목

| 항목 | 현재 저장값 |
| --- | --- |
| 브라우저·방문·판 | 익명 브라우저 ID, visit_id, run_id. 신규 브라우저 ID는 난수 12자리 |
| 이벤트 | 방문·게임 시작·첫 선택·정상 완주·예시 시작/도달·공고 클릭·의견 |
| 출처 | source/UTM, 캠페인 코드, 게시판 이름·코드 |
| 접속 정보 | landing URL, Netlify context.ip, 최초 document.referrer, KST 시각, 기기 구분 |
| 콘텐츠·상태 | 콘텐츠 버전, 선택/공고 ID, 테스트 표시 |
| 피드백 | 선택 입력 이메일·의견. 성공 응답 전에는 입력을 지우지 않음 |

운영 기록은 로컬 및 test=1·preview=1에서 클라이언트/서버 양쪽으로 차단한다. 게시물에는 테스트 쿼리를 붙이지 않는다. 공개 결과 저장은 이 분석 시트와 별도이며 [SUPABASE.md](SUPABASE.md)·[BACKUP.md](BACKUP.md)를 따른다.

## 중복·실패 처리

기존 insert API 자체에는 물리적 중복 방지가 없다. 응답이 늦어졌다고 자동 재전송하지 않으며 사용자가 재시도하면 같은 feedback_id로 분석 시 중복 제거한다. 반환 응답을 확인하지 못했을 때는 저장 성공으로 표시하지 않는다.

## 분석과 점검

소유자가 내보낸 두 탭 CSV를 다음 명령에 전달한다. 쉼표·줄바꿈·따옴표를 보존해 읽고 기록 ID로 중복 제거하며 테스트를 제외한다. 공개 출력에는 원자료·이메일을 싣지 않는다.

~~~sh
node scripts/summarize-legacy.mjs tab_master.csv tab_final.csv
~~~

visit 행의 브라우저 ID로 고유 방문을 세고 후속 행동은 방문·판으로 연결한다. 게임 완주와 예시 결과는 구분하며 분모 0은 빈 비율로 둔다. 시트 안의 별도 자동 집계 탭은 사용하지 않는다. 마지막 결과·통계 해석은 [OPERATIONS.md](OPERATIONS.md)에 있다.

npm test는 원격 시트에 쓰지 않는다. scripts/check-live-connection.mjs는 실제 테스트 행 2개를 추가하는 전용 도구이므로 설치나 문서 확인 목적으로 자동 실행하지 않는다.
