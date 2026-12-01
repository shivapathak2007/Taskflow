import express from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../config/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { validateBody, validateUuidParam } from '../middleware/validate.js';
import { generateTaskPlan } from '../agent/planner.js';
import { isRunActive, resolveApproval, runTaskLoop } from '../agent/executor.js';
import { TOOL_REGISTRY } from '../tools/index.js';

const router = express.Router();
router.use(requireAuth);

const VALID_TOOLS = [...Object.keys(TOOL_REGISTRY), 'llm_synthesize'];

const createPlanSchema = z.object({
  goal_text: z.string().trim().min(5).max(1000),
  mode: z.enum(['auto', 'event', 'research', 'schedule', 'tutor']).default('auto')
});

const editPlanSchema = z.object({
  goal_text: z.string().trim().min(5).max(1000).optional(),
  steps: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(140),
        description: z.string().trim().min(2).max(600),
        tool_name: z.enum(VALID_TOOLS),
        requires_approval: z.boolean().default(false),
        tool_args: z.record(z.string(), z.any()).default({})
      })
    )
    .min(1)
    .max(10)
});

const approvalSchema = z.object({
  step_id: z.string().uuid(),
  decision: z.enum(['approve', 'reject']),
  edited_args: z.record(z.string(), z.any()).optional()
});

async function fetchFullRun(supabase, runId, userId) {
  const { data: run, error: runErr } = await supabase
    .from('task_runs')
    .select('*')
    .eq('id', runId)
    .eq('user_id', userId)
    .maybeSingle();

  if (runErr) throw runErr;
  if (!run) return null;

  const [{ data: steps, error: stepsErr }, { data: traces, error: traceErr }] = await Promise.all([
    supabase
      .from('task_steps')
      .select('*')
      .eq('run_id', runId)
      .order('step_order', { ascending: true }),
    supabase
      .from('trace_events')
      .select('*')
      .eq('run_id', runId)
      .order('created_at', { ascending: true })
  ]);

  if (stepsErr) throw stepsErr;
  if (traceErr) throw traceErr;

  return { run, steps: steps || [], traces: traces || [] };
}

router.get('/saved-items', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('saved_items')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;
    return res.json({ items: data || [] });
  } catch (err) {
    return next(err);
  }
});

router.delete('/saved-items/:itemId', validateUuidParam('itemId'), async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from('saved_items')
      .delete()
      .eq('id', req.params.itemId)
      .eq('user_id', req.user.id);

    if (error) throw error;
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('task_runs')
      .select('id, mode, goal_text, status, replan_count, parent_run_id, created_at, updated_at')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(40);

    if (error) throw error;
    return res.json({ runs: data || [] });
  } catch (err) {
    return next(err);
  }
});

router.post('/plan', aiLimiter, validateBody(createPlanSchema), async (req, res, next) => {
  try {
    const { goal_text, mode } = req.validatedBody;
    const supabase = getSupabaseClient();

    const { data: existingSchedules } = await supabase
      .from('saved_items')
      .select('title, start_time, end_time')
      .eq('user_id', req.user.id)
      .eq('item_type', 'schedule_block')
      .order('start_time', { ascending: true })
      .limit(15);

    const plan = await generateTaskPlan({
      goalText: goal_text,
      mode,
      existingSchedules: existingSchedules || []
    });

    const effectiveMode = mode === 'auto' ? plan.inferred_mode : mode;

    let { data: run, error: runErr } = await supabase
      .from('task_runs')
      .insert({
        user_id: req.user.id,
        mode: effectiveMode,
        goal_text,
        status: 'planned'
      })
      .select()
      .single();

    if (runErr?.code === '23514' && effectiveMode === 'tutor') {
      const retry = await supabase
        .from('task_runs')
        .insert({
          user_id: req.user.id,
          mode: 'research',
          goal_text,
          status: 'planned'
        })
        .select()
        .single();
      run = retry.data;
      runErr = retry.error;
    }

    if (runErr) throw runErr;

    const stepRows = plan.steps.map((s, idx) => ({
      run_id: run.id,
      step_order: idx + 1,
      title: s.title,
      description: s.description,
      tool_name: s.tool_name,
      tool_args: s.suggested_args || {},
      status: 'pending',
      requires_approval: s.tool_name === 'commit_or_send_action' ? true : s.requires_approval
    }));

    const { data: steps, error: stepsErr } = await supabase
      .from('task_steps')
      .insert(stepRows)
      .select()
      .order('step_order', { ascending: true });

    if (stepsErr) throw stepsErr;

    await supabase.from('trace_events').insert({
      run_id: run.id,
      event_type: 'plan',
      payload: {
        rationale: plan.rationale,
        mode: effectiveMode,
        steps: steps.map((s) => ({
          order: s.step_order,
          title: s.title,
          tool_name: s.tool_name,
          requires_approval: s.requires_approval
        }))
      }
    });

    const full = await fetchFullRun(supabase, run.id, req.user.id);
    return res.status(201).json(full);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', validateUuidParam('id'), async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const full = await fetchFullRun(supabase, req.params.id, req.user.id);
    if (!full) {
      return res.status(404).json({ error: 'Task run not found' });
    }
    return res.json(full);
  } catch (err) {
    return next(err);
  }
});

