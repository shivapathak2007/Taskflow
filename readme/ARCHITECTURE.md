# Architecture & Agent Engine

## System Flow

```text
Plain-Language Goal + Mode (Auto | Event | Research | Schedule)
          │
          ▼
[ POST /api/tasks/plan ] ──► Gemini Planner (Structured JSON + Zod)
          │
          ▼
   Editable Plan UI (Edit titles/descriptions, reorder, add/delete steps)
          │
          ▼
[ POST /api/tasks/:id/run ] ──► Sequential Executor Loop (backend/src/agent/executor.js)
          │
          ├──► Non-Risky Step ──► Gemini prepares args ──► Tool (with retry)
          │                                                       │
          │                                      Constraint/Error?┤
          │                                         ├── Yes ──► Gemini Replanner (max 3)
          │                                         └── No  ──► Log Observation & Continue
          │
          └──► Risky Step (commit_or_send_action)
                    │
                    ▼
             Pause: awaiting_approval ──► User edits payload & Approves / Rejects
                    │
                    ▼
          [ Gemini Summarizer ] ──► "Done by Agent" vs "Needs Your Attention"
```

---

## Registered Tools (`backend/src/tools/`)
All tool inputs and outputs are validated with **Zod** (`backend/src/tools/index.js`):

| Tool | File | Risky? | Purpose & Replan Trigger |
|---|---|---|---|
| `check_weather` | `backend/src/tools/weather.js` | No | Uses Open-Meteo Geocoding + Forecast API; flags `rain_risk: true` when precipitation probability ≥ 45% or rain codes appear. |
| `web_search` | `backend/src/tools/search.js` | No | Uses Tavily (if `TAVILY_API_KEY` is set) or multi-source live search (OpenStreetMap Nominatim for venues + HN Algolia + Wikipedia); triggers replan on 0 results. |
| `fetch_webpage` | `backend/src/tools/webpage.js` | No | Fetches public HTTP/HTTPS pages with private-IP SSRF protection and extracts clean text via `cheerio`. |
| `calculator_budget` | `backend/src/tools/calculator.js` | No | Deterministic budget summation, per-person math, and limit checks; triggers replan when `total > budget_limit`. |
| `supabase_schedule` | `backend/src/tools/schedule.js` | No | Queries `saved_items` (`schedule_block`) in Supabase and checks proposed ISO timestamps for overlaps; triggers replan on conflict. |
| `commit_or_send_action` | `backend/src/tools/commitAction.js` | **Yes** | Saves `event_plan`, `report`, or `schedule_block` rows to Supabase, or sends emails via SMTP (with Supabase `email_outbox` fallback). Always gated by user approval. |

*(In addition, `llm_synthesize` is available to aggregate tool outputs into structured briefs, agendas, schedule blocks, or Markdown reports before committing.)*

---

## Directory Structure

```text
taskflow-agent/
├── .gitignore
├── README.md
├── readme/
│   ├── README.md
│   ├── ARCHITECTURE.md
│   ├── API_AND_SCHEMA.md
│   └── SETUP_AND_DEPLOY.md
├── supabase/
│   └── schema.sql
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── index.js
│   │   ├── config/        # env.js, supabase.js
│   │   ├── middleware/    # auth.js (JWT), validate.js (Zod)
│   │   ├── routes/        # auth.js, tasks.js
│   │   ├── tools/         # 6 Zod-validated tools + registry
│   │   └── agent/         # gemini.js, planner.js, executor.js, replanner.js, summarizer.js
│   └── tests/
│       └── tools.test.js
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── tailwind.config.js
    ├── public/
    │   └── favicon.svg
    └── src/
        ├── App.jsx
        ├── index.css
        ├── api/           # Axios client + JWT interceptor
        ├── context/       # AuthContext.jsx, ThemeContext.jsx
        ├── pages/         # AuthPage.jsx, DashboardPage.jsx, NotFoundPage.jsx
        └── components/    # PlanEditor, TraceTimeline, ApprovalBanner, SummaryPanel,
                           # SavedItemsPanel, MarkdownView, ThemeToggle, Footer
```
