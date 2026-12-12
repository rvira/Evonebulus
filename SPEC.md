# Home Turf: Spec

**Pitch:** Chains have marketing teams; local shops have Home Turf. An Orange County owner enters their business. A **Claude agent** decides what to research and drives Tavily to find the chains nearby, where they fall short, and the local events and programs the owner can use. It then writes a one-page, cited **battle plan**.

**Event:** Claude Community x Tavily Build Day, Irvine, 12 Dec 2026, Main Street track.

## 1. User and problem
- **User:** the owner of an existing independent OC **retail store or restaurant** (including cafes and food and drink) that competes with a national chain nearby. Other kinds of business are out of scope.
- **Problem:** chains outspend them on marketing. Locals have real advantages (community, personal service, flexibility) but no time to research where the chains fall short.
- **Promise:** a battle plan in about 90 seconds, with every claim linked to a source.

## 2. User flow
0. **Log in:** with any username and password (placeholder). A returning user lands on their **dashboard** (section 2b). A new username goes through steps 1 and 2 once to register their business.
1. **Enter:** business name and OC city, plus an optional website or Yelp/Google link.
2. **Confirm:** one quick, direct Tavily search finds the business and shows a card with its name, **type (Retail or Restaurant)**, category, address, rating and a source link. The owner clicks "That's me" or corrects the type and category. If it isn't retail or a restaurant, the app says it's out of scope.
3. **Agent research (live):** the feed shows each step the agent takes, including its short reasoning and every Tavily call (for example "Searching: Starbucks Tustin Newport Ave reviews complaints").
4. **Battle plan:** cards with numbered citations.

## 2b. Login and dashboard

**Login (placeholder, out of scope):**
- The login form accepts **any username and password**. No validation, no password storage.
- On submit the server sets a cookie, `ht_user=<username>`, and the dashboard reads it. If the cookie is missing, the user is sent back to `/login`.
- User profiles are stored under `user:<username>` in the store (section 5) as `{ username, business: { name, city, type, category, address } }`. A username seen for the first time goes through business setup (flow steps 1 and 2).
- A **"Demo login"** button logs in as `demo`, which is already set up with Kéan Coffee.
- This is not real security. It's only for the hackathon demo, even though the app is public on Vercel.

**Dashboard (`/dashboard`): kept simple, just two parts**
```
+--------------------------------------------------------------+
| Home Turf · Kean Coffee, Tustin                    [More v]   |
+--------------------------------------------------------------+
|  BUSINESS HEALTH                                             |
|  ●  STABLE, under some pressure          updated 3 min ago ↻ |
|  "Your reviews (4.6) still beat the nearby Starbucks (4.0),  |
|   but a boba chain opening 0.4 mi away targets your          |
|   afternoon crowd. Tustin's holiday market next weekend is   |
|   your best chance to win them early." [2][5]                |
|  Do this first: book a stall at the Dec 20 Tustin market.    |
+--------------------------------------------------------------+
|  WHAT'S HAPPENING (highest priority first)                   |
|  ▼ HIGH   Boba chain opening 0.4 mi away          Dec 9  NEW |
|  ▲ HIGH   Tustin holiday market, Dec 20           Dec 8      |
|  ▼ MED    CA minimum wage rises Jan 1             Dec 3      |
|  ▲ MED    r/tustin thread asking for quiet study cafes Dec 7 |
|  ▲ LOW    OC SBDC free marketing workshop          Dec 2      |
|  ...                                                         |
+--------------------------------------------------------------+
```

**1. Top panel: Business health.** This is a general assessment of how the owner's business is doing right now.
- **Status:** one of four, each shown with a colored dot:
  - **Strong** (green)
  - **Stable** (blue)
  - **Under pressure** (amber)
  - **At risk** (red)

  A short qualifier can follow, as in "Stable, under some pressure".
- **Summary:** 2 or 3 plain-English sentences written by Claude, with citations, covering the biggest threat, the biggest opportunity and how the business compares with the chains nearby.
- **Do this first:** one line naming the single most important action. Clicking it opens that event's reaction brief.
- **Freshness:** "updated 3 min ago", plus a small ↻ icon that runs **Refresh my intel**. On the first visit the panel shows the **Generate my intel** button instead.
- **How it's produced:** the classify-and-assess Claude call in each refresh also returns a `health` object, so it costs no extra call. It's based on the current events, the review comparison and the knowledge base. A rubric guides the status: for example, any unanswered **High threat** means at best "Stable, under pressure", and two or more means "Under pressure" or worse. Claude may adjust the status, but it must explain why in the summary.
- **Stored** under `health:<username>` as `{ status, qualifier, summary, top_action: { text, change_id }, counts: { high_threats, high_opps, total }, sources[], updated_at }`.

**2. Event list: "What's happening".** These are all recent events (the last 30 days), **highest priority first** (see Sorting below).
- Each event is **one compact row**: a direction arrow and color (▼ red Threat, ▲ green Opportunity), a magnitude badge (HIGH, MED or LOW), the headline, the date, and a NEW tag when it applies.
- **Clicking a row opens the event detail view** (it expands in place, so the list stays visible). See "Event detail" below.
- If there are more than 15 events, a "Show more" link loads the rest.

