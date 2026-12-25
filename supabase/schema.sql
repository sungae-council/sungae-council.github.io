-- ============================================================================
--  성애원 아동자치회 공식 운영 앱 · v2 (네이비 · 13메뉴)
--  Supabase 프로젝트: doc-manager-cloud (cscpxqyvtdypttyrlfrz)
--  · 이 앱 전용: sc_* 표 / sc-files 비공개 버킷
--  · 다른 앱(hub_*, dm_*, council_documents, vote_* / hub-files, dm-files,
--    vote-posters)은 건드리지 않는다.
--  · ⚠ 깨끗한 설치용 스크립트: 이 앱의 sc_* 콘텐츠 표를 지우고 새 구조로 만든다.
--    sc_profiles(구성원 계정)는 보존한다.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 0. 이전 버전(v1: 결재·안건·설문 등) 객체 정리
-- ---------------------------------------------------------------------------
drop function if exists public.sc_approval_create(text, text, text);
drop function if exists public.sc_approval_act(uuid, text, text);
drop function if exists public.sc_approval_delete(uuid);

drop table if exists public.sc_approval_steps cascade;
drop table if exists public.sc_approvals cascade;
drop table if exists public.sc_agenda_opinions cascade;
drop table if exists public.sc_agendas cascade;
drop table if exists public.sc_attendance cascade;
drop table if exists public.sc_meetings cascade;
drop table if exists public.sc_suggestions cascade;
drop table if exists public.sc_survey_votes cascade;
drop table if exists public.sc_survey_options cascade;
drop table if exists public.sc_surveys cascade;
drop table if exists public.sc_officer_meetings cascade;
drop table if exists public.sc_duties cascade;
drop table if exists public.sc_program_photos cascade;
drop table if exists public.sc_rule_history cascade;
drop table if exists public.sc_donations cascade;

-- v2 구조로 다시 만드는 이 앱 전용 표
drop table if exists public.sc_attachments cascade;
drop table if exists public.sc_audit_log cascade;
drop table if exists public.sc_role_permissions cascade;
drop table if exists public.sc_sponsor_letters cascade;
drop table if exists public.sc_sponsor_payments cascade;
drop table if exists public.sc_sponsors cascade;
drop table if exists public.sc_election_results cascade;
drop table if exists public.sc_election_candidates cascade;
drop table if exists public.sc_elections cascade;
drop table if exists public.sc_finance cascade;
drop table if exists public.sc_programs cascade;
drop table if exists public.sc_docs cascade;
drop table if exists public.sc_rules cascade;
drop table if exists public.sc_minutes cascade;
drop table if exists public.sc_events cascade;
drop table if exists public.sc_officer_history cascade;
drop table if exists public.sc_officers cascade;
drop table if exists public.sc_notices cascade;

-- ---------------------------------------------------------------------------
-- 1. 공통 함수 · 구성원(sc_profiles)
-- ---------------------------------------------------------------------------
create or replace function public.sc_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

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

-- ---------------------------------------------------------------------------
-- 2. 역할별 메뉴 권한 (담당 선생님이 '회원 및 권한 관리'에서 설정)
--    메뉴 13개: home notices officers minutes charter life calendar docs
--              programs finance sponsorship elections members
-- ---------------------------------------------------------------------------
create table public.sc_role_permissions (
  role text not null check (role in ('child','president','vice_president','secretary','treasurer','admin')),
  menu text not null check (menu in ('home','notices','officers','minutes','charter','life','calendar','docs','programs','finance','sponsorship','elections','members')),
  can_view boolean not null default false,
  can_create boolean not null default false,
  can_update boolean not null default false,
  can_delete boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (role, menu)
);

