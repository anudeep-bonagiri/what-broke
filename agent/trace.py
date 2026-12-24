"""Sentry spans for one agent run, made by hand: Sentry has no integration for the Agent SDK.

One trace per post: invoke_agent, then one chat span per model call and one execute_tool span per tool call.
The full post goes to the model only. Sentry gets sizes, page numbers and the card with its one short quote.
"""
import json
import os
import sys
import time
import uuid
from urllib.parse import urlparse

import sentry_sdk
from sentry_sdk.transport import HttpTransport
from claude_agent_sdk import AssistantMessage, ResultMessage, StreamEvent, SystemMessage, TextBlock, ToolUseBlock, query

MODEL = "claude-haiku-5-5"
AGENT = "what-broke"
PAGE = 5000
STATUSES = []


def die(line):
    print("FAIL: " + line)
    sys.exit(2)


dsn = os.environ.get("SENTRY_DSN", "").strip()
_u = urlparse(dsn)
PROJECT_ID = _u.path.strip("/")
if _u.scheme != "https" or not _u.username or not PROJECT_ID.isdigit():
    die("SENTRY_DSN is missing or is not a DSN. Put it in .env.local and load that file.")


class RecordingTransport(HttpTransport):
    def _request(self, method, endpoint_type, body, headers):
        r = super()._request(method, endpoint_type, body, headers)
        STATUSES.append(r.status)
        return r


sentry_sdk.init(dsn=dsn, traces_sample_rate=1.0, transport=RecordingTransport, server_name="what-broke",
                default_integrations=False, release="what-broke@1", environment=os.environ.get("RUN_ENV", "dev"))


def key_check():
    """Sentry answers 200 to a wrong key for about 2.4 s, then 403. Measured here on Dec 23.
    So one 200 proves nothing: probe with an empty client report 6 times over 5 s."""
    import urllib.error
    import urllib.request
    item = json.dumps({"discarded_events": [], "timestamp": time.time()}).encode()
    body = b"{}\n" + json.dumps({"type": "client_report", "length": len(item)}).encode() + b"\n" + item + b"\n"
    codes = []
    for i in range(6):
        req = urllib.request.Request(
            f"https://{_u.hostname}/api/{PROJECT_ID}/envelope/", data=body, method="POST",
            headers={"Content-Type": "application/x-sentry-envelope",
                     "X-Sentry-Auth": f"Sentry sentry_version=7, sentry_key={_u.username}, sentry_client=what-broke-spike/0"})
        try:
            codes.append(urllib.request.urlopen(req, timeout=10).status)
        except urllib.error.HTTPError as e:
            codes.append(e.code)
        except Exception as e:
            die(f"cannot reach Sentry at the DSN host ({type(e).__name__}).")
        if i < 5:
            time.sleep(1)
    print(f"key check         6 probes over 5 s, HTTP {codes}")
    if set(codes) - {200}:
        die(f"Sentry refused the DSN (HTTP {sorted(set(codes) - {200})}). The key or project id in SENTRY_DSN is wrong or was revoked.")


def total_input(u):
    return (u.get("input_tokens") or 0) + (u.get("cache_creation_input_tokens") or 0) + (u.get("cache_read_input_tokens") or 0)


# Published prices per million tokens (platform.claude.com, Dec 23, 2026): prompts up to 100,000 tokens, then above.
# Sentry's own estimate used the half-price batch rates for these runs, so each model call carries its real cost.
PRICES = {"claude-haiku-5-5": [dict(new=.10, write_5m=.125, write_1h=.20, read=.01, out=.50), dict(new=.50, write_5m=.625, write_1h=1.0, read=.05, out=2.50)]}


def cost(u, out):
    p = PRICES[MODEL][total_input(u) > 100_000]
    write = u.get("cache_creation_input_tokens") or 0
    hour = (u.get("cache_creation") or {}).get("ephemeral_1h_input_tokens") or 0
    read = (u.get("cache_read_input_tokens") or 0) * p["read"] / 1e6
    made = ((write - hour) * p["write_5m"] + hour * p["write_1h"]) / 1e6
    inp = (u.get("input_tokens") or 0) * p["new"] / 1e6 + read + made
    o = out * p["out"] / 1e6
    return {"gen_ai.cost.total_tokens": inp + o, "gen_ai.cost.input_tokens": inp, "gen_ai.cost.output_tokens": o,
            "gen_ai.cost.cache_read.input_tokens": read, "gen_ai.cost.cache_creation.input_tokens": made}


