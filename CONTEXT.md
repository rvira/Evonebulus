# Home Turf: Handoff Context

This file is for whoever implements `SPEC.md`. It explains where the spec came from, what was decided and why, and what is still open. **`SPEC.md` is the source of truth.** If this file and the spec ever disagree, the spec wins.

## 1. Setting
- **Event:** Claude Community x Tavily Build Day, Orange County (Irvine), 12 Dec 2026. A roughly 3-hour build (about 9:30 AM to 12:30 PM PT) to make something that fixes a local problem and leans heavily on **Tavily** (web search, extract, crawl and research APIs).
- **Tracks offered:** City Hall Decoded (permits, meetings, local rules), **Main Street** (opening a business, the local market, customers, compliance) and Ready for Anything (emergencies, outages, closures). **Chosen track: Main Street.**
- **Spec written:** about 10:50 to 11:55 AM PT. Code hadn't started when this was handed off. The repo contains only `SPEC.md`, `CONTEXT.md`, `.gitignore`, `.env.example` and placeholder `data/` files.

## 2. How the idea evolved
1. **Storefront Scout (abandoned):** "enter a business idea and a city, get a market brief with a go/no-go call" for people *opening* a new business. A rough prototype of it was started outside this repo, then dropped when the product owner asked to define specs first. **That draft is obsolete. It isn't in this repo and shouldn't be used.**
2. **Reframed as Home Turf:** a web app that helps **existing local small businesses compete with national and multinational chains**.
3. The spec then grew step by step through the decisions below.

## 3. Decisions and reasons
Where a decision is marked **(PO)**, the product owner asked for it. **(Proposal)** marks a design choice made while writing the spec, which the product owner can override.

