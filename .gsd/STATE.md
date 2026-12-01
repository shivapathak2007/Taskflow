# STATE.md

- **Current Phase:** Wave 4 — Verification & Docs Complete
- **Status:** Built and verified (`npm test` 5/5 passing, `vite build` succeeding, `/api/health` smoke-tested)
- **Remaining User Setup:** Add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and `JWT_SECRET` in `backend/.env`, run `supabase/schema.sql` in Supabase SQL Editor, then run `npm run dev` in `backend/` and `frontend/`.
