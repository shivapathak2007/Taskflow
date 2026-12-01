# API Endpoints & Supabase Schema

## Supabase Database Schema (`supabase/schema.sql`)
Run `supabase/schema.sql` in the **Supabase SQL Editor** before starting the backend:

1. **`users`** — `id` (UUID PK), `name`, `email` (unique), `password_hash` (`bcryptjs`), `created_at`
2. **`task_runs`** — `id` (UUID PK), `user_id` (FK → `users`), `mode` (`auto | event | research | schedule`), `goal_text`, `status` (`planned | running | awaiting_approval | completed | failed`), `replan_count`, `summary_json`, `parent_run_id` (tracks reruns), `created_at`, `updated_at`
3. **`task_steps`** — `id` (UUID PK), `run_id` (FK → `task_runs`), `step_order`, `title`, `description`, `tool_name`, `tool_args`, `status` (`pending | running | done | failed | skipped`), `requires_approval`, `result_json`, `error_message`
4. **`trace_events`** — `id` (UUID PK), `run_id` (FK → `task_runs`), `step_id`, `event_type` (`plan | plan_edited | tool_call | observation | replan | approval_requested | approval_resolved | summary | error`), `payload`, `created_at`
5. **`saved_items`** — `id` (UUID PK), `user_id` (FK → `users`), `run_id`, `item_type` (`schedule_block | report | event_plan | email_outbox`), `title`, `start_time`, `end_time`, `content_json`, `created_at`

---

## Backend REST API (`/api`)

### Health & Auth
- `GET /api/health` — Returns backend status, active Gemini model, and any missing required env keys.
- `POST /api/auth/register` — Registers a user (`name`, `email`, `password` ≥ 6 chars) and returns `{ token, user }`.
- `POST /api/auth/login` — Verifies credentials and returns `{ token, user }`.
- `GET /api/auth/me` — *(Bearer JWT)* Returns current user profile.

### Autonomous Tasks & Saved Outputs *(All require Bearer JWT)*
- `GET /api/tasks` — Lists up to 40 recent `task_runs` for the logged-in user.
- `POST /api/tasks/plan` — Generates an editable plan from `{ goal_text, mode }`.
- `GET /api/tasks/:id` — Returns `{ run, steps, traces }` for live polling or history inspection.
- `PUT /api/tasks/:id/plan` — Saves user edits to steps (`title`, `description`, `tool_name`, `requires_approval`) while status is `planned`.
- `POST /api/tasks/:id/run` — Sets run status to `running` and starts the asynchronous executor loop.
- `POST /api/tasks/:id/approve` — Resolves an `awaiting_approval` step (`{ step_id, decision: 'approve' | 'reject', edited_args? }`) and resumes execution.
- `POST /api/tasks/:id/rerun` — Clones an existing run's goal/mode into a fresh editable plan linked via `parent_run_id`.
- `GET /api/tasks/saved-items` — Lists persisted reports, event plans, schedule blocks, and email outbox records.
- `DELETE /api/tasks/saved-items/:itemId` — Deletes a saved item owned by the user.

---

## Hackathon Theme 1 Requirements Checklist
- [x] Plain-language goal generates an editable task plan
- [x] Sequential step execution tracking `pending`, `running`, `done`, `failed`, `skipped`
- [x] Automatic replanning on step failure or constraint mismatch (bounded to 3 replans)
- [x] Persistent task history with trace inspection and one-click rerun
- [x] Final summary separating **Done by Agent** from **Needs Your Attention**
- [x] At least 2 real tools (6 implemented, Zod-validated)
- [x] Visible trace timeline in the UI
- [x] Human-in-the-Loop approval gate before risky/irreversible actions
- [x] Backend-only AI & database secret storage (`backend/.env`)
