-- Alumni portal: directory, events, news, broadcasts, jobs, messages, memories,
-- mentoring, businesses, grievances, vouching, referrals, analytics and widgets.

-- ---------------------------------------------------------------- schools
alter table public.schools
  add column website_url text,
  add column logo_url text,
  add column google_review_url text,
  add column facebook_url text,
  add column instagram_url text,
  add column linkedin_url text,
  add column about text;

create policy "admins update their school" on public.schools
  for update to authenticated using (public.is_school_admin(id)) with check (public.is_school_admin(id));

create or replace function public.schools_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_group_admin() then
    new.slug := old.slug;
    new.sort_order := old.sort_order;
  end if;
  return new;
end $$;
create trigger schools_guard before update on public.schools for each row execute function public.schools_guard();

-- ---------------------------------------------------------------- alumni profile additions
alter table public.alumni
  add column gender text,
  add column date_of_birth date,
  add column photo_url text,
  add column bio text,
  add column work_status text,
  add column is_notable boolean not null default false,
  add column open_to_mentor boolean not null default false,
  add column show_in_directory boolean not null default true,
  add column show_email boolean not null default false,
  add column show_phone boolean not null default false,
  add column invited_at timestamptz,
  add column invite_count int not null default 0,
  add column last_seen_at timestamptz,
  add column profile_completion int generated always as ((
      (full_name is not null)::int + (photo_url is not null)::int + (phone is not null)::int
    + (email is not null)::int + (passing_year is not null)::int + (current_city is not null)::int
    + (occupation is not null)::int + (ug_college is not null)::int + (ug_course is not null)::int
    + coalesce(company is not null or occupation = 'Studying', false)::int + (skills is not null)::int
    + (linkedin_url is not null)::int + (date_of_birth is not null)::int + (gender is not null)::int
    + (bio is not null)::int
  ) * 100 / 15) stored;

create index alumni_notable_idx on public.alumni(school_id) where is_notable;

-- Only admins may change these; extend the existing guard
create or replace function public.alumni_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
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
    new.is_notable := old.is_notable;
    new.invited_at := old.invited_at;
    new.invite_count := old.invite_count;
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

-- Current user's approved alumni record (school), if any
create or replace function public.my_school()
returns uuid language sql stable security definer set search_path = '' as $$
  select a.school_id from public.alumni a where a.user_id = auth.uid() and a.status = 'approved' limit 1;
$$;

create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.alumni a where a.user_id = auth.uid() and a.status = 'approved')
      or exists (select 1 from public.admins d where d.user_id = auth.uid());
$$;

