import { z } from 'zod';
import { getSupabaseClient } from '../config/supabase.js';

export const scheduleCheckInputSchema = z.object({
  action: z.enum(['list_upcoming', 'check_conflicts']).default('check_conflicts'),
  proposed_blocks: z
    .array(
      z.object({
        title: z.string().min(1),
        start_time: z.string().datetime(),
        end_time: z.string().datetime()
      })
    )
    .default([])
});

/**
 * Pure overlap checker exported for unit testing and tool reuse.
 */
export function findScheduleConflicts(existingBlocks, proposedBlocks) {
  const conflicts = [];
  for (const prop of proposedBlocks) {
    const pStart = new Date(prop.start_time).getTime();
    const pEnd = new Date(prop.end_time).getTime();
    if (Number.isNaN(pStart) || Number.isNaN(pEnd) || pEnd <= pStart) {
      conflicts.push({
        proposed_title: prop.title,
        reason: 'Invalid time range (end_time must be after start_time)'
      });
      continue;
    }

    for (const existing of existingBlocks) {
      if (!existing.start_time || !existing.end_time) continue;
      const eStart = new Date(existing.start_time).getTime();
      const eEnd = new Date(existing.end_time).getTime();
      if (pStart < eEnd && pEnd > eStart) {
        conflicts.push({
          proposed_title: prop.title,
          conflicts_with: existing.title,
          existing_start: existing.start_time,
          existing_end: existing.end_time
        });
      }
    }
  }
  return conflicts;
}

export async function runScheduleTool(rawInput, context) {
  const input = scheduleCheckInputSchema.parse(rawInput);
  const supabase = getSupabaseClient();

  const { data: existing, error } = await supabase
    .from('saved_items')
    .select('id, title, start_time, end_time, content_json')
    .eq('user_id', context.userId)
    .eq('item_type', 'schedule_block')
    .order('start_time', { ascending: true })
    .limit(50);

  if (error) throw error;

  const existingBlocks = existing || [];
  if (input.action === 'list_upcoming') {
    return {
      ok: true,
      replanReason: null,
      data: {
        existing_count: existingBlocks.length,
        existing_blocks: existingBlocks
      }
    };
  }

  const conflicts = findScheduleConflicts(existingBlocks, input.proposed_blocks);
  const hasConflict = conflicts.length > 0;

  return {
    ok: true,
    replanReason: hasConflict
      ? `Schedule conflict detected with ${conflicts.length} existing block(s): ${conflicts
          .map((c) => c.conflicts_with || c.reason)
          .join(', ')}. Reschedule into open slots.`
      : null,
    data: {
      existing_count: existingBlocks.length,
      existing_blocks: existingBlocks,
      proposed_blocks: input.proposed_blocks,
      has_conflict: hasConflict,
      conflicts
    }
  };
}