-- 핵심 권한 판정 함수: 프론트엔드와 RLS 가 같은 기준을 쓴다.
-- admin(담당 선생님)은 항상 모든 권한 허용(잠금 방지).
create or replace function public.sc_has_perm(p_menu text, p_action text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare r text; b boolean;
begin
  if auth.uid() is null then return false; end if;
  select role into r from public.sc_profiles where id = auth.uid();
  if r is null then return false; end if;
  if r = 'admin' then return true; end if;
  select case p_action
           when 'view' then can_view when 'create' then can_create
           when 'update' then can_update when 'delete' then can_delete else false end
    into b
    from public.sc_role_permissions
    where role = r and menu = p_menu;
  return coalesce(b, false);
end $$;

grant execute on function public.sc_role() to anon, authenticated;
grant execute on function public.sc_any(text[]) to anon, authenticated;
grant execute on function public.sc_has_perm(text, text) to anon, authenticated;

create or replace function public.sc_profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    if new.role is distinct from old.role and not public.sc_has_perm('members','update') then
      raise exception '역할을 변경할 권한이 없습니다' using errcode = '42501';
    end if;
    if new.id <> auth.uid() and not public.sc_has_perm('members','update') then
      raise exception '다른 구성원 정보를 수정할 권한이 없습니다' using errcode = '42501';
    end if;
    if new.id = auth.uid() and not public.sc_has_perm('members','update') then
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
-- 3. ② 공지사항
-- ---------------------------------------------------------------------------
create table public.sc_notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null default '',
  is_pinned boolean not null default false,
  is_public boolean not null default true,
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4. ③ 임원단 (현 임원 · 역대 임원)
-- ---------------------------------------------------------------------------
create table public.sc_officers (
  id uuid primary key default gen_random_uuid(),
  position text not null check (position in ('회장','부회장','서기','회계')),
  name text not null default '',
  role_desc text not null default '',
  email text default '',
  bio text default '',
  term_start date,
  term_end date,
  status text not null default '공석' check (status in ('재임','퇴임','공석')),
  sort_order integer not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sc_officer_history (
  id uuid primary key default gen_random_uuid(),
  position text not null,
  name text not null default '',
  role_desc text default '',
  term_start date,
  term_end date,
  note text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 5. ④ 회의록 (안건별 논의·결과는 회의록 안 agenda_items JSONB 로 기록)
-- ---------------------------------------------------------------------------
create table public.sc_minutes (
  id uuid primary key default gen_random_uuid(),
  round_no integer,
  title text not null,
  meeting_date date not null,
  location text default '',
  attendees text default '',
  content text default '',
  agenda_items jsonb not null default '[]'::jsonb,
  doc_type text not null default '내부용' check (doc_type in ('게시용','내부용')),
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 6. ⑤ 회칙 · ⑥ 생활규칙 (type: charter | life)
--    status: 현행 | 개정안 | 이전
-- ---------------------------------------------------------------------------
create table public.sc_rules (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('charter','life')),
  title text not null,
  version text not null default '',
  status text not null default '개정안' check (status in ('현행','개정안','이전')),
  content text default '',
  effective_date date,
  proposed_date date,
  note text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 7. ⑦ 일정 관리
-- ---------------------------------------------------------------------------
create table public.sc_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date date not null,
  start_time text default '',
  end_time text default '',
  location text default '',
  kind text not null default '행사' check (kind in ('정기 자치회의','행사','프로그램','교육','기타')),
  description text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 8. ⑧ 자료실 (9개 고정 분류)
-- ---------------------------------------------------------------------------
create table public.sc_docs (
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
-- 9. ⑨ 프로그램 관리
-- ---------------------------------------------------------------------------
create table public.sc_programs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  start_date date,
  end_date date,
  target text default '',
  purpose text default '',
  content text default '',
  manager text default '',
  status text not null default '계획' check (status in ('계획','진행','완료','중단')),
  report text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 10. ⑩ 회계 관리 (비공개 권한 필수)
-- ---------------------------------------------------------------------------
create table public.sc_finance (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('수입','지출')),
  entry_date date not null,
  item text not null default '',
  purpose text default '',
  amount bigint not null default 0 check (amount >= 0),
  method text not null default '통장' check (method in ('통장','현금','카드','기타')),
  note text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 11. ⑪ 후원사업 관리 — 컴패션 해외 아동 후원사업 · 에토 (개인별 비공개)
-- ---------------------------------------------------------------------------
create table public.sc_sponsors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  child_name text default '',
  monthly_amount bigint not null default 0 check (monthly_amount >= 0),
  join_date date,
  birthday text default '',
  status text not null default '후원중' check (status in ('후원중','종료')),
  memo text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sc_sponsor_payments (
  id uuid primary key default gen_random_uuid(),
  sponsor_id uuid not null references public.sc_sponsors(id) on delete cascade,
  year integer not null check (year between 2000 and 2100),
  month integer not null check (month between 1 and 12),
  amount bigint not null default 0 check (amount >= 0),
  paid_date date,
  method text default '',
  memo text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (sponsor_id, year, month)
);

create table public.sc_sponsor_letters (
  id uuid primary key default gen_random_uuid(),
  sponsor_id uuid references public.sc_sponsors(id) on delete set null,
  kind text not null default '생일' check (kind in ('생일','크리스마스','기타')),
  letter_date date not null,
  title text default '',
  content text default '',
  sent boolean not null default false,
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 12. ⑫ 선거 관리
-- ---------------------------------------------------------------------------
create table public.sc_elections (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  election_date date,
  method text default '',
  status text not null default '예정' check (status in ('예정','진행중','완료')),
  note text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sc_election_candidates (
  id uuid primary key default gen_random_uuid(),
  election_id uuid references public.sc_elections(id) on delete set null,
  position text not null check (position in ('회장','부회장','서기','회계')),
  name text not null,
  grade text default '',
  statement text default '',
  registered_at date,
  status text not null default '등록' check (status in ('등록','사퇴','당선','낙선')),
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sc_election_results (
  id uuid primary key default gen_random_uuid(),
  election_id uuid references public.sc_elections(id) on delete set null,
  position text not null check (position in ('회장','부회장','서기','회계')),
  candidate_name text not null default '',
  votes_yes integer not null default 0,
  votes_no integer not null default 0,
  votes_abstain integer not null default 0,
  outcome text not null default '가결' check (outcome in ('가결','부결','당선','낙선')),
  note text default '',
  created_by uuid default auth.uid(),
  author_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 13. 공용 첨부파일 (메뉴별 파일 · 사진 · 증빙 · 임명장)
-- ---------------------------------------------------------------------------
create table public.sc_attachments (
  id uuid primary key default gen_random_uuid(),
  menu text not null check (menu in ('notices','officers','minutes','charter','life','calendar','docs','programs','finance','sponsorship','elections')),
  ref_id uuid,
  kind text not null default 'file' check (kind in ('file','image','photo','evidence','appointment','report')),
  file_path text not null,
  file_name text not null default '',
  file_size bigint not null default 0,
  mime text default '',
  ext text default '',
  uploaded_by uuid default auth.uid(),
  uploader_name text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists sc_attachments_menu_ref_idx on public.sc_attachments (menu, ref_id);

-- ---------------------------------------------------------------------------
-- 14. 변경·삭제 이력 (감사 로그)
-- ---------------------------------------------------------------------------
create table public.sc_audit_log (
  id bigserial primary key,
  actor_id uuid,
  actor_name text not null default '',
  actor_role text not null default '',
  action text not null,
  menu text not null default '',
  ref_id text default '',
  summary text default '',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 15. 가시성 도우미 함수
-- ---------------------------------------------------------------------------
-- 첨부파일 행 공개 범위: child 에게는 게시용 회의록·공개 공지·현행 회칙/생활규칙 첨부만
create or replace function public.sc_attach_visible(p_menu text, p_ref uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare r text;
begin
  if not public.sc_has_perm(p_menu, 'view') then return false; end if;
  r := public.sc_role();
  if r <> 'child' then return true; end if;
  if p_ref is null then return false; end if;
  if p_menu = 'minutes' then
    return exists (select 1 from public.sc_minutes m where m.id = p_ref and m.doc_type = '게시용');
  elsif p_menu = 'notices' then
    return exists (select 1 from public.sc_notices n where n.id = p_ref and n.is_public);
  elsif p_menu in ('charter','life') then
    return exists (select 1 from public.sc_rules ru where ru.id = p_ref and ru.status = '현행');
  end if;
  return false;
end $$;

-- 자료실 분류 가시성: 6번(통장정리)은 회계 열람, 8번(컴패션)은 후원 열람 권한 필요
create or replace function public.sc_doc_visible(p_category integer) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when p_category = 6 then public.sc_has_perm('finance','view')
    when p_category = 8 then public.sc_has_perm('sponsorship','view')
    else public.sc_has_perm('docs','view') end;
$$;

-- 저장소 파일 경로(sc-files/<prefix>/...)의 권한 판정
--   notices-public · minutes-public · charter-public · life-public : 공개 범위(child 허용)
--   notices · minutes · charter · life 등                       : child 불가
--   docs/<분류번호>/... : 6→finance, 8→sponsorship 권한으로 판정
create or replace function public.sc_file_ok(p_name text, p_action text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare parts text[]; m text; base text; c integer; pub boolean;
begin
  if auth.uid() is null then return false; end if;
  if public.sc_role() = 'admin' then return true; end if;
  parts := string_to_array(coalesce(p_name, ''), '/');
  m := parts[1];
  if m is null or m = '' then return false; end if;
  pub := false;
  if m like '%-public' then pub := true; base := replace(m, '-public', ''); else base := m; end if;
  if base = 'docs' then
    c := nullif(parts[2], '')::integer;
    if c = 6 then base := 'finance';
    elsif c = 8 then base := 'sponsorship';
    end if;
  end if;
  if not (base = any(array['notices','officers','minutes','charter','life','calendar','docs','programs','finance','sponsorship','elections'])) then
    return false;
  end if;
  if pub and base not in ('notices','minutes','charter','life') then return false; end if;
  if public.sc_role() = 'child' and not pub then return false; end if;
  return public.sc_has_perm(base, p_action);
end $$;

grant execute on function public.sc_attach_visible(text, uuid) to authenticated;
grant execute on function public.sc_doc_visible(integer) to authenticated;
grant execute on function public.sc_file_ok(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 16. updated_at 자동 갱신 트리거
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'sc_notices','sc_officers','sc_officer_history','sc_minutes','sc_rules','sc_events',
    'sc_docs','sc_programs','sc_finance','sc_sponsors','sc_sponsor_payments','sc_sponsor_letters',
    'sc_elections','sc_election_candidates','sc_election_results','sc_role_permissions'
  ] loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.sc_touch()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 17. 변경·삭제 이력 트리거
-- ---------------------------------------------------------------------------
create or replace function public.sc_audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_rec jsonb; v_menu text; v_ref text; v_action text; v_title text;
  v_name text := ''; v_role text := ''; v_uid uuid;
begin
  v_uid := auth.uid();
  if v_uid is null then
    return case when TG_OP = 'DELETE' then OLD else NEW end;
  end if;
  select coalesce(display_name, ''), coalesce(role, '') into v_name, v_role from public.sc_profiles where id = v_uid;
  v_rec := case when TG_OP = 'DELETE' then to_jsonb(OLD) else to_jsonb(NEW) end;
  v_action := case TG_OP when 'INSERT' then '등록' when 'UPDATE' then '수정' else '삭제' end;

  v_menu := case TG_TABLE_NAME
    when 'sc_notices' then 'notices'
    when 'sc_officers' then 'officers'
    when 'sc_officer_history' then 'officers'
    when 'sc_minutes' then 'minutes'
    when 'sc_rules' then 'rules'
    when 'sc_events' then 'calendar'
    when 'sc_docs' then 'docs'
    when 'sc_programs' then 'programs'
    when 'sc_finance' then 'finance'
    when 'sc_sponsors' then 'sponsorship'
    when 'sc_sponsor_payments' then 'sponsorship'
    when 'sc_sponsor_letters' then 'sponsorship'
    when 'sc_elections' then 'elections'
    when 'sc_election_candidates' then 'elections'
    when 'sc_election_results' then 'elections'
    when 'sc_role_permissions' then 'members'
    when 'sc_profiles' then 'members'
    else TG_TABLE_NAME end;

  if TG_TABLE_NAME = 'sc_profiles' then
    if TG_OP = 'INSERT' then return NEW; end if;
    if TG_OP = 'UPDATE' and OLD.role = NEW.role then return NEW; end if;
    v_action := '권한변경';
    v_ref := coalesce(v_rec->>'id', '');
    v_title := coalesce(v_rec->>'display_name', '') || ' → ' || coalesce(v_rec->>'role', '');
  elsif TG_TABLE_NAME = 'sc_role_permissions' then
    v_ref := coalesce(v_rec->>'role', '') || ':' || coalesce(v_rec->>'menu', '');
    v_title := '역할 권한 · ' || coalesce(v_rec->>'role', '') || ' / ' || coalesce(v_rec->>'menu', '');
  else
    v_ref := coalesce(v_rec->>'id', '');
    v_title := coalesce(
      nullif(v_rec->>'title', ''), nullif(v_rec->>'name', ''), nullif(v_rec->>'item', ''),
      nullif(v_rec->>'position', ''), nullif(v_rec->>'candidate_name', ''), nullif(v_rec->>'file_name', ''), '');
  end if;

  insert into public.sc_audit_log (actor_id, actor_name, actor_role, action, menu, ref_id, summary)
  values (v_uid, v_name, v_role, v_action, v_menu, v_ref, left(coalesce(v_title, ''), 200));
  return case when TG_OP = 'DELETE' then OLD else NEW end;
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'sc_notices','sc_officers','sc_officer_history','sc_minutes','sc_rules','sc_events',
    'sc_docs','sc_programs','sc_finance','sc_sponsors','sc_sponsor_payments','sc_sponsor_letters',
    'sc_elections','sc_election_candidates','sc_election_results','sc_role_permissions','sc_profiles'
  ] loop
    execute format('drop trigger if exists %I_audit on public.%I', t, t);
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.sc_audit_row()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 18. RLS 활성화 · 권한
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'sc_profiles','sc_role_permissions','sc_notices','sc_officers','sc_officer_history',
    'sc_minutes','sc_rules','sc_events','sc_docs','sc_programs','sc_finance',
    'sc_sponsors','sc_sponsor_payments','sc_sponsor_letters','sc_elections',
    'sc_election_candidates','sc_election_results','sc_attachments','sc_audit_log'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
revoke all on public.sc_audit_log from authenticated;
grant select on public.sc_audit_log to authenticated;

-- sc_profiles -----------------------------------------------------------------
drop policy if exists sc_profiles_select on public.sc_profiles;
create policy sc_profiles_select on public.sc_profiles for select to authenticated
  using (id = auth.uid() or public.sc_has_perm('members','view'));
drop policy if exists sc_profiles_update on public.sc_profiles;
create policy sc_profiles_update on public.sc_profiles for update to authenticated
  using (id = auth.uid() or public.sc_has_perm('members','update'))
  with check (id = auth.uid() or public.sc_has_perm('members','update'));
drop policy if exists sc_profiles_delete on public.sc_profiles;
create policy sc_profiles_delete on public.sc_profiles for delete to authenticated
  using (public.sc_has_perm('members','delete'));

-- sc_role_permissions ---------------------------------------------------------
drop policy if exists sc_role_permissions_select on public.sc_role_permissions;
create policy sc_role_permissions_select on public.sc_role_permissions for select to authenticated using (true);
drop policy if exists sc_role_permissions_write on public.sc_role_permissions;
create policy sc_role_permissions_write on public.sc_role_permissions for all to authenticated
  using (public.sc_role() = 'admin') with check (public.sc_role() = 'admin');

-- sc_audit_log ----------------------------------------------------------------
drop policy if exists sc_audit_log_select on public.sc_audit_log;
create policy sc_audit_log_select on public.sc_audit_log for select to authenticated
  using (public.sc_role() = 'admin');

-- 메뉴별 표 정책 (메뉴 하나당 열람/등록/수정/삭제) ----------------------------
do $$
declare t text; m text;
begin
  foreach t in array array[
    'sc_officers','sc_officer_history','sc_programs','sc_finance',
    'sc_sponsors','sc_sponsor_payments','sc_sponsor_letters',
    'sc_elections','sc_election_candidates','sc_election_results'
  ] loop
    m := case t
      when 'sc_officers' then 'officers'
      when 'sc_officer_history' then 'officers'
      when 'sc_programs' then 'programs'
      when 'sc_finance' then 'finance'
      when 'sc_sponsors' then 'sponsorship'
      when 'sc_sponsor_payments' then 'sponsorship'
      when 'sc_sponsor_letters' then 'sponsorship'
      when 'sc_elections' then 'elections'
      when 'sc_election_candidates' then 'elections'
      when 'sc_election_results' then 'elections'
    end;
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.sc_has_perm(%L, %L))', t || '_select', t, m, 'view');
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.sc_has_perm(%L, %L))', t || '_insert', t, m, 'create');
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.sc_has_perm(%L, %L)) with check (public.sc_has_perm(%L, %L))', t || '_update', t, m, 'update', m, 'update');
    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.sc_has_perm(%L, %L))', t || '_delete', t, m, 'delete');
  end loop;
end $$;

-- sc_events (일정)
drop policy if exists sc_events_select on public.sc_events;
create policy sc_events_select on public.sc_events for select to authenticated using (public.sc_has_perm('calendar','view'));
drop policy if exists sc_events_insert on public.sc_events;
create policy sc_events_insert on public.sc_events for insert to authenticated with check (public.sc_has_perm('calendar','create'));
drop policy if exists sc_events_update on public.sc_events;
create policy sc_events_update on public.sc_events for update to authenticated using (public.sc_has_perm('calendar','update')) with check (public.sc_has_perm('calendar','update'));
drop policy if exists sc_events_delete on public.sc_events;
create policy sc_events_delete on public.sc_events for delete to authenticated using (public.sc_has_perm('calendar','delete'));

-- sc_notices (공지사항 · child 는 공개 공지만)
drop policy if exists sc_notices_select on public.sc_notices;
create policy sc_notices_select on public.sc_notices for select to authenticated
  using (public.sc_has_perm('notices','view') and (public.sc_role() <> 'child' or is_public));
drop policy if exists sc_notices_insert on public.sc_notices;
create policy sc_notices_insert on public.sc_notices for insert to authenticated with check (public.sc_has_perm('notices','create'));
drop policy if exists sc_notices_update on public.sc_notices;
create policy sc_notices_update on public.sc_notices for update to authenticated using (public.sc_has_perm('notices','update')) with check (public.sc_has_perm('notices','update'));
drop policy if exists sc_notices_delete on public.sc_notices;
create policy sc_notices_delete on public.sc_notices for delete to authenticated using (public.sc_has_perm('notices','delete'));

-- sc_minutes (회의록 · child 는 게시용만)
drop policy if exists sc_minutes_select on public.sc_minutes;
create policy sc_minutes_select on public.sc_minutes for select to authenticated
  using (public.sc_has_perm('minutes','view') and (public.sc_role() <> 'child' or doc_type = '게시용'));
drop policy if exists sc_minutes_insert on public.sc_minutes;
create policy sc_minutes_insert on public.sc_minutes for insert to authenticated with check (public.sc_has_perm('minutes','create'));
drop policy if exists sc_minutes_update on public.sc_minutes;
create policy sc_minutes_update on public.sc_minutes for update to authenticated using (public.sc_has_perm('minutes','update')) with check (public.sc_has_perm('minutes','update'));
drop policy if exists sc_minutes_delete on public.sc_minutes;
create policy sc_minutes_delete on public.sc_minutes for delete to authenticated using (public.sc_has_perm('minutes','delete'));

-- sc_rules (회칙=charter · 생활규칙=life · child 는 현행만)
drop policy if exists sc_rules_select on public.sc_rules;
create policy sc_rules_select on public.sc_rules for select to authenticated
  using (public.sc_has_perm(case when type = 'charter' then 'charter' else 'life' end, 'view')
         and (public.sc_role() <> 'child' or status = '현행'));
drop policy if exists sc_rules_insert on public.sc_rules;
create policy sc_rules_insert on public.sc_rules for insert to authenticated
  with check (public.sc_has_perm(case when type = 'charter' then 'charter' else 'life' end, 'create'));
drop policy if exists sc_rules_update on public.sc_rules;
create policy sc_rules_update on public.sc_rules for update to authenticated
  using (public.sc_has_perm(case when type = 'charter' then 'charter' else 'life' end, 'update'))
  with check (public.sc_has_perm(case when type = 'charter' then 'charter' else 'life' end, 'update'));
drop policy if exists sc_rules_delete on public.sc_rules;
create policy sc_rules_delete on public.sc_rules for delete to authenticated
  using (public.sc_has_perm(case when type = 'charter' then 'charter' else 'life' end, 'delete'));

-- sc_docs (자료실 · 6번 통장정리=회계 열람, 8번 컴패션=후원 열람)
drop policy if exists sc_docs_select on public.sc_docs;
create policy sc_docs_select on public.sc_docs for select to authenticated
  using (public.sc_has_perm('docs','view') and public.sc_doc_visible(category));
drop policy if exists sc_docs_insert on public.sc_docs;
create policy sc_docs_insert on public.sc_docs for insert to authenticated
  with check (public.sc_has_perm('docs','create') and public.sc_doc_visible(category));
drop policy if exists sc_docs_update on public.sc_docs;
create policy sc_docs_update on public.sc_docs for update to authenticated
  using (public.sc_has_perm('docs','update') and public.sc_doc_visible(category))
  with check (public.sc_has_perm('docs','update') and public.sc_doc_visible(category));
drop policy if exists sc_docs_delete on public.sc_docs;
create policy sc_docs_delete on public.sc_docs for delete to authenticated
  using (public.sc_has_perm('docs','delete') and public.sc_doc_visible(category));

-- sc_attachments (첨부파일)
drop policy if exists sc_attachments_select on public.sc_attachments;
create policy sc_attachments_select on public.sc_attachments for select to authenticated
  using (public.sc_attach_visible(menu, ref_id));
drop policy if exists sc_attachments_insert on public.sc_attachments;
create policy sc_attachments_insert on public.sc_attachments for insert to authenticated
  with check ((public.sc_has_perm(menu,'create') or public.sc_has_perm(menu,'update'))
              and (public.sc_role() <> 'child' or public.sc_attach_visible(menu, ref_id)));
drop policy if exists sc_attachments_update on public.sc_attachments;
create policy sc_attachments_update on public.sc_attachments for update to authenticated
  using (public.sc_has_perm(menu,'update')) with check (public.sc_has_perm(menu,'update'));
drop policy if exists sc_attachments_delete on public.sc_attachments;
create policy sc_attachments_delete on public.sc_attachments for delete to authenticated
  using (public.sc_has_perm(menu,'delete') or public.sc_has_perm(menu,'update'));

-- ---------------------------------------------------------------------------
-- 19. Storage 버킷 sc-files (비공개 · 서명 URL로 열람)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('sc-files', 'sc-files', false, 26214400)
on conflict (id) do nothing;

drop policy if exists sc_files_read on storage.objects;
create policy sc_files_read on storage.objects for select to authenticated
  using (bucket_id = 'sc-files' and public.sc_file_ok(name, 'view'));
drop policy if exists sc_files_insert on storage.objects;
create policy sc_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'sc-files' and (public.sc_file_ok(name, 'create') or public.sc_file_ok(name, 'update')));
drop policy if exists sc_files_update on storage.objects;
create policy sc_files_update on storage.objects for update to authenticated
  using (bucket_id = 'sc-files' and public.sc_file_ok(name, 'update'))
  with check (bucket_id = 'sc-files' and public.sc_file_ok(name, 'update'));
drop policy if exists sc_files_delete on storage.objects;
create policy sc_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'sc-files' and (public.sc_file_ok(name, 'delete') or public.sc_file_ok(name, 'update')));

-- ---------------------------------------------------------------------------
-- 20. 초기 데이터 (권한 기본값 · 임원 4슬롯)
--     ※ 샘플 콘텐츠 데이터는 넣지 않는다(운영 DB 깨끗한 상태 유지).
-- ---------------------------------------------------------------------------
insert into public.sc_role_permissions (role, menu, can_view, can_create, can_update, can_delete) values
-- 담당 선생님(admin): 전체 (함수에서도 항상 허용)
('admin','home',true,true,true,true),
('admin','notices',true,true,true,true),
('admin','officers',true,true,true,true),
('admin','minutes',true,true,true,true),
('admin','charter',true,true,true,true),
('admin','life',true,true,true,true),
('admin','calendar',true,true,true,true),
('admin','docs',true,true,true,true),
('admin','programs',true,true,true,true),
('admin','finance',true,true,true,true),
('admin','sponsorship',true,true,true,true),
('admin','elections',true,true,true,true),
('admin','members',true,true,true,true),
-- 자치회장: 공지·임원단·회의록·일정 및 자치회 운영 자료 관리
('president','home',true,false,false,false),
('president','notices',true,true,true,true),
('president','officers',true,true,true,true),
('president','minutes',true,true,true,true),
('president','charter',true,true,true,true),
('president','life',true,true,true,true),
('president','calendar',true,true,true,true),
('president','docs',true,true,true,true),
('president','programs',true,true,true,true),
('president','finance',false,false,false,false),
('president','sponsorship',false,false,false,false),
('president','elections',true,true,true,true),
('president','members',false,false,false,false),
-- 부회장: 허용된 운영 자료 열람 및 관리
('vice_president','home',true,false,false,false),
('vice_president','notices',true,true,true,false),
('vice_president','officers',true,true,true,false),
('vice_president','minutes',true,true,true,false),
('vice_president','charter',true,false,false,false),
('vice_president','life',true,false,false,false),
('vice_president','calendar',true,true,true,false),
('vice_president','docs',true,true,true,false),
('vice_president','programs',true,true,true,false),
('vice_president','finance',false,false,false,false),
('vice_president','sponsorship',false,false,false,false),
('vice_president','elections',true,false,false,false),
('vice_president','members',false,false,false,false),
-- 서기: 회의록 작성·관리, 회의 관련 자료 관리
('secretary','home',true,false,false,false),
('secretary','notices',true,false,false,false),
('secretary','officers',true,false,false,false),
('secretary','minutes',true,true,true,true),
('secretary','charter',true,false,false,false),
('secretary','life',true,false,false,false),
('secretary','calendar',true,false,false,false),
('secretary','docs',true,true,true,true),
('secretary','programs',true,false,false,false),
('secretary','finance',false,false,false,false),
('secretary','sponsorship',false,false,false,false),
('secretary','elections',false,false,false,false),
('secretary','members',false,false,false,false),
-- 회계: 회계 자료·수입/지출·후원사업 관련 자료 관리
('treasurer','home',true,false,false,false),
('treasurer','notices',true,false,false,false),
('treasurer','officers',false,false,false,false),
('treasurer','minutes',true,false,false,false),
('treasurer','charter',true,false,false,false),
('treasurer','life',true,false,false,false),
('treasurer','calendar',true,false,false,false),
('treasurer','docs',true,true,true,true),
('treasurer','programs',true,false,false,false),
('treasurer','finance',true,true,true,true),
('treasurer','sponsorship',true,true,true,true),
('treasurer','elections',false,false,false,false),
('treasurer','members',false,false,false,false),
-- 일반 아동: 공개 공지·일정·게시용 회의록·현행 회칙/생활규칙 열람만
('child','home',true,false,false,false),
('child','notices',true,false,false,false),
('child','officers',false,false,false,false),
('child','minutes',true,false,false,false),
('child','charter',true,false,false,false),
('child','life',true,false,false,false),
('child','calendar',true,false,false,false),
('child','docs',false,false,false,false),
('child','programs',false,false,false,false),
('child','finance',false,false,false,false),
('child','sponsorship',false,false,false,false),
('child','elections',false,false,false,false),
('child','members',false,false,false,false);

-- 임원 4개 직책 슬롯 (2027~2028 · 공석)
insert into public.sc_officers (position, name, role_desc, status, sort_order, term_start, term_end) values
('회장',  '', '자치회 전체 운영 총괄 · 회의 진행', '공석', 1, date '2027-01-01', date '2028-12-31'),
('부회장','', '회장 업무 보조 · 행사 운영 지원',   '공석', 2, date '2027-01-01', date '2028-12-31'),
('서기',  '', '회의록 작성 · 회의 자료 정리',       '공석', 3, date '2027-01-01', date '2028-12-31'),
('회계',  '', '수입·지출 관리 · 후원금 관리',       '공석', 4, date '2027-01-01', date '2028-12-31');

notify pgrst, 'reload schema';
