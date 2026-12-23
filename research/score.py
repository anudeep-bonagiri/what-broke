"""Held-out scores. 58 posts that no version was tuned on. References are labels from stronger models, not from people."""
import json, math, re
S = json.load(open("data/label_sample.json")); H = S["held_out"] + S["held_out_more"]
O, F = (json.load(open(f"data/reference_{n}.json")) for n in ("opus", "fable"))
P = {p["id"]: p for p in json.load(open("data/raw/corpus.json"))}
L = lambda v: {r["id"]: r for r in map(json.loads, open(f"data/cards/{v}.jsonl")) if r["id"] in H}
def wil(k, n, z=1.96):
    p = k / n; c = p + z * z / (2 * n); h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); d = 1 + z * z / n
    return [round(100 * (c - h) / d), round(100 * (c + h) / d)]
out = {"posts": len(H)}
D = {v: L(v) for v in ("v1", "v2", "v4")}
for v, d in D.items():
    k = [i for i in H if i in d]; ok = sum(d[i]["card"]["main"] == O[str(i)]["main"] for i in k)
    f = [i for i in k if str(i) in F]
    out[v] = {"n": len(k), "same_main": ok, "range_95": wil(ok, len(k)), "main_or_also": sum(d[i]["card"]["main"] in (O[str(i)]["main"], O[str(i)]["also"]) for i in k),
              "same_main_second_model": [sum(d[i]["card"]["main"] == F[str(i)]["main"] for i in f), len(f)], "quote_in_post": sum(d[i]["card"]["quote_found"] for i in k),
              "usd_per_post": round(sum(d[i]["usd"] for i in k) / len(k), 5), "secs_per_post": round(sum(d[i]["secs"] for i in k) / len(k), 1), "input_per_post": sum(d[i]["input"] for i in k) // len(k)}
b = [i for i in H if i in D["v1"] and i in D["v2"]]; r = lambda v, i: D[v][i]["card"]["main"] == O[str(i)]["main"]
w, l = sum(r("v2", i) and not r("v1", i) for i in b), sum(r("v1", i) and not r("v2", i) for i in b)
out["v2_fixed_vs_v1"], out["v2_broke_vs_v1"], out["sign_test_p"] = w, l, round(min(1, 2 * sum(math.comb(w + l, j) for j in range(min(w, l) + 1)) / 2 ** (w + l)), 3) if w + l else 1
ag = [i for i in D["v4"] if D["v4"][i]["agree"]]; no = [i for i in D["v4"] if not D["v4"][i]["agree"]]
out["v4_agree"] = {"n": len(ag), "right": sum(r("v4", i) for i in ag), "range_95": wil(sum(r("v4", i) for i in ag), len(ag))}
out["v4_not_sure"] = {"n": len(no), "first_answer_right": sum(r("v4", i) for i in no)}
pat = re.compile(r"(?im)^(#{1,5}|\*\*|\d+\.)[^\n]*(what went wrong|went wrong|what broke|the bug\b|root cause)")
sec = [(i, m.start()) for i in H if (m := pat.search(P[i]["body"]))]
out["failure_section"] = {"posts_with_one": len(sec), "v1_reached": sum(s < 5000 for _, s in sec), "v2_reached": sum(s < D["v2"][i]["share_loaded"] * D["v2"][i]["chars"] for i, s in sec if i in D["v2"])}
json.dump(out, open("data/scores.json", "w"), indent=1); print(json.dumps(out, indent=1))
