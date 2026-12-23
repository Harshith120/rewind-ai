-- Deletion is staged so failed storage cleanup can be retried safely.
create table rewind_private.account_deletions (
  user_id uuid primary key,
  requested_at timestamptz not null default now()
);

create function rewind_private.block_deleting_user_writes()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid();
declare recipient uuid;
begin
  if tg_table_schema = 'storage' then
    if new.bucket_id <> 'circle-media' then return new; end if;
  end if;
  if actor is not null then
    perform pg_advisory_xact_lock(hashtextextended(actor::text, 2));
    if exists (select 1 from rewind_private.account_deletions where user_id = actor) then
      raise exception 'Account deletion is in progress';
    end if;
  end if;
  if tg_table_schema = 'public' and tg_table_name = 'circle_invitations' and tg_op = 'INSERT' then
    select id into recipient from auth.users where lower(email) = new.email limit 1;
    if recipient is not null then
      perform pg_advisory_xact_lock(hashtextextended(recipient::text, 2));
      if exists (select 1 from rewind_private.account_deletions where user_id = recipient) then
        raise exception 'Invitation unavailable';
      end if;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function rewind_private.block_deleting_user_writes() from public;

create trigger block_deleting_user_writes before insert or update on public.memory_circles
for each row execute function rewind_private.block_deleting_user_writes();
create trigger block_deleting_user_writes before insert or update on public.circle_members
for each row execute function rewind_private.block_deleting_user_writes();
create trigger block_deleting_user_writes before insert or update on public.circle_invitations
for each row execute function rewind_private.block_deleting_user_writes();
create trigger block_deleting_user_writes before insert or update on public.circle_events
for each row execute function rewind_private.block_deleting_user_writes();
create trigger block_deleting_user_writes before insert or update on public.event_contributions
for each row execute function rewind_private.block_deleting_user_writes();
create trigger block_deleting_user_writes before insert or update on storage.objects
for each row execute function rewind_private.block_deleting_user_writes();

create function public.begin_account_deletion(target uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := target;
begin
  if actor is null or not exists (select 1 from auth.users where id = actor) then raise exception 'Account unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 2));
  if exists (select 1 from public.memory_circles where owner_id = actor) then
    raise exception 'Circle owner must resolve owned circles before account deletion';
  end if;
  if not exists (select 1 from rewind_private.account_deletions where user_id = actor) then
    update public.event_contributions set ai_consent = false where author_id = actor;
    delete from public.circle_invitations
    where email = (select lower(email) from auth.users where id = actor);
    insert into rewind_private.account_deletions(user_id) values (actor);
  end if;
end;
$$;
revoke all on function public.begin_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.begin_account_deletion(uuid) to service_role;

create function public.account_deletion_media(target uuid)
returns table(name text) language sql stable security definer set search_path = ''
as $$
  select o.name from storage.objects o
  where o.bucket_id = 'circle-media'
    and (storage.foldername(o.name))[2] = target::text
  order by o.name limit 100
$$;
revoke all on function public.account_deletion_media(uuid) from public, anon, authenticated;
grant execute on function public.account_deletion_media(uuid) to service_role;

create or replace function rewind_private.revoke_departing_member_ai_consent()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from auth.users where id = old.user_id) then
    update public.event_contributions set ai_consent = false
    where circle_id = old.circle_id and author_id = old.user_id;
  end if;
  delete from public.circle_invitations
  where circle_id = old.circle_id
    and accepted_at is null
    and email = (select lower(email) from auth.users where id = old.user_id);
  return old;
end;
$$;

alter table public.circle_members drop constraint circle_members_user_id_fkey,
  add constraint circle_members_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
alter table public.circle_invitations drop constraint circle_invitations_invited_by_fkey,
  add constraint circle_invitations_invited_by_fkey foreign key (invited_by) references auth.users(id) on delete cascade;
alter table public.circle_events alter column created_by drop not null;
alter table public.circle_events drop constraint circle_events_created_by_fkey,
  add constraint circle_events_created_by_fkey foreign key (created_by) references auth.users(id) on delete set null;
alter table public.event_contributions drop constraint event_contributions_author_id_fkey,
  add constraint event_contributions_author_id_fkey foreign key (author_id) references auth.users(id) on delete cascade;
