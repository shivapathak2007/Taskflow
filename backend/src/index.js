import express from 'express';
import cors from 'cors';
import { assertRequiredConfig, env } from './config/env.js';
import { apiLimiter } from './middleware/rateLimit.js';
import authRoutes from './routes/auth.js';
import taskRoutes from './routes/tasks.js';
import tutorRoutes from './routes/tutor.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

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
      const corsErr = new Error(`Origin ${origin} not allowed by CORS`);
      corsErr.statusCode = 403;
      return callback(corsErr);
    },
    credentials: true
  })
);

app.use(express.json({ limit: '1mb' }));
app.use('/api', apiLimiter);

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

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload too large (max 1MB)' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Malformed JSON request body' });
  }

  const status = err.statusCode || err.status || 500;
  if (status >= 500) {
    console.error('Unhandled backend error:', err);
  }

  const safeMessage =
    err.publicMessage ||
    (status >= 500 && env.nodeEnv === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error');

  return res.status(status).json({ error: safeMessage });
});

const server = app.listen(env.port, () => {
  console.log(`TaskFlow AI backend listening on http://localhost:${env.port}`);
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 8000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});