router.put('/:id/plan', validateUuidParam('id'), validateBody(editPlanSchema), async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const full = await fetchFullRun(supabase, req.params.id, req.user.id);
    if (!full) return res.status(404).json({ error: 'Task run not found' });
    if (full.run.status !== 'planned') {
      return res.status(400).json({ error: 'Only planned tasks can be edited before execution' });
    }

    if (req.validatedBody.goal_text) {
      await supabase
        .from('task_runs')
        .update({ goal_text: req.validatedBody.goal_text, updated_at: new Date().toISOString() })
        .eq('id', req.params.id);
    }

    await supabase.from('task_steps').delete().eq('run_id', req.params.id);

    const newRows = req.validatedBody.steps.map((s, idx) => ({
      run_id: req.params.id,
      step_order: idx + 1,
      title: s.title,
      description: s.description,
      tool_name: s.tool_name,
      tool_args: s.tool_args || {},
      status: 'pending',
      requires_approval: s.tool_name === 'commit_or_send_action' ? true : s.requires_approval
    }));

    const { error: insertErr } = await supabase.from('task_steps').insert(newRows);
    if (insertErr) throw insertErr;

    await supabase.from('trace_events').insert({
      run_id: req.params.id,
      event_type: 'plan_edited',
      payload: { step_count: newRows.length }
    });

    const updated = await fetchFullRun(supabase, req.params.id, req.user.id);
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/run', validateUuidParam('id'), async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const full = await fetchFullRun(supabase, req.params.id, req.user.id);
    if (!full) return res.status(404).json({ error: 'Task run not found' });

    const staleMs = Date.now() - new Date(full.run.updated_at || full.run.created_at).getTime();
    const isStaleRunning =
      full.run.status === 'running' && !isRunActive(req.params.id) && staleMs > 5 * 60 * 1000;

    if (!['planned', 'failed'].includes(full.run.status) && !isStaleRunning) {
      return res.status(400).json({ error: `Cannot start run in status "${full.run.status}"` });
    }

    if (isStaleRunning) {
      await supabase
        .from('task_steps')
        .update({ status: 'pending', updated_at: new Date().toISOString() })
        .eq('run_id', req.params.id)
        .eq('status', 'running');
    }

    await supabase
      .from('task_runs')
      .update({ status: 'running', updated_at: new Date().toISOString() })
      .eq('id', req.params.id);

    runTaskLoop(req.params.id, req.user.id).catch(console.error);
    return res.status(202).json({ started: true, run_id: req.params.id });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/approve', validateUuidParam('id'), validateBody(approvalSchema), async (req, res, next) => {
  try {
    const result = await resolveApproval({
      runId: req.params.id,
      userId: req.user.id,
      stepId: req.validatedBody.step_id,
      decision: req.validatedBody.decision,
      editedArgs: req.validatedBody.edited_args
    });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/rerun', validateUuidParam('id'), aiLimiter, async (req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const original = await fetchFullRun(supabase, req.params.id, req.user.id);
    if (!original) return res.status(404).json({ error: 'Original task run not found' });

    const { data: existingSchedules } = await supabase
      .from('saved_items')
      .select('title, start_time, end_time')
      .eq('user_id', req.user.id)
      .eq('item_type', 'schedule_block')
      .order('start_time', { ascending: true })
      .limit(15);

    const plan = await generateTaskPlan({
      goalText: original.run.goal_text,
      mode: original.run.mode,
      existingSchedules: existingSchedules || []
    });

    let { data: newRun, error: runErr } = await supabase
      .from('task_runs')
      .insert({
        user_id: req.user.id,
        mode: original.run.mode,
        goal_text: original.run.goal_text,
        status: 'planned',
        parent_run_id: original.run.id
      })
      .select()
      .single();

    if (runErr && runErr.code === '23514' && original.run.mode === 'tutor') {
      const retry = await supabase
        .from('task_runs')
        .insert({
          user_id: req.user.id,
          mode: 'research',
          goal_text: original.run.goal_text,
          status: 'planned',
          parent_run_id: original.run.id
        })
        .select()
        .single();
      newRun = retry.data;
      runErr = retry.error;
    }

    if (runErr) throw runErr;

    const stepRows = plan.steps.map((s, idx) => ({
      run_id: newRun.id,
      step_order: idx + 1,
      title: s.title,
      description: s.description,
      tool_name: s.tool_name,
      tool_args: s.suggested_args || {},
      status: 'pending',
      requires_approval: s.tool_name === 'commit_or_send_action' ? true : s.requires_approval
    }));

    const { error: stepsErr } = await supabase.from('task_steps').insert(stepRows);
    if (stepsErr) throw stepsErr;

    await supabase.from('trace_events').insert({
      run_id: newRun.id,
      event_type: 'plan',
      payload: {
        rerun_of: original.run.id,
        rationale: plan.rationale
      }
    });

    const full = await fetchFullRun(supabase, newRun.id, req.user.id);
    return res.status(201).json(full);
  } catch (err) {
    return next(err);
  }
});

export default router;
