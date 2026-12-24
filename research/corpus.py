"""Fetch the challenge posts from DEV's public API. Uses helpers from a private tool, so it runs only on the author's machine."""
import sys,json,re,os
sys.path.insert(0,os.path.expanduser('~/dev/hackathon-pipeline'))
from concurrent.futures import ThreadPoolExecutor
from lib import devto
W=os.path.dirname(os.path.abspath(__file__))
R=json.load(open(os.path.expanduser('~/dev/hackathons/sentry-dev-challenge/research/research.json')))
urls={e['url'] for e in R['field']['entries']}
posts=[p for p in devto.tag_posts('sentrychallenge',max_age_h=48) if p['url'] in urls]
def g(p):
    try: return p,devto.body(p)
    except Exception as x: return p,''
with ThreadPoolExecutor(8) as ex: rows=list(ex.map(g,posts))
out=[dict(id=p['id'],title=p['title'],url=p['url'],r=p['public_reactions_count'],c=p['comments_count'],date=p['published_at'][:10],user=p['user']['username'],body=b) for p,b in rows]
json.dump(out,open(os.path.dirname(W)+'/data/raw/corpus.json','w'))
print(len(out),'posts',sum(1 for o in out if len(o['body'])>500),'with text; total chars',sum(len(o['body']) for o in out))
