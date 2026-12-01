import { z } from 'zod';
import { getSupabaseClient } from '../config/supabase.js';
import { getToolDescriptionsForPrompt, invokeToolWithRetry } from '../tools/index.js';
import { generateStructuredJson } from './gemini.js';
import { generateReplan } from './replanner.js';
import { generateFinalSummary } from './summarizer.js';

const MAX_REPLANS = 3;
const MAX_ITERATIONS = 15;
const activeRuns = new Set();

export function isRunActive(runId) {
  return activeRuns.has(runId);
}

const preparedArgsSchema = z.object({
  args: z.record(z.string(), z.any())
});

const synthesizeOutputSchema = z.object({
  title: z.string().min(2),
  markdown_content: z.string().min(10),
  schedule_blocks: z
    .array(
      z.object({
        title: z.string(),
        start_time: z.string(),
        end_time: z.string(),
        notes: z.string().nullish()
      })
    )
    .nullish(),
  event_details: z.record(z.string(), z.any()).nullish()
});

async function appendTrace(supabase, runId, stepId, eventType, payload) {
  const { error } = await supabase.from('trace_events').insert({
    run_id: runId,
    step_id: stepId || null,
    event_type: eventType,
    payload: payload || {}
  });
  if (error) {
    console.error('Failed to write trace event:', error.message);
  }
}

async function prepareStepArgs({ goalText, mode, step, completedSteps }) {
  const systemInstruction = `You prepare exact JSON arguments for one step in an autonomous task agent.
Current UTC timestamp: ${new Date().toISOString()}

Tool specifications:
${getToolDescriptionsForPrompt()}
- llm_synthesize: { "instruction": string, "format": "markdown" | "schedule_json" | "event_brief" }

Rules:
1. Return strictly JSON: { "args": { ... } } matching the target tool's schema.
2. Use concrete values extracted from the User Goal and Prior Step Outputs (such as URLs from web_search, weather setting, budget numbers, or schedule blocks from llm_synthesize).
3. For supabase_schedule or commit_or_send_action with schedule_blocks, use valid ISO-8601 UTC datetimes (e.g. "2026-12-02T09:00:00Z").
4. If commit_or_send_action has action_type="send_email" and no real email addresses were provided in the goal, use ["team@example.com"] as placeholder recipient so the user can review/edit before approving.`;

  const prompt = `Goal: ${goalText} (mode=${mode})
Current Step: ${step.title}
Step Description: ${step.description}
Target Tool: ${step.tool_name}
Initial Suggested Args: ${JSON.stringify(step.tool_args || {})}
Prior Completed Steps: ${JSON.stringify(
    completedSteps.map((s) => ({
      title: s.title,
      tool: s.tool_name,
      result: s.result_json
    }))
  )}`;

  const res = await generateStructuredJson({
    systemInstruction,
    prompt,
    schema: preparedArgsSchema
  });
  return res.args;
}

async function runSynthesizeStep({ goalText, mode, step, args, completedSteps }) {
  const startedAt = Date.now();
  const systemInstruction = `You synthesize concrete, structured deliverables from previous tool observations.
Current UTC timestamp: ${new Date().toISOString()}
Return strictly JSON:
{
  "title": string,
  "markdown_content": string,
  "schedule_blocks": [{ "title": string, "start_time": "ISO-8601", "end_time": "ISO-8601", "notes": string }],
  "event_details": object
}
Include "schedule_blocks" whenever organizing a schedule or event agenda, using non-overlapping ISO-8601 UTC timestamps.`;

  const prompt = `Goal: ${goalText} (mode=${mode})
Step: ${step.title} — ${step.description}
Instruction: ${JSON.stringify(args)}
Gathered Evidence from Tools: ${JSON.stringify(
    completedSteps.map((s) => ({
      title: s.title,
      tool: s.tool_name,
      result: s.result_json
    }))
  )}`;

  const data = await generateStructuredJson({
    systemInstruction,
    prompt,
    schema: synthesizeOutputSchema
  });

  return {
    ok: true,
    replanReason: null,
    data,
    durationMs: Date.now() - startedAt
  };
}

async function executePreparedStep(step, args, context, goalText, mode, completedSteps) {
  if (step.tool_name === 'llm_synthesize') {
    const startedAt = Date.now();
    try {
      return await runSynthesizeStep({ goalText, mode, step, args, completedSteps });
    } catch (err) {
      return {
        ok: false,
        replanReason: `Synthesis step failed: ${err.message}`,
        data: null,
        durationMs: Date.now() - startedAt
      };
    }
  }
  return invokeToolWithRetry(step.tool_name, args, context, 1);
}