| # | Decision | Reason |
|---|----------|--------|
| 1 | Users **enter their own business** (name and city), and Tavily confirms the match **(PO)** | The advice gets specific: their own reviews, their own rivals, their own neighbourhood. |
| 2 | **Agentic:** Claude runs a tool-use loop and chooses its own Tavily calls **(PO)** | It's the hackathon's theme and it gives better research than a fixed script. See #12 for where this applies. |
| 3 | **Keys:** a Claude Platform API key and a **Nebius-issued Tavily key** **(PO)** | Tavily is part of Nebius now, but its API is unchanged (`api.tavily.com`, `Authorization: Bearer tvly-…`). **Check that the key starts with `tvly-`.** A Nebius Token Factory key is for models, not search. |
| 4 | Keys only in a **gitignored `.env`** locally, or in **Vercel env vars** in production. `.env.example` holds placeholders only **(PO)** | The repo will be public. |
| 5 | **Retail and restaurants only** (including cafes and food and drink) **(PO)** | Focus. These are the two verticals that feel chain pressure the most. |
| 6 | **Daily knowledge base job** for every industry served **(PO)** | Shared, fresh context (chain moves, openings and closings, events, programs, regulations, local buzz, demographics), so the agents don't re-search everything. |
| 7 | **Business metrics** grouped by the product owner's categories: customer base, competitor activity, consumer trends (including local social channels), pricing, chain proximity **(PO)**. The MVP and stretch split and the honesty rules are a **(Proposal)** | Tavily only reaches the **public, indexable web**. Discord, private Facebook groups, Nextdoor, logged-in Instagram and live prices or foot traffic **are not reachable**, and the UI must say so instead of guessing. Subreddits *are* searchable. |
| 8 | **Login + dashboard** **(PO)**, with **placeholder auth that accepts any username and password** **(PO)** | Auth is explicitly out of scope. A Demo login button skips onboarding for judges. |
| 9 | **Deploy on Vercel** **(PO)**. This replaced an earlier "localhost only" note | It gives a public URL for judging. That means serverless functions (300 s max on Hobby), Vercel Cron (once a day on Hobby, fires within the scheduled hour) and **Upstash Redis** for storage, with a **committed seed file fallback** so the demo works even without Redis. |
| 10 | **Refresh on demand** ("Generate my intel" or "Refresh my intel") **(PO)**, plus **auto-refresh every 5 minutes while logged in** **(PO)**. The **light mode**, visible-tab-only timer and caps are a **(Proposal)** | A full refresh every 5 minutes would cost about 96 to 144 Tavily credits per logged-in hour. The light mode (2 basic searches, rotating topics, Claude only when there's something new) costs about **24 credits an hour**. Manual cooldown: 2 minutes. Daily cap: 300 searches per business. |
| 11 | **Classify and assess** each event: **direction** (Opportunity or Threat, the estimated positive or negative impact) × **magnitude** (High, Medium or Low) **(PO)**, plus confidence and a rationale **(Proposal)** | Lets the feed be prioritized and colour-coded. Confidence separates a rumour from a fact. |
| 12 | **Simple dashboard:** only a **Business health** panel (status, cited summary, "Do this first") and the **event list sorted by priority** **(PO)**. The scorecard, battle plan, filters and sources are secondary views | The product owner wanted less clutter. |
| 13 | **Event detail:** clicking an event shows details plus **"Capitalize on it"** (opportunity) or **"Mitigate the damage"** (threat) actions **(PO)**. Actions are **precomputed** when the event is classified, and **Dig deeper** researches on demand **(Proposal)** | Instant on click with no extra cost. Deep research only where the owner shows interest. |
| 14 | **Architecture (SPEC §2c):** two agents (A2 **Scout** for the battle plan, A3 **Responder** for Dig deeper and Ask) on one shared tool loop. Refreshes (P1 to P4) are **fixed pipelines** feeding one structured Claude call (A1 **Analyst**) **(Proposal)** | Agents go where the next search depends on the last result and a person is waiting. Pipelines go where the work is frequent and budget-sensitive. |
| 15 | Name **Home Turf**. Demo presets **Kéan Coffee, Tustin** (restaurant/cafe; it took over a storefront Starbucks had closed) and **Lido Village Books, Newport Beach** (retail) **(Proposal)** | Both are real OC independents, checked with Tavily. Kéan makes a strong demo story. |
| 16 | Ready-to-post social copy is kept as optional and **first to cut** **(Proposal)** | It's nice in a demo but not core. |

## 4. Tech choices at a glance
- **Runtime:** Node (Vercel Functions, Node.js runtime with Fluid compute). **No npm dependencies.** Use built-in `fetch` and `crypto`.
- **Frontend:** static HTML and vanilla JS in `public/`.
- **Claude:** Messages API (`https://api.anthropic.com/v1/messages`, headers `x-api-key` and `anthropic-version: 2023-06-01`) with `tools` and `tool_choice`.
  - `CLAUDE_MODEL` (default `claude-sonnet-5-5`) for the Analyst, Scout and Responder.
  - `CLAUDE_FAST_MODEL` (default `claude-haiku-5-5`) for Lookup.
- **Tavily:** `POST https://api.tavily.com/search` and `/extract` (and `/crawl` as a stretch goal), with `Authorization: Bearer $TAVILY_API_KEY`.
- **Storage:** Upstash Redis through the Vercel Marketplace (REST API), falling back to `data/seed-*.json` plus memory.
- **Streaming:** NDJSON over `res.write()` for every long-running endpoint.

## 5. Keys and environment setup
1. `cp .env.example .env` and fill in `ANTHROPIC_API_KEY`, `TAVILY_API_KEY` (must start with `tvly-`) and `CRON_SECRET`. The model variables are optional.
2. Run locally with `node --env-file=.env dev-server.js` (Node 20.6+).
3. On Vercel, add the same variables in Project → Settings → Environment Variables. Connect Upstash Redis from the Marketplace, which injects `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
4. Before every push, check with `git status` that `.env` isn't staged. If a key ever leaks, **rotate it**.

## 6. Build order and time budget (from SPEC §11)
At handoff, about 45 to 60 minutes of build time remained, and the full core is about 80 minutes. **Cut from the bottom.**
1. `lib/agent.js` + `lib/tools.js` + the Scout battle plan, tested locally (25 min).
2. Placeholder login + simple dashboard (Health panel, priority rows, event detail, drawer) from **seed data** (18 min).
   - 2b. Refresh my intel (full) + the 5-minute light auto-refresh + the Analyst (17 min).
3. Dig deeper / Ask with the Responder agent (8 min).
4. **Deploy to Vercel early**, using the seed fallback (10 min).
5. Upstash + Vercel Cron daily job (15 min).
6. Stretch goals: scorecard stretch metrics, the distance tool, social copy and crawl.

**Tip:** create `data/seed-changes.json` and `data/seed-kb.json` early with **real** events for the Kéan Coffee demo, found with Tavily and classified by the Analyst. Then the demo never depends on live calls working on stage.

## 7. Open items
- **Confirm the Tavily key format** (`tvly-…`). If it's a Nebius Token Factory key, get a real Tavily key.
- **Vercel account access** for the deployer, and confirmation from the product owner before the first deploy.
- **Seed data** for the demo account still needs to be generated (the files are empty placeholders: `[]`).
- Optional: whether a sit-down restaurant should replace the cafe preset, and whether social copy stays.
- The "Health" status rubric thresholds and the magnitude rubric (SPEC §2b) may need tuning once real data flows.

## 8. Repo contents at handoff
| File | Purpose |
|------|---------|
| `SPEC.md` | The full product and technical spec (source of truth) |
| `CONTEXT.md` | This handoff note |
| `.gitignore` | Ignores `.env*` (except the example), generated `data/*` (except `data/seed-*.json`), `.vercel/`, `node_modules/` |
| `.env.example` | Placeholder environment variables only |
| `data/seed-changes.json` | Empty placeholder (`[]`) to fill with demo events |
| `data/users.json` | Empty, gitignored, local only. Safe to delete |
