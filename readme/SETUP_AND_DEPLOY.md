# Setup, Testing & Deployment Guide

## 1. Prerequisites
- **Node.js** v20+ (verified on v24.21.0)
- A **Supabase** project ([supabase.com](https://supabase.com/))
- A **Google Gemini API key** ([aistudio.google.com](https://aistudio.google.com/))

---

## 2. Database Setup (Supabase)
1. Open your Supabase project → **SQL Editor**.
2. Paste and run the full script from [`supabase/schema.sql`](../supabase/schema.sql).
3. From **Project Settings → API / Data API** and **API Keys**, copy:
   - `Project URL` (`https://<your-project-id>.supabase.co`)
   - `Service Role / Secret key` (`sb_secret_...`)

---

## 3. Local Development Setup

### Backend (`backend/`)
```bash
cd backend
cp .env.example .env
npm install
```
Edit `backend/.env`:
```env
PORT=5001
FRONTEND_URL=http://localhost:5173,http://localhost:5174
JWT_SECRET=your-long-random-secret
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-secret-key
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.6-flash
```
> **Note for macOS users:** Port `5001` is used by default because macOS AirPlay Receiver (ControlCenter) occupies port `5000`.

Run unit tests and start the backend:
```bash
npm test
npm run dev
```
Verify `http://localhost:5001/api/health` returns `"ok": true`.

### Frontend (`frontend/`)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173` (or the port printed by Vite).

---

## 4. Production Build Verification
```bash
cd frontend
npm run build
```

---

## 5. Production Deployment
1. **Backend (Render / Railway / Fly.io):**
   - Root directory: `backend`
   - Build command: `npm install`
   - Start command: `npm start`
   - Set environment variables: `PORT`, `JWT_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.6-flash`, and `FRONTEND_URL=https://your-frontend-domain.vercel.app`.
2. **Frontend (Vercel / Netlify):**
   - Root directory: `frontend`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Set environment variable: `VITE_API_URL=https://your-backend-domain.onrender.com`.
