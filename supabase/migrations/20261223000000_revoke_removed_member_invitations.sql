-- Remove outstanding invitations when an owner removes a member.
create or replace function rewind_private.revoke_departing_member_ai_consent()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.event_contributions set ai_consent = false
  where circle_id = old.circle_id and author_id = old.user_id;

  delete from public.circle_invitations
  where circle_id = old.circle_id
    and accepted_at is null
    and email = (select lower(email) from auth.users where id = old.user_id);

  return old;
end;
$$;
