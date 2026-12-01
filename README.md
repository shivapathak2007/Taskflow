# TaskFlow AI — Autonomous Task Agent (Hackathon Theme 1)

**TaskFlow AI** is an all-in-one **Autonomous Task Agent** web application built for **AI Agents Hackathon — Theme 1: Autonomous Task Agents**. It brings **Event Planning**, **Research & Report Building**, and **Schedule Organizing** into one unified command center powered by the **Google Gemini API** and **Supabase PostgreSQL**.

> **Full Documentation Folder:** Browse [`readme/`](./readme/README.md) for the complete project breakdown:
> - **[Overview & Features](./readme/README.md)**
> - **[Architecture & Agent Loop](./readme/ARCHITECTURE.md)**
> - **[API Endpoints & Supabase Schema](./readme/API_AND_SCHEMA.md)**
> - **[Setup, Testing & Deployment Guide](./readme/SETUP_AND_DEPLOY.md)**

---

## Key Highlights
- **3-in-1 Autonomous Modes:** Event Planner, Research & Report Builder, Schedule Organizer, and All-in-One auto mode.
- **Plan → Edit → Execute → Replan → Approve → Summarize:**
  - Plain-language goal → Gemini structured JSON plan → user-editable steps.
  - Sequential execution tracking (`pending`, `running`, `done`, `failed`, `skipped`).
  - Automatic replanning (`max 3 replans`) on rain risk, budget overrun, schedule conflict, or empty search results.
  - **Human-in-the-Loop Approval Gate** before irreversible saves or email invites (`commit_or_send_action`).
  - **Visible Step-by-Step Trace** + **Final Summary** (*Done by Agent* vs. *Needs Your Attention*) + **Task History & One-Click Rerun**.
- **6 Zod-Validated Tools:** `check_weather`, `web_search`, `fetch_webpage`, `calculator_budget`, `supabase_schedule`, `commit_or_send_action`.
- **Responsive Light & Dark UI:** Built with React 19, Vite, Tailwind CSS, mobile drawer navigation, custom 404 page, and Markdown table rendering.

---

## Quick Start

1. **Run SQL in Supabase:** Execute [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor.
2. **Start Backend (`backend/`):**
   ```bash
   cd backend
   cp .env.example .env
   # Fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY, JWT_SECRET
   npm install && npm test && npm run dev
   ```
3. **Start Frontend (`frontend/`):**
   ```bash
   cd frontend
   cp .env.example .env
   npm install && npm run dev
   ```

See [`readme/SETUP_AND_DEPLOY.md`](./readme/SETUP_AND_DEPLOY.md) for production deployment instructions on Render/Railway and Vercel/Netlify.