-- Admin can manage rows tagged with a school; null school = all schools = group admin only
create or replace function public.can_manage(p_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select case when p_school is null then public.is_group_admin() else public.is_school_admin(p_school) end;
$$;

create or replace function public.touch_last_seen()
returns void language sql security definer set search_path = '' as $$
  update public.alumni set last_seen_at = now() where user_id = auth.uid();
$$;

-- ---------------------------------------------------------------- directory
create or replace function public.directory_search(
  p_school uuid default null, p_q text default null, p_year int default null,
  p_city text default null, p_country text default null, p_college text default null,
  p_company text default null, p_work text default null, p_notable boolean default null,
  p_mentors boolean default null, p_limit int default 30, p_offset int default 0)
returns table (
  id uuid, school_id uuid, full_name text, photo_url text, passing_year int, current_city text,
  country text, occupation text, work_status text, ug_college text, ug_course text, pg_college text,
  company text, designation text, industry text, skills text, bio text, linkedin_url text,
  instagram_url text, email text, phone text, is_notable boolean, open_to_mentor boolean,
  has_login boolean, total bigint)
language sql stable security definer set search_path = '' as $$
  with base as (
    select a.* from public.alumni a
    where public.is_member()
      and a.status = 'approved' and a.show_in_directory
      and (p_school is null or a.school_id = p_school)
      and (p_year is null or a.passing_year = p_year)
      and (p_city is null or a.current_city ilike '%' || p_city || '%')
      and (p_country is null or a.country ilike p_country)
      and (p_college is null or a.ug_college ilike '%' || p_college || '%' or a.pg_college ilike '%' || p_college || '%')
      and (p_company is null or a.company ilike '%' || p_company || '%')
      and (p_work is null or a.occupation = p_work or a.work_status = p_work)
      and (p_notable is null or a.is_notable = p_notable)
      and (p_mentors is null or a.open_to_mentor = p_mentors)
      and (p_q is null or concat_ws(' ', a.full_name, a.company, a.designation, a.ug_college, a.pg_college,
            a.ug_course, a.current_city, a.skills, a.industry) ilike '%' || p_q || '%')
  )
  select b.id, b.school_id, b.full_name, b.photo_url, b.passing_year, b.current_city, b.country,
    b.occupation, b.work_status, b.ug_college, b.ug_course, b.pg_college, b.company, b.designation,
    b.industry, b.skills, b.bio, b.linkedin_url, b.instagram_url,
    case when b.show_email or public.is_school_admin(b.school_id) then b.email end,
    case when b.show_phone or public.is_school_admin(b.school_id) then b.phone end,
    b.is_notable, b.open_to_mentor, b.user_id is not null, count(*) over ()
  from base b
  order by b.is_notable desc, b.passing_year desc nulls last, b.full_name
  limit least(p_limit, 100) offset p_offset;
$$;

-- Facet values for directory filters
create or replace function public.directory_facets(p_school uuid default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when not public.is_member() then '{}'::jsonb else jsonb_build_object(
    'years', (select jsonb_agg(distinct passing_year order by passing_year desc) from public.alumni
              where status = 'approved' and passing_year is not null and (p_school is null or school_id = p_school)),
    'countries', (select jsonb_agg(distinct country order by country) from public.alumni
              where status = 'approved' and country is not null and (p_school is null or school_id = p_school)),
    'total', (select count(*) from public.alumni where status = 'approved' and (p_school is null or school_id = p_school)),
    'studying', (select count(*) from public.alumni where status = 'approved' and occupation = 'Studying' and (p_school is null or school_id = p_school)),
    'working', (select count(*) from public.alumni where status = 'approved' and occupation in ('Working', 'Own business') and (p_school is null or school_id = p_school)),
    'abroad', (select count(*) from public.alumni where status = 'approved' and country is not null and country <> 'India' and (p_school is null or school_id = p_school))
  ) end;
$$;

-- ---------------------------------------------------------------- analytics (admins)
create or replace function public.school_analytics(p_school uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not (case when p_school is null then public.is_group_admin() else public.is_school_admin(p_school) end) then
    raise exception 'Not allowed';
  end if;
  with a as (select * from public.alumni where status = 'approved' and (p_school is null or school_id = p_school))
  select jsonb_build_object(
    'total', (select count(*) from a),
    'with_login', (select count(*) from a where user_id is not null),
    'pending', (select count(*) from public.alumni where status = 'pending' and (p_school is null or school_id = p_school)),
    'studying', (select count(*) from a where occupation = 'Studying'),
    'working', (select count(*) from a where occupation in ('Working', 'Own business')),
    'founders', (select count(*) from a where designation ilike any (array['%founder%', '%owner%', '%proprietor%', '%entrepreneur%']) or work_status = 'Entrepreneurship'),
    'abroad', (select count(*) from a where country is not null and country <> 'India'),
    'avg_completion', (select round(avg(profile_completion)) from a),
    'by_year', (select jsonb_agg(jsonb_build_object('k', passing_year, 'n', n) order by passing_year) from (select passing_year, count(*) n from a where passing_year is not null group by 1) x),
    'by_country', (select jsonb_agg(jsonb_build_object('k', country, 'n', n) order by n desc) from (select country, count(*) n from a where country is not null group by 1 order by 2 desc limit 10) x),
    'by_city', (select jsonb_agg(jsonb_build_object('k', current_city, 'n', n) order by n desc) from (select current_city, count(*) n from a where current_city is not null group by 1 order by 2 desc limit 10) x),
    'by_college', (select jsonb_agg(jsonb_build_object('k', ug_college, 'n', n) order by n desc) from (select ug_college, count(*) n from a where ug_college is not null group by 1 order by 2 desc limit 10) x),
    'by_course', (select jsonb_agg(jsonb_build_object('k', ug_course, 'n', n) order by n desc) from (select ug_course, count(*) n from a where ug_course is not null group by 1 order by 2 desc limit 10) x),
    'by_company', (select jsonb_agg(jsonb_build_object('k', company, 'n', n) order by n desc) from (select company, count(*) n from a where company is not null group by 1 order by 2 desc limit 10) x),
    'by_industry', (select jsonb_agg(jsonb_build_object('k', industry, 'n', n) order by n desc) from (select industry, count(*) n from a where industry is not null group by 1 order by 2 desc limit 10) x),
    'by_function', (select jsonb_agg(jsonb_build_object('k', functional_area, 'n', n) order by n desc) from (select functional_area, count(*) n from a where functional_area is not null group by 1 order by 2 desc limit 10) x)
  ) into r;
  return r;
end $$;

-- Public summary for website widgets (no contact details)
create or replace function public.public_school_summary(p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with s as (select * from public.schools where slug = p_slug),
       a as (select al.* from public.alumni al join s on al.school_id = s.id where al.status = 'approved')
  select jsonb_build_object(
    'school', (select jsonb_build_object('name', name, 'slug', slug, 'city', city) from s),
    'total', (select count(*) from a),
    'countries', (select count(distinct country) from a where country is not null),
    'cities', (select count(distinct current_city) from a where current_city is not null),
    'top_colleges', (select jsonb_agg(k) from (select ug_college k from a where ug_college is not null group by 1 order by count(*) desc limit 8) x),
    'top_companies', (select jsonb_agg(k) from (select company k from a where company is not null group by 1 order by count(*) desc limit 8) x),
    'notable', (select jsonb_agg(jsonb_build_object('name', full_name, 'photo_url', photo_url, 'passing_year', passing_year,
                  'designation', designation, 'company', company, 'college', ug_college))
                from (select * from a where is_notable order by passing_year limit 12) x)
  );
$$;

-- ---------------------------------------------------------------- birthdays (admins)
create or replace function public.upcoming_birthdays(p_school uuid default null, p_days int default 30)
returns table (id uuid, school_id uuid, full_name text, passing_year int, date_of_birth date,
               email text, phone text, next_birthday date)
language sql stable security definer set search_path = '' as $$
  select a.id, a.school_id, a.full_name, a.passing_year, a.date_of_birth, a.email, a.phone, nb
  from public.alumni a,
  lateral (select case when make_date(extract(year from current_date)::int, extract(month from a.date_of_birth)::int,
                    least(extract(day from a.date_of_birth)::int, 28 + (extract(month from a.date_of_birth) <> 2)::int * 3)) >= current_date
               then make_date(extract(year from current_date)::int, extract(month from a.date_of_birth)::int,
                    least(extract(day from a.date_of_birth)::int, 28 + (extract(month from a.date_of_birth) <> 2)::int * 3))
               else make_date(extract(year from current_date)::int + 1, extract(month from a.date_of_birth)::int,
                    least(extract(day from a.date_of_birth)::int, 28 + (extract(month from a.date_of_birth) <> 2)::int * 3)) end nb) x
  where a.date_of_birth is not null and a.status = 'approved'
    and public.is_school_admin(a.school_id)
    and (p_school is null or a.school_id = p_school)
    and nb <= current_date + p_days
  order by nb, a.full_name;
$$;

-- ---------------------------------------------------------------- invites (admins)
create or replace function public.mark_invited(p_ids uuid[])
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.alumni set invited_at = now(), invite_count = invite_count + 1
  where id = any(p_ids) and public.is_school_admin(school_id);
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------- events
create table public.events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id) on delete cascade, -- null = all schools
  title text not null,
  event_type text not null default 'Alumni meet',
  mode text not null default 'offline' check (mode in ('online', 'offline', 'hybrid')),
  venue text,
  online_link text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  description text,
  cover_url text,
  registration_open boolean not null default true,
  capacity int,
  recording_url text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index events_school_idx on public.events(school_id, starts_at);

create table public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  alumni_id uuid references public.alumni(id) on delete cascade,
  guests int not null default 0 check (guests between 0 and 10),
  attended boolean not null default false,
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);
create index event_reg_user_idx on public.event_registrations(user_id);
create index event_reg_alumni_idx on public.event_registrations(alumni_id);

alter table public.events enable row level security;
alter table public.event_registrations enable row level security;
create policy "events are public" on public.events for select to anon, authenticated using (true);
create policy "admins manage events" on public.events for all to authenticated
  using (public.can_manage(school_id)) with check (public.can_manage(school_id));
create policy "see own or managed registrations" on public.event_registrations for select to authenticated
  using (user_id = (select auth.uid()) or exists (select 1 from public.events e where e.id = event_id and public.can_manage(e.school_id))
         or exists (select 1 from public.events e where e.id = event_id and e.school_id is null and public.is_school_admin((select school_id from public.alumni where id = alumni_id))));
create policy "members register themselves" on public.event_registrations for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member() and attended = false
    and exists (select 1 from public.events e where e.id = event_id and e.registration_open and (e.school_id is null or e.school_id = public.my_school() or public.is_school_admin(e.school_id))));
create policy "cancel own registration" on public.event_registrations for delete to authenticated
  using (user_id = (select auth.uid()));
create policy "admins mark attendance" on public.event_registrations for update to authenticated
  using (exists (select 1 from public.events e where e.id = event_id and public.can_manage(e.school_id)))
  with check (exists (select 1 from public.events e where e.id = event_id and public.can_manage(e.school_id)));

create or replace function public.event_counts()
returns table (event_id uuid, registered bigint, attended bigint)
language sql stable security definer set search_path = '' as $$
  select event_id, count(*) + coalesce(sum(guests), 0), count(*) filter (where attended)
  from public.event_registrations group by event_id;
$$;

-- ---------------------------------------------------------------- news and stories
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id) on delete cascade,
  category text not null default 'news' check (category in ('news', 'announcement', 'story')),
  title text not null,
  body text not null,
  image_url text,
  published boolean not null default true,
  published_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index posts_school_idx on public.posts(school_id, published_at desc);
