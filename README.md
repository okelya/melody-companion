# Melody Companion - Supabase Edition

Static HTML/CSS/JS app for Vercel, now with Supabase cloud sync.

## What syncs
- Character data, HP, spell slots, Bardic Inspiration
- Sessions and quick notes
- NPC / people tracker
- Story threads
- Voice recordings in private Supabase Storage

The app remains local-first. If Supabase is unavailable, text data stays in localStorage. Voice notes recorded while logged out stay in IndexedDB and can later be migrated to the cloud from the Backup / Sync screen.

## Supabase project already configured in the app
Project URL:
`https://bfsftmvglkqyktayaqil.supabase.co`

The browser uses the project's publishable key. This key is intentionally public and is protected by RLS. Never put an `sb_secret_...` or service-role key in this project.

## One-time Supabase setup
1. Open Supabase Dashboard -> SQL Editor -> New query.
2. Paste the entire contents of `supabase-setup.sql` and click Run.
3. Open Authentication -> URL Configuration.
4. Set Site URL to:
   `https://melody-companion.vercel.app`
5. Add Redirect URL:
   `https://melody-companion.vercel.app/`
6. Deploy these files to GitHub/Vercel.

## First login
Open the app -> גיבוי -> Supabase Cloud -> enter your email -> open the magic link sent by Supabase.

If this browser already contains Melody data and Supabase also contains a cloud copy, the app asks which copy to keep. If the cloud is empty, the existing local copy is uploaded automatically.

## Updating GitHub
Replace the files in the repository with the files from this folder, especially:
- `index.html`
- `app.js`
- `styles.css`
- `service-worker.js`

`supabase-setup.sql` is only for the Supabase SQL Editor and does not affect Vercel.
