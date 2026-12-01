import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';

let aiClient = null;

const FALLBACK_MODELS = [
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash'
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
  const msg = String(err?.message || '');
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('404') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('429')
  );
}

/**
 * Calls Gemini (with automatic fallback across active flash models) and validates JSON with Zod.
 */
export async function generateStructuredJson({ systemInstruction, prompt, schema }) {
  const ai = getGeminiClient();
  const candidates = [...new Set([env.geminiModel, ...FALLBACK_MODELS].filter(Boolean))];

  let response = null;
  let lastError = null;

  for (const model of candidates) {
    try {
      response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          temperature: 0.2
        }
      });
      break;
    } catch (err) {
      lastError = err;
      if (!isRetryableModelError(err)) {
        throw err;
      }
    }
  }

  if (!response) {
    throw lastError || new Error('All Gemini candidate models failed');
  }

  const rawText = response?.text || '';
  const cleaned = stripJsonFences(rawText);
  let parsedJson;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch (err) {
    throw new Error(`Gemini returned invalid JSON: ${err.message}`);
  }

  return schema.parse(parsedJson);
}
