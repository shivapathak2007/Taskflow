import { z } from 'zod';
import { getToolDescriptionsForPrompt, TOOL_REGISTRY } from '../tools/index.js';
import { generateStructuredJson } from './gemini.js';

const VALID_TOOLS = [...Object.keys(TOOL_REGISTRY), 'llm_synthesize'];

export const planStepSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().min(5).max(500),
  tool_name: z.enum(VALID_TOOLS),
  requires_approval: z.boolean().default(false),
  suggested_args: z.record(z.string(), z.any()).nullish().transform((v) => v || {})
});

export const planResponseSchema = z.object({
  inferred_mode: z.enum(['event', 'research', 'schedule', 'tutor', 'auto']).default('auto'),
  rationale: z.string().min(5).max(400),
  steps: z.array(planStepSchema).min(2).max(7)
});

export async function generateTaskPlan({ goalText, mode, existingSchedules }) {
  const todayIso = new Date().toISOString();
  const systemInstruction = `You are the planning engine of TaskFlow AI, an Autonomous Task Agent supporting Event Planning, Research & Report Building, and Schedule Organizing.
Today's UTC timestamp is ${todayIso}.

Available tools:
${getToolDescriptionsForPrompt()}
- llm_synthesize (risky=false): Synthesizes gathered tool results into an agenda, markdown comparison report, or structured schedule proposal. Args: { instruction: string, format: "markdown" | "schedule_json" | "event_brief" }.

Rules:
1. Break the user's goal into 3 to 6 concrete, ordered steps.
2. Always use at least 2 real tools (check_weather, web_search, fetch_webpage, calculator_budget, supabase_schedule, commit_or_send_action).
3. For Event Planning (meetups, birthdays, parties, celebrations, workshops):
   - Always check weather for the target city (check_weather).
   - Search real local venues/areas in that city (web_search).
   - Calculate a realistic itemized budget & per-person cost (calculator_budget) covering Venue, Food/Cake/Catering, Decor/Supplies, and Buffer (even if the user didn't state a strict budget, compute realistic itemized estimates).
   - Synthesize a clear "Where / How Much / How to Organize" plan (llm_synthesize), then save/commit via commit_or_send_action.
4. For Research & Report Building: run web_search, fetch key webpage(s) with fetch_webpage, synthesize a rich markdown report via llm_synthesize, then save it via commit_or_send_action (action_type="save_report").
5. For Schedule Organizing: inspect existing blocks with supabase_schedule, synthesize non-overlapping ISO time blocks via llm_synthesize, verify conflicts with supabase_schedule, then save via commit_or_send_action (action_type="save_schedule").
6. For AI Tutor / Learning Goals: search reliable docs/sources (web_search), read authoritative pages (fetch_webpage), synthesize a clear lesson + practice quiz (llm_synthesize), and save study notes via commit_or_send_action (action_type="save_report").
7. Any step using commit_or_send_action MUST have requires_approval = true. Other tools MUST have requires_approval = false.
8. Return strictly valid JSON matching: { "inferred_mode": "event"|"research"|"schedule"|"tutor"|"auto", "rationale": string, "steps": [{ "title": string, "description": string, "tool_name": string, "requires_approval": boolean, "suggested_args": object }] }.`;

  const prompt = `Selected Mode: ${mode}
User Goal: ${goalText}
Existing User Schedule Blocks (count=${existingSchedules.length}): ${JSON.stringify(
    existingSchedules.slice(0, 12)
  )}`;

  const plan = await generateStructuredJson({
    systemInstruction,
    prompt,
    schema: planResponseSchema
  });

  // Enforce safety invariant: commit_or_send_action always requires approval
  plan.steps = plan.steps.map((s) => ({
    ...s,
    requires_approval: s.tool_name === 'commit_or_send_action' ? true : Boolean(s.requires_approval)
  }));

  return plan;
}
