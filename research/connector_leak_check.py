import asyncio,json,sys
from claude_agent_sdk import query,ClaudeAgentOptions,tool,create_sdk_mcp_server,AssistantMessage,ResultMessage,SystemMessage
@tool("read_post","Read one page of the post",{"page":int})
async def read_post(a): return {"content":[{"type":"text","text":f"page {a['page']} of 2: "+("The cache key was" if a['page']==1 else "missing the customer id.")}]}
async def main(mode):
    kw=dict(extra_args={"strict-mcp-config":None}) if mode=='strict' else {}
    o=ClaudeAgentOptions(model="claude-haiku-5-5",system_prompt="Read every page before answering.",mcp_servers={"p":create_sdk_mcp_server("p",tools=[read_post])},tools=[],allowed_tools=["mcp__p__read_post"],setting_sources=[],max_turns=6 if mode=='strict' else 2,**kw)
    seen=set()
    async for m in query(prompt="What was the bug? One sentence.",options=o):
        if isinstance(m,SystemMessage) and m.subtype=='init':
            d=m.data; print(mode,'INIT tools',len(d.get('tools',[])),d.get('tools',[])[:4],'servers',[(s['name'],s['status']) for s in d.get('mcp_servers',[])],'plugins',len(d.get('plugins',[]) or []))
        elif isinstance(m,AssistantMessage) and m.message_id not in seen:
            seen.add(m.message_id); u=m.usage; print(mode,'CALL',len(seen),'input',u['input_tokens']+u['cache_creation_input_tokens']+u['cache_read_input_tokens'])
        elif isinstance(m,ResultMessage): print(mode,'RESULT',m.subtype,m.total_cost_usd,m.result)
try: asyncio.run(asyncio.wait_for(main(sys.argv[1]),80))
except Exception as e: print(sys.argv[1],'ended',type(e).__name__,str(e)[:150])
