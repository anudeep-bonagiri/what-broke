"""Turn the finished cards into site/cards.json. Prints the totals. No post text leaves here except one short quote per card."""
import json
from collections import Counter
from pathlib import Path

R = Path(__file__).resolve().parent.parent
cats = json.loads((R / "data/categories.json").read_text())
posts = {p["id"]: p for p in json.loads((R / "data/raw/corpus.json").read_text())}
rows = [json.loads(l) for l in (R / "data/cards/v4.jsonl").open()]
gone = set(json.loads((R / "data/removed.json").read_text())) if (R / "data/removed.json").exists() else set()
S = json.loads((R / "data/scores.json").read_text())


def short(q, n=200):
    q = " ".join(q.split())
    return q if len(q) <= n else q[:n].rsplit(" ", 1)[0] + " ..."


cards = []
for r in rows:
    p = posts[r["id"]]
    if r["id"] in gone or not p["url"].startswith("https://dev.to/"):
        continue
    c = r["card"]
    cards.append({"id": r["id"], "title": p["title"], "author": p["user"], "url": p["url"], "date": p["date"], "main": c["main"], "sure": bool(r.get("agree")),
                  "second": (r.get("second") or {}).get("main"), "bug": c["bug"], "len": len(p["body"]), "what": short(c["what_broke"], 300), "quote": short(c["quote"]) if c["quote_found"] else ""})
cards.sort(key=lambda c: (c["date"], c["id"]), reverse=True)
sure = Counter(c["main"] for c in cards if c["sure"])
out = {"read_on": max(p["date"] for p in posts.values()), "posts": len(cards), "sure": sum(sure.values()), "not_sure": len(cards) - sum(sure.values()),
       "check": {"agree": S["v4_agree"], "not_sure": S["v4_not_sure"], "posts": S["posts"]},
       "categories": [{"id": c["id"], "name": c["name"], "help": c["help"], "sure": sure[c["id"]]} for c in cats], "cards": cards}
EX = 5245775  # one held-out post where the first version ran out of text and the second did not
one = {v: next(r for r in map(json.loads, (R / f"data/cards/{v}.jsonl").open()) if r["id"] == EX) for v in ("v1", "v2")}
out["example"] = {"title": posts[EX]["title"], "url": posts[EX]["url"], **{v: {"share": r["share_loaded"], "what": r["card"]["what_broke"], "trace": r["trace"]} for v, r in one.items()}}
lens = [c["len"] for c in cards]
out["first_run"] = {"stop": 5000, "cut": sum(n > 5000 for n in lens), "missed": round(1 - sum(min(n, 5000) for n in lens) / sum(lens), 3)}
rows_all = [r for r in rows if r.get("second")]
out["runs"] = {"posts": len(rows), "readings": len(rows) + len(rows_all), "refused": sum(len(r["rejected"]) for r in rows)}
out["versions"] = {"same": [S["v1"]["same_main"], S["v2"]["same_main"]], "fixed": S["v2_fixed_vs_v1"], "broke": S["v2_broke_vs_v1"], "section": [S["failure_section"][k] for k in ("v1_reached", "v2_reached", "posts_with_one")]}
(R / "site/cards.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
print(f"{len(cards)} cards, {out['sure']} where both readings agree, {out['not_sure']} not sure, {(R / 'site/cards.json').stat().st_size // 1024} KB")
for c, n in sure.most_common():
    print(f"{n:4} {c}")