alter table public.posts enable row level security;
create policy "published posts are public" on public.posts for select to anon, authenticated
  using (published or public.can_manage(school_id));
create policy "admins manage posts" on public.posts for all to authenticated
  using (public.can_manage(school_id)) with check (public.can_manage(school_id));

-- ---------------------------------------------------------------- email broadcasts
create table public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id) on delete cascade,
  subject text not null,
  body text not null,
  audience jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'approved', 'sending', 'sent', 'failed')),
  recipient_count int,
  sent_count int not null default 0,
  error text,
  created_by uuid references auth.users(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.broadcasts enable row level security;
create policy "admins manage broadcasts" on public.broadcasts for all to authenticated
  using (public.can_manage(school_id)) with check (public.can_manage(school_id) and status in ('draft', 'approved'));

-- Who a broadcast would reach (admins only)
create or replace function public.broadcast_audience(p_school uuid, p_audience jsonb)
returns table (id uuid, full_name text, email text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.full_name, a.email from public.alumni a
  where public.can_manage(p_school)
    and a.status = 'approved' and a.email is not null and a.email like '%@%.%'
    and (p_school is null or a.school_id = p_school)
    and (p_audience->'years' is null or jsonb_array_length(p_audience->'years') = 0 or a.passing_year::text in (select jsonb_array_elements_text(p_audience->'years')))
    and (coalesce(p_audience->>'city', '') = '' or a.current_city ilike '%' || (p_audience->>'city') || '%')
    and (coalesce(p_audience->>'occupation', '') = '' or a.occupation = p_audience->>'occupation')
    and (coalesce(p_audience->>'login', '') = '' or (p_audience->>'login' = 'yes') = (a.user_id is not null))
  order by a.full_name;
$$;

-- ---------------------------------------------------------------- jobs
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id) on delete cascade,
  posted_by uuid references auth.users(id) on delete set null,
  title text not null,
  company text not null,
  job_type text not null default 'Full time',
  work_mode text not null default 'Onsite',
  city text,
  country text default 'India',
  experience text,
  salary text,
  description text,
  requirements text,
  apply_email text,
  apply_url text,
  audience text not null default 'alumni' check (audience in ('alumni', 'students', 'both')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'closed')),
  expires_on date,
  created_at timestamptz not null default now()
);
create index jobs_status_idx on public.jobs(status, created_at desc);
create table public.job_interests (
  job_id uuid not null references public.jobs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (job_id, user_id)
);
create index job_interests_user_idx on public.job_interests(user_id);
alter table public.jobs enable row level security;
alter table public.job_interests enable row level security;
create or replace function public.job_defaults()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.school_id is null and not public.is_group_admin() then
      new.school_id := coalesce(public.my_school(), (select school_id from public.admins where user_id = auth.uid() and school_id is not null limit 1));
    end if;
  elsif not public.can_manage(old.school_id) then
    new.school_id := old.school_id;
    new.posted_by := old.posted_by;
  end if;
  return new;
