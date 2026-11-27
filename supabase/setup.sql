-- SWAI 최소 Supabase 설정. Supabase SQL Editor에 전체를 붙여넣어 한 번에 실행한다(재실행해도 안전).
-- 새 테이블 2개와 함수 1개만 만들며, 기존 DB 객체는 지우거나 바꾸지 않는다.
-- 주의: publish 함수는 클라이언트가 보낸 엔딩이 실제 플레이 결과인지 보증하지 않는 익명 공개 함수다. 스팸을 완전히 막지 못한다.
begin;

-- 1) 참고 공고(읽기 전용 공개). payload는 content.json 공고 필드와 같은 모양이다.
create table if not exists public.swai_jobs (
  id text primary key check (id ~ '^[a-z0-9-]{1,64}$'),
  career_id text not null check (career_id in ('ai', 'game', 'recommend', 'security', 'sre', 'public', 'backend', 'frontend', 'data', 'mobile')),
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and payload ?& array['company', 'title', 'description', 'conditions', 'url', 'checkedAt', 'deadlineLabel']
    and jsonb_typeof(payload -> 'conditions') = 'array'
    and (payload ->> 'url') ~ '^https://'
  ),
  sort_order integer not null default 0,
  active boolean not null default true
);

-- 2) 사용자가 공개 버튼을 눌러 남긴 결과. 이름·엔딩·경험 요약만 담는다(의견/이메일/방문자 ID/선택 기록/성별/학점 없음).
create table if not exists public.swai_results (
  id bigint generated always as identity primary key,
  publish_id text not null unique check (publish_id ~ '^[A-Za-z0-9_-]{32}$'),
  character_name text not null check (char_length(character_name) between 1 and 32 and character_name !~ '^[\s   -​    　﻿]*$'),
  ending_id text not null check (ending_id in ('ai', 'game', 'recommend', 'security', 'sre', 'public', 'backend', 'frontend', 'data', 'mobile', 'rider', 'leave', 'rest')),
  experience_summary text not null default '' check (char_length(experience_summary) <= 200),
  created_at timestamptz not null default now()
);

-- 3) RLS와 권한: 일반 DML은 모두 회수하고 조회만 명시적으로 허용한다. 수정/삭제 권한은 아무에게도 주지 않는다.
alter table public.swai_jobs enable row level security;
alter table public.swai_results enable row level security;
revoke all on table public.swai_jobs from public, anon, authenticated;
revoke all on table public.swai_results from public, anon, authenticated;
grant select on table public.swai_jobs to anon, authenticated;
grant select (character_name, ending_id, experience_summary, created_at) on table public.swai_results to anon, authenticated; -- id, publish_id는 조회 불가

drop policy if exists swai_jobs_read on public.swai_jobs;
create policy swai_jobs_read on public.swai_jobs for select to anon, authenticated using (active);
drop policy if exists swai_results_read on public.swai_results;
create policy swai_results_read on public.swai_results for select to anon, authenticated using (true);

