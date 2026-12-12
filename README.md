# Home Turf

Chains have marketing teams; local shops have Home Turf. An Orange County retail store or restaurant owner enters their business, and a **Claude agent** drives **Tavily** to find nearby chains, where they fall short, and local events and programs to use, then writes a cited **battle plan** and keeps a prioritized feed of threats and opportunities.

See [`SPEC.md`](SPEC.md) (source of truth) and [`CONTEXT.md`](CONTEXT.md).

## Run locally
Requires Node 20.6+. No npm dependencies.
```
cp .env.example .env     # fill ANTHROPIC_API_KEY, TAVILY_API_KEY (tvly-...), CRON_SECRET
npm run dev              # node --env-file=.env dev-server.js -> http://localhost:3000
npm test                 # node:test unit tests (mocked, no network)
```
Click **Demo login** to open the Kéan Coffee (Tustin) dashboard.

## Layout
| Path | What |
|------|------|
| `lib/agent.js` | Shared Claude tool-use loop: parallel tools, numbered sources, forced final tool on budget/deadline |
| `lib/tools.js` | Tool registry: `tavily_search`, `tavily_extract`, `kb_lookup`, `get_profile`, `get_event`, final submit schemas |
| `lib/agents.js` | A2 Scout (battle plan, ≤12 calls / 90 s) and A3 Responder (reaction brief, ≤6 calls / 45 s) |
| `lib/collector.js` | Query planner + parallel Tavily searches + URL dedupe (full = 6 advanced, light = 2 basic rotating) |
| `lib/analyst.js` | A1 Analyst: one forced-tool call to classify changes, write actions and the Business health panel |
| `lib/refresh.js` | Per-business refresh (4.5 min cache, 2 min manual cooldown, 300/day cap) and the daily KB job |
| `lib/store.js` | Upstash Redis REST store, falling back to `data/seed-*.json` + memory |
| `api/*` | One Vercel Function per endpoint (see SPEC §2b); long ones stream NDJSON |
| `public/*` | Static vanilla JS frontend |
| `scripts/refresh-kb.js` | Run the daily KB job locally |
| `scripts/seed-demo.js` | Regenerate committed demo seed data from live Tavily + Claude |

**Why agents vs pipelines:** Scout and Responder are agentic because each search depends on the last result and a person is waiting. Refreshes run every 5 minutes on a fixed budget, so they're fixed pipelines feeding one structured Claude call.

## Deploy (Vercel)
The map dashboard is at `/`, and the existing login is at `/admin` (`/login` redirects there). Run `npm run build` before serving the production files locally; it builds the map at `/turf/` and places its entry page at `/`.

Set `ANTHROPIC_API_KEY`, `TAVILY_API_KEY`, `CRON_SECRET` (and optionally `CLAUDE_MODEL`, `CLAUDE_FAST_MODEL`, `DEMO_NO_COOLDOWN=1`) in Project → Settings → Environment Variables. Connect Upstash Redis from the Marketplace for persistence (`KV_REST_API_URL`/`KV_REST_API_TOKEN`); without it the app runs on seed data + memory. `vercel.json` schedules `/api/cron/refresh` daily at 14:00 UTC (6 AM PT).

## Limits (said plainly)
Tavily reaches only the public, indexable web: no Discord, private Facebook groups, Nextdoor, logged-in Instagram, or live foot-traffic/POS data. Auth is a placeholder that accepts any username and password.
