-- Alumni portal: initial schema
-- One portal, four schools. Every alumnus belongs to one school.
-- School admins manage only their own school; the group admin (school_id null) sees all.

-- Schools
create table public.schools (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  city text not null,
  state text not null,
  tagline text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

insert into public.schools (slug, name, city, state, sort_order) values
  ('riverdale-mahasamund', 'Riverdale School, Mahasamund', 'Mahasamund', 'Chhattisgarh', 1),
  ('riverdale-gondia', 'Riverdale School, Gondia', 'Gondia', 'Maharashtra', 2),
  ('dps-sambalpur', 'Delhi Public School, Sambalpur', 'Sambalpur', 'Odisha', 3),
  ('dps-chandwada', 'Delhi Public School, Chandwada', 'Chandwada', 'Maharashtra', 4);

-- Admins: school_id null = group admin (all schools)
create table public.admins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  school_id uuid references public.schools(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique nulls not distinct (user_id, school_id)
);
create index admins_user_idx on public.admins(user_id);
create index admins_school_idx on public.admins(school_id);

-- Alumni
create type public.alumni_status as enum ('pending', 'approved', 'rejected');

create table public.alumni (
  id uuid primary key default gen_random_uuid(),
  -- null for alumni imported from an old list who have not signed in yet
  user_id uuid unique references auth.users(id) on delete set null,
  school_id uuid not null references public.schools(id),
  full_name text not null check (length(trim(full_name)) between 2 and 120),
  email text,
  phone_country_code text default '91',
  phone text,
  passing_year int check (passing_year between 1950 and 2100),
  last_class text,
  stream text,
  country text default 'India',
  current_city text,
  occupation text,
  -- education after school
  ug_college text,
  ug_course text,
  ug_start_year int,
  ug_end_year int,
  pg_college text,
  pg_course text,
  pg_start_year int,
  pg_end_year int,
  -- work
  company text,
  designation text,
  industry text,
  functional_area text,
  skills text,
  -- social
  linkedin_url text,
  instagram_url text,
  twitter_url text,
  -- where the record came from
  source text not null default 'registration' check (source in ('registration', 'import', 'admin')),
  source_ref text,
  status public.alumni_status not null default 'pending',
  review_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source, source_ref)
);
create index alumni_school_status_idx on public.alumni(school_id, status);
create index alumni_school_year_idx on public.alumni(school_id, passing_year);
create index alumni_email_idx on public.alumni(school_id, lower(email));
create index alumni_reviewed_by_idx on public.alumni(reviewed_by);

-- Helper functions (security definer so policies don't recurse)
create or replace function public.is_group_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid() and a.school_id is null);
$$;

create or replace function public.is_school_admin(p_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admins a
    where a.user_id = auth.uid() and (a.school_id is null or a.school_id = p_school)
  );
$$;

-- Row level security
alter table public.schools enable row level security;
alter table public.admins enable row level security;
alter table public.alumni enable row level security;

create policy "schools are public" on public.schools
  for select to anon, authenticated using (true);

create policy "see own admin rows or all if group admin" on public.admins
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_group_admin()));

create policy "alumni see own record or admins see their school" on public.alumni
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_school_admin(school_id));

create policy "alumni update own record or admins update their school" on public.alumni
  for update to authenticated
  using (user_id = (select auth.uid()) or public.is_school_admin(school_id))
  with check (user_id = (select auth.uid()) or public.is_school_admin(school_id));

-- No insert/delete policies: records are created only by the sign-up trigger below.

-- Protect sensitive columns: only admins may change status / review fields / school
create or replace function public.alumni_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  -- only approve_registration may link a login to an existing record
  if coalesce(current_setting('app.linking_login', true), '') <> 'on' then
    new.user_id := old.user_id;
  end if;
  new.email := old.email;
  new.created_at := old.created_at;
  new.source := old.source;
  new.source_ref := old.source_ref;
  if not public.is_school_admin(old.school_id) then
    new.status := old.status;
    new.review_note := old.review_note;
    new.reviewed_by := old.reviewed_by;
    new.reviewed_at := old.reviewed_at;
    new.school_id := old.school_id;
  else
    if new.school_id <> old.school_id and not public.is_group_admin() then
      new.school_id := old.school_id;
    end if;
    if new.status is distinct from old.status then
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    else
      new.reviewed_by := old.reviewed_by;
      new.reviewed_at := old.reviewed_at;
    end if;
  end if;
  return new;
end $$;
create trigger alumni_guard before update on public.alumni
  for each row execute function public.alumni_guard();

create or replace function public.clean(t text)
returns text language sql immutable set search_path = '' as $$
  select nullif(trim(t), '');
$$;