end $$;
create trigger jobs_defaults before insert or update on public.jobs for each row execute function public.job_defaults();

create policy "members see approved jobs, own and managed" on public.jobs for select to authenticated
  using ((status = 'approved' and public.is_member()) or posted_by = (select auth.uid()) or public.can_manage(school_id));
create policy "members post jobs for review" on public.jobs for insert to authenticated
  with check (posted_by = (select auth.uid()) and public.is_member()
    and (status = 'pending' or public.can_manage(school_id)));
create policy "poster edits own pending job, admins manage" on public.jobs for update to authenticated
  using ((posted_by = (select auth.uid()) and status in ('pending', 'approved')) or public.can_manage(school_id))
  with check ((posted_by = (select auth.uid()) and status in ('pending', 'closed')) or public.can_manage(school_id));
create policy "poster or admin deletes job" on public.jobs for delete to authenticated
  using (posted_by = (select auth.uid()) or public.can_manage(school_id));
create policy "own interests" on public.job_interests for select to authenticated
  using (user_id = (select auth.uid()) or exists (select 1 from public.jobs j where j.id = job_id and (j.posted_by = (select auth.uid()) or public.can_manage(j.school_id))));
create policy "mark interest" on public.job_interests for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member());
create policy "remove interest" on public.job_interests for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- messages
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid references auth.users(id) on delete cascade, -- null = the school's alumni office
  school_id uuid references public.schools(id) on delete cascade,
  sender_name text,
  body text not null check (length(body) between 1 and 4000),
  read_at timestamptz,
  starred boolean not null default false,
  created_at timestamptz not null default now()
);
create index messages_recipient_idx on public.messages(recipient_id, created_at desc);
create index messages_sender_idx on public.messages(sender_id, created_at desc);
create index messages_school_idx on public.messages(school_id, created_at desc) where recipient_id is null;
alter table public.messages enable row level security;
create policy "see own or office messages" on public.messages for select to authenticated
  using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid())
         or (recipient_id is null and public.is_school_admin(school_id)));
