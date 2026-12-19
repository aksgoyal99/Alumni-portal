-- 0005: registrations are approved straight away (Akshat, 2026-12-19). Admins can still reject later.
-- A sign-up whose email is already on an imported list is NOT joined automatically (emails are not
-- verified while "Confirm email" is off); the admin joins the two with approve_registration.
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
    company, designation, industry, skills, linkedin_url, instagram_url, status)
  values (new.id, v_school, trim(m->>'full_name'), new.email, public.clean(m->>'phone'),
    public.clean(m->>'passing_year')::int, public.clean(m->>'last_class'), public.clean(m->>'stream'),
    coalesce(public.clean(m->>'country'), 'India'), public.clean(m->>'current_city'),
    public.clean(m->>'occupation'),
    public.clean(m->>'ug_college'), public.clean(m->>'ug_course'), public.clean(m->>'ug_end_year')::int,
    public.clean(m->>'pg_college'), public.clean(m->>'pg_course'), public.clean(m->>'pg_end_year')::int,
    public.clean(m->>'company'), public.clean(m->>'designation'), public.clean(m->>'industry'),
    public.clean(m->>'skills'), public.clean(m->>'linkedin_url'), public.clean(m->>'instagram_url'), 'approved');
  return new;
end $$;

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
      -- an old-list entry is hidden once the same person (same email) has registered themselves
      and not (a.user_id is null and a.email is not null and exists (
        select 1 from public.alumni b where b.school_id = a.school_id and b.user_id is not null
          and b.status = 'approved' and lower(b.email) = lower(a.email)))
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
