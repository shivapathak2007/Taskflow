# SPEC.md — TaskFlow AI (Theme 1: Autonomous Task Agent)

> **Status**: `FINALIZED`

## Vision
**TaskFlow AI** is an all-in-one Autonomous Task Agent web application built for **Hackathon Theme 1 (Autonomous Task Agents)**. It unifies **Event Planning**, **Research & Report Building**, and **Schedule Organizing** inside a single workspace powered by the **Google Gemini API** and **Supabase PostgreSQL**.

## Goals
1. **Unified 3-in-1 Autonomous Workspace** — Support Event Planner, Research & Report Builder, Schedule Organizer, and cross-domain goals in one interface.
2. **Full Theme 1 Compliance** — Plain-language goals, editable task plans, ordered step execution (`pending`, `running`, `done`, `failed`, `skipped`), automatic replanning (`max_replans = 3`), persistent Task History with one-click rerun, and a clear Final Summary ("Done by Agent" vs "Needs Your Attention").
3. **Mandatory Agent Capabilities** — Real multi-tool execution (6 Zod-validated tools), visible step-by-step agent trace in the UI, retry/fallback error handling, and an explicit Human-in-the-Loop approval gate before risky/irreversible actions.
4. **Production-Ready Stack** — React + Vite + Tailwind CSS frontend; Node.js + Express + JWT + `bcrypt` + `Zod` backend; Supabase PostgreSQL database; Google Gemini API (`@google/genai`) stored strictly in `backend/.env`.

## Constraints
- `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` must reside strictly in `backend/.env`.
- Every tool input and output must be validated with `Zod`.
- Replan loops must be bounded (`max_replans = 3`).