create policy "members send" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.is_member() and read_at is null
    and (recipient_id is not null or school_id is not null));
create policy "recipient marks read or starred" on public.messages for update to authenticated
  using (recipient_id = (select auth.uid()) or (recipient_id is null and public.is_school_admin(school_id)))
  with check (recipient_id = (select auth.uid()) or (recipient_id is null and public.is_school_admin(school_id)));
create policy "office deletes" on public.messages for delete to authenticated
  using (recipient_id is null and public.is_school_admin(school_id));

-- Fill sender name server-side so it can't be faked
create or replace function public.message_defaults()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.sender_name := coalesce(
    (select full_name from public.alumni where user_id = new.sender_id limit 1),
    case when exists (select 1 from public.admins where user_id = new.sender_id) then 'School alumni office' end,
    'Member');
  return new;
end $$;
create trigger messages_defaults before insert on public.messages
  for each row execute function public.message_defaults();

create or replace function public.message_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.body := old.body;
  new.sender_id := old.sender_id;
  new.sender_name := old.sender_name;
  new.recipient_id := old.recipient_id;
  new.school_id := old.school_id;
  new.created_at := old.created_at;
  return new;
end $$;
create trigger messages_guard before update on public.messages
  for each row execute function public.message_guard();

-- Name lookup for message threads (members only)
create or replace function public.member_names(p_ids uuid[])
returns table (user_id uuid, full_name text, photo_url text)
language sql stable security definer set search_path = '' as $$
  select a.user_id, a.full_name, a.photo_url from public.alumni a
  where public.is_member() and a.user_id = any(p_ids);
