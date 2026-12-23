"""Scores on the 42 tuning posts only. Never prints anything about the held-out posts."""
import json,sys
from collections import Counter
S=json.load(open('data/label_sample.json'));T=S['tune']+S['tune_more'];o=json.load(open('data/reference_opus.json'))
L=lambda v:{r['id']:r for r in map(json.loads,open(f'data/cards/{v}.jsonl')) if r['id'] in T}
V={v:L(v) for v in sys.argv[1:]}
print('reference',Counter(o[str(i)]['main'] for i in T).most_common())
for v,d in V.items():
    ok=sum(d[i]['card']['main']==o[str(i)]['main'] for i in d);al=sum(d[i]['card']['main'] in(o[str(i)]['main'],o[str(i)]['also']) for i in d)
    print(f"{v:12} n {len(d)} same main {ok}, main or also {al}, quote found {sum(d[i]['card']['quote_found'] for i in d)}, bug same {sum(d[i]['card']['bug']==o[str(i)]['bug'] for i in d)}, ${sum(d[i]['usd'] for i in d):.4f}",Counter(d[i]['card']['main'] for i in d).most_common(6))
n=list(V)
for a in range(len(n)):
    for b in range(a+1,len(n)):
        k=[i for i in V[n[a]] if i in V[n[b]]]; print(n[a],'vs',n[b],'different answers',sum(V[n[a]][i]['card']['main']!=V[n[b]][i]['card']['main'] for i in k),'of',len(k))
