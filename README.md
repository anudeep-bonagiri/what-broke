# What Broke

An agent that read 456 entries in DEV's Sentry Agent Tracing Challenge (every one with readable text on Dec 23, 2026) and noted the main thing that went wrong in each one. The page lets you search the cards and see which failures come up most.

Every agent run is traced in Sentry: one trace per reading, with a span for each model call and each tool call.

## How it works

1. `read_post` gives the model one page of the post, 5,000 characters at a time.
2. `submit_card` takes the answer. It refuses a card if a page is unread, or if the quote is not in the post word for word.
3. Each post is read twice, with the list of answers in opposite orders. If the two readings differ, the card says "not sure".

## Where Sentry is used

| What | File |
|---|---|
| Agent, model and tool spans, made by hand because Sentry has no Agent SDK integration | `agent/trace.py`, class `Run` |
| How much of the post was loaded when the card was submitted (`post.share_loaded`) | `agent/trace.py`, `post_attrs` |
| Both readings of a post in one conversation (`gen_ai.conversation.id`) | `agent/read.py`, `twice` |
| Rejected cards as failed tool calls | `agent/read.py`, `submit_card` |

Post text goes to the model only. Sentry gets sizes, page numbers and the finished card.

## How good is it

Checked on 58 posts that no version was tuned on, against a stronger model that read each post in full. These are model labels. No person labelled the posts.

| Version | Same main answer | Quote really in the post | Reached the failure section |
|---|---|---|---|
| v1: first 5,000 characters | 34 of 58 | 53 of 58 | 14 of 31 |
| v2: every page, quote checked | 36 of 58 | 58 of 58 | 31 of 31 |
| v4: v2, read twice | 34 of 58 | 58 of 58 | 31 of 31 |

Reading the whole post did not make the answers measurably better. v2 corrected 9 and broke 7. What helped was knowing when to doubt it: when the two v4 readings agree, 28 of 40 match. When they differ, 6 of 18 do.

`research/score.py` prints these. The rule that picks the test posts is in `data/label_sample.json`.

## Run it

You need Python 3.12, a Claude login for the Agent SDK, and a Sentry DSN in `.env.local` (see `.env.example`).

```
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r requirements.txt
set -a; . ./.env.local; set +a
.venv/bin/python agent/read.py v4 all
python3 site/build.py
```

The posts themselves are not in this repo. `research/corpus.py` shows how they were collected, and it depends on a private tool, so you will need your own copy of the posts in `data/raw/corpus.json`: a list of `{id, title, url, user, date, body}`.

The scored runs and the full batch ran on sentry-sdk 3.2.0b1. The pinned version is 3.1.0, checked with one full read.

## Your card

If you wrote one of these posts and want your card changed or removed, leave a comment on the What Broke post on DEV. Removed ids go in `data/removed.json`.