$$;

-- ---------------------------------------------------------------- memories
create table public.albums (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  title text not null,
  year int,
  description text,
  cover_url text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.album_photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.albums(id) on delete cascade,
  url text not null,
  caption text,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index album_photos_album_idx on public.album_photos(album_id);
alter table public.albums enable row level security;
alter table public.album_photos enable row level security;
create policy "members see albums" on public.albums for select to authenticated
  using (school_id = public.my_school() or public.is_school_admin(school_id));
create policy "admins manage albums" on public.albums for all to authenticated
  using (public.is_school_admin(school_id)) with check (public.is_school_admin(school_id));
create policy "members see photos" on public.album_photos for select to authenticated
  using (exists (select 1 from public.albums a where a.id = album_id and (a.school_id = public.my_school() or public.is_school_admin(a.school_id))));
create policy "members add photos" on public.album_photos for insert to authenticated
  with check (uploaded_by = (select auth.uid()) and exists (select 1 from public.albums a where a.id = album_id and (a.school_id = public.my_school() or public.is_school_admin(a.school_id))));
create policy "uploader or admin removes photo" on public.album_photos for delete to authenticated
  using (uploaded_by = (select auth.uid()) or exists (select 1 from public.albums a where a.id = album_id and public.is_school_admin(a.school_id)));

-- ---------------------------------------------------------------- mentoring
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id) on delete cascade,
  asked_by uuid references auth.users(id) on delete set null,
  asker_name text,
  topic text not null default 'Career roadmap',
  title text not null,
  body text,
  created_at timestamptz not null default now()
);
create table public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  answered_by uuid references auth.users(id) on delete set null,
  answerer_name text,
  body text not null,
  created_at timestamptz not null default now()
);
create index answers_question_idx on public.answers(question_id);
create table public.videos (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id) on delete cascade,
  title text not null,
  topic text,
  video_url text not null,
  speaker text,
  description text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.questions enable row level security;
alter table public.answers enable row level security;
alter table public.videos enable row level security;
create policy "members read questions" on public.questions for select to authenticated using (public.is_member());
create policy "members ask" on public.questions for insert to authenticated
  with check (asked_by = (select auth.uid()) and public.is_member());
create policy "asker or admin deletes question" on public.questions for delete to authenticated
  using (asked_by = (select auth.uid()) or public.can_manage(school_id));
create policy "members read answers" on public.answers for select to authenticated using (public.is_member());
create policy "members answer" on public.answers for insert to authenticated
  with check (answered_by = (select auth.uid()) and public.is_member());
create policy "answerer or admin deletes answer" on public.answers for delete to authenticated
  using (answered_by = (select auth.uid()) or public.is_group_admin());
create policy "videos are public" on public.videos for select to anon, authenticated using (true);
create policy "admins manage videos" on public.videos for all to authenticated
  using (public.can_manage(school_id)) with check (public.can_manage(school_id));

create or replace function public.qa_names()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  v := coalesce((select full_name || coalesce(' (' || passing_year || ')', '') from public.alumni where user_id = auth.uid() limit 1),
                case when exists (select 1 from public.admins where user_id = auth.uid()) then 'School alumni office' end, 'Member');
  if tg_table_name = 'questions' then new.asker_name := v; else new.answerer_name := v; end if;
  return new;
end $$;
create trigger questions_name before insert on public.questions for each row execute function public.qa_names();
create trigger answers_name before insert on public.answers for each row execute function public.qa_names();

