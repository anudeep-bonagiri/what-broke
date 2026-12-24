"""Collect the challenge posts from DEV's public API into data/raw/corpus.json. Posts already there are kept as they were read.

An entry is any post tagged sentrychallenge, not by the DEV team, over 500 characters, that mentions Sentry. (Two tagged posts never do: a list of crypto tools and a student app.)
DEV's ranked feed and its by-date feed each leave some posts out, so this reads both. One request at a time: DEV refuses faster.
"""
import json, pathlib, re, time, urllib.error, urllib.request

F = pathlib.Path(__file__).resolve().parent.parent / "data/raw/corpus.json"
API = "https://dev.to/api/articles"


def get(url):
    for wait in (2, 5, 15, 30):
        try:
            time.sleep(0.4)
            return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "what-broke"}), timeout=30))
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            time.sleep(wait)
    raise SystemExit("DEV keeps refusing. Try again later.")


def gone(url):
    """The API keeps answering for posts whose page is gone, so this asks for the page."""
    time.sleep(1)
    try:
        urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "what-broke"}), timeout=30).close()
        return False
    except urllib.error.HTTPError as e:
        return e.code == 404


def tagged():
    found = {}
    for feed in (API, API + "/latest"):
        for page in range(1, 31):
            got = get(f"{feed}?tag=sentrychallenge&per_page=100&page={page}")
            found.update({a["id"]: a for a in got if "sentrychallenge" in a["tag_list"]})
            if not got:
                break
    return found


def is_entry(p):
    return len(p["body"]) > 500 and "sentry" in (p["title"] + " " + p["body"]).lower()


if __name__ == "__main__":
    F.parent.mkdir(parents=True, exist_ok=True)
    have = {p["id"]: p for p in json.loads(F.read_text())} if F.exists() else {}
    live, left_out = tagged(), []
    for a in live.values():
        if a["id"] in have or a["user"]["username"] == "anudeep_bonagiri" or (a.get("organization") or {}).get("username") == "devteam":
            continue
        body = re.sub(r"<!--.*?-->", "", get(f"{API}/{a['id']}").get("body_markdown") or "", flags=re.S)
        p = dict(id=a["id"], title=a["title"], url=a["url"], r=a["public_reactions_count"], c=a["comments_count"], date=a["published_at"][:10], user=a["user"]["username"], body=body)
        if is_entry(p):
            have[p["id"]] = p
        else:
            left_out.append((p["title"][:70], len(body)))
    F.write_text(json.dumps(list(have.values())))
    print(len(live), "tagged posts live;", len(have), "in the file;", len(set(have) - set(live)), "in the file but not in either feed")
    taken_down = [i for i, p in have.items() if gone(p["url"])]
    R = F.parent.parent / "removed.json"
    R.write_text(json.dumps(sorted(set(json.loads(R.read_text())) | set(taken_down))))
    print("taken down by their authors:", taken_down)
    print("left out:", *left_out, sep="\n  ")
