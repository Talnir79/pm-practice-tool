# Question bank: audit, pass/fail criteria, and graded examples

Reviewed 2026-12-15 from the point of view of a senior PM interviewer.

The numbers below come from `docs/question-bank-audit.md`, which `pnpm curate:questions` regenerates.

## 1. What was wrong with the bank

The source spreadsheet is crowd-sourced: candidates type in what they were asked. That makes it realistic, and also messy.

| Problem | What it looked like | Effect on practice |
| --- | --- | --- |
| Heavy duplication | The Google Maps parking question appeared 73 times in different wordings. Facebook Events goals appeared 35 times. Meta AI in Instagram DMs about 30 times. | A random draw kept serving the same handful of cases. 673 entries were rewordings of another entry. |
| Skewed categories | 1,016 of 1,570 product sense questions were labeled "Design a product". The importer labeled anything containing "design", "build", or "create" that way. | "Product strategy" and "Improve a product" practice was thin and partly mislabeled. Analytical thinking had only 8 experimentation and 43 diagnosis questions. |
| Not interview questions | Entries like "Preparing", "Behavioral", "First round", or a date. | The app could ask you to answer "10/27/2021". |
| Wrong interview type | Behavioral questions ("Tell me about a time...") and whole interview loops pasted into one cell ("1. Favorite product 2. Estimate G-Suite users 3. Design a health app"). | These can't be practiced as one product sense or analytical case. |
| Vague fragments | "Group travel", "Chat bot", "Update Craigslist", "What's your GTM plan?" | Most had a clearer duplicate. 32 without one were rewritten, 6 were dropped. |
| Company spellings | `meta`, `META`, `MEta`, `facebook`, `FaceBook`, `FB`... 185 distinct company values. | The company filter listed the same company up to eight times. Now 154, one spelling each, with Facebook merged into Meta. |
| Missing topics | Only 2 product sense questions about AI products. No AI evaluation or cost tradeoff questions. | AI product questions are now common in PM loops (Meta added a "Product Sense with AI" round for some roles). |

A note on vagueness: broad prompts like "Design a product for gardening" are realistic. Interviewers ask them on purpose, because scoping is part of the test. I only rewrote prompts that were fragments or had no clear ask. I didn't add detail that would do the candidate's scoping for them.

## 2. What changed

| | Before | After |
| --- | --- | --- |
| Total questions | 2,589 | 1,971 |
| Product sense | 1,570 | 1,201 |
| Analytical thinking | 1,019 | 770 |
| Dropped | | 730 (673 duplicates, 34 pasted loops, 23 non-questions, behavioral, or one-off) |
| Rewritten for clarity | | 32 |
| Added | | 112 |

New questions, by type:

