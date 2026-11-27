-- SWAI 최소 Supabase 설정. Supabase SQL Editor에 전체를 붙여넣어 한 번에 실행한다(재실행해도 안전).
-- 새 테이블 2개와 함수 1개만 만들며, 기존 DB 객체는 지우거나 바꾸지 않는다.
-- 주의: publish 함수는 클라이언트가 보낸 엔딩이 실제 플레이 결과인지 보증하지 않는 익명 공개 함수다. 스팸을 완전히 막지 못한다.
begin;

-- 1) 참고 공고(읽기 전용 공개). payload는 content.json 공고 필드와 같은 모양이다.
create table if not exists public.swai_jobs (
  id text primary key check (id ~ '^[a-z0-9-]{1,64}$'),
  career_id text not null check (career_id in ('ai', 'game', 'recommend', 'security', 'sre', 'public')),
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
  ending_id text not null check (ending_id in ('ai', 'game', 'recommend', 'security', 'sre', 'public', 'rider', 'leave', 'rest')),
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

-- 5) 시작 콘텐츠: 2026-11-27 확인 공고 10개(새 설치용). 이미 있으면 건드리지 않는다. 기존 설치의 갱신은 jobs-20261127.sql로 한다.
insert into public.swai_jobs (id, career_id, sort_order, payload) values
  ('upstage-agents', 'ai', 10, $j${"company":"업스테이지","title":"AI Engineer - Agents","description":"AI 에이전트의 실행 구조와 평가 체계를 만들고 실제 서비스에 배포해요.","conditions":["경력 무관","정규직 · 관련 학사 또는 동등 실무 경험","프로덕션 개발·LLM/Agent 운영 경험 필요"],"url":"https://careers.upstage.ai/ko/o/194880","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('upstage-agent-workflows', 'ai', 20, $j${"company":"업스테이지","title":"AI Research Engineer - Agents & Workflows","description":"업무를 해결하는 Agent·Workflow를 설계하고 모델과 평가 방식을 개선해요.","conditions":["경력 무관","정규직 · AI/ML 이해와 서비스 개발 역량 필요","LLM 실사용·AI 프레임워크·벤치마크 설계 경험 필요"],"url":"https://careers.upstage.ai/ko/o/194857","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('estgames-client-new', 'game', 30, $j${"company":"이스트게임즈","title":"[신입] MMORPG 온라인/모바일 게임 클라이언트 프로그래머","description":"온라인·모바일 MMORPG의 게임 클라이언트를 개발하는 신입 직무예요.","conditions":["신입","정규직 · 학력 무관 · 서울 서초","이력서·포트폴리오 제출 · 상세 기술요건은 원문 확인"],"url":"https://www.gamejob.co.kr/Recruit/GI_Read/View?GI_No=287071","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"채용 시 마감 · 조기 종료 가능"}$j$::jsonb),
  ('gearsecond-client', 'game', 40, $j${"company":"기어세컨드","title":"[신규 프로젝트] 게임 클라이언트 개발자","description":"신규 모바일 게임의 클라이언트를 개발하는 직무예요.","conditions":["경력 무관","정규직 · 학력 무관 · 서울 성동","본인이 작성한 C# 코드 제출"],"url":"https://www.gamejob.co.kr/Recruit/GI_Read/View?GI_No=285346","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"채용 시 마감 · 조기 종료 가능"}$j$::jsonb),
  ('daum-recommend', 'recommend', 50, $j${"company":"Daum","title":"추천 시스템 엔지니어","description":"사용자 행동 데이터로 추천 모델·API를 만들고 실험으로 품질을 개선해요.","conditions":["경력 3~10년 · 직무 참고","정규직 · 서버/백엔드 개발 3년 이상 필수","Java/Kotlin·Python·딥러닝·데이터 파이프라인 경험 필요"],"url":"https://career.daumcorp.com/job_posting/lXlK3mML","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"채용 시 마감 · 조기 종료 가능"}$j$::jsonb),
  ('codevector-pentest-new', 'security', 60, $j${"company":"코드벡터","title":"[정규직] 2026 코드벡터 모의해킹 신입사원 채용","description":"모의해킹·취약점 진단 분야의 신입 및 경력 3년 이하 인재를 모집해요.","conditions":["신입·경력 3년 이하","정규직 · 초대졸 이상(졸업예정 가능)","경기 용인 · 관련 전공·정보처리/정보보안기사 우대"],"url":"https://m.saramin.co.kr/job-search/view?rec_idx=55493057","checkedAt":"2026-11-27","deadline":"2026-12-18","deadlineLabel":"2026.12.18 23:59 마감 · 조기 종료 가능"}$j$::jsonb),
  ('enki-whitehat-intern', 'security', 70, $j${"company":"엔키화이트햇","title":"RedOps팀 : 화이트해커 인턴","description":"서비스의 취약점을 분석하고 검증 도구를 만들어 레드팀 업무에 참여해요.","conditions":["인턴 · 경력 무관","서울 송파 · 취약점 분석·Python 역량 필요","MITRE ATT&CK 이해 필요 · 해킹대회·버그바운티 경험 우대"],"url":"https://enki.career.greetinghr.com/ko/o/199221","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb),
  ('pinsecurity-pentest', 'security', 80, $j${"company":"핀시큐리티","title":"정보보안 컨설팅 모의해킹 채용 - 신입/경력","description":"모의해킹과 취약점 진단을 수행하는 정보보안 컨설팅 직무예요.","conditions":["경력 무관","정규직(수습 3개월) · 초대졸 이상(졸업예정 가능)","서울 구로 · 모의해킹·취약점 진단 역량"],"url":"https://www.jobkorea.co.kr/Recruit/GI_Read/50342802","checkedAt":"2026-11-27","deadline":"2027-01-09","deadlineLabel":"2027.01.09 예정 · 채용 시 조기 마감"}$j$::jsonb),
  ('ebiztech-cloud-new', 'sre', 90, $j${"company":"이비즈테크","title":"클라우드 엔지니어 신입 모집","description":"클라우드 인프라 기술지원과 운영 환경을 다루는 신입 직무예요.","conditions":["신입 · 클라우드 인접 직무","정규직(수습 3개월) · 대졸 4년 이상(졸업예정 가능)","서울 마포 · SRE 전용 공고가 아닌 클라우드 기술지원 직무"],"url":"https://m.saramin.co.kr/job-search/view?rec_idx=55622144","checkedAt":"2026-11-27","deadline":"2026-12-21","deadlineLabel":"2026.12.21 23:59 마감 · 조기 종료 가능"}$j$::jsonb),
  ('upstage-enterprise-intern', 'sre', 100, $j${"company":"업스테이지","title":"AI Solution Architect & Engineer Internship - Enterprise (정규직 전환형)","description":"AI 서비스의 배포·점검·모니터링을 돕는 운영 도구와 자동화를 개발해요.","conditions":["전환형 인턴 · 인프라 인접 직무","경력 무관 · 전일제 필수(학업 병행 불가)","프로그램 개발·Git·Linux·Docker·HTTP/REST 이해 필요"],"url":"https://careers.upstage.ai/ko/o/194868","checkedAt":"2026-11-27","deadline":null,"deadlineLabel":"마감일 미기재 · 지원 링크 확인"}$j$::jsonb)
on conflict (id) do nothing;

commit;
