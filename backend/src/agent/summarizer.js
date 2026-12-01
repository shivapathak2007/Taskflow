import { z } from 'zod';
import { generateStructuredJson } from './gemini.js';

const summarySchema = z.object({
  headline: z.string().min(5).max(200),
  done_by_agent: z.array(z.string()).min(1),
  needs_user_attention: z.array(z.string()).default([]),
  final_output_markdown: z.string().min(10)
});

export async function generateFinalSummary({ goalText, mode, steps, replanCount }) {
  const systemInstruction = `You summarize an autonomous task agent run clearly for the user.
Return strictly JSON:
{
  "headline": string,
  "done_by_agent": string[],
  "needs_user_attention": string[],
  "final_output_markdown": string
}
Keep "done_by_agent" grounded ONLY in steps whose status is "done". Put skipped, failed, or unapproved external steps (and practical next actions like confirming vendor deposits or reviewing saved schedules) in "needs_user_attention".
Format "final_output_markdown" nicely with headings, tables/bullet lists, and concrete facts from the step results.`;

  const prompt = `Goal: ${goalText}
Mode: ${mode}
Replans Triggered: ${replanCount}
Steps Execution Log: ${JSON.stringify(
    steps.map((s) => ({
      order: s.step_order,
      title: s.title,
      tool: s.tool_name,
      status: s.status,
      result: s.result_json,
      error: s.error_message
    }))
  )}`;

  return generateStructuredJson({
    systemInstruction,
    prompt,
    schema: summarySchema
  });
}
