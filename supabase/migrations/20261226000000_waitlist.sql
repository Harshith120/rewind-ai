-- Waitlist submissions are written only by the server using the service role.
create table public.waitlist_signups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  email text not null unique check (
    char_length(email) between 3 and 254
    and email = lower(btrim(email))
  ),
  created_at timestamptz not null default now()
);

alter table public.waitlist_signups enable row level security;
revoke all on table public.waitlist_signups from public, anon, authenticated;
grant all on table public.waitlist_signups to service_role;
