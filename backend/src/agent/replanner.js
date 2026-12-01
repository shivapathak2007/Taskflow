import { z } from 'zod';
import { getToolDescriptionsForPrompt, TOOL_REGISTRY } from '../tools/index.js';
import { generateStructuredJson } from './gemini.js';

const VALID_TOOLS = [...Object.keys(TOOL_REGISTRY), 'llm_synthesize'];

const replanSchema = z.object({
  diagnosis: z.string().min(5).max(400),
  replacement_steps: z
    .array(
      z.object({
        title: z.string().min(3).max(120),
        description: z.string().min(5).max(500),
        tool_name: z.enum(VALID_TOOLS),
        requires_approval: z.boolean().default(false),
        suggested_args: z.record(z.string(), z.any()).nullish().transform((v) => v || {})
      })
    )
    .min(1)
    .max(5)
});

export async function generateReplan({
  goalText,
  mode,
  completedSteps,
  triggerStep,
  replanReason
}) {
  const systemInstruction = `You are the recovery replanner of TaskFlow AI.
A step either failed or revealed new information/constraints (e.g., rain risk, budget exceeded, schedule overlap, empty search).
Generate replacement steps to finish the user's goal while adapting to the new constraint.

Available tools:
${getToolDescriptionsForPrompt()}
- llm_synthesize (risky=false): Synthesizes gathered results into an adjusted plan/report/schedule. Args: { instruction: string, format: "markdown" | "schedule_json" | "event_brief" }.

Rules:
1. Do not repeat completed steps that already succeeded unless retrying with changed inputs.
2. Address the exact replan reason (e.g., search indoor venues if rain risk, trim costs if over budget, shift times if schedule conflict, broaden query if 0 search results).
3. Any commit_or_send_action step MUST have requires_approval = true.
4. Return strictly JSON: { "diagnosis": string, "replacement_steps": [...] }.`;

  const prompt = `Goal: ${goalText} (mode=${mode})
Trigger Step: ${triggerStep.title} (tool=${triggerStep.tool_name})
Reason for Replan: ${replanReason}
Completed Steps So Far: ${JSON.stringify(
    completedSteps.map((s) => ({
      title: s.title,
      tool: s.tool_name,
      result: s.result_json
    }))
  )}`;

  const replan = await generateStructuredJson({
    systemInstruction,
    prompt,
    schema: replanSchema
  });

  replan.replacement_steps = replan.replacement_steps.map((s) => ({
    ...s,
    requires_approval: s.tool_name === 'commit_or_send_action' ? true : Boolean(s.requires_approval)
  }));

  return replan;
}
