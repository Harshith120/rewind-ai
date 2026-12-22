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

Your private archive is stored in this browser's IndexedDB. It is not automatically uploaded to a circle. The first launch includes clearly fictional example memories so the interface is useful immediately; delete this site's browser data to reset the local archive.

## Product boundary

The private archive's search uses keyword matching; it does not call an AI model, transcribe media, or automatically recognize people, dates, and locations. Browser storage is not a backup; the JSON export contains text and metadata, not media.

## Shared memory circles

The separate `/social` page supports email-link sign-in, owner-managed circles and emailed invitations, shared events and timelines, and individual text perspectives with optional attachments. Members must actively add content to a circle; local memories are never shared automatically. Circle files are stored in a private Supabase Storage bucket, with time-limited download links.

Each author controls whether their contribution's text may be included in an AI reconstruction. The person requesting a reconstruction selects opted-in perspectives, which are sent to OpenAI; attachments are not sent. Drafts are returned to the browser and are not saved by the app. A removed member's AI consent is revoked. AI output may be inaccurate and should be checked against the source perspectives.

### Setup and release

1. Copy `.env.example` to `.env.local` and fill in the values locally. Never commit secrets. Set `APP_URL` to the exact HTTPS origin (without a path); `http://localhost:3000` is allowed for development. Configure `OPENAI_MODEL` to a model available to your OpenAI account.
2. Configure Supabase email authentication, production SMTP, the site URL, and the exact `APP_URL/auth/callback` redirect. Sign-in links must be opened in the browser that requested them. Configure the separate `SMTP_*` application settings for invitation emails; Supabase Auth's SMTP settings are not automatically available to the app. The SMTP server must support TLS.
3. Review `supabase/migrations/20261222000000_social_memory.sql` and apply it to a **separate staging project first**. It creates tables, functions, policies and a private `circle-media` bucket. Check for naming conflicts and back up the target before any production migration. Do not apply it to production without explicit approval.
4. Configure the same environment variables in Vercel, using a distinct `APP_URL` for each deployment origin. Test email delivery, sign-in, invitations, storage, and AI reconstruction with separate real test accounts in staging.

`supabase/tests/social_memory.sql` exercises database access and consent policies against an isolated Supabase-compatible test database; it must not be run against production. The application has not yet been validated end-to-end against the production project. Before commercial launch, perform an independent security and privacy review, implement account/data deletion and attachment cleanup procedures, configure abuse monitoring and provider quotas, and establish backups and incident handling.

## Stack

- Next.js and React (MIT)
- TypeScript (Apache-2.0)
- Supabase Auth, Postgres and Storage for shared circles; SMTP for invitations; OpenAI for consent-based reconstruction

The interface uses locally hosted Bodoni Moda and Plus Jakarta Sans fonts and makes no third-party font requests.

The app's dependencies use their respective open-source licenses. Review each license and the terms of any future model or media provider before commercial use.