**Event detail (opened by clicking an event):**
```
▼ THREAT · HIGH · confidence med                      Dec 9 · [source]
Boba chain opening 0.4 mi away
What happened: A national boba chain filed for a storefront at ... [3]
Why it matters to you: same plaza, targets your 2 to 5 pm student crowd [3][6]

MITIGATE THE DAMAGE                       (CAPITALIZE ON IT for opportunities)
 1. Launch a 2 to 5 pm "study hour" deal before their opening.   Effort: low · Impact: high
 2. Add 2 cold tea or matcha drinks to compete on their menu.    Effort: med  · Impact: med
 3. Push loyalty cards to the student regulars this week.        Effort: low  · Impact: med
 Expected upside: keep most afternoon regulars through the opening month

[Dig deeper: research a full plan]   [Ask about this event...]
```
- **Details:** the direction, magnitude, confidence, date, source link, **What happened** (2 or 3 sentences with citations) and **Why it matters to you**.
- **Recommended actions, framed by direction:**
  - **Opportunity:** a **"Capitalize on it"** heading, with actions that **maximize profit** from the event (for example extra staff and a pop-up menu for a nearby festival, or applying for a grant).
  - **Threat:** a **"Mitigate the damage"** heading, with actions that **limit the loss** (for example locking in regulars before a rival opens, or adjusting prices before a wage increase).
  - Each event gets **2 or 3 actions**, each with an effort level (low, med or high), an expected impact (low, med or high) and, where it's relevant, a deadline ("before Dec 20").
  - The heading ends with one **expected upside** line for opportunities, or **damage limited** line for threats.
