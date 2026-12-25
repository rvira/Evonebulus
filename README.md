# Home Turf

Chains have marketing teams; local shops have **Home Turf**. An Orange County retail store or restaurant owner enters their business, and a **Claude agent** drives **Tavily** to surface nearby competitor openings, local events, and small business programs, then turns them into a cited **battle plan** and a prioritized neighborhood feed.

See [`SPEC.md`](SPEC.md) (source of truth) and [`CONTEXT.md`](CONTEXT.md).

## Product Showcase Video

[![Watch Home Turf showcase video on YouTube](https://img.youtube.com/vi/Eime85L-Kvs/hqdefault.jpg)](https://youtu.be/Eime85L-Kvs)

> **[Watch on YouTube](https://youtu.be/Eime85L-Kvs)**

## Screenshots

| 3D Neighborhood Map (`/turf/`) | Signal Detail & Action Plan |
|---|---|
| ![Home Turf 3D Neighborhood Map](docs/screenshots/map-view.png) | ![Home Turf Signal Detail and Action Plan](docs/screenshots/signal-detail.png) |

## Features
- **3D Neighborhood Map (`/turf/`):** Anchors threats and opportunities to real streets around the business with relevance scored pins and proximity context.
- **Prioritized Feed (Threats & Upside):** Ranks competitor openings, local markets, community events, and grants in one view, each linked back to its source URLs.
- **Decision Ready Action Plans:** Clicking any signal shows **What happened**, **Why it matters**, and practical **Next steps** (with effort/impact ratings), plus a deep dive battle plan (`Scout` & `Responder` agents).
- **Automated & On Demand Research:** `Tavily` searches the public web and `Claude` synthesizes structured, cited briefs with caching, cooldowns, and a daily knowledge base refresh cron.
- **Demo & Admin (`/admin`):** Includes seeded Kéan Coffee (Tustin) data and a one click demo mode (`?demo`), plus an admin/login entry at `/admin` (`/login` redirects there).
- **Interactive Presentation (`presentation/`):** A 7-slide motion graphics pitch deck with toggleable speaker notes.

## How It Works
1. **Research (`Tavily`):** Collects and deduplicates public local signals (competitors, events, grants, reviews) around the business.
2. **Prioritize (`Claude`):** Classifies each signal as a threat or opportunity, scores urgency, and links evidence.
3. **Act (`Owner`):** Displays signals on the 3D map and feed with concrete, cited next actions.

## System Architecture

One rule shaped the design: **use an agent only when the next search depends on the last result and a person is waiting.** Everything frequent, scheduled or budget sensitive runs as a fixed pipeline. Both paths share one Claude tool loop and one tool registry, so there is a single runtime to build and test.

```mermaid
flowchart LR
    subgraph Triggers
        T1["Owner clicks<br/>Generate battle plan"]
        T2["Owner clicks<br/>Dig deeper / Ask"]
        T3["Refresh button<br/>(full)"]
        T4["5-min browser timer<br/>(light, visible tab only)"]
        T5["Vercel Cron<br/>daily 6 AM PT"]
    end

    subgraph Agents["Agents: Claude picks its own tools"]
        A2["A2 Scout<br/>≤12 tool calls · ~90 s"]
        A3["A3 Responder<br/>≤6 tool calls · ~45 s"]
        LOOP(["Shared tool loop<br/>lib/agent.js"])
    end

    subgraph Pipelines["Pipelines: fixed budget, no tool choice"]
        COL["Collector<br/>query planner + parallel Tavily<br/>+ URL dedupe"]
        A1["A1 Analyst<br/>one forced-tool Claude call<br/>submit_assessment"]
    end

    TOOLS[["Tool registry<br/>tavily_search · tavily_extract<br/>kb_lookup · get_profile · get_event"]]
    STORE[("Upstash Redis<br/>seed-file fallback")]

    T1 --> A2 --> LOOP
    T2 --> A3 --> LOOP
    LOOP <--> TOOLS
    T3 --> COL
    T4 --> COL
    T5 --> COL
    COL -->|new URLs only| A1
    LOOP -->|cited plan / brief| STORE
    A1 -->|labels, actions, health| STORE
    STORE --> UI["3D map + priority feed"]
```

**How the shared loop works** (`lib/agent.js`)
1. Claude gets the goal, the tool schemas and the confirmed business profile.
2. Every `tool_use` block in a turn runs **in parallel**. Each new URL joins a numbered source list, and results are trimmed to about 3k characters before Claude sees them.
3. When the call budget or deadline is close, the loop **forces `tool_choice` to the final submit tool**, so a cited answer always comes back instead of a timeout.
4. A failed Tavily call comes back as `{ error }`. The agent works around it and the run continues.

**Why the split matters for cost**

| Path | Runs when | Tavily per run | Claude calls |
|------|-----------|----------------|--------------|
| A2 Scout (agent) | Owner asks for a battle plan | ~6 to 12 | loop, ≤12 tool calls |
| A3 Responder (agent) | Owner opens one event | ~3 to 6 | loop, ≤6 tool calls |
| P3 Full refresh (pipeline) | First visit or refresh button | 4 to 6 advanced | 1 (Analyst) |
| P4 Light refresh (pipeline) | Every 5 min, visible tab only | 2 basic, rotating topics | 0 or 1 (skipped when nothing is new) |

A naive design that ran a full refresh every 5 minutes would burn **96 to 144 Tavily credits per logged in hour**. The light refresh is designed to use **about 24**. Three guards keep it there: a 4.5-minute server cache so two tabs never double charge, a 2-minute manual cooldown, and a 300-search daily cap per business.

**Guardrails on every worker:** hard call and time limits, citations required for every claim, `tavily_extract` only accepts URLs that appeared in earlier results, and the UI says plainly what Tavily can't reach (see Limits below).

## Team

Built in about three hours by a five person team at the Claude Community × Tavily Build Day, Irvine, 12 Dec 2026 (Main Street track).

| Who | Role |
|-----|------|
| **Rishabh Vira** | Product owner and co builder. Proposed the agent loop architecture, made the product decisions marked **(PO)** in `SPEC.md`, owns this repo and the Vercel production deploy (map landing route with route tests, unified styling across the secondary pages), and made this README and the pitch deck. |
| Winston Ta | Backend: agent loop, Analyst, collector, refresh pipelines, API routes, tests |
| Joy Zhang | 3D MapLibre / deck.gl neighborhood map and scripted demo mode |
| Jeongwoo | React + Three.js scene, store and overlay panels |
| David Qiao | Initial spec draft |

## Run locally
Requires Node 20.6+.
```bash
cp .env.example .env     # fill ANTHROPIC_API_KEY, TAVILY_API_KEY (tvly-...), CRON_SECRET
npm run build            # builds the 3D map frontend into public/turf/
npm run dev              # node --env-file=.env dev-server.js -> http://localhost:3000
npm test                 # node:test unit tests (mocked, no network)
```
Opening `http://localhost:3000/` redirects to `/turf/`. Visit `/admin` for login / demo setup.

## Presentation
Open [`presentation/index.html`](presentation/index.html) in any browser to present the 7-slide motion graphics deck:
- **Navigate:** `←` / `→` or `Space`
- **Speaker script:** Press `N` to toggle on screen notes (full script in [`presentation/script.md`](presentation/script.md))

## Layout
| Path | What |
|------|------|
| `frontend/*` | React + Three.js/MapLibre 3D neighborhood map built to `public/turf/` |
| `lib/agent.js` | Shared Claude tool use loop: parallel tools, numbered sources, forced final tool on budget/deadline |
| `lib/tools.js` | Tool registry: `tavily_search`, `tavily_extract`, `kb_lookup`, `get_profile`, `get_event`, final submit schemas |
| `lib/agents.js` | A2 Scout (battle plan, ≤12 calls / 90 s) and A3 Responder (reaction brief, ≤6 calls / 45 s) |
| `lib/collector.js` | Query planner + parallel Tavily searches + URL dedupe (full = 6 advanced, light = 2 basic rotating) |
| `lib/analyst.js` | A1 Analyst: one forced tool call to classify changes, write actions and the Business health panel |
| `lib/refresh.js` | Per business refresh (4.5 min cache, 2 min manual cooldown, 300/day cap) and the daily KB job |
| `lib/store.js` | Upstash Redis REST store, falling back to `data/seed-*.json` + memory |
| `api/*` | One Vercel Function per endpoint (see SPEC §2b); long ones stream NDJSON |
| `public/*` | Static vanilla JS pages (`/admin`, legacy 2D views) and built `/turf/` assets |
| `presentation/*` | Interactive motion graphics deck (`index.html`) and speaker script (`script.md`) |
| `scripts/refresh-kb.js` | Run the daily KB job locally |
| `scripts/seed-demo.js` | Regenerate committed demo seed data from live Tavily + Claude |

**Why agents vs pipelines:** Scout and Responder are agentic because each search depends on the last result and a person is waiting. Refreshes run every 5 minutes on a fixed budget, so they're fixed pipelines feeding one structured Claude call.

## Deploy (Vercel)
Opening `/` redirects to `/turf/` (the 3D map dashboard), and the login/admin page stays at `/admin` (`/login` redirects there). Run `npm run build` before serving the production files locally to build the map at `/turf/`.

Set `ANTHROPIC_API_KEY`, `TAVILY_API_KEY`, `CRON_SECRET` (and optionally `CLAUDE_MODEL`, `CLAUDE_FAST_MODEL`, `DEMO_NO_COOLDOWN=1`) in Project → Settings → Environment Variables. Connect Upstash Redis from the Marketplace for persistence (`KV_REST_API_URL`/`KV_REST_API_TOKEN`); without it the app runs on seed data + memory. `vercel.json` schedules `/api/cron/refresh` daily at 14:00 UTC (6 AM PT).

## Limits (said plainly)
Tavily reaches only the public, indexable web: no Discord, private Facebook groups, Nextdoor, logged in Instagram, or live foot traffic/POS data. Auth is a placeholder that accepts any username and password.
