import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { runCalculatorTool } from '../src/tools/calculator.js';
import { findScheduleConflicts } from '../src/tools/schedule.js';
import { runFetchWebpageTool } from '../src/tools/webpage.js';
import { invokeToolWithRetry, TOOL_REGISTRY } from '../src/tools/index.js';
import { matchesPreviousPasswordHash } from '../src/routes/auth.js';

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
