-- RecallAI schema. Run this in the Supabase SQL editor for the RecallAI project.
-- The API also applies this file on startup when DATABASE_URL is set.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'Student',
  email text not null,
  preferences jsonb not null default '{}'::jsonb
);

create table if not exists public.courses (
  id text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  description text not null default '',
  subject text not null default 'General',
  progress double precision not null default 0,
  concept_count integer not null default 0
);

create table if not exists public.documents (
  id text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  filename text not null,
  path text not null default '',
  text text not null default '',
  chunks jsonb not null default '[]'::jsonb
);

create table if not exists public.concepts (
  id text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  name text not null,
  chapter text not null default '',
  summary text not null default '',
  prerequisites jsonb not null default '[]'::jsonb
);

create table if not exists public.questions (
  id text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  concept text not null default '',
  payload jsonb not null,
  report text not null default ''
);

create table if not exists public.quizzes (
  id text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  state jsonb not null
);

create table if not exists public.attempts (
  id text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  question_id text not null,
  quiz_id text not null,
  answer text not null default '',
  correct boolean not null default false,
  self_assessment text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.mastery (
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  concept text not null,
  p_mastery double precision not null default 0.35,
  last_review timestamptz,
  stability double precision not null default 72,
  correct integer not null default 0,
  total integer not null default 0,
  primary key (user_id, course_id, concept)
);

create table if not exists public.plans (
  id text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  payload jsonb not null
);

create index if not exists courses_user_id_idx on public.courses (user_id);
create index if not exists documents_user_course_idx on public.documents (user_id, course_id);
create index if not exists documents_course_id_idx on public.documents (course_id);
create index if not exists concepts_user_course_idx on public.concepts (user_id, course_id);
create index if not exists concepts_course_id_idx on public.concepts (course_id);
create index if not exists questions_user_course_idx on public.questions (user_id, course_id);
create index if not exists questions_course_id_idx on public.questions (course_id);
create index if not exists quizzes_user_course_idx on public.quizzes (user_id, course_id);
create index if not exists quizzes_course_id_idx on public.quizzes (course_id);
create index if not exists attempts_user_question_idx on public.attempts (user_id, question_id);
create index if not exists mastery_course_id_idx on public.mastery (course_id);
create index if not exists plans_user_id_idx on public.plans (user_id);
create index if not exists plans_course_id_idx on public.plans (course_id);

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.documents enable row level security;
alter table public.concepts enable row level security;
alter table public.questions enable row level security;
alter table public.quizzes enable row level security;
alter table public.attempts enable row level security;
alter table public.mastery enable row level security;
alter table public.plans enable row level security;

drop policy if exists profiles_owner on public.profiles;
create policy profiles_owner on public.profiles
  for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists courses_owner on public.courses;
create policy courses_owner on public.courses
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists documents_owner on public.documents;
create policy documents_owner on public.documents
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists concepts_owner on public.concepts;
create policy concepts_owner on public.concepts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists questions_owner on public.questions;
create policy questions_owner on public.questions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists quizzes_owner on public.quizzes;
create policy quizzes_owner on public.quizzes
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists attempts_owner on public.attempts;
create policy attempts_owner on public.attempts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists mastery_owner on public.mastery;
create policy mastery_owner on public.mastery
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists plans_owner on public.plans;
create policy plans_owner on public.plans
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email, preferences)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), 'Student'),
    coalesce(new.email, ''),
    '{"feedback":"immediate","theme":"light"}'::jsonb
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into storage.buckets (id, name, public, file_size_limit)
values ('course-files', 'course-files', false, 26214400)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit;

drop policy if exists course_files_owner_select on storage.objects;
create policy course_files_owner_select on storage.objects
  for select to authenticated
  using (bucket_id = 'course-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists course_files_owner_insert on storage.objects;
create policy course_files_owner_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'course-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists course_files_owner_update on storage.objects;
create policy course_files_owner_update on storage.objects
  for update to authenticated
  using (bucket_id = 'course-files' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'course-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists course_files_owner_delete on storage.objects;
create policy course_files_owner_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'course-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