async function finalizeRun(supabase, run, allSteps) {
  let summary;
  try {
    summary = await generateFinalSummary({
      goalText: run.goal_text,
      mode: run.mode,
      steps: allSteps,
      replanCount: run.replan_count
    });
  } catch (err) {
    const doneTitles = allSteps.filter((s) => s.status === 'done').map((s) => s.title);
    const pendingOrFailed = allSteps
      .filter((s) => s.status === 'failed' || s.status === 'skipped')
      .map((s) => `${s.title} (${s.status})`);
    summary = {
      headline: 'Task run finished',
      done_by_agent: doneTitles.length ? doneTitles : ['No steps completed'],
      needs_user_attention: pendingOrFailed,
      final_output_markdown: `Fallback summary generated (${err.message}).`
    };
  }

  const anyDone = allSteps.some((s) => s.status === 'done');
  const finalStatus = anyDone ? 'completed' : 'failed';

  await supabase
    .from('task_runs')
    .update({
      status: finalStatus,
      summary_json: summary,
      updated_at: new Date().toISOString()
    })
    .eq('id', run.id);

  await appendTrace(supabase, run.id, null, 'summary', summary);
}

export async function runTaskLoop(runId, userId) {
  if (activeRuns.has(runId)) return;
  activeRuns.add(runId);

  const supabase = getSupabaseClient();
  try {
    await supabase
      .from('task_runs')
      .update({ status: 'running', updated_at: new Date().toISOString() })
      .eq('id', runId);

    let iterations = 0;
    let exitedCleanly = false;
    while (iterations < MAX_ITERATIONS) {
      iterations += 1;
      const { data: run, error: runErr } = await supabase
        .from('task_runs')
        .select('*')
        .eq('id', runId)
        .eq('user_id', userId)
        .single();
      if (runErr) throw runErr;

      const { data: steps, error: stepsErr } = await supabase
        .from('task_steps')
        .select('*')
        .eq('run_id', runId)
        .order('step_order', { ascending: true });
      if (stepsErr) throw stepsErr;

      const nextStep = steps.find((s) => s.status === 'pending');
      if (!nextStep) {
        await finalizeRun(supabase, run, steps);
        exitedCleanly = true;
        break;
      }

      const completedSteps = steps.filter((s) => s.status === 'done');

      await supabase
        .from('task_steps')
        .update({ status: 'running', updated_at: new Date().toISOString() })
        .eq('id', nextStep.id);

      let preparedArgs = nextStep.tool_args || {};
      const hasPrebuiltArgs =
        preparedArgs && typeof preparedArgs === 'object' && Object.keys(preparedArgs).length > 0;
      const canSkipPrepare =
        completedSteps.length === 0 &&
        hasPrebuiltArgs &&
        nextStep.tool_name !== 'commit_or_send_action' &&
        nextStep.tool_name !== 'llm_synthesize';

      if (!canSkipPrepare) {
        try {
          preparedArgs = await prepareStepArgs({
            goalText: run.goal_text,
            mode: run.mode,
            step: nextStep,
            completedSteps
          });
        } catch (prepErr) {
          await appendTrace(supabase, runId, nextStep.id, 'error', {
            phase: 'prepare_args',
            message: prepErr.message
          });
        }
      }

      if (nextStep.requires_approval) {
        await supabase
          .from('task_steps')
          .update({
            tool_args: preparedArgs,
            updated_at: new Date().toISOString()
          })
          .eq('id', nextStep.id);

        await supabase
          .from('task_runs')
          .update({ status: 'awaiting_approval', updated_at: new Date().toISOString() })
          .eq('id', runId);

        await appendTrace(supabase, runId, nextStep.id, 'approval_requested', {
          step_title: nextStep.title,
          tool_name: nextStep.tool_name,
          proposed_args: preparedArgs
        });
        exitedCleanly = true;
        break;
      }

      await appendTrace(supabase, runId, nextStep.id, 'tool_call', {
        step_title: nextStep.title,
        tool_name: nextStep.tool_name,
        args: preparedArgs
      });

      const result = await executePreparedStep(
        nextStep,
        preparedArgs,
        { userId, runId },
        run.goal_text,
        run.mode,
        completedSteps
      );

      await appendTrace(supabase, runId, nextStep.id, 'observation', {
        tool_name: nextStep.tool_name,
        ok: result.ok,
        duration_ms: result.durationMs,
        replan_reason: result.replanReason,
        data: result.data
      });

      await supabase
        .from('task_steps')
        .update({
          tool_args: preparedArgs,
          status: result.ok ? 'done' : 'failed',
          result_json: result.data,
          error_message: result.ok ? null : result.replanReason,
          updated_at: new Date().toISOString()
        })
        .eq('id', nextStep.id);

      if ((!result.ok || result.replanReason) && run.replan_count < MAX_REPLANS) {
        try {
          const replan = await generateReplan({
            goalText: run.goal_text,
            mode: run.mode,
            completedSteps: result.ok ? [...completedSteps, { ...nextStep, result_json: result.data }] : completedSteps,
            triggerStep: nextStep,
            replanReason: result.replanReason
          });

          const remainingPendingIds = steps
            .filter((s) => s.status === 'pending' && s.id !== nextStep.id)
            .map((s) => s.id);

          if (remainingPendingIds.length > 0) {
            await supabase
              .from('task_steps')
              .update({ status: 'skipped', updated_at: new Date().toISOString() })
              .in('id', remainingPendingIds);
          }

          const maxOrder = Math.max(...steps.map((s) => s.step_order), 0);
          const newRows = replan.replacement_steps.map((s, idx) => ({
            run_id: runId,
            step_order: maxOrder + idx + 1,
            title: s.title,
            description: s.description,
            tool_name: s.tool_name,
            tool_args: s.suggested_args || {},
            status: 'pending',
            requires_approval: s.requires_approval
          }));

          await supabase.from('task_steps').insert(newRows);
          await supabase
            .from('task_runs')
            .update({
              replan_count: run.replan_count + 1,
              updated_at: new Date().toISOString()
            })
            .eq('id', runId);

          await appendTrace(supabase, runId, nextStep.id, 'replan', {
            replan_number: run.replan_count + 1,
            diagnosis: replan.diagnosis,
            new_steps: newRows.map((r) => ({ title: r.title, tool_name: r.tool_name }))
          });
        } catch (replanErr) {
          await appendTrace(supabase, runId, nextStep.id, 'error', {
            phase: 'replan',
            message: replanErr.message
          });
        }
      }
    }

    if (!exitedCleanly) {
      await appendTrace(supabase, runId, null, 'error', {
        message: `Execution stopped after reaching maximum iteration limit (${MAX_ITERATIONS})`
      });
      await supabase
        .from('task_runs')
        .update({ status: 'failed', updated_at: new Date().toISOString() })
        .eq('id', runId);
    }
  } catch (err) {
    console.error(`Run loop error for ${runId}:`, err);
    await appendTrace(supabase, runId, null, 'error', { message: err.message });
    await supabase
      .from('task_runs')
      .update({ status: 'failed', updated_at: new Date().toISOString() })
      .eq('id', runId);
  } finally {
    activeRuns.delete(runId);
  }
}

