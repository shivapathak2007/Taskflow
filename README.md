# TaskFlow AI — Autonomous Task Agent (Hackathon Theme 1)

**TaskFlow AI** is an all-in-one Autonomous Task Agent web application combining **Event Planning**, **Research & Report Building**, and **Schedule Organizing** inside a single workspace powered by **Google Gemini API** and **Supabase PostgreSQL**.

---

## Problem Statement
People and teams lose hours switching between search tabs, spreadsheets, calendars, and email tools to finish multi-step tasks such as organizing events, researching topics into structured reports, and scheduling conflict-free work blocks.

## Solution Overview
TaskFlow AI provides a unified autonomous task engine (`Plan → Edit → Execute → Replan → Approve → Summarize`) with:
- **3-in-1 Modes:** `Event Planner`, `Research & Report`, `Schedule Organizer`, and `All-in-One`.
- **Editable Plans:** Users review, edit, reorder, add, or remove steps before execution starts.
- **6 Real Zod-Validated Tools:**
  1. `check_weather` (Open-Meteo live forecast & rain risk detection)
  2. `web_search` (Tavily API or DuckDuckGo live web search)
  3. `fetch_webpage` (Public webpage content extraction with SSRF protection)
  4. `calculator_budget` (Deterministic cost, per-person, and budget limit checks)
  5. `supabase_schedule` (Reads saved schedule blocks in Supabase & detects time conflicts)
  6. `commit_or_send_action` *(Risky / Approval-Gated)* (Saves reports/events/schedules to Supabase or sends email invites via SMTP/outbox)
- **Visible Agent Trace:** Chronological UI timeline showing planned steps, tool inputs, observations, errors/retries, automatic replans, and approval decisions.
- **Automatic Replanning:** Adapts remaining steps (up to 3 replans) when a tool fails or detects rain risk, budget overrun, or schedule conflicts.
- **Human-in-the-Loop Approval Gate:** Pauses execution and presents editable JSON payloads before irreversible writes or emails run.
- **Task History & Rerun:** Saves every run and trace in Supabase so users can inspect past runs or rerun goals with one click.

---

## Agent Architecture

```text
Plain-Language Goal + Mode
          │
          ▼
  [ Gemini Planner ] ──► Editable Plan UI (User edits/reorders steps)
                                  │
                                  ▼
                         [ Step Executor Loop ]
                           │              │
         ┌─────────────────┘              └─────────────────┐
         ▼                                                  ▼
[ Non-Risky Tool ]                                [ Risky Action Gate ]
(weather, search, fetch,                          (commit_or_send_action)
 budget, schedule check)                                    │
         │                                                  ▼
         ▼                                        Pause: awaiting_approval
  Constraint / Failure?                           User Approve / Reject
    │             │                                         │
   Yes            No ───────────────────────────────────────┘
    ▼
[ Gemini Replanner ] (max 3 replans)
    │
    ▼
[ Gemini Summarizer ] ──► "Done by Agent" vs "Needs Your Attention" + Saved Outputs
```

---

## Tech Stack
- **Frontend:** React 19, Vite, React Router, Tailwind CSS, Axios, Lucide Icons
- **Backend:** Node.js, Express, JWT (`jsonwebtoken`), `bcryptjs`, `Zod`, `Cheerio`, `Nodemailer`
- **Database:** Supabase PostgreSQL (`@supabase/supabase-js`)
- **AI:** Google Gemini API (`@google/genai`, stored strictly in `backend/.env`)

---

## Local Setup Instructions

### 1. Create Supabase Tables
1. Create a project in [Supabase](https://supabase.com/).
2. Open **SQL Editor** and run the full script in `supabase/schema.sql`.
3. Copy your **Project URL** and **Service Role Key** from **Project Settings → API**.

### 2. Configure & Run Backend
```bash
cd backend
cp .env.example .env
# Fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY, and JWT_SECRET
npm install
npm test
npm run dev
```
Backend runs at `http://localhost:5001` (health check: `GET /api/health`).

### 3. Configure & Run Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

---

## Deployment Checklist
- **Database:** Supabase PostgreSQL (`supabase/schema.sql`)
- **Backend (Render / Railway / Fly.io):** Deploy `backend/`, set all `.env` variables, set `FRONTEND_URL` to your deployed frontend URL.
- **Frontend (Vercel / Netlify):** Deploy `frontend/`, set `VITE_API_URL` to your deployed backend URL.
