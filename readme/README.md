# TaskFlow AI — Complete Project Guide

Welcome to **TaskFlow AI**, an all-in-one **Autonomous Task Agent** web application built for **AI Agents Hackathon — Theme 1: Autonomous Task Agents**.

Instead of switching across separate search tabs, spreadsheets, calendars, and email tools, **TaskFlow AI** unifies **Event Planning**, **Research & Report Building**, and **Schedule Organizing** in a single command center powered by **Google Gemini API** and **Supabase PostgreSQL**.

---

## Documentation Index
- **[Architecture & Agent Loop](./ARCHITECTURE.md)** — End-to-end state machine (`Plan → Edit → Execute → Replan → Approval → Summarize`) and 6 Zod-validated tools.
- **[API & Database Reference](./API_AND_SCHEMA.md)** — REST endpoints, authentication, and the 5 Supabase PostgreSQL tables.
- **[Setup & Deployment Guide](./SETUP_AND_DEPLOY.md)** — Local installation, `.env` configuration, running tests, and deploying to Render/Railway + Vercel/Netlify.

---

## Problem Statement
People and teams lose hours every week to multi-step operational tasks—planning events, preparing competitor or technical research reports, and organizing conflict-free schedules. Each workflow requires breaking a broad goal into ordered steps, calling external sources, checking constraints (weather, budget, calendar overlaps), adapting when something changes, and reviewing consequential external actions before sending or saving.

## Solution Overview
TaskFlow AI turns a plain-language goal into a transparent, editable, and recoverable autonomous workflow:

1. **3-in-1 Unified Modes (`All-in-One`, `Event Planner`, `Research & Report`, `Schedule Organizer`):**
   - **Event Planner:** Checks live weather, searches real venues, computes total and per-person budgets, drafts an agenda, and prepares invite emails.
   - **Research & Report Builder:** Searches web indexes, fetches and extracts public webpage text, synthesizes a formatted Markdown report, and exports `.md` or saves to Supabase.
   - **Schedule Organizer:** Reads existing saved schedule blocks in Supabase, checks proposed time windows for overlaps, resolves conflicts via replanning, and saves finalized blocks.
2. **Editable Task Plan:** Users can edit step titles/descriptions, change assigned tools, reorder steps, add new steps, or delete steps before launching execution.
3. **Visible Step-by-Step Trace:** Every plan creation, edit, tool call (inputs + timing), observation, error/retry, automatic replan, approval request, and summary is recorded in `trace_events` and rendered live in the UI.
4. **Automatic Replanning (`max 3 replans`):** When a tool fails or detects a constraint mismatch (rain risk, budget overrun, schedule conflict, empty results), the replanner rewrites remaining pending steps automatically.
5. **Human-in-the-Loop Approval Gate:** Any irreversible/external action (`commit_or_send_action`) pauses execution (`awaiting_approval`) with an editable JSON payload for explicit user approval or rejection.
6. **Task History & One-Click Rerun:** All past runs and traces persist in Supabase so users can inspect historical runs or clone any goal into a fresh run.
7. **Relay Command Center UI (Light & Dark Mode):** Responsive desktop, tablet, and mobile interface with a collapsible mobile menu drawer, live KPI cards, Markdown table rendering, custom 404 page, and accessible success/error alerts.

---

## Tech Stack
| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 7, React Router v7, Tailwind CSS v3 (Light & Dark modes), Axios, Lucide Icons |
| **Backend** | Node.js (ESM), Express 4, JWT (`jsonwebtoken`), `bcryptjs`, `Zod`, `Cheerio`, `Nodemailer` |
| **Database** | Supabase PostgreSQL (`@supabase/supabase-js`) |
| **AI Model** | Google Gemini API (`@google/genai`, default `gemini-3.6-flash` with fallback across `gemini-3.5-flash`, `gemini-3.5-flash-lite`, `gemini-3.8-flash`) |
| **External APIs** | Open-Meteo (Weather & Geocoding), OpenStreetMap Nominatim, HN Algolia, Wikipedia API, optional Tavily Search |
