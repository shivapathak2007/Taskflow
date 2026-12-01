import { z } from 'zod';
import { generateStructuredJson } from './gemini.js';

const summarySchema = z.object({
  headline: z.string().min(5).max(200),
  done_by_agent: z.array(z.string()).min(1),
  needs_user_attention: z.array(z.string()).default([]),
  action_guide: z
    .object({
      where_options: z
        .array(
          z.object({
            name: z.string(),
            area: z.string(),
            setting: z.string(),
            estimated_cost: z.string(),
            why_it_fits: z.string(),
            link: z.string().nullish()
          })
        )
        .default([]),
      cost_breakdown: z
        .array(
          z.object({
            category: z.string(),
            estimate: z.string(),
            notes: z.string()
          })
        )
        .default([]),
      total_estimated_cost: z.string().nullish().transform((v) => v || ''),
      per_person_cost: z.string().nullish().transform((v) => v || ''),
      how_to_execute_steps: z
        .array(
          z.object({
            phase: z.string(),
            action: z.string()
          })
        )
        .default([])
    })
    .nullish(),
  final_output_markdown: z.string().min(10)
});

export async function generateFinalSummary({ goalText, mode, steps, replanCount }) {
  const systemInstruction = `You summarize an autonomous task agent run clearly so the user knows EXACTLY:
1) WHERE to do it (specific venues/locations/areas grounded in web_search & weather)
2) HOW MUCH it will cost (itemized cost breakdown + total + per-person cost grounded in calculator_budget and realistic local pricing)
3) HOW to execute it step by step (practical timeline & booking checklist)

Return strictly JSON:
{
  "headline": string,
  "done_by_agent": string[],
  "needs_user_attention": string[],
  "action_guide": {
    "where_options": [
      {
        "name": string,
        "area": string,
        "setting": "Indoor" | "Outdoor" | "Hybrid",
        "estimated_cost": string,
        "why_it_fits": string,
        "link": string (optional URL from web_search)
      }
    ],
    "cost_breakdown": [
      { "category": string, "estimate": string, "notes": string }
    ],
    "total_estimated_cost": string,
    "per_person_cost": string,
    "how_to_execute_steps": [
      { "phase": string, "action": string }
    ]
  },
  "final_output_markdown": string
}

Rules:
- Keep "done_by_agent" grounded ONLY in steps whose status is "done".
- Put skipped, failed, or unapproved steps plus practical booking/confirmation actions in "needs_user_attention".
- Populate "action_guide" richly for events/birthdays/parties/schedules/research:
  * "where_options": include 2-4 concrete venues/areas (use real places from web_search results when present, plus well-known neighborhood options for the target city, clearly noting estimated venue cost & indoor/outdoor weather fit).
  * "cost_breakdown": include concrete itemized lines (e.g., Venue, Food & Cake, Decor & Supplies, Music/Activities, Buffer) using the currency of the target city/goal (e.g., ₹ for India).
  * "how_to_execute_steps": provide 4-6 clear, chronological steps ("5-7 Days Before", "2 Days Before", "Day Of Event", etc.) explaining HOW the user executes everything smoothly.
- Format "final_output_markdown" with clear sections: Where to Host, Estimated Budget, and Step-by-Step Execution Guide.`;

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
