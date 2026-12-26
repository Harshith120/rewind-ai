# Rewind

A calm, private-first memory archive prototype. Save stories and media, browse a timeline, discover related moments, and search for memories by the details you entered.

## Run locally

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## What works in this prototype

- Add a memory with a story, date, people, and place.
- Attach an image, video, audio recording, or document (up to 25 MB).
- Browse the timeline and filter your archive.
- Ask simple keyword-based questions and see the matching source memories.
- Discover related memories that share people, places, or story details.
- Export memory text and metadata as JSON.
- Explore six interactive particle scenes or turn a sample image or your own photo into particles. Photo previews stay on your device and are not saved to the archive.

The particle scenes are visual concepts, not additional product features. They change automatically until you choose a scene or image; reduced-motion settings disable the animation and automatic changes. Photo previews retain the source image detail as particles settle, but cannot recover detail missing from a low-resolution original.

Your private archive is stored in this browser's IndexedDB. It is not automatically uploaded to a circle. A new archive includes clearly fictional example memories; if you delete them, they will not reappear unless you reset this site's browser data.

## Product boundary

The private archive's search uses keyword matching; it does not call an AI model, transcribe media, or automatically recognize people, dates, and locations. Browser storage is not a backup; the JSON export contains text and metadata, not media.

## Shared memory circles

The separate `/social` page supports email-link sign-in, owner-managed circles and emailed invitations, shared events and timelines, and individual text perspectives with optional attachments. Members must actively add content to a circle; local memories are never shared automatically. Circle files are stored in a private Supabase Storage bucket, with time-limited download links.

Each author controls whether their contribution's text may be included in an AI reconstruction. The person requesting a reconstruction selects opted-in perspectives, which are sent to OpenAI; attachments are not sent. Drafts are returned to the browser and are not saved by the app. When a member is removed, their AI consent and outstanding invitations to that circle are revoked. AI output may be inaccurate and should be checked against the source perspectives.

Signed-in members can request account deletion after signing in again. The app removes their shared attachments and contributions, and preserves events without their creator attribution. Circle owners must contact the administrator to resolve their circles first; ownership transfer and circle deletion are not yet available in the app. While deletion is in progress, shared writes are blocked; a failed deletion can be retried after signing in. A minimal deletion marker containing the account ID remains to block stale sessions from creating data. The separate local archive is not deleted with the account; backups and previously issued download links may persist according to their respective retention and expiration settings.

### Setup and release

1. Copy `.env.example` to `.env.local` and fill in the values locally. Use Supabase's publishable key (`sb_publishable_...`) for `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and secret key (`sb_secret_...`) for `SUPABASE_SECRET_KEY`. The secret key is server-only and bypasses RLS; never commit it or expose it with a `NEXT_PUBLIC_` prefix. Set `APP_URL` to the exact HTTPS origin (without a path); `http://localhost:3000` is allowed for development. Configure `OPENAI_MODEL` to a model available to your OpenAI account.
2. Configure Supabase email authentication, production SMTP, the site URL, and the exact `APP_URL/auth/callback` redirect. Sign-in links must be opened in the browser that requested them. Configure the separate `SMTP_*` application settings for invitation emails; Supabase Auth's SMTP settings are not automatically available to the app. The SMTP server must support TLS.
3. Review the migrations in `supabase/migrations` and apply them in filename order to a **separate staging project first**. They create tables, functions, policies and private `circle-media` and `private-memories` buckets; the waitlist table is private to the server API. Check for naming conflicts and back up the target before any production migration. Do not apply them to production without explicit approval.
4. Configure Vercel's Production environment to use the URL and publishable key for the production Supabase project (`rewind_ai`), plus the server-only `SUPABASE_SECRET_KEY` and exact HTTPS `APP_URL` for the production origin. Configure preview/development environments separately so they cannot write to production accidentally. Next.js embeds the publishable key at build time, so rebuild and redeploy after changing it. Test email delivery, sign-in, invitations, storage, waitlist submission, and AI reconstruction with separate real test accounts in staging; waitlist entries are visible in `public.waitlist_signups` and are not emailed automatically.

Before deploying this key migration, configure the new variable names and their matching keys in the target environment. Next.js embeds the publishable key at build time, so rebuild and redeploy after updating it. Existing deployments and other clients may still use the legacy keys; audit deployed Edge Functions, webhooks, jobs, and integrations before considering their removal. Leave the legacy keys enabled until explicitly approved. The database role named `service_role` is still required by Supabase's new secret keys; it is not a legacy key.

`supabase/tests/social_memory.sql` exercises database access and consent policies against an isolated Supabase-compatible test database; it must not be run against production. Account deletion, storage cleanup and other integrations must be tested with real services in staging before use. Before commercial launch, perform an independent security and privacy review, establish an owner-circle resolution and orphaned attachment cleanup process, configure abuse monitoring and provider quotas, and establish backups and incident handling.

## Stack

- Next.js and React (MIT)
- TypeScript (Apache-2.0)
- Supabase Auth, Postgres and Storage for shared circles; SMTP for invitations; OpenAI for consent-based reconstruction

The interface uses locally hosted Bodoni Moda and Plus Jakarta Sans fonts and makes no third-party font requests.

The app's dependencies use their respective open-source licenses. Review each license and the terms of any future model or media provider before commercial use.
