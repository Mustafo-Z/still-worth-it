# Data

All rows come from the Oriane MCP `search_contents` tool, pulled on 2026-12-12. Nothing is invented, estimated or filled in. Rows without `viewsCount` or `publishedAt` are dropped. A value Oriane did not return is `null`.

## Files

| Path | Projection | Contents |
|---|---|---|
| `places/<slug>.json` | default | `{slug, name, source, fetchedAt, videos[]}`. The 20 most-viewed and 20 most recent videos of the place, taken from its candidate rows and re-fetched by `id` to get transcripts. Sorted by `publishedAt`. |
| `candidates/<slug>.json` | basic | Array of rows: the 40 most-viewed and 35 most recent matches, deduplicated, off-topic rows dropped. Sorted by `publishedAt`. |
| `raw/` | as returned | Untouched responses: `probe/` (one per projection), `food/` (the 4 discovery queries), `candidates/` (`_top`, `_recent`, `_last60` per place), `places/`. |

Because each place holds the most-viewed plus the most recent videos, not every video ever posted, monthly totals are totals of this sample.

## Field mapping

Field names are Oriane's. `videoUrl` is the only field added.

| What the app needs | Field | Notes |
|---|---|---|
| id | `id` | Oriane content id (`cnt_...`) |
| platform | `platform` | `tiktok`, `instagram` or `youtube` |
| creator handle | `profileHandle` | no leading @ |
| creator name | `profileDisplayName` | |
| creator follower count | `profileFollowersCount` | |
| views | `viewsCount` | |
| likes | `likesCount` | |
| comments, shares | `commentsCount`, `sharesCount` | `sharesCount` is often `null` on Instagram |
| posted date | `publishedAt` | ISO 8601, UTC |
| caption | `caption` | YouTube also has `title` |
| transcript | `media[].transcript` | places only. One entry per media item. `null` or empty when there is no speech |
| text on screen | `media[].onScreenText` | places only |
| hashtags | `hashtags` | array, each with its leading # |
| thumbnail URL | `thumbnailMediaUrl` | hosted by Oriane; `null` on a few rows |
| original video URL | `videoUrl` | Oriane returns no URL. Built from `platform`, `platformId`, `platformType` and `profileHandle`: TikTok `https://www.tiktok.com/@<profileHandle>/video/<platformId>`, Instagram `https://www.instagram.com/reel/<platformId>/` (`/p/` when not a reel), YouTube `https://www.youtube.com/watch?v=<platformId>` (`/shorts/` for shorts). Candidates do not carry `videoUrl`; build it the same way. |
| platform's own video id | `platformId` | |
| video type | `platformType`, `format` | reel, video, photo, short |
| comment sentiment | `commentsGlobalSentimentPolarity` (+ `...Confidence`) | places only, -1 to 1 |
| transcript sentiment | `media[].transcriptSentimentPolarity` (+ `...Confidence`) | places only, -1 to 1 |
| which query matched | `matchedQueries` | candidates only: `caption`, `captionFuzzy`, `spoken`, `hashtags`, `mention`, `own` |

## How rows were matched

Each candidate was searched with one `or` query over: the place name as an exact phrase in the caption, the same in the transcript, its hashtags, mentions of its account, posts by its account, and for ambiguous names "<name> Dubai" as a fuzzy caption match. `scripts/clean_candidates.py` then drops rows whose caption, hashtags, mentions and handle do not name the place (and, for names used outside Dubai, do not also name Dubai). Rows matched only by speech are dropped because the basic projection has no transcript to check them against.

## Projections and cost (credits per row)

| Projection | Cost | Adds |
|---|---|---|
| basic | 2 | views, likes, comments, posted date, creator, followers, platform, caption, hashtags, mentions, thumbnail, platform id |
| default | 24 | transcript, text on screen, sentiment, location, audio, creator bio |
| full | 48 | popular comments, transcript chunks with timings, frames |

Credits used: 4,098 of a 5,000 budget (balance 100,000 before, 95,902 after).

## Food discovery

The 4 discovery queries ("viral cafe Dubai", "Dubai viral dessert", "Dubai hidden gem", "is it worth it Dubai") returned 198 distinct videos (`raw/food/`). The 5 physical places with the most total views in those results:

| Place | Videos | Views |
|---|---|---|
| House of Hype | 9 | 27,249,849 |
| Claro Speciality Coffee | 1 | 12,100,000 |
| Godiva Cafe (Dubai Mall) | 1 | 4,400,000 |
| Mara Lounge | 1 | 2,100,000 |
| Kagura (International City) | 1 | 1,828,520 |
