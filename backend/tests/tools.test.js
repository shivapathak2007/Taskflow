import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { runCalculatorTool } from '../src/tools/calculator.js';
import { findScheduleConflicts } from '../src/tools/schedule.js';
import { runFetchWebpageTool, isSafePublicUrl } from '../src/tools/webpage.js';
import { runWeatherTool } from '../src/tools/weather.js';
import { invokeToolWithRetry, TOOL_REGISTRY } from '../src/tools/index.js';
import { matchesPreviousPasswordHash } from '../src/routes/auth.js';
import { validateUuidParam } from '../src/middleware/validate.js';
import { createRateLimiter } from '../src/middleware/rateLimit.js';

test('calculator_budget passes when total is within budget', async () => {
  const res = await runCalculatorTool({
    operation: 'check_budget',
    items: [
      { label: 'Venue', amount: 6000 },
      { label: 'Snacks', amount: 4500 }
    ],
    budget_limit: 15000,
    headcount: 35
  });

  assert.equal(res.ok, true);
  assert.equal(res.replanReason, null);
  assert.equal(res.data.total, 10500);
  assert.equal(res.data.within_budget, true);
  assert.equal(res.data.per_person, 300);
});

test('calculator_budget emits replanReason when over budget', async () => {
  const res = await runCalculatorTool({
    operation: 'check_budget',
    items: [
      { label: 'Venue', amount: 12000 },
      { label: 'Catering', amount: 8000 }
    ],
    budget_limit: 15000
  });

  assert.equal(res.ok, true);
  assert.equal(res.data.within_budget, false);
  assert.match(res.replanReason, /exceeds budget limit/i);
});

test('findScheduleConflicts detects overlapping and invalid ranges', () => {
  const existing = [
    {
      title: 'Existing Standup',
      start_time: '2026-12-02T10:00:00Z',
      end_time: '2026-12-02T11:00:00Z'
    }
  ];

  const overlap = findScheduleConflicts(existing, [
    {
      title: 'Hackathon Prep',
      start_time: '2026-12-02T10:30:00Z',
      end_time: '2026-12-02T12:00:00Z'
    }
  ]);
  assert.equal(overlap.length, 1);
  assert.equal(overlap[0].conflicts_with, 'Existing Standup');

  const clear = findScheduleConflicts(existing, [
    {
      title: 'Hackathon Prep',
      start_time: '2026-12-02T12:00:00Z',
      end_time: '2026-12-02T14:00:00Z'
    }
  ]);
  assert.equal(clear.length, 0);
});

test('fetch_webpage blocks private localhost SSRF URLs', async () => {
  const res = await runFetchWebpageTool({ url: 'http://127.0.0.1:5000/api/health' });
  assert.equal(res.ok, false);
  assert.match(res.replanReason, /not an allowed public/i);
});

test('commit_or_send_action is marked risky and unknown tools return replanReason', async () => {
  assert.equal(TOOL_REGISTRY.commit_or_send_action.risky, true);
  const res = await invokeToolWithRetry('nonexistent_tool', {}, {});
  assert.equal(res.ok, false);
  assert.match(res.replanReason, /Unknown tool/);
});

test('matchesPreviousPasswordHash detects reused current or previous passwords', async () => {
  const h1 = await bcrypt.hash('FirstPass123!', 4);
  const h2 = await bcrypt.hash('SecondPass456!', 4);
  assert.equal(await matchesPreviousPasswordHash('FirstPass123!', h2, [h1]), true);
  assert.equal(await matchesPreviousPasswordHash('SecondPass456!', h2, [h1]), true);
  assert.equal(await matchesPreviousPasswordHash('BrandNew789!', h2, [h1]), false);
});

test('isSafePublicUrl rejects private, metadata, local, and IPv6 ULA/link-local addresses', () => {
  assert.equal(isSafePublicUrl('http://0.0.0.0:5000'), false);
  assert.equal(isSafePublicUrl('http://169.254.169.254/latest/meta-data'), false);
  assert.equal(isSafePublicUrl('http://service.internal/secret'), false);
  assert.equal(isSafePublicUrl('http://printer.local/'), false);
  assert.equal(isSafePublicUrl('http://[fe80::1]/'), false);
  assert.equal(isSafePublicUrl('http://[fd12:3456:789a::1]/'), false);
  assert.equal(isSafePublicUrl('ftp://example.com/file'), false);
  assert.equal(isSafePublicUrl('https://example.com/docs'), true);
});

test('validateUuidParam rejects non-UUIDs with 400 and allows valid UUID v4', () => {
  const mw = validateUuidParam('id');
  let nextCalled = false;
  let statusCode = null;
  let jsonBody = null;

  const makeRes = () => ({
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      jsonBody = body;
      return this;
    }
  });

  mw({ params: { id: 'not-a-uuid' } }, makeRes(), () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(statusCode, 400);
  assert.match(jsonBody.error, /Invalid id/i);

  nextCalled = false;
  statusCode = null;
  mw({ params: { id: '550e8400-e29b-41d4-a716-446655440000' } }, makeRes(), () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(statusCode, null);
});

test('createRateLimiter enforces maxRequests and returns 429 with Retry-After', () => {
  const limiter = createRateLimiter({ windowMs: 60000, maxRequests: 2, message: 'Limit hit' });
  let passed = 0;
  let statusCode = null;
  let retryAfter = null;
  let body = null;

  const req = { ip: '203.0.113.10' };
  const res = {
    setHeader(k, v) {
      if (k === 'Retry-After') retryAfter = v;
    },
    status(c) {
      statusCode = c;
      return this;
    },
    json(b) {
      body = b;
      return this;
    }
  };

  limiter(req, res, () => { passed += 1; });
  limiter(req, res, () => { passed += 1; });
  limiter(req, res, () => { passed += 1; });

  assert.equal(passed, 2);
  assert.equal(statusCode, 429);
  assert.ok(Number(retryAfter) >= 1);
  assert.equal(body.error, 'Limit hit');
});

test('runWeatherTool falls back to wttr.in when Open-Meteo returns 429', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls += 1;
    if (String(url).includes('open-meteo.com')) {
      return { ok: false, status: 429, json: async () => ({}) };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        nearest_area: [{ areaName: [{ value: 'Mumbai' }], country: [{ value: 'India' }] }],
        weather: [
          {
            date: '2026-12-06',
            maxtempC: '31',
            mintempC: '23',
            hourly: [{ chanceofrain: '10', weatherDesc: [{ value: 'Sunny' }] }]
          }
        ]
      })
    };
  };

  try {
    const res = await runWeatherTool({ city: 'Mumbai-Fallback-Test', date: '2026-12-06' });
    assert.equal(res.ok, true);
    assert.equal(res.data.resolved_location, 'Mumbai, India');
    assert.equal(res.data.temp_max_c, 31);
    assert.equal(res.data.recommended_setting, 'outdoor');
    assert.equal(calls, 2);

    // Subsequent identical lookup hits 30m cache without calling fetch again
    const cached = await runWeatherTool({ city: 'Mumbai-Fallback-Test', date: '2026-12-06' });
    assert.equal(cached.data.temp_max_c, 31);
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
