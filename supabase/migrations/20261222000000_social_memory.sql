-- Review and test this migration in a separate project before applying it.
create schema if not exists rewind_private;
revoke all on schema rewind_private from public, anon, authenticated;

create table public.memory_circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  owner_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.circle_members (
  circle_id uuid not null references public.memory_circles(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);

create table public.circle_invitations (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.memory_circles(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 254 and email = lower(btrim(email))),
  invited_by uuid not null references auth.users(id),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.circle_events (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.memory_circles(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  title text not null check (char_length(btrim(title)) between 1 and 150),
  event_date date not null,
  place text not null default '' check (char_length(place) <= 200),
  created_at timestamptz not null default now(),
  unique (id, circle_id)
);

create table public.event_contributions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  circle_id uuid not null,
  author_id uuid not null references auth.users(id),
  story text not null check (char_length(btrim(story)) between 1 and 10000),
  ai_consent boolean not null default false,
  media_path text,
  media_name text check (char_length(media_name) <= 255),
  created_at timestamptz not null default now(),
  foreign key (event_id, circle_id) references public.circle_events(id, circle_id) on delete cascade,
  check ((media_path is null) = (media_name is null)),
  check (media_path is null or media_path like circle_id::text || '/' || author_id::text || '/%')
);

create index circle_members_user_idx on public.circle_members(user_id);
create index circle_invitations_email_idx on public.circle_invitations(email);
create index circle_events_timeline_idx on public.circle_events(circle_id, event_date desc);
create index event_contributions_event_idx on public.event_contributions(event_id);

create table rewind_private.ai_requests (
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index ai_requests_user_time_idx on rewind_private.ai_requests(user_id, created_at);

create table rewind_private.invitation_requests (
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index invitation_requests_user_time_idx on rewind_private.invitation_requests(user_id, created_at);

create function public.reserve_circle_invitation()
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  if (select count(*) from rewind_private.invitation_requests where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 20 then
    return false;
  end if;
  insert into rewind_private.invitation_requests(user_id) values (auth.uid());
  return true;
end;
$$;
revoke all on function public.reserve_circle_invitation() from public;
grant execute on function public.reserve_circle_invitation() to authenticated;

create function public.reserve_reconstruction()
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  if (select count(*) from rewind_private.ai_requests where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    return false;
  end if;
  insert into rewind_private.ai_requests(user_id) values (auth.uid());
  return true;
end;
$$;
revoke all on function public.reserve_reconstruction() from public;
grant execute on function public.reserve_reconstruction() to authenticated;

create function rewind_private.is_member(target uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.circle_members where circle_id = target and user_id = auth.uid()) $$;

create function rewind_private.is_owner(target uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.memory_circles where id = target and owner_id = auth.uid()) $$;

create function rewind_private.verified_email()
returns text language sql stable security definer set search_path = ''
as $$ select lower(email) from auth.users where id = auth.uid() and email_confirmed_at is not null $$;

grant usage on schema rewind_private to authenticated;
revoke all on function rewind_private.is_member(uuid), rewind_private.is_owner(uuid), rewind_private.verified_email() from public;
grant execute on function rewind_private.is_member(uuid), rewind_private.is_owner(uuid), rewind_private.verified_email() to authenticated;

create function public.create_memory_circle(circle_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  insert into public.memory_circles(name, owner_id) values (btrim(circle_name), auth.uid()) returning id into new_id;
  insert into public.circle_members(circle_id, user_id) values (new_id, auth.uid());
  return new_id;
end;
$$;
revoke all on function public.create_memory_circle(text) from public;
grant execute on function public.create_memory_circle(text) to authenticated;

create function public.accept_circle_invitation(invitation_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare invite public.circle_invitations;
begin
  if auth.uid() is null or rewind_private.verified_email() is null then raise exception 'Verified email required'; end if;
  select * into invite from public.circle_invitations
  where id = invitation_id and email = rewind_private.verified_email()
    and accepted_at is null and expires_at > now() for update;
  if not found then raise exception 'Invitation unavailable or expired'; end if;
  insert into public.circle_members(circle_id, user_id) values (invite.circle_id, auth.uid()) on conflict do nothing;
  update public.circle_invitations set accepted_at = now() where id = invitation_id;
  return invite.circle_id;
end;
$$;
revoke all on function public.accept_circle_invitation(uuid) from public;
grant execute on function public.accept_circle_invitation(uuid) to authenticated;

create function public.pending_circle_invitations()
returns table(id uuid, circle_id uuid, circle_name text, expires_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select i.id, i.circle_id, c.name, i.expires_at
  from public.circle_invitations i join public.memory_circles c on c.id = i.circle_id
  where i.email = rewind_private.verified_email() and i.accepted_at is null and i.expires_at > now()
  order by i.created_at desc
$$;
revoke all on function public.pending_circle_invitations() from public;
grant execute on function public.pending_circle_invitations() to authenticated;

create function public.circle_member_directory(target uuid)
returns table(user_id uuid, email text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not rewind_private.is_owner(target) then raise exception 'Only the circle owner can view member emails'; end if;
  return query select m.user_id, u.email::text from public.circle_members m
  join auth.users u on u.id = m.user_id where m.circle_id = target order by m.joined_at;
end;
$$;
revoke all on function public.circle_member_directory(uuid) from public;
grant execute on function public.circle_member_directory(uuid) to authenticated;

create function rewind_private.revoke_departing_member_ai_consent()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.event_contributions set ai_consent = false
  where circle_id = old.circle_id and author_id = old.user_id;
  return old;
end;
$$;
revoke all on function rewind_private.revoke_departing_member_ai_consent() from public;
create trigger revoke_departing_member_ai_consent
before delete on public.circle_members
for each row execute function rewind_private.revoke_departing_member_ai_consent();

alter table public.memory_circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.circle_invitations enable row level security;
alter table public.circle_events enable row level security;
alter table public.event_contributions enable row level security;

create policy "Members read circles" on public.memory_circles for select to authenticated using (rewind_private.is_member(id));
create policy "Owners rename circles" on public.memory_circles for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Members read membership" on public.circle_members for select to authenticated using (rewind_private.is_member(circle_id));
create policy "Owners remove other members" on public.circle_members for delete to authenticated using (rewind_private.is_owner(circle_id) and user_id <> auth.uid());
create policy "Owners and invitees read invitations" on public.circle_invitations for select to authenticated using (rewind_private.is_owner(circle_id) or email = rewind_private.verified_email());
create policy "Owners create invitations" on public.circle_invitations for insert to authenticated with check (rewind_private.is_owner(circle_id) and invited_by = auth.uid() and accepted_at is null and expires_at <= now() + interval '7 days');
create policy "Owners revoke invitations" on public.circle_invitations for delete to authenticated using (rewind_private.is_owner(circle_id));
create policy "Members read events" on public.circle_events for select to authenticated using (rewind_private.is_member(circle_id));
create policy "Members create events" on public.circle_events for insert to authenticated with check (rewind_private.is_member(circle_id) and created_by = auth.uid());
create policy "Authors edit events" on public.circle_events for update to authenticated using (rewind_private.is_member(circle_id) and created_by = auth.uid()) with check (rewind_private.is_member(circle_id) and created_by = auth.uid());
create policy "Members read contributions" on public.event_contributions for select to authenticated using (rewind_private.is_member(circle_id));
create policy "Members create contributions" on public.event_contributions for insert to authenticated with check (rewind_private.is_member(circle_id) and author_id = auth.uid());
create policy "Authors update contributions" on public.event_contributions for update to authenticated using (rewind_private.is_member(circle_id) and author_id = auth.uid()) with check (rewind_private.is_member(circle_id) and author_id = auth.uid());
create policy "Authors delete contributions" on public.event_contributions for delete to authenticated using (rewind_private.is_member(circle_id) and author_id = auth.uid());

grant select, update on public.memory_circles to authenticated;
grant select, delete on public.circle_members to authenticated;
grant select, insert, delete on public.circle_invitations to authenticated;
grant select, insert, update on public.circle_events to authenticated;
grant select, insert, update, delete on public.event_contributions to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('circle-media', 'circle-media', false, 26214400,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','audio/mpeg','audio/mp4','audio/ogg','audio/webm','application/pdf','text/plain']);

create policy "Circle members read media" on storage.objects for select to authenticated
using (bucket_id = 'circle-media' and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and rewind_private.is_member(((storage.foldername(name))[1])::uuid));
create policy "Members upload own media" on storage.objects for insert to authenticated
with check (bucket_id = 'circle-media' and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and (storage.foldername(name))[2] = auth.uid()::text and rewind_private.is_member(((storage.foldername(name))[1])::uuid));
create policy "Members remove own media" on storage.objects for delete to authenticated
using (bucket_id = 'circle-media' and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and (storage.foldername(name))[2] = auth.uid()::text and rewind_private.is_member(((storage.foldername(name))[1])::uuid));
