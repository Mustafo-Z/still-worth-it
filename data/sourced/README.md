# data/sourced/

A separate, checked sample for the verdict layer: relevance check, official/paid/visitor split, visitor-only verdicts, charts and ticker labels. It does not change `data/places`, `data/verdicts` or the app.

Real video metadata from the Oriane MCP (`search_contents`), pulled 12 Dec 2026.

- `places/<slug>.json`: one file per place. Top level has `place`, `slug`, `asOf`, `videoCount`, `videos[]` (newest first).
- `raw/`: the untouched Oriane responses (`basic_<slug>.json`, `default_<slug>.json`) plus `relevance_basic.json` (which basic rows were kept).
- `verdicts/<slug>.json`: verdict, ticker label (with the numbers used), tagged quotes, monthly chart data and the off-topic list.
- Built by `scripts/build_sourced_places.py` then `scripts/build_sourced_verdicts.py`. Thumbnails live in `public/thumbs/<id>.jpg`.
- Places: FIX Dessert Chocolatier (demo place), Global Village Dubai, Museum of the Future.
- Sample only: at most ~40 videos per place (top by views plus most recent), not every video ever posted.

## Field mapping (Oriane field names kept as-is)

| What you asked for | Field in `videos[]` | Notes |
|---|---|---|
| id | `id` | Oriane content id (`cnt_...`) |
| platform | `platform` | `tiktok` / `instagram` |
| creator handle | `profileHandle` | |
| creator follower count | `profileFollowersCount` | `null` if Oriane did not return it |
| views | `viewsCount` | Rows without it were dropped |
| likes | `likesCount` | `null` if not returned |
| posted date (ISO) | `publishedAt` | ISO 8601 UTC. Rows without it were dropped |
| caption | `caption` | `title` is also kept when Oriane returns it |
| transcript | `media[].transcript` | Full text, one per media item. `null` if none |
| hashtags | `hashtags` | |
| thumbnail URL | `thumbnailMediaUrl` | Oriane CDN URL. It can expire |
| local thumbnail | `thumbnailLocalPath` | Added by us. `null` when Oriane gave no thumbnail URL |
| original video URL | `videoUrl` | Added by us. Oriane gives no URL field, so it is built from `platform` + `platformId` (+ `profileHandle` for TikTok) |

Extra Oriane fields kept: `platformId`, `platformType`, `format`, `profileDisplayName`, `commentsCount`, `sharesCount`, `locationName`, `matchedQueries`, `media[].onScreenText`, `media[].transcriptSentimentPolarity`.
`offTopic` / `offTopicReason` (added by us) flag videos not about visiting the place; they are kept but left out of verdicts.
`source` (added by us) is `official` (venue, tourism or brand account; list in each verdict file's `officialAccounts`), `paid` (caption or transcript has #ad, ad, sponsored, gifted, paid partnership or "collab with"; the exact words are in `paidTriggers`) or `visitor` (everything else). Verdict lines, `chart` and `ticker` use on-topic visitor videos only; `chartAllSources` and `tickerAllSources` keep the all-sources numbers, and `sourceSplit` has each source's share of views.
`orianeProjection` (added by us) is `default` if the row was re-fetched with transcripts, otherwise `basic`.
