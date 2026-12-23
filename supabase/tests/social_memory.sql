-- Run against an isolated Supabase-compatible test database, never production.
begin;
insert into auth.users(id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000001', 'owner@example.test', now()),
  ('00000000-0000-0000-0000-000000000002', 'member@example.test', now()),
  ('00000000-0000-0000-0000-000000000003', 'other@example.test', now()),
  ('00000000-0000-0000-0000-000000000004', 'unverified@example.test', null);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select public.create_memory_circle('Test circle') as circle_id \gset
select set_config('test.circle_id', :'circle_id', true);
insert into public.circle_invitations(id, circle_id, email, invited_by)
values ('10000000-0000-0000-0000-000000000001', :'circle_id', 'member@example.test', '00000000-0000-0000-0000-000000000001'),
       ('10000000-0000-0000-0000-000000000002', :'circle_id', 'unverified@example.test', '00000000-0000-0000-0000-000000000001');
insert into public.circle_invitations(id, circle_id, email, invited_by, expires_at)
values ('10000000-0000-0000-0000-000000000003', :'circle_id', 'member@example.test', '00000000-0000-0000-0000-000000000001', now() - interval '1 day');
insert into public.circle_events(id, circle_id, created_by, title, event_date)
values ('20000000-0000-0000-0000-000000000001', :'circle_id', '00000000-0000-0000-0000-000000000001', 'Test event', '2020-01-01');
insert into public.event_contributions(id, event_id, circle_id, author_id, story, ai_consent)
values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', :'circle_id', '00000000-0000-0000-0000-000000000001', 'Private perspective', false);
insert into storage.objects(bucket_id, name) values ('circle-media', :'circle_id' || '/00000000-0000-0000-0000-000000000001/test');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
do $$
begin
  if exists (select 1 from public.memory_circles) or exists (select 1 from public.event_contributions) or exists (select 1 from storage.objects) or exists (select 1 from public.pending_circle_invitations()) then
    raise exception 'Non-member can read private circle data';
  end if;
  begin
    perform public.circle_member_directory(current_setting('test.circle_id')::uuid);
    raise exception 'Non-owner read member directory';
  exception when others then
    if sqlerrm = 'Non-owner read member directory' then raise; end if;
  end;
  begin
    perform public.accept_circle_invitation('10000000-0000-0000-0000-000000000001');
    raise exception 'Wrong recipient accepted invitation';
  exception when others then
    if sqlerrm = 'Wrong recipient accepted invitation' then raise; end if;
  end;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', true);
do $$
begin
  if exists (select 1 from public.circle_invitations) or exists (select 1 from public.pending_circle_invitations()) then raise exception 'Unverified user saw invitation'; end if;
  begin
    perform public.accept_circle_invitation('10000000-0000-0000-0000-000000000002');
    raise exception 'Unverified user accepted invitation';
  exception when others then
    if sqlerrm = 'Unverified user accepted invitation' then raise; end if;
  end;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
do $$
begin
  if (select count(*) from public.pending_circle_invitations()) <> 1 then raise exception 'Verified invitee cannot see invitation'; end if;
  begin
    perform public.accept_circle_invitation('10000000-0000-0000-0000-000000000003');
    raise exception 'Expired invitation was accepted';
  exception when others then
    if sqlerrm = 'Expired invitation was accepted' then raise; end if;
  end;
end $$;
select public.accept_circle_invitation('10000000-0000-0000-0000-000000000001');
do $$
begin
  if (select count(*) from public.circle_events) <> 1 or (select count(*) from storage.objects) <> 1 then
    raise exception 'Member cannot read shared timeline or media';
  end if;
  begin
    perform public.circle_member_directory(current_setting('test.circle_id')::uuid);
    raise exception 'Member read owner directory';
  exception when others then
    if sqlerrm = 'Member read owner directory' then raise; end if;
  end;
  update public.event_contributions set ai_consent = true where id = '30000000-0000-0000-0000-000000000001';
  if found then raise exception 'Member edited another author''s contribution'; end if;
  delete from public.event_contributions where id = '30000000-0000-0000-0000-000000000001';
  if found then raise exception 'Member deleted another author''s contribution'; end if;
  begin
    insert into public.event_contributions(event_id, circle_id, author_id, story)
    select id, circle_id, '00000000-0000-0000-0000-000000000001', 'Forged author' from public.circle_events limit 1;
    raise exception 'Member forged another author';
  exception when insufficient_privilege then null;
  end;
end $$;
insert into public.event_contributions(id, event_id, circle_id, author_id, story, ai_consent)
select '30000000-0000-0000-0000-000000000002', id, circle_id, '00000000-0000-0000-0000-000000000002', 'My perspective', true from public.circle_events limit 1;
insert into public.event_contributions(id, event_id, circle_id, author_id, story)
select '30000000-0000-0000-0000-000000000003', id, circle_id, '00000000-0000-0000-0000-000000000002', 'To delete' from public.circle_events limit 1;
do $$
begin
  delete from public.event_contributions where id = '30000000-0000-0000-0000-000000000003';
  if not found then raise exception 'Author could not delete own contribution'; end if;
end $$;
do $$
begin
  for i in 1..5 loop
    if not public.reserve_reconstruction() then raise exception 'AI rate limit triggered too early'; end if;
  end loop;
  if public.reserve_reconstruction() then raise exception 'AI rate limit was bypassed'; end if;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
do $$
begin
  if (select count(*) from public.circle_member_directory((select id from public.memory_circles limit 1))) <> 2 then
    raise exception 'Owner cannot see member directory';
  end if;
end $$;
insert into public.circle_invitations(id, circle_id, email, invited_by)
values ('10000000-0000-0000-0000-000000000004', :'circle_id', 'member@example.test', '00000000-0000-0000-0000-000000000001');
delete from public.circle_members where circle_id = :'circle_id' and user_id = '00000000-0000-0000-0000-000000000002';
do $$
begin
  if (select ai_consent from public.event_contributions where id = '30000000-0000-0000-0000-000000000002') then
    raise exception 'AI consent was not revoked after member removal';
  end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
do $$
begin
  if exists (select 1 from public.event_contributions) or exists (select 1 from storage.objects) then
    raise exception 'Removed member retained access';
  end if;
  if exists (select 1 from public.pending_circle_invitations()) then
    raise exception 'Removed member retained a pending invitation';
  end if;
  begin
    perform public.accept_circle_invitation('10000000-0000-0000-0000-000000000004');
    raise exception 'Removed member reused an old invitation';
  exception when others then
    if sqlerrm = 'Removed member reused an old invitation' then raise; end if;
  end;
end $$;
rollback;
