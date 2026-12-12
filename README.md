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
cd public && python3 -m http.server 8000
```

Open `/` for search, or `/?place=kagura` (also `global-village`, `museum-of-the-future`) to jump to a place.

`build_app.py` computes every number shown in the app from the Oriane rows, and stops if a quote is not a verbatim part of its source video's caption or transcript. It also leaves out rows that only mention a place in passing (listed in the script).