export async function resolveApproval({ runId, userId, stepId, decision, editedArgs }) {
  const supabase = getSupabaseClient();

  const { data: run, error: runErr } = await supabase
    .from('task_runs')
    .select('*')
    .eq('id', runId)
    .eq('user_id', userId)
    .single();
  if (runErr) throw runErr;
  if (run.status !== 'awaiting_approval') {
    const err = new Error('Task run is not currently awaiting approval');
    err.statusCode = 400;
    throw err;
  }

  const { data: steps, error: stepsErr } = await supabase
    .from('task_steps')
    .select('*')
    .eq('run_id', runId)
    .order('step_order', { ascending: true });
  if (stepsErr) throw stepsErr;

  const targetStep = steps.find((s) => s.id === stepId && s.status === 'running');
  if (!targetStep) {
    const err = new Error('Target step awaiting approval not found');
    err.statusCode = 404;
    throw err;
  }

  await appendTrace(supabase, runId, stepId, 'approval_resolved', {
    decision,
    step_title: targetStep.title
  });

  if (decision === 'reject') {
    await supabase
      .from('task_steps')
      .update({
        status: 'skipped',
        error_message: 'Rejected by user at approval gate',
        updated_at: new Date().toISOString()
      })
      .eq('id', stepId);

    await supabase
      .from('task_runs')
      .update({ status: 'running', updated_at: new Date().toISOString() })
      .eq('id', runId);

    runTaskLoop(runId, userId).catch(console.error);
    return { status: 'resumed_after_rejection' };
  }

  const finalArgs = editedArgs || targetStep.tool_args || {};
  const completedSteps = steps.filter((s) => s.status === 'done');

  await appendTrace(supabase, runId, stepId, 'tool_call', {
    step_title: targetStep.title,
    tool_name: targetStep.tool_name,
    approved_by_user: true,
    args: finalArgs
  });

  const result = await executePreparedStep(
    targetStep,
    finalArgs,
    { userId, runId },
    run.goal_text,
    run.mode,
    completedSteps
  );

  await appendTrace(supabase, runId, stepId, 'observation', {
    tool_name: targetStep.tool_name,
    ok: result.ok,
    duration_ms: result.durationMs,
    data: result.data
  });

  await supabase
    .from('task_steps')
    .update({
      tool_args: finalArgs,
      status: result.ok ? 'done' : 'failed',
      result_json: result.data,
      error_message: result.ok ? null : result.replanReason,
      updated_at: new Date().toISOString()
    })
    .eq('id', stepId);

  await supabase
    .from('task_runs')
    .update({ status: 'running', updated_at: new Date().toISOString() })
    .eq('id', runId);

  runTaskLoop(runId, userId).catch(console.error);
  return { status: 'approved_and_resumed', result };
}
