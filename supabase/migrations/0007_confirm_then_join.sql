-- 0007: nothing happens to alumni records until the sign-up's email is confirmed (Akshat turned
-- email confirmation back on, 2026-12-26). The record is created, or the old-list record joined,
-- at the moment of confirmation. With "Confirm email" off, Supabase confirms the user in the same
-- transaction as the sign-up, so behaviour there is unchanged.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_school uuid;
  v_match uuid;
begin
  if coalesce(m->>'school_slug', '') = '' then
    return new; -- admin accounts carry no school
  end if;
  select id into v_school from public.schools where slug = m->>'school_slug';
  if v_school is null then
    raise exception 'Unknown school';
  end if;
  -- a badly typed year should stop the sign-up itself, not the confirmation click later
  perform public.clean(m->>'passing_year')::int, public.clean(m->>'ug_end_year')::int, public.clean(m->>'pg_end_year')::int;

  if new.email_confirmed_at is null then
    return new; -- nothing is created or joined until the email is confirmed
  end if;
  if exists (select 1 from public.alumni a where a.user_id = new.id) then
    return new; -- already has a record
  end if;

  v_match := public.find_import_match(v_school, new.email, m->>'phone', m->>'full_name');
  if v_match is not null then
    -- already on the old list: attach this login to that record and add what they typed
    perform set_config('app.linking_login', 'on', true);
    update public.alumni a set
      user_id = new.id,
      email = new.email,
      full_name = coalesce(public.clean(m->>'full_name'), a.full_name),
      phone = coalesce(public.clean(m->>'phone'), a.phone),
      passing_year = coalesce(public.clean(m->>'passing_year')::int, a.passing_year),
      last_class = coalesce(public.clean(m->>'last_class'), a.last_class),
      stream = coalesce(public.clean(m->>'stream'), a.stream),
      -- the form pre-fills India, so only a different country replaces what the old list says
      country = case when coalesce(public.clean(m->>'country'), 'India') = 'India' then coalesce(a.country, 'India')
                     else public.clean(m->>'country') end,
      current_city = coalesce(public.clean(m->>'current_city'), a.current_city),
      occupation = coalesce(public.clean(m->>'occupation'), a.occupation),
      ug_college = coalesce(public.clean(m->>'ug_college'), a.ug_college),
      ug_course = coalesce(public.clean(m->>'ug_course'), a.ug_course),
      ug_end_year = coalesce(public.clean(m->>'ug_end_year')::int, a.ug_end_year),
      pg_college = coalesce(public.clean(m->>'pg_college'), a.pg_college),
      pg_course = coalesce(public.clean(m->>'pg_course'), a.pg_course),
      pg_end_year = coalesce(public.clean(m->>'pg_end_year')::int, a.pg_end_year),
      company = coalesce(public.clean(m->>'company'), a.company),
      designation = coalesce(public.clean(m->>'designation'), a.designation),
      industry = coalesce(public.clean(m->>'industry'), a.industry),
      skills = coalesce(public.clean(m->>'skills'), a.skills),
      linkedin_url = coalesce(public.clean(m->>'linkedin_url'), a.linkedin_url),
      instagram_url = coalesce(public.clean(m->>'instagram_url'), a.instagram_url)
    where a.id = v_match;
    perform set_config('app.linking_login', '', true);
    return new;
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

create trigger on_auth_user_confirmed
  after update on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.handle_new_user();