-- 4) 결과 공개 함수: 테이블에 직접 쓰지 못하므로 이 함수가 유일한 쓰기 경로다. 같은 발행 ID는 한 번만 저장하고 기존 행은 바꾸지 않는다.
create or replace function public.swai_publish_result(
  p_publish_id text, p_character_name text, p_ending_id text, p_experience_summary text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.swai_results (publish_id, character_name, ending_id, experience_summary)
  values (p_publish_id, btrim(p_character_name), p_ending_id, coalesce(p_experience_summary, ''))
  on conflict (publish_id) do nothing; -- 형식·길이·엔딩 ID 위반은 테이블 제약이 오류로 거절한다
  get diagnostics v_count = row_count;
  return jsonb_build_object('ok', true, 'created', v_count > 0);
end;
$$;

revoke execute on function public.swai_publish_result(text, text, text, text) from public, anon, authenticated;
grant execute on function public.swai_publish_result(text, text, text, text) to anon, authenticated;

-- 5) 시작 콘텐츠: 2026-11-27 확인 공고 29개(새 설치용). 이미 있으면 건드리지 않는다.
--    기존 설치의 제약 교체와 공고 갱신은 별도 파일 careers-jobs-20261127.sql을 직접 실행해야 한다(이 파일을 다시 실행해도 기존 check 제약은 바뀌지 않는다).
--    payload의 fit이 adjacent인 공고는 인접 직무 참고용이라 결과에 기본으로 뽑지 않는다.
insert into public.swai_jobs (id, career_id, sort_order, payload) values
  ('upstage-agents', 'ai', 10, $j${"company":"업스테이지","title":"AI Engineer - Agents","description":"AI 에이전트의 실행 구조와 평가 체계를 만들고 실제 서비스에 배포해요.","conditions":["경력 무관","정규직 · 관련 학사 또는 동등 실무 경험","프로덕션 개발·LLM/Agent 운영 경험 필요"],"url":"https://careers.upstage.ai/ko/o/194880","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('upstage-agent-workflows', 'ai', 20, $j${"company":"업스테이지","title":"AI Research Engineer - Agents & Workflows","description":"업무를 해결하는 Agent·Workflow를 설계하고 모델과 평가 방식을 개선해요.","conditions":["경력 무관","정규직 · AI/ML 이해와 서비스 개발 역량 필요","LLM 실사용·AI 프레임워크·벤치마크 설계 경험 필요"],"url":"https://careers.upstage.ai/ko/o/194857","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('elice-agent-platform', 'ai', 30, $j${"company":"엘리스","title":"AI 엔지니어(Platform)","description":"Agent·RAG와 도구 호출을 실제 제품에 연결하고 평가·운영해요.","conditions":["경력 무관 · 실제 개발 경험 필요","Agent/RAG·Tool calling/MCP 경험","Python/TypeScript·API·서비스 개발 역량"],"url":"https://careers.elice.page/home/careers?job=applied-ai-engineer-PIkezj","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('estgames-client-new', 'game', 40, $j${"company":"이스트게임즈","title":"[신입] MMORPG 온라인/모바일 게임 클라이언트 프로그래머","description":"온라인·모바일 MMORPG의 게임 클라이언트를 개발하는 신입 직무예요.","conditions":["신입","정규직 · 학력 무관 · 서울 서초","이력서·포트폴리오 제출 · 상세 기술요건은 원문 확인"],"url":"https://www.gamejob.co.kr/Recruit/GI_Read/View?GI_No=287071","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"채용 시 마감 · 조기 종료 가능"}$j$::jsonb),
  ('gearsecond-client', 'game', 50, $j${"company":"기어세컨드","title":"[신규 프로젝트] 게임 클라이언트 개발자","description":"신규 모바일 게임의 클라이언트를 개발하는 직무예요.","conditions":["경력 무관","정규직 · 학력 무관 · 서울 성동","본인이 작성한 C# 코드 제출"],"url":"https://www.gamejob.co.kr/Recruit/GI_Read/View?GI_No=285346","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"채용 시 마감 · 조기 종료 가능"}$j$::jsonb),
  ('daum-recommend', 'recommend', 60, $j${"company":"Daum","title":"추천 시스템 엔지니어","description":"사용자 행동 데이터로 추천 모델·API를 만들고 실험으로 품질을 개선해요.","conditions":["경력 3~10년 · 직무 참고","정규직 · 서버/백엔드 개발 3년 이상 필수","Java/Kotlin·Python·딥러닝·데이터 파이프라인 경험 필요"],"url":"https://career.daumcorp.com/job_posting/lXlK3mML","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"채용 시 마감 · 조기 종료 가능"}$j$::jsonb),
  ('ably-recommend', 'recommend', 70, $j${"company":"에이블리","title":"머신러닝 엔지니어(추천)","description":"상품 추천과 랭킹 모델을 만들고 프로덕션 서비스에서 개선해요.","conditions":["경력 5년 이상 또는 동등 역량 · 직무 참고","정규직 · 프로덕션 ML 경험","추천·랭킹 모델 개발 및 운영 경험"],"url":"https://recruit.ably.team/job_posting/98QHBhAr","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"상시 모집 · 조기 종료 가능"}$j$::jsonb),
  ('toss-community-recommend', 'recommend', 80, $j${"company":"토스증권","title":"ML Engineer(커뮤니티 추천)","description":"커뮤니티의 추천·검색·랭킹 품질을 데이터와 실험으로 개선해요.","conditions":["추천·검색·랭킹 개선 경험 필요","정규직 · 요구 경력 연수 미기재","Python/PyTorch·피처 개발·실험 역량"],"url":"https://toss.im/career/job-detail?job_id=7788403003","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('oliveyoung-recommend-infra', 'recommend', 90, $j${"fit":"adjacent","company":"올리브영","title":"AI Engineer(추천)","description":"추천 서비스의 서빙 파이프라인과 ETL·MLOps 인프라를 개발해요.","conditions":["경력 5년 이상 · 추천 인프라 인접 직무","정규직 · 추천 모델 연구와 역할 구분","추천 서빙·ETL·MLOps·클라우드 경험"],"url":"https://career.oliveyoung.com/ko/o/213973","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('codevector-pentest-new', 'security', 100, $j${"company":"코드벡터","title":"[정규직] 2026 코드벡터 모의해킹 신입사원 채용","description":"모의해킹·취약점 진단 분야의 신입 및 경력 3년 이하 인재를 모집해요.","conditions":["신입·경력 3년 이하","정규직 · 초대졸 이상(졸업예정 가능)","경기 용인 · 관련 전공·정보처리/정보보안기사 우대"],"url":"https://m.saramin.co.kr/job-search/view?rec_idx=55493057","checkedAt":"2026-11-27","deadline":"2026-12-18","deadlineLabel":"2026.12.18 23:59 마감 · 조기 종료 가능"}$j$::jsonb),
  ('enki-whitehat-intern', 'security', 110, $j${"company":"엔키화이트햇","title":"RedOps팀 : 화이트해커 인턴","description":"서비스의 취약점을 분석하고 검증 도구를 만들어 레드팀 업무에 참여해요.","conditions":["인턴 · 경력 무관","서울 송파 · 취약점 분석·Python 역량 필요","MITRE ATT&CK 이해 필요 · 해킹대회·버그바운티 경험 우대"],"url":"https://enki.career.greetinghr.com/ko/o/199221","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('pinsecurity-pentest', 'security', 120, $j${"company":"핀시큐리티","title":"정보보안 컨설팅 모의해킹 채용 - 신입/경력","description":"모의해킹과 취약점 진단을 수행하는 정보보안 컨설팅 직무예요.","conditions":["경력 무관","정규직(수습 3개월) · 초대졸 이상(졸업예정 가능)","서울 구로 · 모의해킹·취약점 진단 역량"],"url":"https://www.jobkorea.co.kr/Recruit/GI_Read/50342802","checkedAt":"2026-11-27","deadline":"2027-01-09","deadlineLabel":"2027.01.09 예정 · 채용 시 조기 마감"}$j$::jsonb),
  ('enki-redops-whitehat', 'security', 130, $j${"company":"엔키화이트햇","title":"RedOps팀 화이트해커 부문별 채용","description":"취약점을 분석하고 공격을 검증하는 레드팀 업무를 수행해요.","conditions":["경력 무관 · 실무 역량 필요","정규직 · 취약점 분석·공격 검증 역량","여러 팀을 포함한 단일 통합 공고"],"url":"https://enki.career.greetinghr.com/ko/o/191620","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('ebiztech-cloud-new', 'sre', 140, $j${"fit":"adjacent","company":"이비즈테크","title":"클라우드 엔지니어 신입 모집","description":"클라우드 인프라 기술지원과 운영 환경을 다루는 신입 직무예요.","conditions":["신입 · 클라우드 인접 직무","정규직(수습 3개월) · 대졸 4년 이상(졸업예정 가능)","서울 마포 · SRE 전용 공고가 아닌 클라우드 기술지원 직무"],"url":"https://m.saramin.co.kr/job-search/view?rec_idx=55622144","checkedAt":"2026-11-27","deadline":"2026-12-21","deadlineLabel":"2026.12.21 23:59 마감 · 조기 종료 가능"}$j$::jsonb),
  ('upstage-enterprise-intern', 'sre', 150, $j${"fit":"adjacent","company":"업스테이지","title":"AI Solution Architect & Engineer Internship - Enterprise (정규직 전환형)","description":"AI 서비스의 배포·점검·모니터링을 돕는 운영 도구와 자동화를 개발해요.","conditions":["전환형 인턴 · 인프라 인접 직무","경력 무관 · 전일제 필수(학업 병행 불가)","프로그램 개발·Git·Linux·Docker·HTTP/REST 이해 필요"],"url":"https://careers.upstage.ai/ko/o/194868","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('elice-sre', 'sre', 160, $j${"company":"엘리스","title":"인프라 SRE 엔지니어(신입/경력)","description":"SLI/SLO와 관측 도구로 서비스 신뢰성을 관리하고 장애 대응을 자동화해요.","conditions":["경력 무관 · 실제 장애 대응 경험 필요","모니터링·관측·Python/Shell 역량","Linux/Kubernetes 3년 이상은 우대 조건"],"url":"https://careers.elice.page/home/careers?job=infra-sre-engineer-pU0Tze","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('daangn-cluster-sre', 'sre', 170, $j${"company":"당근","title":"SRE - 인프라(클러스터)","description":"클러스터와 운영 환경의 신뢰성을 높이고 관측·대응·자동화를 개선해요.","conditions":["SRE/DevOps/플랫폼 경력 3~5년 · 직무 참고","정규직 · Kubernetes/Linux·네트워크","관측·장애 대응·운영 자동화 경험"],"url":"https://careers.daangn.com/jobs/role/5811688003/","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('elice-devops', 'sre', 180, $j${"fit":"adjacent","company":"엘리스","title":"인프라 DevOps 엔지니어(신입/경력)","description":"Kubernetes와 CI/CD·IaC를 이용해 배포 및 운영 환경을 개발해요.","conditions":["본문 Kubernetes 운영 2년 이상 필수","표제의 신입/경력보다 본문 자격 우선","DevOps 인접 직무 · CI/CD·IaC·Linux"],"url":"https://careers.elice.page/home/careers?job=infra-devops-engineer-YZmVbD","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('tacss-system-engineer', 'public', 190, $j${"company":"자동차손해배상진흥원","title":"정규직 경력직 · 시스템 개발 및 정보화 사업 기획","description":"기관의 시스템 개발과 정보화 사업 기획을 담당하는 주임 5급 전산 직무예요.","conditions":["시스템 개발 경력 3년 이상 · 직무 참고","정규직 · 주임 5급 IT 분야 1명","학력 무관 · 서울 · 다른 직렬 인원과 구분"],"url":"https://job.alio.go.kr/recruitview.do?idx=307552","checkedAt":"2026-11-27","deadline":"2026-12-17","deadlineLabel":"2026.12.17 10:00 마감"}$j$::jsonb),
  ('ksponco-it-replacement', 'public', 200, $j${"company":"한국체육산업개발","title":"전산(기획·행정) · 휴직 대체 기간제","description":"공공기관의 전산 기획·행정 업무를 맡는 휴직 대체 직무예요.","conditions":["관련 경력 3년 이상 및 관련 산업기사 이상 필수","휴직 대체 기간제 · 2028.02.14까지","무기계약 전환 아님 · 경력 직무 참고"],"url":"https://www.ksponco.or.kr/recruit/notice/view?mid=b50600000000&txtHIRE_ANC_SEQ_N=3349&txtPage=1&count_plus=Y","checkedAt":"2026-11-27","deadline":"2026-12-11","deadlineLabel":"2026.12.11 13:00 마감 · 발표 당일"}$j$::jsonb),
  ('elice-backend', 'backend', 210, $j${"company":"엘리스","title":"백엔드 엔지니어","description":"서버 API와 데이터 모델을 설계하고 서비스 성능과 구조를 개선해요.","conditions":["경력 채용 · 요구 연수 미기재","CS·RDB/NoSQL 모델링·쿼리 최적화","REST API·AI 개발 도구 활용 역량"],"url":"https://careers.elice.page/home/careers?job=backend-developer-xHAicG","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('daangn-ml-data-backend', 'backend', 220, $j${"company":"당근","title":"Backend - 피드(ML Data Platform)","description":"추천 서비스에 필요한 백엔드와 데이터·피처 플랫폼을 개발해요.","conditions":["경력 2년 이상 또는 동등 역량 · 직무 참고","정규직 · CS·확장 가능한 백엔드 개발","데이터 파이프라인 · ML 전문성 자체는 필수 아님"],"url":"https://careers.daangn.com/jobs/role/6652141003/","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('elice-cloud-fullstack', 'backend', 230, $j${"fit":"adjacent","company":"엘리스","title":"클라우드 풀스택 엔지니어","description":"클라우드 제품의 서버 API와 웹 화면을 함께 개발해요.","conditions":["웹 개발 경력 3년 이상 · 혼합 직무 참고","백엔드+프론트엔드 풀스택","Python/FastAPI·SQL·React/TypeScript"],"url":"https://careers.elice.page/home/careers?job=cloud-system-engineer-cjPg4H","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('elice-frontend', 'frontend', 240, $j${"company":"엘리스","title":"프론트엔드 엔지니어","description":"웹 제품의 화면과 컴포넌트·상태 구조를 설계하고 개선해요.","conditions":["경력 무관 · 제품 운영/배포 또는 동등 프로젝트","React/TypeScript·컴포넌트·상태 설계","실제 제품 개발 역량 필요"],"url":"https://careers.elice.page/home/careers?job=frontend-engineer-Dcz6BH","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('daangn-localjobs-frontend', 'frontend', 250, $j${"company":"당근","title":"Frontend - 로컬 잡스","description":"구인·구직 제품의 웹 화면과 사용자 흐름을 개발해요.","conditions":["React 제품 개발 3년 이상 또는 동등 경험","정규직 · B2B/B2C 제품 개발","AI 도구를 포함한 개발 워크플로"],"url":"https://careers.daangn.com/jobs/role/6081125003/","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('daangn-data-engineer', 'data', 260, $j${"company":"당근","title":"Software Engineer, Data - 데이터 가치화","description":"데이터 파이프라인과 데이터 제품을 만들고 품질과 확장성을 관리해요.","conditions":["데이터 개발 역량 필요 · 요구 연수 미기재","정규직 · 배치/스트리밍·클라우드","Python/Java/Scala/Kotlin/Go 등 프로그래밍"],"url":"https://careers.daangn.com/jobs/role/4300801003/","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('daangn-analytics-engineer', 'data', 270, $j${"company":"당근","title":"Data Analytics Engineer - 데이터 가치화","description":"분석용 데이터 모델과 ETL·마트를 만들고 데이터 품질을 관리해요.","conditions":["데이터 모델링·ETL 실무 역량 필요","정규직 · 요구 연수 미기재","SQL/Python·데이터 마트·품질·거버넌스"],"url":"https://careers.daangn.com/jobs/role/7507320003/","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('daangn-android-intern', 'mobile', 280, $j${"company":"당근","title":"Android(인턴)","description":"Android 앱의 기능과 화면을 개발하고 팀의 제품 개발에 참여해요.","conditions":["체험형 인턴 3개월 · 전일제","평가 후 3개월 연장 가능 · 정규직 전환 보장 아님","Kotlin/Compose 프로젝트·AI 도구 경험 · 수업/개인 프로젝트 가능"],"url":"https://careers.daangn.com/jobs/role/7980543003/","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('daangn-ios', 'mobile', 290, $j${"company":"당근","title":"iOS","description":"iOS 앱의 기능과 사용자 경험을 개발하고 개선해요.","conditions":["iOS 개발 3년 상당 역량 · 직무 참고","정규직 · 모바일 클라이언트 개발","Android 인턴과 지원 조건이 다른 경력 공고"],"url":"https://careers.daangn.com/jobs/role/5282170003/","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb)
on conflict (id) do nothing;

commit;
