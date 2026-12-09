# Hybrid catalogue — compliance and operations

This document describes the commercial rules enforced by the external discovery
feature. The platform is a **paid** OTT service, so "publicly available" is never
treated as "free to stream".

## Data model (additive, backwards compatible)

`Movie` keeps all original fields. The following optional groups are added:

| Group | Purpose |
| --- | --- |
| `catalogOrigin` | `existing` (pre-existing / manual) or `external` (discovered). |
| `source` | Provider, external id, source URL, metadata source, attribution, timestamps. |
| `license` | Licence name/URL, commercial-use flag, attribution/share-alike flags, verification status, evidence notes. |
| `video` | MP4/WebM and/or HLS URL, format, hosting provider, availability, last test result. |
| `verification` | The five publication checks plus rights evidence, verifier and notes. |
| `publication` | `published` \| `pending_review` \| `rejected` \| `unavailable`, publisher and reason. |
| `dedupeKey` | Sparse unique key `provider:externalId` for external imports. |

Existing records without these groups are treated as published, so the current
catalogue and live API keep working. External imports always start as
`pending_review`.

## Publication gate

A title may be published only when all five checks are true:

1. Metadata source is recorded.
2. Video source is verified (passed playback test or admin confirmation).
3. Commercial distribution rights are confirmed.
4. Licence requirements are satisfied (commercial use allowed; attribution present when required).
5. Video playback is tested.

The API re-evaluates these checks on every publish request; the admin UI also
shows them as a checklist. A failed playback test can automatically move a
published title to `unavailable`.

## Provider rules

### Wikimedia Commons

- Uses the public MediaWiki API.
- Licence classification comes from the file page's declared licence.
- `NC` and `ND` licences are rejected for a paid platform.
- `CC BY` / `CC BY-SA` are recorded with attribution and share-alike flags.
- Public domain / CC0 is allowed but still requires admin confirmation.
- Prefers browser-friendly progressive derivatives (H.264 MP4 → WebM/OGG → QuickTime).

### Internet Archive

- Search results are metadata only.
- Each item must be investigated individually (files, rights, collection, access restriction).
- Items with no explicit licence stay "not commercially cleared".
- Access-restricted (dark/borrow-only) items are reported as unplayable and must not be published.
- The uploader's rights are never assumed.

### TMDB

- Disabled by default.
- Requires both API credentials **and** `TMDB_COMMERCIAL_AUTHORIZED=true`.
- Provides metadata/artwork only; it never grants streaming rights.

## Trailer enrichment (TMDB)

Trailers are promotional material and are handled separately from full-movie
streaming rights. Setting `TMDB_ACCESS_TOKEN` (or `TMDB_API_KEY`) lets the
platform fill `trailerUrl` for existing and imported titles:

- `npm run trailers` (from `server/`) fills only titles with no playable
  trailer. Use `-- --dry-run`, `-- --all`, `-- --limit=10` or `-- --write-seed`.
- Admin → Discovery & Rights → **Trailer enrichment** starts the same job in
  the background and shows progress.
- `POST /api/discovery/movies/:id/trailer` refreshes one title.
- `--write-seed` writes `server/src/seed/trailers.json`, which `npm run seed`
  re-applies on a fresh database.

The matcher requires a strong title match (or a close release year plus token
overlap for aliases such as "Aquaman 2" → "Aquaman and the Lost Kingdom") and
picks an official YouTube trailer/teaser when available. Titles with no TMDB
videos are reported as "not found" and can be attached manually. A trailer
never satisfies the publication gate: a licensed full-movie source is still
required.

## Playback security

- Public movie responses never contain `video.playbackUrl` or `video.hlsUrl`.
- `GET /api/movies/:id/playback` requires a signed-in session. Non-admin users
  need an active, unexpired subscription. Admins may preview unpublished titles.
- The response is a short-lived HMAC token bound to the movie id, user id,
  expiry and an upstream-host allowlist.
- `/api/stream/:id` verifies the token, checks publication/availability, and
  proxies the media. Range requests are forwarded. HLS manifests are rewritten
  so variant playlists, keys and segments continue through the signed proxy.
- Upstream hosts are validated against the token allowlist plus
  `STREAM_ALLOWED_HOSTS`; local/private addresses are rejected.

## Authorized hosting

Commercial delivery should use the platform's own Cloudinary or Mux account.
Configure either provider in `server/.env`. When no provider is configured the
admin upload endpoint returns `503`; manual URLs can still be attached and
tested, but that does not make them licensed.

## Operational checklist before going live

- [ ] `PLAYBACK_SIGNING_SECRET` set (do not rely on the dev fallback).
- [ ] Cloudinary or Mux configured and tested with a real upload.
- [ ] `STREAM_ALLOWED_HOSTS` reviewed if using external hosts.
- [ ] TMDB authorization recorded only after obtaining commercial terms.
- [ ] Every external title has a licence record with evidence.
- [ ] Attribution displayed on the title page for CC BY / CC BY-SA works.
- [ ] Playback tested for each published external title (MP4 and HLS).
- [ ] Test the subscriber flow: no subscription → `402`, active → signed playback.
- [ ] Review `unavailable` titles after any hosting or source change.
