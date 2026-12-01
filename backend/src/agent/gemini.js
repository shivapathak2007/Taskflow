import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';

let aiClient = null;
let preferredWorkingModel = null;
let preferredWorkingUntil = 0;
const modelCooldownUntil = new Map();

const GEMINI_TIMEOUT_MS = 14000;

const FALLBACK_MODELS = [
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite-preview',
  'gemini-3.1-flash-lite',
  'gemini-flash-latest'
];

function getGeminiClient() {
  if (!env.geminiApiKey) {
    const err = new Error('GEMINI_API_KEY is not configured in backend/.env.');
    err.statusCode = 503;
    throw err;
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }
  return aiClient;
}

function stripJsonFences(text) {
  const trimmed = String(text || '').trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

function isRetryableModelError(err) {
  const status = err?.status || err?.statusCode;
  if ([404, 429, 500, 502, 503, 504].includes(status)) return true;
  const msg = String(err?.message || '');
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('404') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('timed out') ||
    msg.includes('invalid JSON') ||
    err?.name === 'ZodError'
  );
}

function formatFriendlyModelError(err) {
  const status = err?.status || err?.statusCode;
  const msg = String(err?.message || '');
  if (status === 429 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    const out = new Error('AI provider rate limit reached. Please wait a moment and try again.');
    out.statusCode = 429;
    return out;
  }
  if (status === 503 || msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('timed out')) {
    const out = new Error('AI service is temporarily experiencing high demand. Please retry in a few seconds.');
    out.statusCode = 503;
    out.publicMessage = out.message;
    return out;
  }
  if (status === 404 || msg.includes('404') || msg.includes('NOT_FOUND')) {
    const out = new Error('Configured AI model is currently unavailable. Please try again shortly.');
    out.statusCode = 503;
    out.publicMessage = out.message;
    return out;
  }
  return err;
}

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
      if (typeof timer.unref === 'function') timer.unref();
    })
  ]);
}

/**
 * Calls Gemini with timeout & automatic fallback across active flash models, validating JSON with Zod.
 */
export async function generateStructuredJson({ systemInstruction, prompt, schema }) {
  const ai = getGeminiClient();
  const now = Date.now();
  const cached = preferredWorkingModel && now < preferredWorkingUntil ? preferredWorkingModel : null;
  const allCandidates = [...new Set([cached, env.geminiModel, ...FALLBACK_MODELS].filter(Boolean))];
  const candidates = allCandidates.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);
  const finalCandidates = candidates.length > 0 ? candidates : FALLBACK_MODELS;

  let lastError = null;

  const tryCandidates = async (modelList) => {
    for (let i = 0; i < modelList.length; i += 1) {
      const model = modelList[i];
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              temperature: 0.2
            }
          }),
          GEMINI_TIMEOUT_MS,
          `Gemini (${model})`
        );

        const rawText = response?.text || '';
        const cleaned = stripJsonFences(rawText);
        let parsedJson;
        try {
          parsedJson = JSON.parse(cleaned);
        } catch (jsonErr) {
          throw new Error(`Gemini returned invalid JSON: ${jsonErr.message}`);
        }

        if (Array.isArray(parsedJson) && parsedJson.length === 1 && parsedJson[0] && typeof parsedJson[0] === 'object') {
          parsedJson = parsedJson[0];
        }

        const validated = schema.parse(parsedJson);
        preferredWorkingModel = model;
        preferredWorkingUntil = Date.now() + 10 * 60 * 1000;
        return validated;
      } catch (err) {
        lastError = err;
        const errStatus = err?.status || err?.statusCode;
        const errMsg = String(err?.message || '');
        if (errStatus === 404 || errStatus === 429 || errMsg.includes('429') || errMsg.includes('NOT_FOUND')) {
          modelCooldownUntil.set(model, Date.now() + 15 * 60 * 1000);
        }
        console.warn(`Gemini candidate ${model} failed:`, errStatus || err?.name || '', errMsg.slice(0, 140));
        if (model === preferredWorkingModel) {
          preferredWorkingModel = null;
          preferredWorkingUntil = 0;
        }
        if (!isRetryableModelError(err)) {
          throw formatFriendlyModelError(err);
        }
        if (i < modelList.length - 1) {
          await new Promise((r) => setTimeout(r, 300));
        }
      }
    }
    return null;
  };

  const firstAttempt = await tryCandidates(finalCandidates);
  if (firstAttempt) return firstAttempt;

  const lastMsg = String(lastError?.message || '');
  const isTransientSpike =
    lastError?.status === 503 ||
    lastMsg.includes('503') ||
    lastMsg.includes('UNAVAILABLE') ||
    lastMsg.includes('timed out');

  if (isTransientSpike) {
    await new Promise((r) => setTimeout(r, 1200));
    const retryPool = ['gemini-flash-lite-latest', 'gemini-3.5-flash-lite'].filter(
      (m) => (modelCooldownUntil.get(m) || 0) <= Date.now()
    );
    if (retryPool.length > 0) {
      const secondAttempt = await tryCandidates(retryPool);
      if (secondAttempt) return secondAttempt;
    }
  }

  throw formatFriendlyModelError(lastError || new Error('All Gemini candidate models failed'));
}