-- ---------------------------------------------------------------- business directory
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  school_id uuid references public.schools(id) on delete cascade,
  owner_name text,
  name text not null,
  category text not null,
  description text,
  services text,
  website text,
  phone text,
  email text,
  city text,
  country text default 'India',
  years_experience int,
  is_founder boolean not null default true,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);
alter table public.businesses enable row level security;
create policy "members see approved businesses" on public.businesses for select to authenticated
  using ((status = 'approved' and public.is_member()) or owner_id = (select auth.uid()) or public.can_manage(school_id));
create policy "members list their business" on public.businesses for insert to authenticated
  with check (owner_id = (select auth.uid()) and public.is_member() and status = 'pending');
create policy "owner edits, admin approves" on public.businesses for update to authenticated
  using (owner_id = (select auth.uid()) or public.can_manage(school_id))
  with check ((owner_id = (select auth.uid()) and status = 'pending') or public.can_manage(school_id));
create policy "owner or admin deletes business" on public.businesses for delete to authenticated
  using (owner_id = (select auth.uid()) or public.can_manage(school_id));

create or replace function public.business_defaults()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    select full_name, school_id into new.owner_name, new.school_id from public.alumni where user_id = new.owner_id limit 1;
  elsif not public.can_manage(old.school_id) then
    new.school_id := old.school_id;
    new.owner_id := old.owner_id;
    new.owner_name := old.owner_name;
  end if;
  return new;
end $$;
create trigger businesses_defaults before insert or update on public.businesses for each row execute function public.business_defaults();

