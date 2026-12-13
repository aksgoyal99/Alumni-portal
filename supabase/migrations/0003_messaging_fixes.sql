-- 0003: small additions found while building the screens

-- Look up the login behind a directory entry so members can start a chat.
create or replace function public.alumni_user(p_alumni uuid)
returns table (user_id uuid, full_name text, photo_url text)
language sql stable security definer set search_path = '' as $$
  select a.user_id, a.full_name, a.photo_url from public.alumni a
  where public.is_member() and a.id = p_alumni and a.status = 'approved'
    and a.show_in_directory and a.user_id is not null;
$$;
revoke execute on function public.alumni_user(uuid) from public, anon;
grant execute on function public.alumni_user(uuid) to authenticated;

-- Every admin of a school sees the whole office conversation, including replies other admins sent.
drop policy if exists "see own or office messages" on public.messages;
create policy "see own or office messages" on public.messages for select to authenticated
  using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid())
         or (school_id is not null and public.is_school_admin(school_id)));
