# Supabase foundation (draft)
This branch is intentionally not deployed to GitHub Pages. No project URL, credentials, or private game rules are committed.

## Setup
1. Create a Supabase project in an EU region using the user's own account. Connect the Supabase integration in ChatGPT if desired.
2. Use a development project first. Review and apply the migration in supabase/migrations.
3. Configure Auth for email/password or magic link; set Site URL and exact permitted redirect URLs for GitHub Pages and the eventual custom domain. Use the public publishable key in the browser only. Never commit a secret/service-role key, even in a private repository.
4. Test authentication and access controls with two separate test accounts before adding the frontend. Anonymous users must not read saves or write verified records. One authenticated user must not be able to read another's save. Test revision conflicts, sign-out, and deletion.
5. Keep private server-side game rules in a private repository or equivalent protected source before writing them. This repository is currently public.

## Current game integration points
- index.html: save() and read() use localStorage for current character. Preserve the existing migration functions and local save path.
- readGraveyard() and rememberFallenHero() use localStorage for fallen characters. Preserve existing local history.
- Cloud payload format: { "state": <existing save object or null>, "graveyard": <existing local array> }. A null state represents no active character, not a verified death. Keep a local backup before cloud import or conflict resolution.
- Read game_saves using authenticated Supabase client and explicit user session. Write via save_game_snapshot(p_payload, p_expected_revision). Revision 0 is only for an account with no existing cloud save. A revision conflict must prompt the player to choose a save; do not silently overwrite or merge divergent runs.
- Guest mode remains local. When signing in, offer an explicit choice between local and cloud saves if both exist. Partition account-specific local data to avoid syncing one user's progress to another. Retain guest data separately. Do not automatically overwrite a cloud save with a local guest file. Debounce saves; additionally save at important milestones and before a controlled sign-out. Handle network failures and retries, and show sync status.
- Preserve the existing UI and game behavior until tested. The existing service worker needs cache versioning when adding client assets.

## Competitive play: deliberately not implemented yet
Cloud snapshots are player-controlled and must never be trusted for ranks, trading, or competitive progression. The verified_fallen_heroes table permits public reading of explicit display fields but prohibits client inserts/updates/deletes. The owner_id and life_id are not public columns. Query only granted columns, ordered by score desc, level desc, days desc, fallen_at asc, id asc.
A trusted backend must first own the ranked run's initial state, validate or execute game actions, track server time and random outcomes, handle replay/idempotency, and compute achievements and death from authoritative state. A client-submitted final score alone is not proof. Keep imported/offline progress unranked until a new verified run begins. Add rate limits and usage monitoring before public release; do not write records based on client assertions. Server-side mechanics can be hidden only when not delivered to the browser.
Future trading must use server-owned item identifiers and atomic transactions; no trust in arbitrary cloud snapshots.

## Status
Draft SQL only. No live database, frontend authentication, cloud sync, or anti-cheat has been deployed or tested. The 2 MiB payload limit is provisional; measure real saves before production. The published main branch is unchanged.
