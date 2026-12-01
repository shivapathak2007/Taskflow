import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  Plus,
  ShieldAlert,
  SkipForward,
  Trash2,
  XCircle
} from 'lucide-react';

const AVAILABLE_TOOLS = [
  'web_search',
  'fetch_webpage',
  'check_weather',
  'calculator_budget',
  'supabase_schedule',
  'llm_synthesize',
  'commit_or_send_action'
];

const STATUS_STYLES = {
  pending: {
    badge: 'bg-[#f0f2f5] dark:bg-slate-800 text-[#687588] dark:text-slate-300 border-[#e2e6ec] dark:border-slate-700',
    icon: Clock,
    label: 'Pending'
  },
  running: {
    badge: 'bg-[#eff0ff] dark:bg-indigo-500/20 text-[#4e55e8] dark:text-indigo-300 border-[#d6d9ff] dark:border-indigo-500/40',
    icon: Loader2,
    label: 'Running',
    spin: true
  },
  done: {
    badge: 'bg-[#e6f7ef] dark:bg-emerald-500/20 text-[#16876a] dark:text-emerald-300 border-[#c4ebd9] dark:border-emerald-500/40',
    icon: CheckCircle2,
    label: 'Completed'
  },
  failed: {
    badge: 'bg-[#fdecec] dark:bg-rose-500/20 text-[#ba4d52] dark:text-rose-300 border-[#f6c9cb] dark:border-rose-500/40',
    icon: XCircle,
    label: 'Failed'
  },
  skipped: {
    badge: 'bg-[#fff1dc] dark:bg-amber-500/20 text-[#b46a11] dark:text-amber-300 border-[#f4d7aa] dark:border-amber-500/40',
    icon: SkipForward,
    label: 'Skipped'
  }
};

