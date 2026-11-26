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

-- 5) 시작 콘텐츠: content.json의 기존 참고 공고 6개를 그대로 옮긴다(checkedAt은 11월 2일 확인 당시 값 그대로, 새로 조사하지 않음). 이미 있으면 건드리지 않는다.
insert into public.swai_jobs (id, career_id, sort_order, payload) values
  ('upstage-enterprise-intern', 'ai', 10, $j${"company":"업스테이지","title":"AI Solution Architect & Engineer Internship - Enterprise (정규직 전환형)","description":"AI 제품의 설치·점검·운영을 돕는 도구와 자동화를 개발하는 인턴이에요.","conditions":["전환형 인턴","경력 무관","전일제 근무 · 학업 병행 불가"],"url":"https://careers.upstage.ai/ko/o/194868","checkedAt":"2026-11-02","deadline":null,"deadlineLabel":"마감일 미기재 · 11월 초 확인 당시"}$j$::jsonb),
  ('upstage-agents', 'ai', 20, $j${"company":"업스테이지","title":"AI Engineer - Agents","description":"AI 에이전트를 실제 서비스로 만들고 실행·평가·운영 체계를 개발하는 직무예요.","conditions":["경력 무관","정규직","관련 분야 학사 또는 그에 준하는 실무 경험"],"url":"https://careers.upstage.ai/ko/o/194880","checkedAt":"2026-11-02","deadline":null,"deadlineLabel":"마감일 미기재 · 11월 초 확인 당시"}$j$::jsonb),
  ('timely-backend', 'sre', 30, $j${"company":"타임리 AI","title":"Timely AI - 백엔드 개발자","description":"조직용 AI 서비스에 인증·권한·API와 LLM·RAG 기능을 연결해요.","conditions":["경력 1년 이상","정규직 · 타임리 AI 소속","원격 또는 대구 오피스 근무 협의"],"url":"https://careers.upstage.ai/ko/o/235255","checkedAt":"2026-11-02","deadline":null,"deadlineLabel":"마감일 미기재 · 11월 초 확인 당시"}$j$::jsonb),
  ('upstage-platform', 'sre', 40, $j${"company":"업스테이지","title":"Platform Software Engineer","description":"개발자용 플랫폼과 GPU·Kubernetes 기반 AI 실행 환경을 만들어요.","conditions":["경력 무관","정규직","대규모 서비스·클라우드 운영 경험 필요"],"url":"https://careers.upstage.ai/ko/o/204306","checkedAt":"2026-11-02","deadline":null,"deadlineLabel":"마감일 미기재 · 11월 초 확인 당시"}$j$::jsonb),
  ('i815-it', 'public', 50, $j${"company":"독립기념관","title":"2026년 하반기 직원 채용 · IT(전산) 7급","description":"서버·DB·네트워크 운영과 전산시스템 구축·유지보수를 담당해요.","conditions":["정규직 · 제한경쟁","관련 학사(2027.2 졸업예정 포함)·전산 산업기사 이상·관련 2년 경력 중 하나 충족"],"url":"https://i815.ncsplus.co.kr/notice/view.do?no=1","checkedAt":"2026-11-02","deadline":"2026-11-12","deadlineLabel":"11월 12일 마감 · 11월 초 확인 당시"}$j$::jsonb),
  ('jdc-it', 'public', 60, $j${"company":"제주국제자유도시개발센터","title":"2026년 정규직 직원 등 모집 · 전산 6급","description":"전산 분야 2명을 모집해요. 응시 자격과 필기 전형을 원문에서 확인해주세요.","conditions":["신입 · 정규직","정보처리기사 또는 정보보안기사 이상 등 원문 자격 확인"],"url":"https://jdc.recruit-zone.co.kr/recruits/6ae05ba67f84c0978ae99019","checkedAt":"2026-11-02","deadline":"2026-11-13","deadlineLabel":"11월 13일 마감 · 11월 초 확인 당시"}$j$::jsonb)
on conflict (id) do nothing;

commit;