-- ---------------------------------------------------------------- grievances
create table public.grievances (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  body text not null,
  priority text not null default 'Normal' check (priority in ('Low', 'Normal', 'High')),
  status text not null default 'Open' check (status in ('Open', 'In progress', 'Resolved')),
  resolution text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.grievances enable row level security;
create policy "own or managed grievances" on public.grievances for select to authenticated
  using (user_id = (select auth.uid()) or public.is_school_admin(school_id));
create policy "members raise grievances" on public.grievances for insert to authenticated
  with check (user_id = (select auth.uid()) and school_id = public.my_school() and status = 'Open' and resolution is null);
create policy "admins handle grievances" on public.grievances for update to authenticated
  using (public.is_school_admin(school_id)) with check (public.is_school_admin(school_id));

-- ---------------------------------------------------------------- vouching for new sign-ups
create table public.vouches (
  alumni_id uuid not null references public.alumni(id) on delete cascade,
  voucher_id uuid not null references auth.users(id) on delete cascade,
  voucher_name text,
  note text,
  created_at timestamptz not null default now(),
  primary key (alumni_id, voucher_id)
);
create index vouches_voucher_idx on public.vouches(voucher_id);
alter table public.vouches enable row level security;
create policy "voucher or admin sees vouches" on public.vouches for select to authenticated
  using (voucher_id = (select auth.uid()) or exists (select 1 from public.alumni a where a.id = alumni_id and public.is_school_admin(a.school_id)));

-- Pending sign-ups from my school, within two years of my batch (names and batch only)
create or replace function public.pending_for_vouching()
returns table (id uuid, full_name text, passing_year int, current_city text, vouched boolean, vouch_count bigint)
language sql stable security definer set search_path = '' as $$
  with me as (select school_id, passing_year from public.alumni where user_id = auth.uid() and status = 'approved' limit 1)
  select a.id, a.full_name, a.passing_year, a.current_city,
    exists (select 1 from public.vouches v where v.alumni_id = a.id and v.voucher_id = auth.uid()),
    (select count(*) from public.vouches v where v.alumni_id = a.id)
  from public.alumni a, me
  where a.status = 'pending' and a.school_id = me.school_id
    and (me.passing_year is null or a.passing_year between me.passing_year - 2 and me.passing_year + 2)
  order by a.created_at desc limit 50;
$$;

create or replace function public.vouch_for(p_alumni uuid, p_note text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare me public.alumni;
begin
  select * into me from public.alumni where user_id = auth.uid() and status = 'approved' limit 1;
  if me.id is null then raise exception 'Only approved alumni can vouch'; end if;
  if not exists (select 1 from public.alumni where id = p_alumni and status = 'pending' and school_id = me.school_id) then
    raise exception 'Not allowed';
  end if;
  insert into public.vouches (alumni_id, voucher_id, voucher_name, note)
  values (p_alumni, auth.uid(), me.full_name || coalesce(' (' || me.passing_year || ')', ''), nullif(trim(p_note), ''))
  on conflict do nothing;
  return 'ok';
end $$;

-- ---------------------------------------------------------------- admission referrals and enquiries
create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  referred_by uuid references auth.users(id) on delete set null,
  referrer_name text,
  student_name text not null,
  parent_name text,
  phone text not null,
  email text,
  class_applying text,
  intake_year int,
  notes text,
  status text not null default 'New' check (status in ('New', 'Contacted', 'Admitted', 'Closed')),
  created_at timestamptz not null default now()
);
create index referrals_school_idx on public.referrals(school_id, created_at desc);
alter table public.referrals enable row level security;
create policy "own or managed referrals" on public.referrals for select to authenticated
  using (referred_by = (select auth.uid()) or public.is_school_admin(school_id));
create policy "anyone can send an enquiry or referral" on public.referrals for insert to anon, authenticated
  with check (status = 'New' and (referred_by is null or referred_by = (select auth.uid()))
    and length(student_name) between 2 and 120 and length(phone) between 6 and 20);
create policy "admins update referrals" on public.referrals for update to authenticated
  using (public.is_school_admin(school_id)) with check (public.is_school_admin(school_id));

create or replace function public.referral_defaults()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.referrer_name := null;
  if new.referred_by is not null then
    new.referrer_name := (select full_name || coalesce(' (' || passing_year || ')', '') from public.alumni where user_id = new.referred_by limit 1);
  end if;
  return new;
end $$;
create trigger referrals_defaults before insert on public.referrals for each row execute function public.referral_defaults();

-- ---------------------------------------------------------------- photo storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

create policy "members upload photos to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "owners replace own photos" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "owners delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------- grants
revoke execute on function public.message_defaults() from public, anon, authenticated;
revoke execute on function public.qa_names() from public, anon, authenticated;
revoke execute on function public.business_defaults() from public, anon, authenticated;
revoke execute on function public.referral_defaults() from public, anon, authenticated;
revoke execute on function public.schools_guard() from public, anon, authenticated;
revoke execute on function public.job_defaults() from public, anon, authenticated;
revoke execute on function public.message_guard() from public, anon, authenticated;
revoke execute on function public.my_school() from public, anon;
revoke execute on function public.is_member() from public, anon;
revoke execute on function public.can_manage(uuid) from public, anon;
revoke execute on function public.touch_last_seen() from public, anon;
revoke execute on function public.directory_search(uuid, text, int, text, text, text, text, text, boolean, boolean, int, int) from public, anon;
revoke execute on function public.directory_facets(uuid) from public, anon;
revoke execute on function public.school_analytics(uuid) from public, anon;
revoke execute on function public.upcoming_birthdays(uuid, int) from public, anon;
revoke execute on function public.mark_invited(uuid[]) from public, anon;
revoke execute on function public.broadcast_audience(uuid, jsonb) from public, anon;
revoke execute on function public.member_names(uuid[]) from public, anon;
revoke execute on function public.pending_for_vouching() from public, anon;
revoke execute on function public.vouch_for(uuid, text) from public, anon;
grant execute on function public.my_school(), public.is_member(), public.can_manage(uuid),
  public.touch_last_seen(), public.directory_search(uuid, text, int, text, text, text, text, text, boolean, boolean, int, int),
  public.directory_facets(uuid), public.school_analytics(uuid), public.upcoming_birthdays(uuid, int),
  public.mark_invited(uuid[]), public.broadcast_audience(uuid, jsonb), public.member_names(uuid[]),
  public.pending_for_vouching(), public.vouch_for(uuid, text) to authenticated;
grant execute on function public.public_school_summary(text), public.event_counts() to anon, authenticated;
