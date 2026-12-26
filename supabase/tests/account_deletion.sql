-- Run against an isolated Supabase-compatible test database, never production.
begin;
insert into auth.users(id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000011', 'owner-delete@example.test', now()),
  ('00000000-0000-0000-0000-000000000012', 'member-delete@example.test', now());

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
select public.create_memory_circle('Deletion test') as circle_id \gset
select set_config('test.circle_id', :'circle_id', true);
insert into public.private_memories(user_id, source_id, title, story, memory_date)
values ('00000000-0000-0000-0000-000000000011', 'owner-private-test', 'Owner memory', 'Owner-only story', '2020-01-01');
insert into public.circle_invitations(id, circle_id, email, invited_by)
values ('10000000-0000-0000-0000-000000000011', :'circle_id', 'member-delete@example.test', '00000000-0000-0000-0000-000000000011');
set local role service_role;
select set_config('request.jwt.claim.sub', '', true);
do $$
begin
  begin
    perform public.begin_account_deletion('00000000-0000-0000-0000-000000000011');
    raise exception 'Owner deletion was allowed';
  exception when others then
    if sqlerrm <> 'Circle owner must resolve owned circles before account deletion' then raise; end if;
  end;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000012', true);
select public.accept_circle_invitation('10000000-0000-0000-0000-000000000011');
insert into public.circle_events(id, circle_id, created_by, title, event_date)
values ('20000000-0000-0000-0000-000000000011', :'circle_id', '00000000-0000-0000-0000-000000000012', 'Shared event', '2020-01-01');
insert into public.event_contributions(event_id, circle_id, author_id, story, ai_consent)
values ('20000000-0000-0000-0000-000000000011', :'circle_id', '00000000-0000-0000-0000-000000000012', 'My story', true);
insert into storage.objects(bucket_id, name) values ('circle-media', :'circle_id' || '/00000000-0000-0000-0000-000000000012/test');
insert into public.private_memories(user_id, source_id, title, story, memory_date)
values ('00000000-0000-0000-0000-000000000012', 'memory-delete-test', 'Private memory', 'Private story', '2020-01-02');
do $$
begin
  if (select count(*) from public.private_memories) <> 1 then
    raise exception 'Private memories were visible across accounts';
  end if;
end $$;
insert into storage.objects(bucket_id, name)
values ('private-memories', '00000000-0000-0000-0000-000000000012/memory-delete-test/test');
do $$
begin
  begin
    perform public.begin_account_deletion('00000000-0000-0000-0000-000000000012');
    raise exception 'Authenticated user accessed the deletion function';
  exception when insufficient_privilege then null;
  end;
end $$;
set local role service_role;
select set_config('request.jwt.claim.sub', '', true);
select public.begin_account_deletion('00000000-0000-0000-0000-000000000012');
select public.begin_account_deletion('00000000-0000-0000-0000-000000000012');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000012', true);
do $$
begin
  begin
    perform public.create_memory_circle('Should not be created');
    raise exception 'Deleting account could create a circle';
  exception when others then
    if sqlerrm <> 'Account deletion is in progress' then raise; end if;
  end;
  begin
    insert into public.private_memories(user_id, source_id, title, story, memory_date)
    values ('00000000-0000-0000-0000-000000000012', 'late-memory', 'Late memory', 'Must be blocked', '2020-01-03');
    raise exception 'Deleting account could create a private memory';
  exception when others then
    if sqlerrm <> 'Account deletion is in progress' then raise; end if;
  end;
  begin
    perform public.account_deletion_media('00000000-0000-0000-0000-000000000012');
    raise exception 'Authenticated user accessed the deletion media directory';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000011', true);
do $$
begin
  if exists (select 1 from public.event_contributions where ai_consent) then
    raise exception 'Deletion did not revoke AI consent';
  end if;
  begin
    insert into public.circle_invitations(circle_id, email, invited_by)
    values (current_setting('test.circle_id')::uuid, 'member-delete@example.test', '00000000-0000-0000-0000-000000000011');
    raise exception 'Deleting account received a new invitation';
  exception when others then
    if sqlerrm <> 'Invitation unavailable' then raise; end if;
  end;
end $$;

set local role service_role;
do $$
begin
  if (select count(*) from public.account_deletion_media('00000000-0000-0000-0000-000000000012')) <> 2 then
    raise exception 'Deletion media listing is incorrect';
  end if;
end $$;

reset role;
select set_config('request.jwt.claim.sub', '', true);
delete from auth.users where id = '00000000-0000-0000-0000-000000000012';
do $$
begin
  if exists (select 1 from public.event_contributions)
    or exists (select 1 from public.circle_members where user_id = '00000000-0000-0000-0000-000000000012')
    or exists (select 1 from public.private_memories where user_id = '00000000-0000-0000-0000-000000000012') then
    raise exception 'User data survived account deletion';
  end if;
  if not exists (select 1 from public.circle_events where id = '20000000-0000-0000-0000-000000000011' and created_by is null) then
    raise exception 'Shared event was deleted or retained its creator';
  end if;
end $$;
rollback;
