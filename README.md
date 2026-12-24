# What Broke

**I went through every submission to this hackathon. Well, my agent did.**

[See it live](https://anudeepb.tech/hackathon/sentry-devto) or [read the write-up](https://dev.to/anudeep_bonagiri/i-went-through-every-submission-to-this-hackathon-heres-what-broke-4hof)

![Every submission drawn as a page, sorting into rows by what broke](docs/img/clip.gif)

An agent that read 530 entries in DEV's Sentry Agent Tracing Challenge (every tagged post over 500 characters that mentions Sentry, up to Dec 24, 2026) and noted the main thing that went wrong in each one. Then its own traces showed it had been judging posts it had not finished.

Every agent run is traced in Sentry: one trace per reading, with a span for each model call and each tool call.

## How it works

1. `read_post` gives the model one page of the post, 5,000 characters at a time.
2. `submit_card` takes the answer. It refuses a card if a page is unread, or, up to two times, if the quote is not in the post word for word.
3. Each post is read twice, with the list of answers in opposite orders. If the two readings differ, the card says "not sure".

## Where Sentry is used

| What | File |
|---|---|
| Agent, model and tool spans, made by hand because Sentry has no Agent SDK integration | [`agent/trace.py`](agent/trace.py), class `Run` |
| How much of the post was loaded when the card was submitted (`post.share_loaded`) | [`agent/trace.py`](agent/trace.py), `post_attrs` |
| Both readings of a post in one conversation (`gen_ai.conversation.id`) | [`agent/read.py`](agent/read.py), `twice` |
| Rejected cards as failed tool calls | [`agent/read.py`](agent/read.py), `submit_card` |

The full post goes to the model only. Sentry gets sizes, page numbers and the card with its one short quote.

## How good is it

Checked on 58 posts that no version was tuned on, against a stronger model that read each post in full. These are model labels. No person labelled the posts.

| Version | Same main answer | Quote really in the post | Reached the failure section |
|---|---|---|---|
| v1: first 5,000 characters | 34 of 58 | 53 of 58 | 14 of 31 |
| v2: every page, quote checked | 36 of 58 | 58 of 58 | 31 of 31 |
| v4: v2, read twice | 34 of 58 | 58 of 58 | 31 of 31 |

Reading the whole post did not make the answers measurably better. v2 corrected 9 and broke 7. What helped was knowing when to doubt it: when the two v4 readings agree, 28 of 40 match. When they differ, 6 of 18 do.

`research/score.py` prints these when you have the posts. The rule that picks the test posts is in `data/label_sample.json`.

## Run it

To open the page: `python3 -m http.server -d site 3111`, then go to http://localhost:3111. No key needed.

To run the agent, score it or rebuild the page you also need the posts, which are not in this repo (see below).

You need Python 3.12, a Claude login for the Agent SDK, and a Sentry DSN in `.env.local` (see `.env.example`).

```
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r requirements.txt
cp .env.example .env.local   # then add your DSN
set -a; . ./.env.local; set +a
python3 research/corpus.py   # collects the posts from DEV, takes a few minutes
.venv/bin/python agent/read.py v4 all
python3 site/build.py
```

The tests need the install above but no key: `.venv/bin/python -m unittest discover tests`.

The first 456 posts were read before two later changes: ending the run once the card is saved, and shortening the name of the last answer to "Something else". A new run will not match card for card.

The posts themselves are not in this repo. `python3 research/corpus.py` collects them from DEV's public API into `data/raw/corpus.json`. It needs no key.

The first full run covered 456 posts. The rest were added later, after a filter that only kept posts opening with the template line turned out to be dropping real entries. The scores and the Sentry screenshots are from the first 456.

The scored runs and the full batch ran on sentry-sdk 3.2.0b1. The pinned version is 3.1.0, checked with one full read.

## The page

`site/scene.js` draws all the posts in 3D with plain WebGL2: one draw call, no library. `site/app.js` works out where each page goes. Every push to `master` puts it online (`vercel.json`, `tools/build.mjs`).

## Your card

If you wrote one of these posts and want your card changed or removed, open an issue here or comment on the What Broke post on DEV. Removed posts come off the page and out of the data files, and their ids go in `data/removed.json`. Two are there already, because their authors took the posts down.
