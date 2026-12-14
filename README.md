# Finders

A lost-and-found agent with its own email address. You write what you found or what you lost. It compares the mails, and when two reports fit, it asks the person who lost the item for a detail that only the owner can know. It introduces two people only after one has named the detail, the finder has read it and found it right, and both have said yes.

**Try it:** LIVE_LINK. No sign-up and no key. You write the mails of both people, and you see what the agent knows and what it refuses to tell them.

## The problem

Lost items are announced in group chats and on notice boards. A post with a photo tells everybody what to claim. A post without one is no use. Both put somebody's phone number in public.

Finders keeps the one fact that makes the difference, the detail, and uses it as the question.

## What happens

1. Sam writes: *I found a black wallet in the library yesterday. It has a red fox sticker on the back.* The agent thanks Sam and says it will keep the detail to itself.
2. Ola writes: *I lost my black wallet in the library yesterday.* The two reports fit, so the agent asks Ola for a detail she has not told yet. The question is the same for every item, so it is not a hint.
3. Ola answers: *There is a fox sticker on the back.* Only now does Sam hear that somebody is there, and reads those words.
4. Sam has the wallet in hand and can see if the words are true. Both reply YES, and each gets the other's address. Or Sam replies *DROP front desk*, and Ola gets the place but never learns who found it.
5. The agent deletes both reports. A number, the kind of item, the date and "closed" stay.

## Rules it keeps

| Rule | Where | Test |
| --- | --- | --- |
| No sentence contains the detail, or says that it exists in this item | `agent.js` | 2,000 random conversations, and "both questions are the same whatever the secret is" |
| No address leaves before both said yes. A last check stops the mail if a later edit breaks this | `guard` in `agent.js` | "no mail before the introduction..." |
| Two answers per claim, one claim per address and item | `answer`, `search` | "the same address gets one claim per item" |
| After three failed claims, only a report that names the detail unasked goes on | `search` | "after three failed claims..." |
| A list of guesses, or only a colour, is no proof. Nor is a word the owner already wrote in the report | `proves` in `match.js` | "guess lists and colours alone prove nothing", "what the owner already wrote..." |
| The rules only decide who gets to the finder. The finder sees the owner's words, without links, addresses or numbers, and can say no | `passed`, `plain` | "the finder reads the owner's words...", "when the finder says the words are wrong..." |
| A claim nobody answers ends after two days, so it cannot block the item | `tidy` | "somebody who claims it and then says nothing..." |
| Orders inside a mail are just text. There is no model to talk into anything | all | "instructions inside a mail are just text" |
| Finished reports are deleted | `forget` | "when it is over, addresses and details are gone" |

Each of these tests was also run with its rule taken out, to see it fail.

## How it is built

```
public/engine/extract.js   mail -> kind, item, colours, brand, places, day, private details
public/engine/match.js     do two reports fit (points), does an answer prove the detail
public/engine/agent.js     (state, mail) -> (state, mails to send). One pure function
public/                    the page. It runs the same engine in the browser
server/inbox.js            the same engine behind a real mailbox (Agentboxd webhook)
server/store.js            one JSON value in Redis, changed under a lock
api/                       two Vercel functions: inbound mail, public board
```

No dependencies, no build step, no language model at run time.

The real mailbox checks the signature and age of every webhook, reads the mail from the API, saves the new state together with the answers it owes, and only then sends them. If sending fails, the next delivery sends the rest. Each answer has an idempotency key, so nobody gets it twice. It never answers automatic replies.

## How well it reads

Other models, which had not seen the code, wrote 40 pairs of mails at a time: one from the finder, one from the owner, and the owner's answer to the question. A further model, or in set 1 the same one, played a stranger and wrote false answers. In sets 2 and 3 it had read only the owner's report. This is each set the first time it was run:

| Set | Reports connected to the question | Owners accepted | False answers that passed | What happened next |
| --- | --- | --- | --- | --- |
| 1 | 14 of 40 | 7 of 40 | 1 of 33 | used to fix the rules |
| 2 | 22 of 40 | 20 of 40 | 11 of 105 | used to fix the rules |
| 3 | 28 of 40 | **24 of 40** | **10 of 130** | nothing. The rules have not changed since |

With the current rules, sets 1 and 2 give 30 and 36 owners of 40, and 0 of 96 and 5 of 180 false answers. Those numbers are flattering, because the rules were fixed with these mails. Set 3 is the honest one.

In set 3 the first two mails were enough for 24 owners. Most others failed because the finder never wrote "found", or because the item has no name in the list. The ten false answers that passed named something that is common for such an item, like a date inside a ring. They do not get an address: the finder reads the words first and can say no. The measurement ends before that step, so it does not show how many a person would stop.

## Run it

```
node --test                                        # needs Node 20 or newer, nothing to install
npx serve public                                   # the page and the demo
node scripts/eval.js                               # the measurement above
```

To give your copy its own mailbox:

1. Deploy the folder to Vercel and add a Redis store (`KV_REST_API_URL`, `KV_REST_API_TOKEN`).
2. Get a free key at [agentboxd.com](https://agentboxd.com), copy `.env.example` to `.env`, and fill in `AGENTBOXD_API_KEY` and `AGENTBOXD_WEBHOOK_SECRET` (any long random text).
3. `node --env-file=.env scripts/connect.js https://your-copy.example`
4. Add the two printed values, the key and the secret to the deployment.

You do not need any of this to judge the project. The page works without a key.

## What it cannot do

- It reads English with rules. An unusual description can be missed. Then the report just stays open.
- Somebody who saw the item can name the detail. One good question is not proof in court.
- One person with many addresses gets more than one try. That is why it stops asking after three failed claims.

## What I did not write

- The whole project (idea, code, texts and tests) was made with Claude Code (Claude Opus 5.5) working under my direction.
- The test mails and the false claims in `test/` were written by other models that had not seen the code.
- The wallet picture was generated locally with Z-Image-Turbo (Apache-2.0).
- Fonts: Overpass and Overpass Mono (SIL Open Font License), from Fontsource.
- Mail: [Agentboxd](https://agentboxd.com). Hosting: Vercel.

Made for Syntax Hacks 2026. First commit: 14 December 2026. MIT licence.