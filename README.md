# Still Worth It?

A mobile web app that tells you if a viral Dubai place is still worth going to, using real TikTok, Instagram and YouTube videos from Oriane.

Hard rule: zero placeholder content. Every creator, number, caption and thumbnail in this repo comes from Oriane. Missing values stay `null`.

## What is here

- `data/places/` - the 3 launch places with transcripts: Kagura, Global Village, Museum of the Future
- `data/candidates/` - cheaper rows (no transcripts) for all 9 candidate places
- `data/raw/` - the untouched Oriane responses
- `data/README.md` - field mapping and how the data was pulled
- `design/refs/` - Mobbin reference screens
- `design/notes.md` - layout, type, colour and spacing for the 3 screens
- `scripts/` - the two scripts that turn `data/raw` into `data/candidates` and `data/places`

- `data/verdicts/` - hand-written verdict lines, tags and quotes per place, each tied to source video ids
- `data/sourced/` - a separate checked sample (FIX Dessert Chocolatier, Global Village Dubai, Museum of the Future) with a relevance check, an official/paid/visitor split, and visitor-only verdicts, monthly charts and ticker labels. See `data/sourced/README.md`
- `public/` - the app: static HTML, CSS and JS, plus `data.json` and `thumbs/` built by `scripts/build_app.py`

## Run

```
python3 scripts/build_app.py      # rebuilds public/data.json and downloads thumbnails
python3 server.py                 # serves public/ and saves crowd flags to data/flags.json
```

Open `/` for the landing page: the category stories on top and the hype bubbles under them (tap a story to filter, tap a bubble for the hype gauge). `/?view=feed` is the same categories as a social feed (the hype map as the featured post, then one post per place, hottest first; "Watch" plays the category as stories). The chosen category travels as `&cat=food` between bubbles, feed and hype map. `/?view=search` for search, `/?view=heat&cat=food` for the hype map, or `/?place=kagura` (also `global-village`, `museum-of-the-future`) to jump to a place. On Windows, run the server with `PYTHONUTF8=1` so `data.json` is read as UTF-8.

## Hype map

`/?view=heat` groups places by the categories in `data.json` (`CATEGORIES` and `PLACE_CATEGORIES` in `scripts/build_app.py`). Categories with no places yet (Fashion & shopping, Nightlife, Beaches) show an empty state rather than invented numbers. Each row is a place, each column a month (the 12 months up to the build date), and each square is the views on videos about that place posted that month. Colour runs cream to red on a log scale within the category, so red is that category's most-hyped month; an outlined square means no videos that month. Rows are sorted by views in the last 60 days. To fill a category, pull its places, add them to `PLACE_CATEGORIES` and rebuild; the stories, bubbles, feed and hype map pick them up. Category icons live in `ICONS` in `public/app.js`.

`build_app.py` computes every number shown in the app from the Oriane rows, and stops if a quote is not a verbatim part of its source video's caption or transcript. It also leaves out rows that only mention a place in passing (listed in the script).

## Ads and posts that sell

`build_app.py` tags who posted each video (the place, a Dubai tourism account, a business, a campaign, or a disclosed ad). `scripts/bias.py` then checks the posts left as regular visitors for two more things:

- more disclosures: invited, hosted by, in partnership with, #collab, #pr, complimentary... (tagged `paid`)
- undisclosed selling: discount codes, "% off", "book now", "link in bio", giveaways (tagged `promo`, shown as a Promo badge)

Only posts with no tag count as independent. For the last 60 days the build adds a `trust` block per place, and the verdict screen turns its flags into plain warnings:

- `thin`: fewer than 3 regular visitors posted
- `oneVoice`: one account posted at least half of the recent videos
- `promoHeavy`: half or more of recent views are on tagged posts
- `trendShift`: the trend computed from visitors only differs from the one computed from all posts

`thin`, `promoHeavy` and `trendShift` add a Check pill next to the hand-written label. Verdict lines say how many of their sources are tagged posts. To clear a false match, add the id's end to `NOT_AD` in `scripts/bias.py`.

## Crowd flags

In the video sheet, people can flag a video as **Looks AI-generated**, **Undisclosed ad** or **Not about this place**. `server.py` (standard library only) saves the votes to `data/flags.json`: one vote per device per video (device ids stored hashed, voting again replaces it, tapping the same button undoes it), only video ids from `data.json`, at most 30 votes per IP per minute.

A flag shows on cards (AI?, Ad?, Off-topic?) once at least 3 people voted and 60% agree; below that the sheet only says how many people flagged it. When `build_app.py` runs on the same machine, agreed flags become `source: "crowd"`, so those videos stop counting as independent visitors in the trust checks.

On a place's bubble screen, **Been there?** lets a visitor vote "Overhyped, pop it" or "Worth it". The vote buttons only appear after the app finds the place name on a photo of a receipt or ticket; the photo is read on the phone with Tesseract.js and is never uploaded. This check can be fooled by a staged photo, and the server cannot repeat it. `server.py` saves the votes to `data/pops.json` under the same rules as flags (one vote per device per place, hashed device ids, rate limit). On a static host the vote is kept on the phone only and no shared count is shown.

`data/flags.json` is git-ignored: it lives on whatever machine runs `server.py`. On a static host with no `server.py`, `/api/flags` fails and the buttons stay hidden.