- Product sense, AI products (design and improve): 18
- Product sense, improve (non-AI): 14
- Product sense, design for underserved users: 8
- Product sense, strategy (enter, compete, monetize, build vs partner): 20
- Analytical, diagnosis: 16
- Analytical, experimentation: 12
- Analytical, tradeoffs (including AI cost vs quality, speed vs accuracy): 8
- Analytical, metrics and goals for AI and newer products: 8
- Reported questions from Anthropic, OpenAI, Google, Meta, and Zoom interviews, as published by [IGotAnOffer](https://igotanoffer.com/en/advice/ai-product-sense-interview): 8

The questions I wrote have no company tag, because no company asked them. The 8 reported ones keep their company and a link to the source.

Every category now has at least 20 questions. Experimentation went from 8 to 25, diagnosis from 43 to 61, and tradeoffs from 48 to 78.

What I did not fix: "Design a product" is still the largest product sense category, at 73%. It looks bigger than before because the old importer filed anything it couldn't classify under "Product strategy" (309), and most of those were really design questions. The true strategy count was 76 before the 22 additions, now 98. Design questions are what real loops ask most often, so I left the balance, and the category filter lets you practice strategy on purpose.

## 3. Pass/fail criteria for a strong answer

These are the bar I'd hold a senior PM candidate to. Each criterion is a yes or no. The **gate** criteria decide pass or fail: miss any gate and the answer fails, however polished it sounds. The rest separate a pass from a strong pass.

### Product sense (design, improve, strategy)

| # | Criterion | Gate? |
| --- | --- | --- |
| PS1 | **Answers the question that was asked.** A design question ends in a product. An improve question names what's broken today. A strategy question ends in a clear recommendation (yes, no, or "yes, if"). | Gate |
| PS2 | **Picks one user segment and says why that one.** Not "everyone". The reason ties to need, size, or fit with the company. | Gate |
| PS3 | **Names one specific user problem**, grounded in a moment the user actually lives through, and says why it beats the other problems (how often, how painful). | Gate |
| PS4 | **Offers at least three genuinely different solutions** and picks one using stated criteria (impact, effort, fit with the problem). Three versions of the same idea don't count. | |
| PS5 | **Version one is concrete enough to sketch.** What the user sees and does, and what was cut. | |
| PS6 | **The success metric measures the chosen problem**, not generic engagement, and there's at least one guardrail. | Gate |
| PS7 | **One thread runs through it.** Segment, problem, solution, and metric all stay the same from start to finish. | |
| PS8 | **Owns decisions.** "I'd pick X because Y", not "we could do A, B, or C". | Gate |
| PS9 | **No invented facts.** Numbers are labeled as assumptions. | Gate |

### Analytical thinking: goals and metrics

| # | Criterion | Gate? |
| --- | --- | --- |
| AT1 | Explains why the product exists and who it serves, on every side of the ecosystem. | |
| AT2 | **The north star is a behavior with a population and a time window** ("weekly users who complete X"), with a reason it beats one alternative. | Gate |
| AT3 | The metric tree links inputs to the north star with cause and effect, not a list of metrics. | |
| AT4 | **At least one guardrail** names the main way the product could "win" while hurting users or the business. | Gate |
| AT5 | **The goal is specific, time-bound, and something the team can move**, with an assumed baseline. | Gate |
| AT6 | Makes a tradeoff call and says what evidence would change it. | |

### Analytical thinking: diagnosis ("metric X dropped, why?")

| # | Criterion | Gate? |
| --- | --- | --- |
| DX1 | **Pins down the metric first**: exact definition, size of the drop, timeframe, sudden or gradual. | Gate |
| DX2 | **Rules out a data or logging problem** before chasing product causes. | Gate |
| DX3 | Separates internal causes (launches, bugs, pricing) from external ones (seasonality, competitors, outages, news). | |
| DX4 | **Segments the drop** (platform, country, new vs returning users, funnel step) to find where it lives. | Gate |
| DX5 | Ranks hypotheses by likelihood and names the data that would confirm or kill each. | |
| DX6 | Ends with an action: what to do now, and what to do if the top hypothesis is confirmed. | |

### Experiments and tradeoffs

Use AT1 to AT6, plus: states the decision rule before looking at results (what result means ship), and checks for novelty effects, network effects between test groups, and whether the result holds across key segments.

## 4. Graded example answers

### How these were made, and the limit of this test

The app's Example mode generates answers with Gemini, and this review had no Gemini key. So I wrote four answers myself, following the app's exact Example instructions (`src/ai/prompts/example.ts`): seven fixed sections in a fixed order, 80 to 180 spoken words each, first-person decisions, no invented facts. I then graded them against the criteria above.

This tests the **shape the app forces on every answer**, which applies whatever model fills it in. It does not test Gemini's writing. To grade real Gemini output, run `scripts/sample-examples.mjs` (see the end of this file) and grade the results with the same tables.

I picked one question that fits each framework well and one that doesn't, to see whether the fixed structure holds up.

Each section below shows the section title the app forces, then the spoken answer. The app also returns assumptions, decision criteria, and tradeoffs per section; I've left those out to keep this readable, except where they affect the grade.

---

### Example A: "Design a product that helps people reduce food waste at home." (product sense, design)

**1. Framing and game plan.** I'll treat this as a new standalone consumer app in the US, mobile first, with no company constraint. I'll spend a minute on why this matters, pick a user group, find their sharpest problem, compare a few solutions, and scope a first version with a metric. I'm assuming we want something a small team can ship in a quarter.

**2. Product motivation.** People throw out food they paid for, and most of them feel bad about it. The waste happens at home, out of sight, in small amounts, which is why it's hard to fix: no single moment feels urgent. My mission statement: help households eat what they buy.

**3. User segmentation.** I see three groups: busy families with kids, young professionals living alone or with roommates, and retirees. I'll pick busy families. They buy the most food, plan meals under time pressure, and kids make demand unpredictable. If we help them, the savings are large enough to notice.

**4. Prioritized problem.** Walking through a family's week: they shop on Sunday, cook through Wednesday, and by Thursday plans fall apart. The problems: buying more than they need, forgetting what's in the fridge, and not knowing what to cook with leftovers. I'll prioritize forgetting what's in the fridge. It happens every week, it's the direct cause of spoilage, and the other two get easier once it's solved.

**5. Solutions and prioritization.** Option one: a receipt scanner that builds a fridge inventory and sends "use it soon" nudges. Option two: a smart fridge camera. Option three: a weekly "use it up" dinner plan built from what's left. The camera is high impact but needs hardware. I'll pick the receipt scanner plus nudges: low effort, directly fixes the forgetting problem, and it sets up option three later.

**6. Version one.** You photograph your grocery receipt. The app lists items with typical shelf life, which you can edit with one tap. Two days before something is likely to spoil, you get one nudge with a simple recipe idea. I'm cutting barcode scanning, family sharing, and store integrations. I'll launch through parenting communities and grocery-savings creators. The main risk is people stop scanning receipts; I'll watch that closely.

**7. Success metrics and risks.** North star: share of scanned items marked "used" rather than "tossed", per household per week. Leading signal: households scanning two receipts in their first two weeks. Guardrail: nudge opt-out rate, because too many nudges will kill the habit. Risk: shelf-life estimates are wrong and users stop trusting them; editable dates and conservative estimates help.

**Grade: Pass (strong).**

| Criterion | Result | Note |
| --- | --- | --- |
| PS1 answers the question | Yes | Ends in a product. |
| PS2 one segment, with reason | Yes | Busy families, with volume and unpredictability as reasons. |
| PS3 one problem, prioritized | Yes | Forgetting what's in the fridge, chosen by frequency and as the root cause. |
| PS4 three distinct solutions | Yes | Software, hardware, planning: different approaches. |
| PS5 concrete v1 | Yes | Clear flow and clear cuts. |
| PS6 metric fits the problem | Yes | "Used vs tossed" measures waste directly, plus a guardrail. |
| PS7 one thread | Yes | |
| PS8 owns decisions | Yes | |
| PS9 no invented facts | Yes | No statistics claimed. |

What an interviewer would still push on: self-reported "used vs tossed" is easy to game and hard to collect. A sharper answer would admit that and suggest a proxy, like repeat purchases of the same item.

---

### Example B: "Netflix is considering live sports. Should it go all in? Make a recommendation." (product sense, strategy)

**1. Framing and game plan.** This is a strategy question, so I'll end with a recommendation. I'll look at why Netflix would want this, which viewers matter, what problem live sports solves for them, the options, and a first move.

**2. Product motivation.** Netflix's growth now depends on keeping subscribers and selling ads. Live sports are one of the few things people still watch live, which makes them valuable for both. The risk is cost: rights are expensive and often lose money for the buyer.

**3. User segmentation.** Segments: existing subscribers who also pay for a sports service, cord-cutters who left cable but miss sports, and non-subscribers who'd join only for sports. I'll focus on cord-cutters, because winning them grows subscribers and they already show willingness to pay.

**4. Prioritized problem.** Cord-cutters juggle several apps and subscriptions to follow one season, and they miss games because rights move around. I'll prioritize "I can't find where my game is", because it happens every week of a season.

**5. Solutions and prioritization.** Option one: buy full-season rights to one league. Option two: a few marquee events a year. Option three: partner with leagues for in-app highlights and companion content without live rights. I'll pick marquee events: lower cost, and they test demand before a big bet.

**6. Version one.** Three to five marquee live events in the first year, with a reminder flow and a replay available right after.

**7. Success metrics and risks.** Metric: new subscribers attributed to each event and how many are still subscribed 90 days later. Guardrail: streaming quality during live peaks. Risk: a technical failure in front of a huge audience.

**My recommendation, stated plainly:** don't go all in. Run a marquee-events test for a year, and decide on full-season rights based on 90-day retention of the people who joined for those events.

**Grade: Fail (borderline).**

| Criterion | Result | Note |
| --- | --- | --- |
| PS1 answers the question | Partly | The recommendation exists but lands after section 7, outside the fixed structure. In the app, there is no section for it, so it would likely be buried inside "Version one" or lost. |
| PS2 one segment, with reason | Yes | |
| PS3 one problem, prioritized | Weak | "Can't find where my game is" is a real problem, but it isn't what decides this strategy question. The format pushed the answer toward a user problem when the real question is economic. |
| PS4 three distinct solutions | Yes | |
| PS5 concrete v1 | Yes | |
| PS6 metric fits the problem | Yes | 90-day retention of event joiners is the right decision metric. |
| PS7 one thread | Partly | The "find my game" problem disappears by section 5. |
| PS8 owns decisions | Yes | |
| PS9 no invented facts | Yes | |

Why it fails: the fixed seven sections are a design framework. A strategy question needs sections like "options", "what you'd have to believe", "risks and cost", and "recommendation". The answer above is decent thinking forced into the wrong shape, and a candidate copying it would learn the wrong shape. This is a problem with the prompt, not the model. Strategy questions make up about 8% of product sense questions in the bank.

---

### Example C: "You are a Meta PM for AI chat. How would you define success and set goals for it?" (analytical, goals)

**1. Framing.** I'll take Meta AI chat inside Messenger and WhatsApp, globally, already launched. I'll explain why Meta built it, pick a north star, break it into a metric tree, set a goal, cover tradeoffs, and recommend.

**2. Product and ecosystem rationale.** For users, it answers questions and helps with tasks without leaving the chat they're already in. For Meta, it keeps time and intent inside its apps, and it can later help businesses answer customers. The ecosystem includes users, businesses, and Meta's integrity teams, who care about harmful answers.

**3. North-star metric.** Weekly users who have at least one AI conversation they don't abandon midway, meaning they send a follow-up or react positively. I prefer this to total messages, because a confused user also sends lots of messages.

**4. Metric tree.** Weekly successful AI users equals people who see an entry point, times those who start a chat, times those whose chat succeeds, plus returning users. Inputs: entry-point placement, answer quality (rated helpful), and response speed. Answer quality drives both success and return.

**5. Goal or diagnosis logic.** Assuming today about 30% of weekly chat starters have a successful conversation, I'd set a goal of 38% by end of next half, driven mostly by answer quality on the top 20 question types. That's influenceable by the team and measurable weekly.

**6. Tradeoffs.** More prominent entry points raise starts but may annoy people who never want AI in their chats. Guardrails: messages between people per user should not drop, and harmful-answer reports per thousand conversations should stay flat. Cost per conversation is a third guardrail.

**7. Recommendation.** Focus the half on answer quality for the most common question types rather than wider placement. I'd revisit if successful conversations rise but return rates don't, which would mean the product is useful once but not habit-forming.

**Grade: Pass (strong).**

| Criterion | Result | Note |
| --- | --- | --- |
| AT1 why it exists, ecosystem | Yes | Users, Meta, businesses, integrity. |
| AT2 north star as a behavior | Yes | Population, time window, and reason over an alternative. |
| AT3 causal tree | Yes | |
| AT4 guardrail | Yes | Three, each tied to a real failure mode, including cost. |
| AT5 specific goal | Yes | Baseline labeled as an assumption. |
| AT6 tradeoff call | Yes | And what would change it. |

What an interviewer would push on: "successful conversation" depends on a definition that needs careful logging (what counts as a positive reaction?). A top answer would spend one sentence on how to validate that definition.

---

### Example D: "Checkout conversion on an e-commerce site dropped 5% overnight. Walk through your diagnosis." (analytical, diagnosis)

**1. Framing.** I'll assume conversion means orders divided by sessions that reached the cart, measured daily, and the drop is 5% relative, from one day to the next. A sudden overnight drop points to something that changed, not a slow trend.

**2. Product and ecosystem rationale.** Checkout is where revenue happens, so even 5% matters. Players: shoppers, the payments provider, fraud tools, and any third-party scripts on the checkout page.

**3. North-star metric.** The north star for checkout is completed orders per cart session. That's the metric that dropped, so I'll keep it as the anchor.

**4. Metric tree.** Conversion breaks into steps: cart to checkout start, checkout start to payment entered, payment entered to payment approved. I'll find which step fell.

**5. Goal or diagnosis logic.** First, rule out logging: did a release change event tracking? Then segment by platform, browser, country, and payment method. Then check internal changes in the last 24 hours (releases, pricing, fraud rules) against external ones (a payment provider outage, a holiday). My top hypothesis is a release or fraud-rule change, because the drop was overnight.

**6. Tradeoffs.** If a fraud rule is the cause, loosening it recovers conversion but raises chargebacks. I'd loosen it for low-risk segments first.

**7. Recommendation.** Roll back the most recent checkout change if one lines up with the drop, while the analysis continues.

**Grade: Pass (weak).**

| Criterion | Result | Note |
| --- | --- | --- |
| DX1 pins down the metric | Yes | |
| DX2 rules out data issues | Yes | |
| DX3 internal vs external | Yes | |
| DX4 segments the drop | Yes | |
| DX5 ranked hypotheses with confirming data | Partly | One top hypothesis, but no ranking of the others and no data named to confirm each. |
| DX6 ends with an action | Yes | |

Why only a weak pass: sections 2 and 3 (ecosystem rationale, north star) are required by the format but add little to a diagnosis question, and they eat time a real candidate would spend on hypotheses. All the actual diagnosis is squeezed into section 5. A candidate learning from this would under-invest in the most important part. Diagnosis questions make up about 8% of analytical questions in the bank.

---

### What the grades say

| Example | Question type | Fits the app's framework? | Grade |
| --- | --- | --- | --- |
| A | Design | Yes | Strong pass |
| B | Strategy | No | Fail (borderline) |
| C | Goals and metrics | Yes | Strong pass |
| D | Diagnosis | Partly | Weak pass |

The pattern: Example mode is good for the question types its framework was built for, and it teaches the wrong shape for the rest. The cause is in the prompt: `buildExamplePrompt` takes only the mode (`ps` or `at`), never the question's category, and the schema requires the same seven phases every time.

Recommended fix (not in this PR): give each category its own section list. For example, strategy gets framing, options, what you'd have to believe, risks and cost, and recommendation. Diagnosis gets clarify the metric, rule out data issues, segment, ranked hypotheses, and action. Pass the category into the prompt. The bank now has trustworthy categories, which this fix needs.

## 5. Grading real Gemini output

`scripts/sample-examples.mjs` asks a running copy of the app for Example answers to a fixed set of questions, one per category, and saves them as Markdown for grading.

```bash
pnpm dev                                # in one terminal, with GEMINI_API_KEY set
node scripts/sample-examples.mjs        # in another; writes docs/example-samples/
```

It runs eight questions, which uses eight requests from the Gemini free tier. Grade each saved answer with the tables in section 3.
