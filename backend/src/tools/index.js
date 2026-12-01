import { runWeatherTool } from './weather.js';
import { runWebSearchTool } from './search.js';
import { runFetchWebpageTool } from './webpage.js';
import { runCalculatorTool } from './calculator.js';
import { runScheduleTool } from './schedule.js';
import { runCommitOrSendActionTool } from './commitAction.js';

export const TOOL_REGISTRY = {
  check_weather: {
    name: 'check_weather',
    risky: false,
    description:
      'Checks live weather forecast for a city and optional YYYY-MM-DD date via Open-Meteo. Args: { city: string, date?: string }.',
    execute: (args) => runWeatherTool(args)
  },
  web_search: {
    name: 'web_search',
    risky: false,
    description:
      'Searches the live web for venues, vendors, research topics, or benchmarks. Args: { query: string, max_results?: number }.',
    execute: (args) => runWebSearchTool(args)
  },
  fetch_webpage: {
    name: 'fetch_webpage',
    risky: false,
    description:
      'Reads and extracts clean text from a public webpage URL for deep research. Args: { url: string }.',
    execute: (args) => runFetchWebpageTool(args)
  },
  calculator_budget: {
    name: 'calculator_budget',
    risky: false,
    description:
      'Performs deterministic budget, per-person cost, and duration calculations. Args: { operation: "check_budget"|"per_person"|"sum_items"|"sum_hours", items: [{label, amount}], budget_limit?: number, headcount?: number }.',
    execute: (args) => runCalculatorTool(args)
  },
  supabase_schedule: {
    name: 'supabase_schedule',
    risky: false,
    description:
      'Reads existing saved schedule blocks in Supabase and detects time conflicts. Args: { action: "list_upcoming"|"check_conflicts", proposed_blocks?: [{title, start_time, end_time}] }.',
    execute: (args, ctx) => runScheduleTool(args, ctx)
  },
  commit_or_send_action: {
    name: 'commit_or_send_action',
    risky: true,
    description:
      'IRREVERSIBLE / RISKY: Saves final event plan, report, or schedule blocks to Supabase or sends email invites. Always requires user approval. Args: { action_type: "save_event_plan"|"save_report"|"save_schedule"|"send_email", title: string, markdown_content?: string, event_details?: object, schedule_blocks?: [{title, start_time, end_time, notes?}], email?: {recipients: string[], subject: string, body: string} }.',
    execute: (args, ctx) => runCommitOrSendActionTool(args, ctx)
  }
};

export function getToolDescriptionsForPrompt() {
  return Object.values(TOOL_REGISTRY)
    .map((t) => `- ${t.name} (risky=${t.risky}): ${t.description}`)
    .join('\n');
}

export async function invokeToolWithRetry(toolName, args, context, maxRetries = 1) {
  const tool = TOOL_REGISTRY[toolName];
  if (!tool) {
    return {
      ok: false,
      replanReason: `Unknown tool "${toolName}". Choose a valid tool from the registry.`,
      data: null,
      durationMs: 0
    };
  }

  let lastErr = null;
  const startedAt = Date.now();

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await tool.execute(args || {}, context);
      return { ...result, durationMs: Date.now() - startedAt };
    } catch (err) {
      lastErr = err;
    }
  }

  return {
    ok: false,
    replanReason: `Tool "${toolName}" failed after ${maxRetries + 1} attempt(s): ${
      lastErr?.message || 'Unknown error'
    }`,
    data: null,
    durationMs: Date.now() - startedAt
  };
}
