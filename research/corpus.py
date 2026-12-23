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
json.dump(out,open(W+'/corpus.json','w'))
print(len(out),'posts',sum(1 for o in out if len(o['body'])>500),'with text; total chars',sum(len(o['body']) for o in out))
n=[o for o in out if len(o['body'])>500]; N=len(n)
F={'video':r'youtu|loom\.com|vimeo|\{% *(embed|youtube)','live link':r'vercel\.app|onrender|fly\.dev|netlify|streamlit\.app|pages\.dev|hf\.space|railway','image':r'!\[|<img','Conversations view':r'Conversations (view|tab)|conversation\.id','handoff':r'hand-?off|invoke_agent','synthetic/fixture data':r'synthetic|fixture|mock(ed)? |simulated|seeded|toy ','"real users"/customers':r'real (users?|customers?)|in production','planted bug':r'planted|injected (the|a) (bug|fault)|deliberately (broke|broken)|on purpose','ollama/local':r'ollama|llama\.cpp|local model','claude':r'\bclaude\b','openai':r'\bgpt-|openai','gemini':r'gemini','qwen':r'qwen','voice/audio':r'\bvoice\b|\baudio\b','image/vision':r'\bvision\b|\bcamera\b|photo','robot/hardware':r'robot|arduino|raspberry|esp32|sensor','human baseline':r'human (baseline|label|reviewer|judg)|by hand|by eye','ground truth/labels':r'ground[- ]truth|gold(en)? (set|label)|labell?ed','Sentry itself wrong/limits':r'sentry (did ?n.t|does ?n.t|could ?n.t|can.?t|missed|got|reported|priced)','Seer/MCP/Autofix':r'\bseer\b|sentry mcp|autofix','session replay':r'session replay','alerts/monitors':r'\balert (rule|fired)|monitor','percent tokens cut':r'\d+(\.\d+)?% (fewer|less|lower|reduction)|(cut|reduc)\w* .{0,40}token','statistical test':r'p-value|confidence interval|\bci\b|bootstrap|wilson|fisher','money real $':r'\$\d','browser agent':r'playwright|puppeteer|browser agent|computer use','months of history':r'(weeks|months) of (runs|traces|data)','family/friend user':r'\bmy (mom|mother|dad|father|wife|husband|sister|brother|grand\w+|kid|daughter|son|friend|roommate)\b'}
for k,p in F.items():
    m=[o for o in n if re.search(p,o['body'],re.I)]; print(f"{k:32}{len(m):4} {100*len(m)//N:3}%")
print('\nTOP by reactions+comments')
for o in sorted(out,key=lambda o:-(o['r']+o['c']))[:25]: print(o['r'],o['c'],len(o['body'].split()),o['title'][:110],o['url'].split('/')[-2])
