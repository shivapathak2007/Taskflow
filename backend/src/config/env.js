import dotenv from 'dotenv';

dotenv.config();

const DEFAULT_INSECURE_JWT = 'dev-insecure-jwt-secret-change-me';

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 5001),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173,http://localhost:5174',
  jwtSecret: process.env.JWT_SECRET || DEFAULT_INSECURE_JWT,
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
  tavilyApiKey: process.env.TAVILY_API_KEY || '',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || ''
};

export function assertRequiredConfig() {
  const missing = [];
  if (!env.supabaseUrl) missing.push('SUPABASE_URL');
  if (!env.supabaseServiceRoleKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!env.geminiApiKey) missing.push('GEMINI_API_KEY');
  if (env.nodeEnv === 'production' && (!env.jwtSecret || env.jwtSecret === DEFAULT_INSECURE_JWT)) {
    missing.push('JWT_SECRET');
  }
  return missing;
}