-- Create the alumni record from sign-up details (works even before email confirmation)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_school uuid;
begin
  if coalesce(m->>'school_slug', '') = '' then
    return new; -- admin accounts carry no school
  end if;
  select id into v_school from public.schools where slug = m->>'school_slug';
  if v_school is null then
    raise exception 'Unknown school';
  end if;
  insert into public.alumni (user_id, school_id, full_name, email, phone, passing_year,
    last_class, stream, country, current_city, occupation,
    ug_college, ug_course, ug_end_year, pg_college, pg_course, pg_end_year,
    company, designation, industry, skills, linkedin_url, instagram_url)
  values (new.id, v_school, trim(m->>'full_name'), new.email, public.clean(m->>'phone'),
    public.clean(m->>'passing_year')::int, public.clean(m->>'last_class'), public.clean(m->>'stream'),
    coalesce(public.clean(m->>'country'), 'India'), public.clean(m->>'current_city'),
    public.clean(m->>'occupation'),
    public.clean(m->>'ug_college'), public.clean(m->>'ug_course'), public.clean(m->>'ug_end_year')::int,
    public.clean(m->>'pg_college'), public.clean(m->>'pg_course'), public.clean(m->>'pg_end_year')::int,
    public.clean(m->>'company'), public.clean(m->>'designation'), public.clean(m->>'industry'),
    public.clean(m->>'skills'), public.clean(m->>'linkedin_url'), public.clean(m->>'instagram_url'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Public stats per school (count of approved alumni only, no personal data)
create or replace function public.school_stats()
returns table (school_id uuid, approved_count bigint)
language sql stable security definer set search_path = '' as $$
  select s.id, count(a.id) filter (where a.status = 'approved')
  from public.schools s left join public.alumni a on a.school_id = s.id
  group by s.id;
$$;

-- Group admin: grant admin rights to an existing account by email
create or replace function public.grant_admin(p_email text, p_school_slug text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_school uuid;
begin
  if not public.is_group_admin() then
    raise exception 'Only the group admin can add admins';
  end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'No account with that email yet. Ask them to create an admin account first.';
  end if;
  if coalesce(p_school_slug, '') <> '' then
    select id into v_school from public.schools where slug = p_school_slug;
    if v_school is null then raise exception 'Unknown school'; end if;
  end if;
  insert into public.admins (user_id, school_id) values (v_user, v_school) on conflict do nothing;
  return 'ok';
end $$;

create or replace function public.revoke_admin(p_admin_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_group_admin() then
    raise exception 'Only the group admin can remove admins';
  end if;
  delete from public.admins where id = p_admin_id and user_id <> auth.uid();
  return 'ok';
end $$;

create or replace function public.list_admins()
returns table (id uuid, email text, school_id uuid, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.id, u.email::text, a.school_id, a.created_at
  from public.admins a join auth.users u on u.id = a.user_id
  where public.is_group_admin()
  order by a.created_at;
$$;

-- Approve a registration. If the person was already on an imported list for the same
-- school (same email, not yet linked to a login), link their login to that record,
-- fill it with anything new they entered, and drop the duplicate sign-up.
create or replace function public.approve_registration(p_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  r public.alumni;
  v_match uuid;
  v_n int;
begin
  select * into r from public.alumni where id = p_id;
  if r.id is null then raise exception 'Record not found'; end if;
  if not public.is_school_admin(r.school_id) then raise exception 'Not allowed'; end if;

  if r.user_id is not null and r.source = 'registration' and r.email is not null then
    select count(*), min(a.id::text)::uuid into v_n, v_match
    from public.alumni a
    where a.school_id = r.school_id and a.user_id is null and a.id <> r.id
      and lower(a.email) = lower(r.email);
    if v_n = 1 then
      delete from public.alumni where id = r.id;
      perform set_config('app.linking_login', 'on', true);
      update public.alumni a set
        user_id = r.user_id,
        full_name = r.full_name,
        phone = coalesce(r.phone, a.phone),
        passing_year = coalesce(r.passing_year, a.passing_year),
        last_class = coalesce(r.last_class, a.last_class),
        stream = coalesce(r.stream, a.stream),
        country = coalesce(r.country, a.country),
        current_city = coalesce(r.current_city, a.current_city),
        occupation = coalesce(r.occupation, a.occupation),
        ug_college = coalesce(r.ug_college, a.ug_college),
        ug_course = coalesce(r.ug_course, a.ug_course),
        ug_end_year = coalesce(r.ug_end_year, a.ug_end_year),
        pg_college = coalesce(r.pg_college, a.pg_college),
        pg_course = coalesce(r.pg_course, a.pg_course),
        pg_end_year = coalesce(r.pg_end_year, a.pg_end_year),
        company = coalesce(r.company, a.company),
        designation = coalesce(r.designation, a.designation),
        industry = coalesce(r.industry, a.industry),
        skills = coalesce(r.skills, a.skills),
        linkedin_url = coalesce(r.linkedin_url, a.linkedin_url),
        instagram_url = coalesce(r.instagram_url, a.instagram_url),
        status = 'approved',
        review_note = null
      where a.id = v_match;
      perform set_config('app.linking_login', '', true);
      return v_match;
    end if;
  end if;

  update public.alumni set status = 'approved', review_note = null where id = r.id;
  return r.id;
end $$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.alumni_guard() from public, anon, authenticated;
revoke execute on function public.grant_admin(text, text) from public, anon;
revoke execute on function public.revoke_admin(uuid) from public, anon;
revoke execute on function public.list_admins() from public, anon;
revoke execute on function public.is_group_admin() from public, anon;
revoke execute on function public.is_school_admin(uuid) from public, anon;
grant execute on function public.school_stats() to anon, authenticated;
grant execute on function public.grant_admin(text, text) to authenticated;
grant execute on function public.revoke_admin(uuid) to authenticated;
grant execute on function public.list_admins() to authenticated;
grant execute on function public.is_group_admin() to authenticated;
grant execute on function public.is_school_admin(uuid) to authenticated;
revoke execute on function public.approve_registration(uuid) from public, anon;
grant execute on function public.approve_registration(uuid) to authenticated;
