"""Second pass on who is behind a video, plus the trust flags the verdict screen shows.

build_app.py's source_of() tags venue, tourism, brand, campaign and disclosed-ad posts.
What it leaves as a regular visitor goes through extra() here, which catches:

  paid   more ways creators disclose: invited, hosted by, in partnership with, #collab, #pr...
  promo  not disclosed, but selling: discount codes, "% off", "book now", "link in bio", giveaways

trust() then looks only at the last 60 days and says how far the picture can be trusted.
Only posts with no source (regular visitors) count as independent.
"""
import json, re

PAID_MORE = re.compile(r"(?i)#ads\b|#advert|\bsponsored by\b|\bpaid promotion\b|#collab\b|#partner(?:ship)?\b"
                       r"|\bin partnership with\b|#pr\b|\bPR (?:package|trip|invite)\b|#invited?\b"
                       r"|\binvited (?:by|us|me)\b|\bhosted by\b|\bcomplimentary\b"
                       r"|\bthank(?:s| you) (?:so much )?(?:to )?@\S+ for (?:having|inviting|hosting)\b")
PROMO = re.compile(r"(?i)\buse (?:my |our )?code\b|\bpromo ?code\b|\bdiscount code\b|\bcoupon\b"
                   r"|\b\d{1,2}\s?%\s?(?:to \d{1,2}\s?%\s?)?(?:off|discount)\b"
                   r"|\b(?:book|order|reserve|shop) (?:now|today|yours|via|through)\b|\blink in (?:my |the )?bio\b"
                   r"|\bbooking link\b|\bgive ?away\b|\bavailable exclusively\b|\bswipe up\b"
                   r"|\bDM (?:us|me) (?:to|for)\b|\bwhatsapp (?:us|me)\b")
# Matches that are not ads, by the end of the Oriane content id.
NOT_AD = {"493161": '"ad" here is Italian for "to"'}

def extra(r, text):
    """(source, words) for a post source_of() left as a visitor's."""
    if any(r["id"].endswith(x) for x in NOT_AD): return None, None
    for kind, rx in (("paid", PAID_MORE), ("promo", PROMO)):
        words = []
        for m in rx.finditer(text):
            w = m.group(0).strip()
            if w.lower() not in [x.lower() for x in words]: words.append(w)
        if words: return kind, ", ".join(words)
    return None, None

def month_range(a, b):
    y, m = int(a[:4]), int(a[5:7]); out = []
    while f"{y:04d}-{m:02d}" <= b:
        out.append(f"{y:04d}-{m:02d}"); m += 1
        if m == 13: y, m = y + 1, 1
    return out

def months_apart(a, b):
    return (int(b[:4]) - int(a[:4])) * 12 + int(b[5:7]) - int(a[5:7])

def ticker(videos, first_month, last_month):
    """Trend label from monthly views, same rules as scripts/build_sourced_verdicts.py."""
    months = month_range(first_month, last_month)
    views = [sum(v["views"] for v in videos if v["date"][:7] == m) for m in months]
    if not any(views): return None
    peak = max(views)
    last2 = sum(views[-2:]) / len(views[-2:]); six = sum(views[-6:]) / len(views[-6:])
    ratio = last2 / peak
    peaks = [months[i] for i in range(len(views)) if views[i] >= 0.5 * peak
             and (i == 0 or views[i] >= views[i - 1]) and (i == len(views) - 1 or views[i] >= views[i + 1])]
    seasonal = any(10 <= months_apart(a, b) <= 14 and min(views[months.index(a) + 1:months.index(b)] or [peak]) < 0.1 * peak
                   for i, a in enumerate(peaks) for b in peaks[i + 1:])
    if seasonal: return "Seasonal"
    if ratio < 0.10: return "Peaked"
    if ratio <= 0.50: return "Cooling"
    return "Rising" if last2 > six else "Steady"

MIN_VOICES = 3      # fewer independent visitors than this in the last 60 days: too thin to judge
PROMO_HEAVY = 0.5   # share of recent views from anything but visitors at or above this: flag it

def trust(videos, today_month):
    """Flags for the last 60 days: thin, oneVoice, promoHeavy, trendShift."""
    recent = [v for v in videos if v["recent"]]
    total = sum(v["views"] for v in recent)
    split = {}
    for v in recent: split[v["source"] or "visitor"] = split.get(v["source"] or "visitor", 0) + v["views"]
    voices = len({v["handle"].lower() for v in recent if not v["source"]})
    sold = round(1 - split.get("visitor", 0) / total, 4) if total else 0
    one = None
    if recent:
        n = {}
        for v in recent: n[v["handle"]] = n.get(v["handle"], 0) + 1
        h, c = max(n.items(), key=lambda x: x[1])
        if c >= 3 and c / len(recent) >= 0.5: one = {"handle": h, "videos": c, "of": len(recent)}
    first = videos[0]["date"][:7]
    lv, la = ticker([v for v in videos if not v["source"]], first, today_month), ticker(videos, first, today_month)
    flags = []
    if voices < MIN_VOICES: flags.append("thin")
    if one: flags.append("oneVoice")
    if total and sold >= PROMO_HEAVY: flags.append("promoHeavy")
    if lv != la: flags.append("trendShift")
    return {"recentVideos": len(recent), "recentViews": total, "recentSplit": split, "voices": voices,
            "soldShare": sold, "oneVoice": one, "labelVisitors": lv, "labelAll": la, "flags": flags}

# Crowd flags, saved by server.py in data/flags.json as {videoId: {hashedDevice: kind}}.
# Same threshold as the app: 3+ votes and 60%+ agreeing on one kind.
FLAG_WORDS = {"ai": "look AI-generated", "ad": "are an ad not marked as one", "offtopic": "are not about this place"}
MIN_VOTES, AGREE = 3, 0.6

def load_flags(path):
    try:
        with open(path) as f: return json.load(f)
    except FileNotFoundError:
        return {}

def crowd(flags, vid):
    """('crowd', 'N of M people say it ...') when people agree, else (None, None)."""
    votes = list(flags.get(vid, {}).values())
    if len(votes) < MIN_VOTES: return None, None
    kind = max(FLAG_WORDS, key=votes.count)
    n = votes.count(kind)
    if n / len(votes) < AGREE: return None, None
    return "crowd", f"{n} of {len(votes)} people say it {FLAG_WORDS[kind].replace('are', 'is').replace('look', 'looks')}"
