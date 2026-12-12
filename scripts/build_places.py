"""Build data/places/<slug>.json from the Oriane default-projection rows.
Field names are Oriane's. The only added field is videoUrl, built from
platform + platformId (+ profileHandle); see data/README.md."""
import json, collections, datetime

PLACES = {
    "kagura": "Kagura (International City)",
    "global-village": "Global Village",
    "museum-of-the-future": "Museum of the Future",
}
KEEP = ["id", "platform", "platformId", "platformType", "format", "profileHandle", "profileDisplayName",
        "profileFollowersCount", "profileVerified", "viewsCount", "likesCount", "commentsCount", "sharesCount",
        "publishedAt", "title", "caption", "hashtags", "thumbnailMediaUrl", "locationName", "locationCity",
        "commentsGlobalSentimentPolarity", "commentsGlobalSentimentPolarityConfidence"]
MEDIA_KEEP = ["type", "duration", "transcript", "transcriptSentimentPolarity",
              "transcriptSentimentPolarityConfidence", "onScreenText"]
TODAY = datetime.date(2026, 12, 12)


def video_url(x):
    p, pid = x["platform"], x["platformId"]
    if p == "tiktok":
        return f"https://www.tiktok.com/@{x['profileHandle']}/video/{pid}"
    if p == "instagram":
        return f"https://www.instagram.com/{'reel' if x.get('platformType') == 'reel' else 'p'}/{pid}/"
    if p == "youtube":
        return f"https://www.youtube.com/shorts/{pid}" if x.get("platformType") == "short" else f"https://www.youtube.com/watch?v={pid}"
    raise ValueError(p)


def main():
    for slug, name in PLACES.items():
        rows = json.load(open(f"data/raw/places/{slug}.json"))["data"]["results"]
        out = []
        for x in rows:
            if x.get("viewsCount") is None or not x.get("publishedAt"):
                continue
            r = {k: x.get(k) for k in KEEP}
            r["media"] = [{k: m.get(k) for k in MEDIA_KEEP} for m in (x.get("media") or [])]
            r["videoUrl"] = video_url(x)
            out.append(r)
        out.sort(key=lambda r: r["publishedAt"])
        json.dump({"slug": slug, "name": name, "source": "Oriane search_contents, projection default",
                   "fetchedAt": "2026-12-12", "videos": out},
                  open(f"data/places/{slug}.json", "w"), ensure_ascii=False, indent=1)
        by = collections.Counter()
        for r in out:
            by[r["publishedAt"][:7]] += r["viewsCount"]
        last60 = sum(1 for r in out if (TODAY - datetime.date.fromisoformat(r["publishedAt"][:10])).days <= 60)
        peak = max(by.items(), key=lambda kv: kv[1])
        tr = sum(1 for r in out if any((m.get("transcript") or "").strip() for m in r["media"]))
        print(slug, "videos", len(out), "range", out[0]["publishedAt"][:10], out[-1]["publishedAt"][:10],
              "peak", peak, "last60", last60, "transcripts", tr,
              "platforms", dict(collections.Counter(r["platform"] for r in out)),
              "types", dict(collections.Counter(r["platformType"] for r in out)),
              "nulls", {k: sum(1 for r in out if r[k] is None) for k in ["likesCount", "profileFollowersCount", "thumbnailMediaUrl", "caption"]})


if __name__ == "__main__":
    main()
