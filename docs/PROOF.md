# Proof it runs live

Newest last. Each entry is a real run of the sponsor's tech in this project.
- `hack prove -- <command>` runs the command with .env.local loaded and records what it printed.
- `hack prove --saw "what you saw"` records a run only a person can do: a camera on your face, a phone, a device.

## 2026-12-23 17:42 PASS command: `.venv/bin/python spike/spike.py`
Commit: no commit yet
Exit 0 in 16 s
```
Sentry project id 4512653572702208
sentry-sdk 3.2.0b1, model claude-haiku-5-5
key check         6 probes over 5 s, HTTP [200, 200, 200, 200, 200, 200]
== read one real post ==
trace id          8541e1d7f9404ad3aee6ce05db3c1199
conversation id   4a8ed7d9-df6b-4e27-9ff9-4179e47926c6
start message     2 tools listed, servers [('p', 'connected')]
first model reply 1.48 s after start, whole run 4.57 s
[8 lines left out]
post size         9541 characters, 2 pages
card              {"what_broke": "The growth analyst agent ran 49 hypothesis tests on synthetic data with no real lift, reported only 4 in its memo, and recommended shifting the $12,000 budget to a false positive (SAVE15, raw p=0.0019) without correcting for multiple comparisons.", "quote": "Shift the entire $12,000 incremental budget to the 'SAVE15' promo code cohort.", "quote_found_in_post": true}
== leak check, strict ==
trace id          0d843ccd3d4b4692bac40629571d74ca
conversation id   c7794aff-74f6-465f-bbe2-bed946887439
start message     1 tools listed, servers [('p', 'connected')]
first model reply 1.03 s after start, whole run 2.66 s
  chat 1: input    1081 tokens | output 102 (stream end) vs 8 (message) | 1.14 s
  chat 2: input    1253 tokens | output 53 (stream end) vs 24 (message) | 0.47 s
  chat 3: input    1378 tokens | output 15 (stream end) vs 2 (message) | 0.42 s
spans made        1 invoke_agent, 3 chat, 2 execute_tool
SDK run total     input 3712, output 170, cost $0.00030799, result success, turns 3
output check      per call stream sum 170, per call message sum 34, SDK total 170
== leak check, default ==
trace id          faeb266396c141ca90249719626a33b7
conversation id   fa257cfd-905a-4c1f-bcdb-be32bbec9834
start message     1 tools listed, servers [('p', 'connected')]
first model reply 1.02 s after start, whole run 2.4 s
  chat 1: input    1081 tokens | output 112 (stream end) vs 8 (message) | 1.11 s
  chat 2: input   78003 tokens | output 84 (stream end) vs 7 (message) | 0.81 s
spans made        1 invoke_agent, 2 chat, 2 execute_tool
SDK run total     input 79084, output 196, cost $0.01563178, result error_max_turns, turns 3
output check      per call stream sum 196, per call message sum 15, SDK total 196
run problem       ResultError: Claude Code returned an error result: Reached maximum number of turns (2) (exit code: 1)
== leak check, side by side (input tokens per model call) ==
strict   [1081, 1253, 1378]
default  [1081, 78003]
== delivery ==
envelopes answered by Sentry: 3; (seconds since start, HTTP status): [(10.5, 200), (13.1, 200), (15.5, 200)]
trace ids: ['8541e1d7f9404ad3aee6ce05db3c1199', '0d843ccd3d4b4692bac40629571d74ca', 'faeb266396c141ca90249719626a33b7']
Arrival in Explore > Agents is NOT checked here: that needs a signed-in browser.
PASS: Sentry accepted every envelope with HTTP 200.
```

## 2026-12-23 17:45 PASS saw: Signed in to Sentry, project what-broke, Dec 23. Explore > Agents: 6 agent runs, 15 tool calls, estimated cost above zero, conversations listed with read_post and submit_card. Trace faeb2663 opens as a waterfall: invoke_agent, 2 chat, 2 execute_tool. Trace Explorer: run.version:leak-default shows chat spans at 1K then 78K input tokens, and 1K then 110K. tags[post.share_loaded,number]:1 returns 18 of 44 spans; the plain form post.share_loaded:1 returns none.
Commit: no commit yet
Recorded by hand. Nothing checked this but the person who ran it.
