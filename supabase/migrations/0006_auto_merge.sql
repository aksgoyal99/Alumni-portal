-- 0006: a sign-up that belongs to someone already on an imported (old) list is joined to that
-- record by itself, at the moment of registration (Akshat, 2026-12-26). No admin step.
-- Match rule: same school, old-list row not yet linked to a login, same first name, and the same
-- email or the same last 10 digits of the phone. Exactly one such row must exist, otherwise the
-- sign-up stays a separate record.

create or replace function public.find_import_match(
  p_school uuid, p_email text, p_phone text, p_name text, p_exclude uuid default null)
returns uuid language sql stable security definer set search_path = '' as $$
  with me as (
    select lower(split_part(trim(regexp_replace(coalesce(p_name, ''), '[^A-Za-z ]', '', 'g')), ' ', 1)) as fn,
           regexp_replace(coalesce(p_phone, ''), '\D', '', 'g') as digits
  ), c as (
    select a.id from public.alumni a, me
    where a.school_id = p_school and a.user_id is null and a.status <> 'rejected'
      and (p_exclude is null or a.id <> p_exclude)
      and length(me.fn) > 1
      and lower(split_part(trim(regexp_replace(coalesce(a.full_name, ''), '[^A-Za-z ]', '', 'g')), ' ', 1)) = me.fn
      and ((coalesce(p_email, '') <> '' and lower(a.email) = lower(p_email))
        or (length(me.digits) >= 10
            and right(regexp_replace(coalesce(a.phone, ''), '\D', '', 'g'), 10) = right(me.digits, 10)))
  )
  select case when count(*) = 1 then min(id::text)::uuid end from c;
$$;
revoke execute on function public.find_import_match(uuid, text, text, text, uuid) from public, anon, authenticated;

-- Linking a login may also bring the login's email onto the record.
create or replace function public.alumni_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if coalesce(current_setting('app.linking_login', true), '') <> 'on' then
    new.user_id := old.user_id;
    new.email := old.email;
  end if;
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

-- The admin's "Join with old record" button uses the same match rule.
create or replace function public.approve_registration(p_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  r public.alumni;
  v_match uuid;
begin
  select * into r from public.alumni where id = p_id;
  if r.id is null then raise exception 'Record not found'; end if;
  if not public.is_school_admin(r.school_id) then raise exception 'Not allowed'; end if;

  if r.user_id is not null and r.source = 'registration' then
    v_match := public.find_import_match(r.school_id, r.email, r.phone, r.full_name, r.id);
    if v_match is not null then
      delete from public.alumni where id = r.id;
      perform set_config('app.linking_login', 'on', true);
      update public.alumni a set
        user_id = r.user_id,
        email = coalesce(r.email, a.email),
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
