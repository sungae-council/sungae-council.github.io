-- ============================================================================
--  성애원 아동자치회 공식 통합 관리 앱 (SEONGAEWON CHILDREN'S COUNCIL)
--  Supabase 프로젝트: doc-manager-cloud (cscpxqyvtdypttyrlfrz)
--  · 이 앱 전용 접두사: sc_* 표 / 버킷: sc-files
--  · 기존 hub_* · dm_* · council_documents · vote_* 표와 hub-files · dm-files ·
--    vote-posters 버킷은 건드리지 않는다.
--  · 여러 번 실행해도 안전(idempotent).
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 0. 공통 함수
-- ---------------------------------------------------------------------------
create or replace function public.sc_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- 1. 프로필 (6단계 권한)
-- ---------------------------------------------------------------------------
create table if not exists public.sc_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text not null default '',
  role text not null default 'child' check (role in ('child','president','vice_president','secretary','treasurer','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.sc_role() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.sc_profiles where id = auth.uid()), 'anon');
$$;

create or replace function public.sc_any(roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.sc_profiles where id = auth.uid()) = any(roles), false);
$$;

grant execute on function public.sc_role() to anon, authenticated;
grant execute on function public.sc_any(text[]) to anon, authenticated;

create or replace function public.sc_handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.sc_profiles (id, email, display_name, role)
  values (
    new.id, new.email,
    coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), nullif(trim(new.raw_user_meta_data->>'name'), ''), split_part(coalesce(new.email, ''), '@', 1)),
    'child'
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists sc_on_auth_user on auth.users;
create trigger sc_on_auth_user after insert on auth.users
  for each row execute function public.sc_handle_new_user();

create or replace function public.sc_profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    if new.role is distinct from old.role and public.sc_role() <> 'admin' then
      raise exception '역할을 변경할 권한이 없습니다' using errcode = '42501';
    end if;
    if new.id <> auth.uid() and public.sc_role() <> 'admin' then
      raise exception '다른 구성원 정보를 수정할 권한이 없습니다' using errcode = '42501';
    end if;
    if new.id = auth.uid() and public.sc_role() <> 'admin' then
      new.role := old.role;
      new.email := old.email;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists sc_profiles_guard on public.sc_profiles;
create trigger sc_profiles_guard before update on public.sc_profiles
  for each row execute function public.sc_profiles_guard();

-- ---------------------------------------------------------------------------
-- 2. 공지사항 · 일정
-- ---------------------------------------------------------------------------
create table if not exists public.sc_notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null default '',
  category text not null default '공지' check (category in ('공지','일정변경','임원단')),
  is_pinned boolean not null default false,
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sc_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date date not null,
  start_time text default '',
  end_time text default '',
  location text default '',
  kind text not null default '행사' check (kind in ('회의','행사','프로그램','교육','기타')),
  description text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3. 자치회 운영: 회의 · 안건 · 의견 · 참석 · 회의록
-- ---------------------------------------------------------------------------
create table if not exists public.sc_meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  meeting_date date not null,
  start_time text default '',
  location text default '',
  kind text not null default '정기' check (kind in ('정기','임시')),
  status text not null default '예정' check (status in ('예정','완료','취소')),
  notes text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sc_agendas (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid references public.sc_meetings(id) on delete set null,
  title text not null,
  description text default '',
  proposer text default '',
  result text not null default '심의중' check (result in ('제안','심의중','가결','부결','보류')),
  result_note text default '',
  vote_yes integer not null default 0,
  vote_no integer not null default 0,
  vote_abstain integer not null default 0,
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sc_agenda_opinions (
  id uuid primary key default gen_random_uuid(),
  agenda_id uuid not null references public.sc_agendas(id) on delete cascade,
  stance text not null default '의견' check (stance in ('찬성','반대','기권','의견')),
  body text not null,
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.sc_attendance (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.sc_meetings(id) on delete cascade,
  name text not null,
  status text not null default '참석' check (status in ('참석','불참','지각','결석')),
  note text default '',
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.sc_minutes (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid references public.sc_meetings(id) on delete set null,
  title text not null,
  meeting_date date,
  location text default '',
  attendees text default '',
  absentees text default '',
  content text default '',
  decisions text default '',
  notices text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4. 회칙 및 규정
-- ---------------------------------------------------------------------------
create table if not exists public.sc_rules (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('charter','life')),
  status text not null default 'active' check (status in ('active','proposed')),
  label text default '',
  title text not null,
  content text default '',
  version text default '',
  effective_date date,
  proposed_date date,
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sc_rule_history (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('charter','life')),
  title text not null,
  version text default '',
  summary text default '',
  changed_at date,
  effective_date date,
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 5. 문서 자료실 (9개 고정 분류)
-- ---------------------------------------------------------------------------
create table if not exists public.sc_docs (
  id uuid primary key default gen_random_uuid(),
  category integer not null check (category between 1 and 9),
  title text not null,
  description text default '',
  file_name text not null,
  file_path text not null,
  file_size bigint not null default 0,
  mime text default '',
  ext text default '',
  created_by uuid default auth.uid(),
  uploader_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 6. 임원단 관리 (2027~2028)
-- ---------------------------------------------------------------------------
create table if not exists public.sc_officers (
  id uuid primary key default gen_random_uuid(),
  position text not null check (position in ('회장','부회장','서기','회계')),
  name text default '',
  term_start date,
  term_end date,
  email text default '',
  bio text default '',
  duties text default '',
  status text not null default '공석' check (status in ('재임','퇴임','공석')),
  sort_order integer not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sc_officer_history (
  id uuid primary key default gen_random_uuid(),
  position text not null,
  name text default '',
  action text not null default '임명' check (action in ('임명','교체','퇴임','재임')),
  term_start date,
  term_end date,
  note text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sc_officer_meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  meeting_date date,
  content text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sc_duties (
  id uuid primary key default gen_random_uuid(),
  position text not null default '공통',
  title text not null,
  description text default '',
  sort_order integer not null default 0,
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 7. 회계 및 후원 관리
-- ---------------------------------------------------------------------------
create table if not exists public.sc_finance (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('수입','지출')),
  entry_date date not null,
  category text not null default '기타',
  title text not null,
  amount bigint not null default 0 check (amount >= 0),
  evidence_path text default '',
  evidence_name text default '',
  note text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sc_donations (
  id uuid primary key default gen_random_uuid(),
  project text not null default '일반 후원',
  donor_name text not null,
  amount bigint not null default 0 check (amount >= 0),
  donation_date date not null,
  method text default '',
  memo text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 8. 활동 및 프로그램
-- ---------------------------------------------------------------------------
create table if not exists public.sc_programs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  status text not null default '계획' check (status in ('계획','진행','완료','중단')),
  detail text default '',
  schedule text default '',
  start_date date,
  end_date date,
  manager text default '',
  progress text default '',
  report text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sc_program_photos (
  id uuid primary key default gen_random_uuid(),
  program_id uuid references public.sc_programs(id) on delete set null,
  title text default '',
  caption text default '',
  file_path text not null,
  file_name text not null default '',
  uploaded_by uuid default auth.uid(),
  uploader_name text not null default '',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 9. 알림 및 의견: 건의 · 설문/투표
-- ---------------------------------------------------------------------------
create table if not exists public.sc_suggestions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null default '',
  is_anonymous boolean not null default false,
  author_id uuid default auth.uid(),
  author_name text not null default '',
  status text not null default '접수' check (status in ('접수','검토중','처리완료','반려')),
  answer text default '',
  answered_by text default '',
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sc_surveys (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  kind text not null default '설문' check (kind in ('설문','투표')),
  status text not null default '진행중' check (status in ('진행중','마감')),
  closes_at date,
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sc_survey_options (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.sc_surveys(id) on delete cascade,
  label text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.sc_survey_votes (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.sc_surveys(id) on delete cascade,
  option_id uuid not null references public.sc_survey_options(id) on delete cascade,
  voter_id uuid default auth.uid(),
  voter_name text not null default '',
  created_at timestamptz not null default now(),
  unique (survey_id, voter_id)
);

-- ---------------------------------------------------------------------------
-- 10. 5단계 결재 및 승인
--     담당 선생님 → 자치회장 → 과장 → 국장 → 원장
-- ---------------------------------------------------------------------------
create table if not exists public.sc_approvals (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text default '',
  category text not null default '일반',
  author_id uuid default auth.uid(),
  author_name text not null default '',
  status text not null default '진행중' check (status in ('진행중','승인완료','반려')),
  current_step integer not null default 1 check (current_step between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.sc_approval_steps (
  id uuid primary key default gen_random_uuid(),
  approval_id uuid not null references public.sc_approvals(id) on delete cascade,
  step integer not null check (step between 1 and 5),
  role_label text not null,
  status text not null default '대기' check (status in ('대기','승인','반려')),
  actor_name text default '',
  comment text default '',
  acted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (approval_id, step)
);

-- ---------------------------------------------------------------------------
-- updated_at 자동 갱신 트리거
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'sc_profiles','sc_notices','sc_events','sc_meetings','sc_agendas','sc_minutes',
    'sc_rules','sc_rule_history','sc_docs','sc_officers','sc_officer_history',
    'sc_officer_meetings','sc_duties','sc_finance','sc_donations','sc_programs',
    'sc_suggestions','sc_surveys','sc_approvals'
  ] loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.sc_touch()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 결재 RPC (5단계 승인/반려) — 규칙은 여기서만 바뀌게 한다
-- ---------------------------------------------------------------------------
create or replace function public.sc_approval_create(p_title text, p_content text default '', p_category text default '일반')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_name text;
  v_role text;
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다' using errcode = '42501'; end if;
  select role, coalesce(nullif(display_name, ''), email, '') into v_role, v_name from public.sc_profiles where id = auth.uid();
  if v_role is null or v_role not in ('admin','president','vice_president','secretary','treasurer') then
    raise exception '결재 문서를 제출할 권한이 없습니다' using errcode = '42501';
  end if;
  if coalesce(trim(p_title), '') = '' then raise exception '문서 제목을 입력해 주세요'; end if;
  insert into public.sc_approvals (title, content, category, author_id, author_name)
  values (p_title, coalesce(p_content, ''), coalesce(nullif(trim(p_category), ''), '일반'), auth.uid(), v_name)
  returning id into v_id;
  insert into public.sc_approval_steps (approval_id, step, role_label)
  select v_id, s,
    case s when 1 then '담당 선생님' when 2 then '자치회장' when 3 then '과장' when 4 then '국장' when 5 then '원장' end
  from generate_series(1, 5) s;
  return v_id;
end $$;

create or replace function public.sc_approval_act(p_id uuid, p_action text, p_comment text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a public.sc_approvals;
  st public.sc_approval_steps;
  v_role text;
  v_name text;
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다' using errcode = '42501'; end if;
  select role, coalesce(nullif(display_name, ''), email, '') into v_role, v_name from public.sc_profiles where id = auth.uid();
  select * into a from public.sc_approvals where id = p_id for update;
  if not found then raise exception '결재 문서를 찾을 수 없습니다'; end if;
  if a.status <> '진행중' then raise exception '이미 처리된 문서입니다'; end if;
  if p_action not in ('approve', 'reject') then raise exception '잘못된 요청입니다'; end if;
  if a.current_step = 2 then
    if v_role not in ('admin', 'president') then raise exception '이 단계를 처리할 권한이 없습니다' using errcode = '42501'; end if;
  else
    if v_role <> 'admin' then raise exception '이 단계를 처리할 권한이 없습니다' using errcode = '42501'; end if;
  end if;
  select * into st from public.sc_approval_steps where approval_id = p_id and step = a.current_step for update;
  if p_action = 'approve' then
    update public.sc_approval_steps set status = '승인', actor_name = v_name, comment = coalesce(p_comment, ''), acted_at = now() where id = st.id;
    if a.current_step >= 5 then
      update public.sc_approvals set status = '승인완료', updated_at = now(), completed_at = now() where id = p_id;
      return jsonb_build_object('status', '승인완료', 'step', 5);
    end if;
    update public.sc_approvals set current_step = a.current_step + 1, updated_at = now() where id = p_id;
    return jsonb_build_object('status', '진행중', 'step', a.current_step + 1);
  else
    if coalesce(trim(p_comment), '') = '' then raise exception '반려 사유를 입력해 주세요'; end if;
    update public.sc_approval_steps set status = '반려', actor_name = v_name, comment = p_comment, acted_at = now() where id = st.id;
    update public.sc_approvals set status = '반려', updated_at = now(), completed_at = now() where id = p_id;
    return jsonb_build_object('status', '반려', 'step', a.current_step);
  end if;
end $$;

create or replace function public.sc_approval_delete(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a public.sc_approvals;
begin
  select * into a from public.sc_approvals where id = p_id;
  if not found then return; end if;
  if public.sc_role() <> 'admin' and not (a.author_id = auth.uid() and a.status = '진행중') then
    raise exception '삭제할 권한이 없습니다' using errcode = '42501';
  end if;
  delete from public.sc_approvals where id = p_id;
end $$;

grant execute on function public.sc_approval_create(text, text, text) to authenticated;
grant execute on function public.sc_approval_act(uuid, text, text) to authenticated;
grant execute on function public.sc_approval_delete(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS 활성화 + 정책
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'sc_profiles','sc_notices','sc_events','sc_meetings','sc_agendas','sc_agenda_opinions',
    'sc_attendance','sc_minutes','sc_rules','sc_rule_history','sc_docs','sc_officers',
    'sc_officer_history','sc_officer_meetings','sc_duties','sc_finance','sc_donations',
    'sc_programs','sc_program_photos','sc_suggestions','sc_surveys','sc_survey_options',
    'sc_survey_votes','sc_approvals','sc_approval_steps'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- sc_profiles -----------------------------------------------------------------
drop policy if exists sc_profiles_select on public.sc_profiles;
create policy sc_profiles_select on public.sc_profiles for select to authenticated using (true);
drop policy if exists sc_profiles_update on public.sc_profiles;
create policy sc_profiles_update on public.sc_profiles for update to authenticated
  using (id = auth.uid() or public.sc_role() = 'admin')
  with check (id = auth.uid() or public.sc_role() = 'admin');
drop policy if exists sc_profiles_delete on public.sc_profiles;
create policy sc_profiles_delete on public.sc_profiles for delete to authenticated
  using (public.sc_role() = 'admin');

-- 공통: 읽기(로그인 사용자 전체) + 쓰기(역할 제한) 표 --------------------------
do $$
declare t text; roles text[];
begin
  foreach t in array array[
    'sc_notices','sc_events','sc_meetings','sc_agendas','sc_attendance','sc_minutes',
    'sc_rules','sc_rule_history','sc_officers','sc_officer_history','sc_officer_meetings',
    'sc_duties','sc_programs','sc_program_photos','sc_surveys','sc_survey_options'
  ] loop
    roles := case t
      when 'sc_notices' then array['admin','president','vice_president','secretary']
      when 'sc_events' then array['admin','president','vice_president','secretary']
      when 'sc_meetings' then array['admin','president','vice_president','secretary']
      when 'sc_agendas' then array['admin','president','vice_president','secretary']
      when 'sc_attendance' then array['admin','president','vice_president','secretary']
      when 'sc_minutes' then array['admin','president','vice_president','secretary']
      when 'sc_rules' then array['admin','president','secretary']
      when 'sc_rule_history' then array['admin','president','secretary']
      when 'sc_officers' then array['admin','president','vice_president','secretary']
      when 'sc_officer_history' then array['admin','president','vice_president','secretary']
      when 'sc_officer_meetings' then array['admin','president','vice_president','secretary']
      when 'sc_duties' then array['admin','president','vice_president','secretary']
      when 'sc_programs' then array['admin','president','vice_president','secretary']
      when 'sc_program_photos' then array['admin','president','vice_president','secretary']
      when 'sc_surveys' then array['admin','president','secretary']
      when 'sc_survey_options' then array['admin','president','secretary']
    end;
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_write', t);
    execute format(
      'create policy %I on public.%I for all to authenticated using (public.sc_any(%L::text[])) with check (public.sc_any(%L::text[]))',
      t || '_write', t, roles, roles);
  end loop;
end $$;

-- sc_agendas: 일반 아동도 안건 제안 insert 가능 (결과/처리는 관리 역할만)
drop policy if exists sc_agendas_propose on public.sc_agendas;
create policy sc_agendas_propose on public.sc_agendas for insert to authenticated
  with check (created_by = auth.uid() and result = '제안');
drop policy if exists sc_agendas_own_delete on public.sc_agendas;
create policy sc_agendas_own_delete on public.sc_agendas for delete to authenticated
  using (created_by = auth.uid() and result = '제안');

-- sc_agenda_opinions: 로그인 사용자 누구나 의견/찬반/기권 작성
drop policy if exists sc_agenda_opinions_select on public.sc_agenda_opinions;
create policy sc_agenda_opinions_select on public.sc_agenda_opinions for select to authenticated using (true);
drop policy if exists sc_agenda_opinions_insert on public.sc_agenda_opinions;
create policy sc_agenda_opinions_insert on public.sc_agenda_opinions for insert to authenticated
  with check (created_by = auth.uid());
drop policy if exists sc_agenda_opinions_delete on public.sc_agenda_opinions;
create policy sc_agenda_opinions_delete on public.sc_agenda_opinions for delete to authenticated
  using (created_by = auth.uid() or public.sc_any(array['admin','president','vice_president','secretary']));

-- sc_docs: 회계 역할은 6번(통장정리) 분류만
drop policy if exists sc_docs_select on public.sc_docs;
create policy sc_docs_select on public.sc_docs for select to authenticated using (true);
drop policy if exists sc_docs_write on public.sc_docs;
create policy sc_docs_write on public.sc_docs for all to authenticated
  using (public.sc_any(array['admin','president','vice_president','secretary']) or (public.sc_role() = 'treasurer' and category = 6))
  with check (public.sc_any(array['admin','president','vice_president','secretary']) or (public.sc_role() = 'treasurer' and category = 6));

-- sc_finance / sc_donations: 회계·회장·관리자
drop policy if exists sc_finance_select on public.sc_finance;
create policy sc_finance_select on public.sc_finance for select to authenticated using (true);
drop policy if exists sc_finance_write on public.sc_finance;
create policy sc_finance_write on public.sc_finance for all to authenticated
  using (public.sc_any(array['admin','president','treasurer']))
  with check (public.sc_any(array['admin','president','treasurer']));
drop policy if exists sc_donations_select on public.sc_donations;
create policy sc_donations_select on public.sc_donations for select to authenticated using (true);
drop policy if exists sc_donations_write on public.sc_donations;
create policy sc_donations_write on public.sc_donations for all to authenticated
  using (public.sc_any(array['admin','president','treasurer']))
  with check (public.sc_any(array['admin','president','treasurer']));

-- sc_suggestions: 아동 누구나 건의 등록, 관리는 관리 역할
drop policy if exists sc_suggestions_select on public.sc_suggestions;
create policy sc_suggestions_select on public.sc_suggestions for select to authenticated using (true);
drop policy if exists sc_suggestions_insert on public.sc_suggestions;
create policy sc_suggestions_insert on public.sc_suggestions for insert to authenticated
  with check (author_id = auth.uid());
drop policy if exists sc_suggestions_update on public.sc_suggestions;
create policy sc_suggestions_update on public.sc_suggestions for update to authenticated
  using (public.sc_any(array['admin','president','vice_president','secretary']))
  with check (public.sc_any(array['admin','president','vice_president','secretary']));
drop policy if exists sc_suggestions_delete on public.sc_suggestions;
create policy sc_suggestions_delete on public.sc_suggestions for delete to authenticated
  using (author_id = auth.uid() or public.sc_role() = 'admin');

-- sc_survey_votes: 로그인 사용자 1인 1표
drop policy if exists sc_survey_votes_select on public.sc_survey_votes;
create policy sc_survey_votes_select on public.sc_survey_votes for select to authenticated using (true);
drop policy if exists sc_survey_votes_insert on public.sc_survey_votes;
create policy sc_survey_votes_insert on public.sc_survey_votes for insert to authenticated
  with check (voter_id = auth.uid());
drop policy if exists sc_survey_votes_delete on public.sc_survey_votes;
create policy sc_survey_votes_delete on public.sc_survey_votes for delete to authenticated
  using (voter_id = auth.uid() or public.sc_any(array['admin','president','secretary']));

-- sc_approvals / sc_approval_steps: 읽기만 직접 허용, 변경은 RPC로만
drop policy if exists sc_approvals_select on public.sc_approvals;
create policy sc_approvals_select on public.sc_approvals for select to authenticated using (true);
drop policy if exists sc_approval_steps_select on public.sc_approval_steps;
create policy sc_approval_steps_select on public.sc_approval_steps for select to authenticated using (true);

-- ---------------------------------------------------------------------------
-- Storage 버킷 sc-files (비공개 · 서명 URL로 열람)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('sc-files', 'sc-files', false, 26214400)
on conflict (id) do nothing;

drop policy if exists sc_files_read on storage.objects;
create policy sc_files_read on storage.objects for select to authenticated
  using (bucket_id = 'sc-files');
drop policy if exists sc_files_insert on storage.objects;
create policy sc_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'sc-files' and public.sc_any(array['admin','president','vice_president','secretary','treasurer']));
drop policy if exists sc_files_update on storage.objects;
create policy sc_files_update on storage.objects for update to authenticated
  using (bucket_id = 'sc-files' and public.sc_any(array['admin','president','vice_president','secretary','treasurer']))
  with check (bucket_id = 'sc-files' and public.sc_any(array['admin','president','vice_president','secretary','treasurer']));
drop policy if exists sc_files_delete on storage.objects;
create policy sc_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'sc-files' and public.sc_any(array['admin','president','vice_president','secretary','treasurer']));

-- ---------------------------------------------------------------------------
-- 초기 데이터 (구조만)
-- ---------------------------------------------------------------------------
-- 기존 가입 계정 프로필 보정: 관리자로 지정할 계정 이메일을 아래 'admin@example.com' 자리에 넣어 실행
insert into public.sc_profiles (id, email, display_name, role)
select u.id, u.email, coalesce(nullif(u.raw_user_meta_data->>'display_name', ''), split_part(u.email, '@', 1), '구성원'),
  case when lower(u.email) = 'admin@example.com' then 'admin' else 'child' end
from auth.users u
where u.email is not null
on conflict (id) do nothing;
update public.sc_profiles set role = 'admin'
  where lower(email) = 'admin@example.com';

-- 임원단 4개 직책 슬롯 (2027~2028)
insert into public.sc_officers (position, name, status, sort_order, term_start, term_end, duties)
select v.position, '', '공석', v.ord, date '2027-01-01', date '2028-12-31', v.duties
from (values
  ('회장', 1, '자치회 전체 운영 총괄 · 회의 진행 · 결재(자치회장 단계)'),
  ('부회장', 2, '회장 업무 보조 · 회의 및 행사 운영 지원'),
  ('서기', 3, '회의록 작성 · 회의 자료 정리 · 문서 관리'),
  ('회계', 4, '수입·지출 관리 · 후원금 관리 · 회계 보고서 작성')
) as v(position, ord, duties)
where not exists (select 1 from public.sc_officers o where o.position = v.position);

notify pgrst, 'reload schema';