export default function PlanEditor({
  runStatus,
  steps,
  onChangeSteps,
  onSaveAndRun,
  savingRun
}) {
  const isEditable = runStatus === 'planned';

  const updateStep = (idx, patch) => {
    const next = steps.map((s, i) => {
      if (i !== idx) return s;
      const merged = { ...s, ...patch };
      if (merged.tool_name === 'commit_or_send_action') {
        merged.requires_approval = true;
      }
      return merged;
    });
    onChangeSteps(next);
  };

  const moveStep = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= steps.length) return;
    const next = [...steps];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChangeSteps(next);
  };

  const deleteStep = (idx) => {
    if (steps.length <= 1) return;
    onChangeSteps(steps.filter((_, i) => i !== idx));
  };

  const addStep = () => {
    if (steps.length >= 10) return;
    onChangeSteps([
      ...steps,
      {
        id: `new-${Date.now()}`,
        step_order: steps.length + 1,
        title: 'Custom step',
        description: 'Describe what the agent should execute in this step',
        tool_name: 'web_search',
        requires_approval: false,
        status: 'pending',
        tool_args: {}
      }
    ]);
  };

  return (
    <div className="space-y-4 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#17202d] dark:text-white">
            {isEditable ? 'Editable Task Plan' : 'Execution Pipeline'}
          </h3>
          <p className="text-xs text-[#7c8797] dark:text-slate-400 mt-0.5">
            {isEditable
              ? 'Edit steps, adjust tools, or reorder before launching autonomous execution.'
              : 'Steps execute sequentially; failures or constraints automatically trigger replanning.'}
          </p>
        </div>

        {isEditable && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addStep}
              disabled={steps.length >= 10}
              title={steps.length >= 10 ? 'Maximum 10 steps allowed' : 'Add step'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#e8ebf0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#f7f8fa] dark:hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-[#17202d] dark:text-slate-100 transition"
            >
              <Plus className="w-3.5 h-3.5 text-[#4e55e8] dark:text-indigo-400" />
              Add Step
            </button>
            <button
              type="button"
              onClick={onSaveAndRun}
              disabled={savingRun}
              className="relay-primary-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-lg disabled:opacity-50 text-xs font-bold text-white"
            >
              <Play className="w-3.5 h-3.5" />
              {savingRun ? 'Starting...' : 'Approve Plan & Run'}
            </button>
          </div>
        )}
      </div>

      <div className="divide-y divide-[#f0f2f5] dark:divide-slate-800 border border-[#e8ebf0] dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
        {steps.map((step, idx) => {
          const style = STATUS_STYLES[step.status] || STATUS_STYLES.pending;
          const Icon = style.icon;
          return (
            <div
              key={step.id || idx}
              className="p-3.5 sm:p-4 hover:bg-[#fafaff] dark:hover:bg-slate-800/40 transition space-y-2.5 min-w-0"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2.5 flex-1 min-w-[160px]">
                  <span className="w-7 h-7 rounded-lg bg-[#eff0ff] dark:bg-indigo-500/20 text-[#4e55e8] dark:text-indigo-300 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  {isEditable ? (
                    <input
                      type="text"
                      maxLength={140}
                      aria-label={`Step ${idx + 1} title`}
                      value={step.title}
                      onChange={(e) => updateStep(idx, { title: e.target.value })}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#f7f8fa] dark:bg-slate-950 border border-[#e8ebf0] dark:border-slate-700 text-xs font-bold text-[#17202d] dark:text-white focus:outline-none focus:border-[#4e55e8] focus:bg-white dark:focus:bg-slate-900"
                    />
                  ) : (
                    <span className="text-[13px] font-bold text-[#17202d] dark:text-slate-100 break-words [overflow-wrap:anywhere] min-w-0">
                      {step.title}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto min-w-0">
                  {step.requires_approval && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#fff1dc] dark:bg-amber-500/20 text-[#b46a11] dark:text-amber-300 text-[10px] font-bold">
                      <ShieldAlert className="w-3 h-3" />
                      Approval Gate
                    </span>
                  )}

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-bold ${style.badge}`}
                  >
                    <Icon className={`w-3 h-3 ${style.spin ? 'animate-spin' : ''}`} />
                    {style.label}
                  </span>

                  {isEditable && (
                    <div className="flex items-center gap-1 ml-0.5">
                      <button
                        type="button"
                        onClick={() => moveStep(idx, -1)}
                        disabled={idx === 0}
                        title="Move up"
                        className="p-1.5 rounded-md border border-transparent hover:border-[#e8ebf0] dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-30 text-[#657183] dark:text-slate-400"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(idx, 1)}
                        disabled={idx === steps.length - 1}
                        title="Move down"
                        className="p-1.5 rounded-md border border-transparent hover:border-[#e8ebf0] dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-30 text-[#657183] dark:text-slate-400"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteStep(idx)}
                        disabled={steps.length <= 1}
                        title="Remove step"
                        className="p-1.5 rounded-md border border-transparent hover:bg-[#fdecec] dark:hover:bg-rose-500/20 disabled:opacity-30 text-[#7c8797] dark:text-slate-400 hover:text-[#ba4d52] dark:hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {isEditable ? (
                <div className="grid sm:grid-cols-[1fr_200px] gap-2 pl-0 sm:pl-9 min-w-0">
                  <input
                    type="text"
                    maxLength={600}
                    aria-label={`Step ${idx + 1} description`}
                    value={step.description}
                    onChange={(e) => updateStep(idx, { description: e.target.value })}
                    className="min-w-0 px-2.5 py-1.5 rounded-lg bg-[#f7f8fa] dark:bg-slate-950 border border-[#e8ebf0] dark:border-slate-700 text-xs text-[#475467] dark:text-slate-300 focus:outline-none focus:border-[#4e55e8] focus:bg-white dark:focus:bg-slate-900"
                  />
                  <select
                    aria-label={`Step ${idx + 1} tool`}
                    value={step.tool_name}
                    onChange={(e) => updateStep(idx, { tool_name: e.target.value })}
                    className="min-w-0 px-2.5 py-1.5 rounded-lg bg-[#f7f8fa] dark:bg-slate-950 border border-[#e8ebf0] dark:border-slate-700 text-xs font-mono text-[#4e55e8] dark:text-indigo-300 focus:outline-none focus:border-[#4e55e8] focus:bg-white dark:focus:bg-slate-900"
                  >
                    {AVAILABLE_TOOLS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="pl-0 sm:pl-9 space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#667284] dark:text-slate-400 min-w-0">
                    <span className="break-words [overflow-wrap:anywhere]">{step.description}</span>
                    <span className="px-2 py-0.5 rounded-md bg-[#eff0ff] dark:bg-indigo-500/20 text-[#4e55e8] dark:text-indigo-300 font-mono text-[10px] font-medium">
                      {step.tool_name}
                    </span>
                  </div>
                  {step.error_message && (
                    <div className="text-xs text-[#ba4d52] dark:text-rose-300 bg-[#fdecec] dark:bg-rose-500/15 border border-[#f6c9cb] dark:border-rose-500/30 rounded-lg px-2.5 py-1.5 break-words">
                      {step.error_message}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
