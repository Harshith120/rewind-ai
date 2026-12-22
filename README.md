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

The particle scenes are visual concepts, not additional product features. They change automatically until you choose a scene or image; reduced-motion settings disable the animation and automatic changes.

Your archive is stored in this browser's IndexedDB. Nothing is sent to a server. The first launch includes clearly fictional example memories so the interface is useful immediately; delete this site's browser data to reset the local archive.

## Product boundary

This is a local-first product prototype, not yet a hosted, multi-user AI service. Search uses transparent keyword matching; it does not call an AI model, transcribe media, or automatically recognize people, dates, and locations. Build those capabilities behind explicit consent and source-linked answers before describing the product as AI-powered. Browser storage is not a backup—export your archive if you need a copy.

## Stack

- Next.js and React (MIT)
- TypeScript (Apache-2.0)
- CSS; no UI or AI service dependencies

The interface uses system fonts and makes no third-party network requests.

The app's dependencies use their respective open-source licenses. Review each license and the terms of any future model or media provider before commercial use.