- **Where the actions come from (decision: a hybrid):**
  - **Precomputed when the event is classified.** The same Claude call that labels the event also writes its 2 or 3 actions, so they show **instantly on click**, with no extra Tavily or Claude cost. This matters because owners will click many events and the dashboard auto-refreshes.
  - **Researched on demand.** **Dig deeper** (and **Ask…**) runs the agent in **reaction mode** (section 3). It does fresh Tavily research specific to this event (rival's menu and prices, event vendor sign-up pages, grant deadlines) and returns a longer, fully cited capitalize or mitigate plan in the drawer.
  - **Why the hybrid:** precomputing everything in depth would cost about 6 Tavily calls per event per refresh, which is wasteful because most events are never opened. Generating everything only on click would mean a 30 to 45 second wait on every click, which feels slow in a demo. The hybrid gives instant answers, with depth only where the owner shows interest.

**Moved off the main page** (behind the **More ▾** menu or opened on demand):
- **Market scorecard:** the 4b metric tiles, on their own page (`/scorecard`).
- **Full battle plan:** on its own page (`/plan`).
- **Filters** (direction, magnitude, type, date): a small "Filter" link above the list that's collapsed by default.
- **Data sources:** the knowledge base status and the last refresh log, on their own page (`/sources`).
- **Reaction brief:** a drawer that opens only after clicking **How should I react?** (see Side panel below).
- **Log out**.

**Refresh my intel (on-demand business intelligence):**
The owner can pull the latest events for their own business at any time, without waiting for the daily job.

- **First visit (empty state):** a new business has no changes yet, so the feed area shows one large **"Generate my intel"** button with the line "We'll scan news, Reddit, reviews and city sources for [business] in about a minute." The demo account is pre-seeded, so judges see a full feed right away.
- **Afterwards:** the header button reads **"Refresh my intel"**, with "Last refreshed 2h ago" next to it.
- **What it runs:** `GET /api/refresh-business` runs the same per-business pass as the daily job, scoped to this business:
  1. Read the latest knowledge base entries for its industry and city (no Tavily cost).
  2. Run **4 to 6 Tavily searches in parallel**, limited to recent results (`time_range: week`, falling back to `month` on first run): new competitors in its category and city, news on its named chain rivals, local buzz on its city subreddit, its own recent reviews, upcoming local events, plus new programs or regulations for its industry.
  3. Remove duplicates by URL against existing changes.
  4. Make **one Claude call** to classify and assess the new items (direction, magnitude, confidence, rationale, using the rubric below) and rewrite the **Business health** panel.
  5. Save the new changes and return them.
- **Streams progress** (NDJSON, like `/api/plan`) as a thin progress line under the Business health panel. For example: "Searching new openings in Tustin…", "Reading r/tustin…", "Classifying 9 new items…". The result is "7 new changes: 1 High threat, 2 Medium opportunities…".
- **Feed update:** new cards slide into their sorted position and carry a **NEW** tag until the owner's next visit. Nothing is deleted. Old changes age out after 90 days.
- **Auto-refresh every 5 minutes while logged in:**
  - Implemented **in the browser**: the dashboard runs a 5-minute timer that calls `/api/refresh-business?mode=auto`.
  - It **only runs while the dashboard tab is open and visible** (Page Visibility API). The timer pauses when the tab is hidden or the user logs out. When the tab is visible again and the last refresh was more than 5 minutes ago, it refreshes immediately.
  - Auto-refreshes are quiet: a small "Checking for updates…" spinner in the header, and a toast such as "2 new changes" only when something is found.
  - **No double-charging:** the server stores `last_refresh:<username>`. If another tab or call refreshed less than 4.5 minutes ago, it returns the cached result without calling Tavily.
- **Light vs full refresh (keeps the cost down):**
  - **Auto (light), every 5 min:** **2 Tavily searches** (`search_depth: basic`, `time_range: day`), rotating through the 6 topics so each topic is covered every 15 minutes. **The Claude call is skipped when there are no new URLs.**
  - **Manual (full), button or first visit:** all 4 to 6 searches (`advanced`, `time_range: week`) plus 1 Claude call.
- **Manual cooldown:** 2 minutes between manual refreshes. Auto-refresh doesn't count toward it and isn't blocked by it.
- **Budget per logged-in hour (one user):**

  | Mode | Tavily searches/hr | Tavily credits/hr* | Claude calls/hr |
  |------|-------------------|--------------------|-----------------|
  | Full refresh every 5 min (naive) | 48 to 72 | 96 to 144 | 12 |
  | **Light auto-refresh (this spec)** | **24** | **24** | **0 to 12** (only when there's something new; usually 1 to 3) |

  \*Basic search costs 1 credit and advanced costs 2. At about 24 credits an hour, the free Tavily tier (1,000 credits a month) covers about 40 logged-in hours. Good for the hackathon, but a real launch would need a paid plan.
- **Safety cap:** 300 Tavily searches per business per day (about 12 logged-in hours). After that, auto-refresh pauses and the header says "Auto-refresh paused for today". `DEMO_NO_COOLDOWN=1` lifts the caps for the demo account.
- **Errors:** if Tavily or Claude fails partway, any changes already classified are kept and the panel says what failed. The cooldown isn't charged for a failed run.

**Change feed: classify and assess.** Claude labels every change on two axes, with a one-line rationale:

| Axis | Values | Meaning |
|------|--------|---------|
| **Direction** | **Opportunity** (estimated positive impact) or **Threat** (estimated negative impact) | Claude picks the dominant direction. If a change has both sides, the rationale names the other side (e.g. "Threat: new chain nearby; upside: more foot traffic to the plaza"). |
| **Magnitude** | **High**, **Medium** or **Low** | High: it directly hits this business's core customers or revenue soon, for example a same-category rival within about 1 mile, a rule that changes costs or operations, or a large event next door. Medium: a real effect, but indirect, further away or further off. Low: worth knowing, little expected effect. |
| **Confidence** | high, med or low | How solid the evidence is (an official source or several sources means high; one Reddit thread means low). Shown small, so the owner can tell a rumour from a fact. |

**Row design:**
- **Color by direction:** Threat is red (`▼`), Opportunity is green (`▲`).
- **Strength by magnitude:** High is a solid colored badge, Medium a tinted badge, and Low an outline badge with muted text.
- Collapsed rows show only the arrow, the badge, the headline, the date and the NEW tag. Everything else appears when the row is expanded.

**Sorting and filtering:**
- **Default sort is by impact:** High, then Medium, then Low. Within the same magnitude, Threats come before Opportunities. Ties are broken by most recent.
- **Filters** (behind the collapsed "Filter" link): Threats or Opportunities; High, Med or Low; change type (Competitor opening or closing, Chain move, Local event, Program or grant, Regulation, Local buzz, Review shift); and a date range (7, 30 or 90 days). All filtering happens in the browser.

**Reaction drawer (hidden until used):** clicking **"How should I react?"**, sending a question, or clicking **Do this first** slides a drawer in from the right. Closing it returns to the clean dashboard. It first streams the **live agent steps** (each search and page read as it happens). The agent then runs in **reaction mode** (section 3) for that change, and the panel shows the cited brief:
- what changed and how sure we are [n]
- the likely impact on this business, which confirms or corrects the direction and magnitude label [n]
- a **Capitalize on it** (opportunity) or **Mitigate the damage** (threat) plan: 3 to 5 researched actions, each with effort, expected impact, a deadline and who to contact where relevant [n]
- optional ready-to-post copy
- sources

Briefs are saved under `briefs:<change_id>`, and the panel lists earlier briefs for that card.

**Where the changes come from:** the daily job (section 5b) has a second pass for each registered business:
1. Filter the knowledge base entries to the business's industry, category and city (plus neighbouring cities).
2. Run 2 or 3 extra Tavily searches for each business, covering new competitors in its category and city, news about its named chain rivals, and shifts in its own reviews.
3. Make one Claude call per business that **classifies and assesses** each relevant item (direction, magnitude, confidence and rationale, using the rubric above), **writes its details and its 2 or 3 capitalize or mitigate actions**, drops irrelevant items, and **updates the business health assessment** (`health` object).

The results are saved under the `changes:<username>` key. **Change schema:**
```json
{
  "id": "chg_…",
  "username": "demo",
  "kb_entry_id": "kb_…",
  "type": "competitor_opening | competitor_closing | chain_move | local_event | program | regulation | local_buzz | review_shift",
  "headline": "Boba chain opening 0.4 mi away",
  "summary": "One line on what happened.",
  "url": "https://…",
  "published": "2026-12-09",
  "direction": "opportunity | threat",
  "magnitude": "high | medium | low",
  "confidence": "high | med | low",
  "rationale": "Why it matters to this business, naming the other side if mixed.",
  "what_happened": "2 or 3 sentences with [n] citations.",
  "actions": [
    { "text": "Launch a 2 to 5 pm study-hour deal", "effort": "low", "impact": "high", "deadline": "2026-12-15" }
  ],
  "outcome": "Expected upside (opportunity) or damage limited (threat), one line.",
  "created_at": "2026-12-12T14:04:00Z"
}
```
`GET /api/changes` returns the changes already sorted by impact (High, Medium, Low; Threats first; then newest).

**APIs (in addition to section 5):** `POST /api/login` (any credentials), `POST /api/logout`, `GET /api/refresh-business?mode=auto|full` (streams; returns a cached result if refreshed less than 4.5 min ago, and 429 with `retry_after` during the manual cooldown or after the daily cap), `GET /api/me`, `PUT /api/business`, `GET /api/changes`, `GET /api/health`, `GET /api/react?change_id=&question=` (streams like `/api/plan`), `GET /api/briefs?change_id=`.

## 2c. Agentic architecture (overview)

**Principle:** use an **agent** (Claude choosing its own tools in a loop) only where the research path depends on what it finds and a person is waiting for depth. Use a **fixed pipeline** (plain code, plus one structured Claude call) where the work is repetitive, scheduled or budget-sensitive. Everything shares **one agent runtime** and **one tool registry**, so there's a single loop to build.

```
                 TRIGGERS                                  WORKERS                                    STORES (Upstash Redis / seed fallback)
 ┌──────────────────────────────┐
 │ Onboarding "Find my business" │──► [P1 Lookup]  code: 1 Tavily search ─► Claude Haiku (extract) ──────► user:<u>
 └──────────────────────────────┘
 ┌──────────────────────────────┐                ┌──────────────────────────── Collector (code) ───────────────┐
 │ Vercel Cron, daily 6 AM PT    │──► [P2 Daily]─►│ query planner (templates × topics × industry/city)          │
 │ "Generate/Refresh my intel"   │──► [P3 Full] ─►│ ─► Tavily search ×N in parallel ─► dedupe vs seen URLs       │──► kb:<industry>
 │ Browser timer, 5 min, visible │──► [P4 Light]─►│ (light: 2 basic searches, rotating topics; stop if no new)  │
 └──────────────────────────────┘                └──────────────────────────────┬──────────────────────────────┘
                                                                                ▼
                                                  [A1 Analyst]  one Claude call, forced tool submit_assessment:
                                                  classify (direction, magnitude, confidence, rationale)
                                                  + what_happened + 2-3 capitalize/mitigate actions
                                                  + Business health (status, summary, do-this-first)       ──────► changes:<u>, health:<u>
 ┌──────────────────────────────┐
 │ "Generate full battle plan"   │──► [A2 Scout agent]  Claude tool loop ≤12 calls ─ tools: kb_lookup,       ──────► plan:<u>
 └──────────────────────────────┘     tavily_search, tavily_extract, get_profile, (distance, crawl) ─► submit_battle_plan
 ┌──────────────────────────────┐
 │ "Dig deeper" / "Ask…" / "Do   │──► [A3 Responder agent] Claude tool loop ≤6 calls ─ tools: get_event,      ──────► briefs:<change_id>
 │  this first"                  │     kb_lookup, tavily_search, tavily_extract ─► submit_reaction_brief
 └──────────────────────────────┘
 All workers stream NDJSON progress events to the browser (step, tool_call, tool_result, result, error).
```

**Workers:**

| ID | Name | Kind | Trigger | Claude model | Tavily per run | Output |
|----|------|------|---------|--------------|----------------|--------|
| P1 | Lookup | Fixed pipeline | Onboarding submit | Haiku 5.5 (fast extraction) | 1 search | business profile |
| P2 | Daily intel | Fixed pipeline | Vercel Cron, daily | Sonnet 5.5 via A1 | about 15 to 25 searches + a few extracts | KB entries, then a per-business pass for each user |
| P3 | Full refresh | Fixed pipeline | First visit or the refresh button | Sonnet 5.5 via A1 | 4 to 6 advanced searches | new changes and health |
| P4 | Light refresh | Fixed pipeline | 5-min browser timer (visible tab) | A1 only if there are new URLs | 2 basic searches | new changes and health |
| A1 | Analyst | **Single structured LLM step** (no tool choice; forced `submit_assessment`) | Called by P2, P3, P4 | Sonnet 5.5 | 0 | labels, actions and health |
| A2 | Scout agent | **Agentic** (Claude picks tools, at most 12 calls, about 90 s) | "Generate full battle plan" | Sonnet 5.5 | about 6 to 12 | battle plan and scorecard |
| A3 | Responder agent | **Agentic** (at most 6 calls, about 45 s) | Dig deeper, Ask…, Do this first | Sonnet 5.5 | about 3 to 6 | capitalize or mitigate brief |

**Why each choice:**
- **Scout and Responder are agentic** because their next search depends on the last result. For example, it finds the rival's name, then searches that rival's menu, then reads the event vendor page. These run only when a person asks, so the variable cost is fine.
- **The refreshes are fixed pipelines** because they run often (every 5 minutes), need a predictable Tavily budget, and only need to cover known topics. Templates beat an agent there.
- **The Analyst is one forced-tool Claude call** because classification needs to be consistent and cheap. A single call returns strict JSON for every new item, plus the health panel and the quick actions.
- **Lookup uses Haiku** because it's pure extraction and should take under 2 seconds.

**Shared code (what actually gets built):**
- `lib/agent.js`: `runAgent({ system, userMsg, tools, finalTool, maxCalls, deadlineMs, onEvent })`. This is the tool-use loop. It runs Tavily calls in parallel, numbers the sources, trims results to about 3k characters, and forces `tool_choice: finalTool` on the last turn or when the deadline is near. A2 and A3 are just two configs of it.
- `lib/tools.js`: the **tool registry**. Each tool has a JSON schema and a handler:
  - `tavily_search` and `tavily_extract`
  - `kb_lookup(industry, city, topics)`
  - `get_profile()` (the business profile)
  - `get_event(change_id)`
  - stretch: `tavily_crawl` and `distance`
  - final tools: `submit_battle_plan`, `submit_reaction_brief` and `submit_assessment`
- `lib/collector.js`: the query planner (topic templates for each industry and city) plus parallel Tavily searches and URL dedupe. Used by P2, P3 and P4 with different settings (`depth`, `time_range`, `topics`, `maxSearches`).
- `lib/analyst.js`: builds the A1 prompt (rubric, business profile, new items, current events) and calls Claude once with `tool_choice: submit_assessment`.
- `lib/claude.js`, `lib/tavily.js`, `lib/store.js`: thin `fetch` wrappers and the Redis/seed store.

**Data flow, end to end:**
Tavily results go into the **Collector** (dedupe), then the **Analyst** (labels, actions, health), and are stored under `changes:<u>` and `health:<u>`. The dashboard reads `GET /api/health` and `GET /api/changes`.
Clicking an event shows the precomputed actions instantly. **Dig deeper** runs the **Responder**, which reads `get_event` and `kb_lookup` and does live Tavily research, then saves to `briefs:<id>` and streams to the drawer.
The daily KB (`kb:<industry>`) is shared context for every worker, so agents check it before spending Tavily calls.

**Guardrails everywhere:**
- Hard limits on tool calls and time for each worker.
- Every fact must cite a numbered source. Claude only sees evidence, never raw HTML longer than about 3k characters per source.
- Tool handlers validate their inputs (for example, `extract` only accepts URLs that came from earlier results, and at most 3 per call).
- Errors in one Tavily call don't kill the run. The agent sees `{error}` as a tool result and works around it.

## 3. Agent design (details for A2 Scout and A3 Responder)
Claude runs a **tool-use loop** through the Claude Platform API (Messages API with `tools`). It is not a fixed pipeline: Claude chooses which tools to call, in what order, and when it has enough evidence to stop.

**Goal given to the agent:** "Build a battle plan for {business} ({category}) in {city}. Find the chains it competes with, their weaknesses, the business's own strengths, upcoming local hooks, and support programs. Verify claims by reading pages. Finish by calling `submit_battle_plan`."

**What to research for each type** (in the system prompt; these are hints, and the agent still chooses its own calls):
- **Restaurant / cafe:** chain rivals nearby (fast casual, coffee and QSR chains), complaints about the chains (speed, consistency, quality, staff), delivery-app reviews, local food events and farmers markets, catering and school or office partnerships, OC restaurant weeks, health and permit programs (for example the OC Health Care Agency).
- **Retail:** big-box and national chains plus Amazon, complaints (stock, service, expertise, returns), what the shop carries that the chains don't, local makers and pop-up markets, holiday and shop-local campaigns, and storefront or facade grants.

- **Both types:** collect every MVP metric in section 4b. Check `kb_lookup` first for demographics, competitor activity and local buzz before searching live.

**Tools (executed by our backend):**

| Tool | Backed by | Use |
|------|-----------|-----|
| `tavily_search(query, topic?, time_range?, max_results?)` | Tavily `/search` | Discover chains, reviews, events and programs |
| `tavily_extract(urls[])` | Tavily `/extract` | Read full review pages, event calendars and official program pages |
| `tavily_crawl(url, instructions)` *(stretch)* | Tavily `/crawl` | Walk a city or chamber site to find event or grant pages |
| `kb_lookup(industry, city?, topics?)` | Local knowledge base (section 5b) | Check fresh daily intel first, then fill gaps with live Tavily calls |
| `distance(from_address, to_addresses[])` *(stretch)* | US Census Geocoder + haversine | Real miles to each chain location |
| `submit_reaction_brief(brief)` | none (final answer, reaction mode) | Ends the loop in reaction mode |
| `submit_battle_plan(plan)` | none (final answer) | A JSON schema for the plan (section 4). Calling it ends the loop. |

**Two modes:** **plan mode** (the full battle plan, ends with `submit_battle_plan`) and **reaction mode** (one change plus the owner's optional question, at most 6 tool calls, ends with `submit_reaction_brief`). They share the same loop, tools and citation rules.

**Loop:**
1. Send the goal, the tools and the confirmed business to Claude.
2. While Claude returns `tool_use` blocks: run each Tavily call (in parallel when there are several), add every new URL to the numbered source list, return the results as `tool_result` (trimmed to about 3k characters each), and stream a progress event to the UI.
3. Stop when Claude calls `submit_battle_plan`.

**Guardrails:** at most 12 tool calls and about 90 seconds. On the last turn, force `tool_choice` to `submit_battle_plan` so a plan always comes back. Tool results carry source numbers, so citations map to real URLs. The system prompt tells Claude to use only the evidence, cite every fact, never invent events, dates or dollar amounts, and say plainly when the evidence is thin.

## 4. Battle plan (the `submit_battle_plan` schema, rendered as cards)
- **Local Market Scorecard:** the MVP metric cards from section 4b. [n]
- **Headline:** the owner's single best angle against the chains.
- **Chains you're up against:** each chain's name, location and positioning. [n]
- **Where they're weak:** complaint themes about the chains. [n]
- **Your edge:** strengths from the owner's own reviews. [n]
- **Moves this month:** 3 to 5 actions, each tied to a real event, program or complaint gap, with an effort level (low/med/high). [n]
- **Programs to tap:** each program and who to contact. [n]
- **Ready-to-post social copy:** 1 or 2 posts that promote the top move. *(Kept; first to cut if time runs out.)*
- **Sources:** the numbered list of links.

## 4b. Local market metrics (the scorecard)
The battle plan opens with a **Local Market Scorecard**. Each metric shows a value or finding, a trend (up, flat or down) where the evidence supports one, a confidence level (high, med or low) and a citation. The rules: no number without a source, and when Tavily can't reach a metric, the card says "not available" instead of guessing.

**MVP** (in the 2-hour build) and **Stretch** (only if time allows):

| # | Metric | What it shows | How Tavily gets it (realistically) | Scope |
|---|--------|---------------|-------------------------------------|-------|
| 1 | **Customer base: demographics** | Population, median household income, median age, and the share of renters vs owners for the city | `tavily_extract` on the city's Census QuickFacts page (e.g. `census.gov/quickfacts/irvinecitycalifornia`); cached in the KB and refreshed monthly | **MVP** |
| 2 | **Customer base: population movement** | Growth or decline, new housing, office and campus openings that bring new customers | Search city and OC news plus city planning pages ("Irvine new housing development 2026"). Census API for year-over-year numbers is a stretch goal | **MVP** (news) / Stretch (Census API) |
| 3 | **Competitor activity** | New businesses in the same category opening nearby, and closures, in the last 90 days | Daily KB topic: news, local blogs and the Patch/OC Register "now open" and "closing" stories via `search` (`topic: news`) | **MVP** |
| 4 | **Chain proximity** | Which chain locations are nearest, with addresses ("Starbucks, 0.3 mi, same plaza") | Search the chain's store-locator and listing pages for addresses near the business. **MVP:** Claude lists addresses and flags anything on the same street or in the same plaza. **Stretch:** geocode with the free US Census Geocoder (no key) and compute real distances | **MVP** (addresses) / Stretch (miles) |
| 5 | **Local buzz and consumer trends** | What locals are saying about the category, the chains and the business, plus trending items (e.g. "ube everything", "matcha") | `search` with `include_domains: ["reddit.com"]` on city and county subreddits (r/irvine, r/orangecounty, r/costamesa…) and `time_range: month`. Daily KB topic per industry | **MVP** |
| 6 | **Review momentum** | Rating and review count for the business vs nearby chain locations, and the top praise and complaint themes | Search and extract on public listing pages (Yelp and Google snippets, TripAdvisor). Big sites sometimes block extract, so fall back to search snippets | **MVP** |
| 7 | **Price positioning** | The owner's prices on 3 to 5 signature items next to the chain's and other indies' | Extract the owner's own menu or product page, plus chain menus and product pages where prices are public. **No live price feed exists:** many chains only show prices in their app, so expect gaps. An optional input lets the owner type in their key prices | Stretch |
| 8 | **Public social accounts** | Recent posts and engagement on the local business's own and rival public IG/TikTok/X accounts | Only what search engines index (snippets). No login scraping | Stretch |
| 9 | **Foot-traffic drivers** | Upcoming events, school calendars, seasonal peaks within about 1 mile | Already covered by "local hooks" plus the KB events topic | **MVP** |
| 10 | **Commercial rent and vacancy** | Retail vacancy and rent trends for the city, which signal whether chains are expanding | Search commercial real estate news and broker reports (CBRE and Colliers OC retail reports) | Stretch |

**Not possible with Tavily, said plainly in the UI and the pitch:** Discord servers, private Facebook groups, Nextdoor (requires login), Instagram content behind login, and real-time foot traffic or point-of-sale data. Tavily only reaches the public, indexable web. A later version could add official APIs (for example the Reddit API or Google Places) or data the owner uploads.

## 5. Architecture (deployed on Vercel)
**Hosting:** Vercel, so the app is reachable on a public `*.vercel.app` URL. There's no long-running server. The backend is **Vercel Functions** (Node.js runtime with Fluid compute), and the frontend is static files.

**Repo layout:**
```
public/            index.html (login), dashboard.html, plan.html, app.js, styles.css
api/               one file per endpoint, each exporting a default handler (req, res)
  login.js  logout.js  me.js  business.js  lookup.js
  plan.js   react.js   changes.js  briefs.js  kb.js  refresh-business.js
  cron/refresh.js  (the daily job, section 5b)
lib/               agent.js (tool-use loop), tavily.js, claude.js, store.js, auth.js, refresh.js
scripts/           refresh-kb.js (runs the daily job locally)
data/seed-*.json   committed seed data (demo business, changes, KB)
vercel.json        crons and function settings
dev-server.js      tiny local runner that mounts api/* for offline dev (no Vercel login needed)
```
There are still no npm dependencies. Everything uses built-in `fetch` and `crypto`.

**Function limits (checked against Vercel docs today):** with Fluid compute, functions get **300 seconds max on Hobby** (up to 800 seconds on Pro). That's plenty: the agent targets 90 seconds or less, and reaction mode 45 seconds or less. `vercel.json` sets `maxDuration: 300` for `api/plan.js`, `api/react.js`, `api/refresh-business.js` and `api/cron/refresh.js`. The agent's own guardrail stays at 12 tool calls and about 90 seconds, and it always submits before the limit.

**Streaming:** `api/plan.js` and `api/react.js` stream NDJSON with `res.write()` (`thought`, `tool_call`, `tool_result`, `plan`/`brief`, `error`). The live agent feed works the same as it did locally.

**Storage:** Vercel's filesystem is read-only and resets between invocations, so `data/*.json` can't be written in production. Instead, `lib/store.js` has one small interface (`get(key)`, `set(key, value)`, `list(prefix)`) with two backends:
1. **Production:** **Upstash Redis via the Vercel Marketplace** (free tier), using its REST API over `fetch`, so no SDK is needed. Adding it in the Vercel dashboard injects its URL and token env vars automatically. Keys look like `user:<username>`, `kb:<industry>`, `changes:<username>`, `briefs:<change_id>`.
2. **Fallback:** if the Redis env vars are missing, it uses read-only committed seed files (`data/seed-*.json`) plus in-memory writes. The demo still works with no database, but new data is lost between cold starts.

**APIs and keys:**
- **Claude Platform API:** `https://api.anthropic.com/v1/messages`, with headers `x-api-key` and `anthropic-version: 2023-06-01`. Env var: `ANTHROPIC_API_KEY`.
- **Tavily (Nebius-issued key):** a normal Tavily key (starts with `tvly-`), sent as `Authorization: Bearer <key>` to `https://api.tavily.com`. Env var: `TAVILY_API_KEY`. If the key doesn't start with `tvly-`, check it before building.
- Optional: `CLAUDE_MODEL` (default `claude-sonnet-5-5`, used by A1, A2 and A3) and `CLAUDE_FAST_MODEL` (default `claude-haiku-5-5`, used by P1 Lookup).
- Auth is a placeholder (section 2b).

## 5b. Daily knowledge base refresh
A daily job inside the app uses Tavily to keep a small **knowledge base (KB)** current for every industry the app serves. The agent reads the KB first, so plans are faster and include news a single live search might miss.

**What it tracks:** industries come from `kb/industries.json`. It starts with **Retail** and **Restaurant**, and each industry has its sub-categories (coffee, fast casual, books, hardware and so on). Adding an industry means adding config, not code. For each industry it refreshes 4 topics across OC:

| Topic | Example Tavily query | Tavily settings |
|-------|----------------------|-----------------|
| Chain moves | "Starbucks OR Chipotle Orange County closing opening price increase" | `topic: news`, `time_range: week` |
| Local events | "Orange County farmers market festival small business event December 2026" | `time_range: month` |
| Programs and grants | "Orange County small business grant restaurant retail 2026" | `search` + `extract` on official pages |
| Competitor openings and closings | "Irvine new restaurant now open" / "closing" | `topic: news`, `time_range: week` |
| Local buzz | "site:reddit.com r/orangecounty coffee" (via `include_domains`) | `time_range: week` |
| Demographics (refreshed monthly) | Census QuickFacts page for each OC city | `extract` |
| Regulations | "California restaurant retail new law 2026 minimum wage health code" | `topic: news`, `time_range: month` |

**How it runs:**
- **Code:** `lib/refresh.js`, called by `api/cron/refresh.js` on Vercel and by `node --env-file=.env scripts/refresh-kb.js` locally.
- **Schedule: Vercel Cron.** `vercel.json` has `"crons": [{ "path": "/api/cron/refresh", "schedule": "0 14 * * *" }]`, which is 6 AM Pacific (Vercel cron uses UTC). On the **Hobby plan, crons run at most once a day and can fire anywhere within that hour**. That's fine for a daily job.
- **Security:** Vercel sends `Authorization: Bearer $CRON_SECRET`, and the endpoint rejects any other caller. The dashboard's **Refresh my intel** button runs the same per-business logic for one business, on demand (section 2b).
- **Fits the limit:** the whole run (about 15 to 25 parallel Tavily searches plus 2 Claude calls, then the per-business pass) is targeted at under 120 seconds, well inside 300 seconds. If it grows, split it into one cron per industry.
- **Steps:** run the Tavily searches for each industry and topic in parallel, then remove URLs already in the KB. Claude (one call per industry) turns the new results into short KB entries and drops anything irrelevant or not in OC. Entries past their expiry are pruned.
- **Budget:** about 15 to 25 Tavily searches and 2 Claude calls a day, plus about 34 extracts once a month for demographics (one for each OC city).

**Storage:** the `kb:<industry>` keys in the store (section 5), with `data/seed-kb.json` as the committed fallback. Each entry has:
`{ id, industry, category?, topic, city?, title, summary, url, published?, fetched_at, expires_at }`
Events expire after their date. Everything else expires after 30 days.

**How the app uses it:**
- The agent's `kb_lookup` tool returns matching entries with their URLs. These go into the same numbered source list, so they're cited like live results.
- The UI shows a badge, "Knowledge base updated today, 6:00 AM, 42 items", plus a small "What's new this week" panel for each industry on the start page.
- `GET /api/kb?industry=` returns entries for the panel, and `POST /api/kb/refresh` triggers a manual refresh for the demo.

**Repo:** `data/seed-kb.json` and `data/seed-changes.json` are committed, so the deployed demo works before the first cron run.

### Secrets handling (safe for a public repo)
- **In production,** keys are set as **Environment Variables in the Vercel dashboard** (Project, then Settings, then Environment Variables) or with `vercel env add`. They're never in the repo.
- **For local dev,** real keys live only in **`.env`**, which is gitignored. A committed **`.env.example`** holds placeholders: `ANTHROPIC_API_KEY`, `TAVILY_API_KEY`, `CLAUDE_MODEL`, `CRON_SECRET`, plus the Upstash vars that Vercel adds automatically. Run locally with `node --env-file=.env dev-server.js`.
- Keys are only read on the server, from `process.env`. They're never sent to the browser or logged.
- Before the first push, check with `git status` that `.env` isn't listed. If a key ever leaks, rotate it. Deleting the file isn't enough.

## 6. Demo presets (verified real OC independents, one of each type)
1. **Restaurant: Kéan Coffee, Tustin** (13681 Newport Ave): an indie cafe and roaster that took over a storefront Starbucks had closed. This is the hero demo.
2. **Retail: Lido Village Books, Newport Beach** (3424 Via Lido): an indie bookstore competing with Barnes & Noble and Amazon.

## 7. Demo script (2 min)
0. Click **Demo login**. The clean Kéan Coffee dashboard opens. Read the **Business health** panel aloud ("Stable, under some pressure", plus the summary). Expand the top red **HIGH** event, click **How should I react?**, and let the drawer stream the agent's steps and then the cited brief. Finish by clicking **Refresh my intel** live, so new cards appear with a NEW tag.
1. Problem: "Chains have marketing teams. Local shops don't." Point at the "Knowledge base updated today" badge: Home Turf researches OC retail and restaurants every morning.
2. Click Kéan Coffee and confirm it.
3. While it runs, point at the live feed: the agent is choosing its own searches and reading pages to verify them.
4. Walk through the plan: a weakness of the chain, a move tied to a real local event, and a citation opened live.
5. Finish on the ready-to-post social copy.

## 8. Done when
- [ ] The confirm card appears in 10 seconds or less.
- [ ] The agent finishes with a plan in 90 seconds or less and 12 tool calls or fewer.
- [ ] The feed shows every tool call as it happens.
- [ ] Every plan section has at least one working citation.
- [ ] Missing keys or failed API calls show a clear error.
- [ ] The refresh job fills the KB for both industries, both from `scripts/refresh-kb.js` and from Vercel Cron.
- [ ] The scorecard shows all MVP metrics, each with a citation or "not available".
- [ ] The agent calls `kb_lookup` and cites KB entries.
- [ ] Any username or password logs in, and Demo login opens Kéan Coffee's dashboard.
- [ ] The main dashboard shows only the **Business health** panel (status, cited summary, Do this first, freshness) and the event list.
- [ ] At least 5 events for the demo business appear as compact, color-coded rows sorted by priority. Each expands to show its rationale, confidence, source and the react button.
- [ ] The scorecard, battle plan, filters and sources live behind **More** or open on demand.
- [ ] Clicking an event instantly shows its details and 2 or 3 **Capitalize on it** or **Mitigate the damage** actions (precomputed). **Dig deeper** streams a researched, cited plan.
- [ ] A new user sees **Generate my intel**. Clicking it, or **Refresh my intel**, streams progress and adds new, classified, deduplicated cards marked NEW within about 40 seconds.
- [ ] While the dashboard tab is visible, it auto-refreshes every 5 minutes (light mode). The timer pauses when the tab is hidden, and two open tabs don't double the Tavily calls.
- [ ] The 2-minute manual cooldown and the daily cap work.
- [ ] "How should I react?" returns a cited reaction brief in 45 seconds or less.
- [ ] Deployed on Vercel: the public URL loads, Demo login works, and a plan streams live.
- [ ] `/api/cron/refresh` rejects calls without `CRON_SECRET`.
- [ ] `.env` is gitignored; only `.env.example` (placeholders) is in the repo.
- [ ] Both presets work end to end.

## 9. Out of scope
Real authentication (passwords, OAuth, reset), custom domain, multiple businesses per account, email or push alerts, a real database or vector search (the KB is one JSON file), history, maps, posting to social media, tracking over time, and regions outside OC.

## 10. Decisions
- Agentic: Claude tool-use loop over Tavily search/extract (crawl is a stretch goal). *(product owner)*
- Keys: Claude Platform API key and a Nebius-issued Tavily key. *(product owner)*
- Users enter their own business. *(product owner)*
- Target users: retail stores and restaurants only. *(product owner)*
- A daily job refreshes a knowledge base for every industry served. *(product owner)*
- Auth is a placeholder that accepts any credentials. *(product owner)*
- Deploy on Vercel (Functions, Cron, and Upstash Redis from the Marketplace). This replaced the earlier localhost-only plan. *(product owner)*
- Each change is classified by direction (Opportunity or Threat, which is the estimated positive or negative impact) and magnitude (High, Medium or Low), with confidence and a rationale. The feed is color-coded and sorted by impact. *(product owner)*
- Owners can refresh their business intelligence on demand ("Generate my intel" on the first visit, "Refresh my intel" afterwards). *(product owner)*
- While logged in, the dashboard auto-refreshes the user's business every 5 minutes. *(product owner)* It runs client-side, only while the tab is visible, in light mode (2 basic searches; Claude only when there's something new), so it costs about 24 Tavily credits per logged-in hour. *(design proposal)*
- Clicking an event shows its details plus recommended actions: capitalize on opportunities, mitigate threats. *(product owner)* Actions are precomputed at classify time, and **Dig deeper** researches on demand. *(design proposal)*
- The main dashboard is kept simple: a Business health panel on top, then recent events with the highest priority first. Everything else is a secondary view. *(product owner)*
- Agentic architecture (section 2c): agents A2 Scout and A3 Responder run on one shared tool loop. Refreshes P2 to P4 are fixed pipelines feeding the A1 Analyst. *(design proposal)*
- Owners log in and see a dashboard of recent changes, each with a "How should I react?" brief. *(product owner)*
- The business metrics come from the product owner's categories (customer base, competitor activity, consumer trends, pricing, chain proximity). The MVP and stretch split is a design proposal.
- Keys live in a gitignored `.env`; `.env.example` is committed with placeholders. *(product owner)*
- Name **Home Turf**, social copy kept, presets Kéan Coffee and Lido Village Books. *(design proposal, can be overridden)*

## 11. Build plan and time check (as of 11:45 AM PT on hackathon day; see CONTEXT.md)
Steps 1 to 4 add up to about **75 minutes** of build time, which is more than is left before demos. Vercel itself adds about **20 minutes** (the function layout, storage adapter, `vercel.json`, Upstash, env vars and the first deploy). Build in this order and cut from the bottom:

| Order | Piece | Est. time |
|-------|-------|-----------|
| 1 | `lib/agent.js` loop + Tavily tools + `api/plan.js` + plan page, tested locally with `dev-server.js` | 25 min |
| 2 | Placeholder login + simple dashboard (Business health panel + priority-sorted event rows + reaction drawer; scorecard and filters as secondary views) from committed `data/seed-changes.json` (real items found with Tavily and classified by Claude) | 18 min |
| 2b | **Refresh my intel** (`api/refresh-business.js`): per-business search, classify, and stream, plus the 5-minute auto-refresh (light mode, visibility timer, server-side cache). This also replaces the cron for the demo | 17 min |
| 3 | "How should I react?" (`api/react.js`, reaction mode reusing the loop) | 8 min |
| 4 | **Deploy to Vercel:** `vercel.json`, env vars in the dashboard, first deploy (seed and in-memory fallback, no Redis yet) | 10 min |
| 5 | Upstash Redis + `api/cron/refresh.js` with Vercel Cron | 15 min |
| Stretch | Scorecard stretch metrics, distance tool, social copy, crawl | only if time remains |

**Deploy early** (right after step 3) so there's a public URL even if steps 5 and later get cut. The seed fallback means the demo never depends on Redis or the cron having run.

**Needs the deployer:** access to the team's Vercel account, with the API keys pasted into the Vercel env vars. Confirm with the product owner before deploying.
