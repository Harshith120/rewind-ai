create table public.private_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_id text not null check (char_length(source_id) between 1 and 200),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  story text not null check (char_length(btrim(story)) between 1 and 10000),
  memory_date date not null,
  people text[] not null default '{}',
  place text not null default '' check (char_length(place) <= 200),
  kind text not null check (char_length(kind) between 1 and 40),
  media_path text,
  media_name text check (char_length(media_name) <= 255),
  media_type text check (char_length(media_type) <= 127),
  created_at timestamptz not null default now(),
  unique (user_id, source_id),
  check ((media_path is null) = (media_name is null)),
  check ((media_path is null) = (media_type is null)),
  check (media_path is null or media_path like user_id::text || '/%')
);

create index private_memories_timeline_idx on public.private_memories(user_id, memory_date desc);

alter table public.private_memories enable row level security;
create policy "Users manage their private memories" on public.private_memories
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
grant select, insert, update, delete on public.private_memories to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'private-memories',
  'private-memories',
  false,
  26214400,
  array[
    'image/*','video/*','audio/*',
    'application/pdf','text/plain','text/markdown'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Users read their private memory files" on storage.objects
  for select to authenticated
  using (bucket_id = 'private-memories' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users upload their private memory files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'private-memories' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users update their private memory files" on storage.objects
  for update to authenticated
  using (bucket_id = 'private-memories' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'private-memories' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users delete their private memory files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'private-memories' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function rewind_private.block_deleting_user_writes()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid();
declare recipient uuid;
begin
  if tg_table_schema = 'storage' then
    if new.bucket_id not in ('circle-media', 'private-memories') then return new; end if;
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

create trigger block_deleting_user_writes before insert or update on public.private_memories
for each row execute function rewind_private.block_deleting_user_writes();

drop function public.account_deletion_media(uuid);
create function public.account_deletion_media(target uuid)
returns table(bucket_id text, name text)
language sql stable security definer set search_path = ''
as $$
  select o.bucket_id, o.name
  from storage.objects o
  where (o.bucket_id = 'circle-media' and (storage.foldername(o.name))[2] = target::text)
     or (o.bucket_id = 'private-memories' and (storage.foldername(o.name))[1] = target::text)
  order by o.bucket_id, o.name
  limit 100
$$;
revoke all on function public.account_deletion_media(uuid) from public, anon, authenticated;
grant execute on function public.account_deletion_media(uuid) to service_role;
