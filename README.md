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

The app itself is not built yet.
