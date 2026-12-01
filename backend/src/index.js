import express from 'express';
import cors from 'cors';
import { assertRequiredConfig, env } from './config/env.js';
import authRoutes from './routes/auth.js';
import taskRoutes from './routes/tasks.js';
import tutorRoutes from './routes/tutor.js';

const app = express();

const allowedOrigins = env.frontendUrl
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const cleanOrigin = origin.replace(/\/+$/, '');
      if (
        allowedOrigins.includes(cleanOrigin) ||
        /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(cleanOrigin) ||
        /^https:\/\/taskflow-frontend[\w-]*\.vercel\.app$/.test(cleanOrigin)
      ) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  const missingEnv = assertRequiredConfig();
  res.json({
    ok: missingEnv.length === 0,
    service: 'taskflow-agent-backend',
    gemini_model: env.geminiModel,
    missing_env: missingEnv
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/tutor', tutorRoutes);

app.use((err, _req, res, _next) => {
  const status = err.statusCode || 500;
  res.status(status).json({
    error: err.message || 'Internal server error'
  });
});

app.listen(env.port, () => {
  console.log(`TaskFlow AI backend listening on http://localhost:${env.port}`);
});