class Run:
    """Collects what the Agent SDK reports and turns it into Sentry spans."""

    def __init__(self, version, prompt, system, post_chars=None, extra=None):
        self.version, self.prompt, self.system = version, prompt, system
        self.conv = str(uuid.uuid4())
        self.extra = extra or {}
        self.before_end = None
        self.post_chars = post_chars
        self.pages = set()
        self.loaded_at_submit = None
        self.mark = None          # when the next model call started
        self.chat = None          # the model call in flight
        self.calls = []           # finished model calls
        self.tools = []           # tool calls not yet written as spans
        self.tool_count = 0
        self.card = None
        self.deltas = {}          # message id -> output tokens from the stream's message_delta
        self.stream_id = None

    def base(self, extra=None):
        a = {"gen_ai.agent.name": AGENT, "gen_ai.conversation.id": self.conv, "run.version": self.version, **self.extra}
        if extra:
            a.update(extra)
        return a

    def post_attrs(self):
        if self.post_chars is None:
            return {}
        loaded = min(self.post_chars, sum(min(PAGE, self.post_chars - (p - 1) * PAGE) for p in self.pages))
        return {"post.chars_total": self.post_chars, "post.chars_loaded": loaded,
                "post.share_loaded": round(loaded / self.post_chars, 3)}

    def record_tool(self, name, args, result, t0, t1, error=None):
        self.tools.append(dict(name=name, args=args, result=result, t0=t0, t1=t1, error=error, attrs=self.post_attrs()))

    def close_chat(self):
        c, self.chat = self.chat, None
        if not c:
            return
        # The model call ends when its stream ends. A tool can start before that: the SDK runs
        # each tool as soon as its block arrives, so a tool span may overlap the end of its chat span.
        end = c.get("stream_end") or c["seen"]
        self.mark = max([end] + [t["t1"] for t in self.tools])
        u = c["usage"]
        out_stream = self.deltas.get(c["id"])
        out = out_stream if out_stream is not None else (u.get("output_tokens") or 0)
        span = sentry_sdk.start_span(
            name=f"chat {MODEL}", parent_span=self.agent, active=False, start_timestamp=c["start"],
            attributes=self.base({
                "sentry.op": "gen_ai.chat", "gen_ai.operation.name": "chat",
                "gen_ai.provider.name": "anthropic", "gen_ai.request.model": MODEL,
                "gen_ai.system_instructions": self.system,
                "gen_ai.input.messages": json.dumps([{"role": "user", "parts": [{"type": "text", "content": self.prompt}]}]),
            }))
        span.set_attributes({
            "gen_ai.response.model": c["model"], "gen_ai.response.id": c["id"],
            "gen_ai.output.messages": json.dumps([{"role": "assistant", "parts": c["parts"]}]),
            "gen_ai.usage.input_tokens": total_input(u),
            "gen_ai.usage.cache_read.input_tokens": u.get("cache_read_input_tokens") or 0,
            "gen_ai.usage.cache_creation.input_tokens": u.get("cache_creation_input_tokens") or 0,
            "gen_ai.usage.output_tokens": out,
            "gen_ai.usage.total_tokens": total_input(u) + out,
            **cost(u, out),
            **self.post_attrs(),
        })
        if c.get("first_chunk"):
            span.set_attribute("gen_ai.response.streaming", True)
            span.set_attribute("gen_ai.response.time_to_first_chunk", round(max(0.0, c["first_chunk"] - c["start"]), 3))
        span.end(end_timestamp=end)
        self.calls.append(dict(n=len(self.calls) + 1, usd=cost(u, out)["gen_ai.cost.total_tokens"], input=total_input(u), out_message=u.get("output_tokens") or 0,
                               out_stream=out_stream, secs=round(end - c["start"], 2)))
        for t in self.tools:
            s = sentry_sdk.start_span(
                name=f"execute_tool {t['name']}", parent_span=self.agent, active=False, start_timestamp=t["t0"],
                attributes=self.base({
                    "sentry.op": "gen_ai.execute_tool", "gen_ai.operation.name": "execute_tool",
                    "gen_ai.tool.name": t["name"], "gen_ai.tool.call.arguments": json.dumps(t["args"]),
                    "gen_ai.tool.call.result": json.dumps(t["result"]), **t["attrs"],
                }))
            if t["error"]:
                s.status = "error"
                s.set_attribute("error.type", t["error"])
            s.end(end_timestamp=t["t1"])
            self.tool_count += 1
        self.tools = []

    async def go(self, options):
        sentry_sdk.new_trace()
        t0 = time.time()
        self.mark = t0
        self.agent = sentry_sdk.start_span(
            name=f"invoke_agent {AGENT}", parent_span=None, active=False, start_timestamp=t0,
            attributes=self.base({
                "sentry.op": "gen_ai.invoke_agent", "gen_ai.operation.name": "invoke_agent",
                "gen_ai.request.model": MODEL, "gen_ai.provider.name": "anthropic",
                "gen_ai.input.messages": json.dumps([{"role": "user", "parts": [{"type": "text", "content": self.prompt}]}]),
            }))
        self.trace_id = self.agent.trace_id
        init = first = result = None
        failure = None
        try:
            async for m in query(prompt=self.prompt, options=options):
                now = time.time()
                if isinstance(m, SystemMessage) and m.subtype == "init":
                    d = m.data
                    init = dict(tools=len(d.get("tools", [])), servers=[(s["name"], s["status"]) for s in d.get("mcp_servers", [])])
                elif isinstance(m, StreamEvent):
                    e = m.event
                    if e.get("type") == "message_start":
                        self.close_chat()
                        self.stream_id = e["message"]["id"]
                        self.chat = dict(id=self.stream_id, start=self.mark, model=e["message"].get("model", MODEL),
                                         usage=e["message"].get("usage") or {}, parts=[], seen=now, first_chunk=now)
                    elif e.get("type") == "message_delta" and self.stream_id:
                        self.deltas[self.stream_id] = (e.get("usage") or {}).get("output_tokens")
                        if self.chat and self.chat["id"] == self.stream_id:
                            self.chat["stream_end"] = now
                elif isinstance(m, AssistantMessage):
                    first = first or now
                    if m.error:
                        failure = f"model call failed: {m.error}"
                    if self.chat and self.chat["id"] != m.message_id:
                        self.close_chat()
                    if not self.chat:
                        self.chat = dict(id=m.message_id, start=self.mark, model=m.model, usage={}, parts=[], seen=now)
                    c = self.chat
                    c["seen"], c["usage"] = now, (m.usage or c["usage"])
                    for b in m.content:
                        if isinstance(b, TextBlock):
                            c["parts"].append({"type": "text", "content": b.text})
                        elif isinstance(b, ToolUseBlock):
                            c["parts"].append({"type": "tool_call", "id": b.id, "name": b.name, "arguments": b.input})
                elif isinstance(m, ResultMessage):
                    self.close_chat()
                    result = m
        except Exception as e:  # the Agent SDK could not run at all
            failure = f"{type(e).__name__}: {str(e)[:200]}"
        self.close_chat()
        self.agent.set_attributes(self.post_attrs())
        if self.loaded_at_submit is not None:
            self.agent.set_attribute("post.share_loaded_at_submit", self.loaded_at_submit)
        if result is not None:
            ru = result.usage or {}
            self.agent.set_attributes({
                "gen_ai.usage.input_tokens": total_input(ru),
                "gen_ai.usage.output_tokens": ru.get("output_tokens") or 0,
                "gen_ai.output.messages": json.dumps([{"role": "assistant", "parts": [{"type": "text", "content": str(result.result)[:500]}]}]),
                "run.cost_usd_sdk": float(result.total_cost_usd or 0),
                "run.result": result.subtype,
            })
        if failure or result is None or result.is_error:
            self.agent.status = "error"
            self.agent.set_attribute("error.type", (result.subtype if result is not None else "no_result"))
        if self.before_end:
            self.agent.set_attributes(self.before_end())
        self.agent.end()
        return dict(init=init, first=(round(first - t0, 2) if first else None), secs=round(time.time() - t0, 2),
                    result=result, failure=failure)
