import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Eye,
  GitBranch,
  ShieldCheck,
  Wrench
} from 'lucide-react';

const EVENT_CONFIG = {
  plan: { label: 'Plan Created', color: 'text-[#4e55e8] dark:text-indigo-300 bg-[#eff0ff] dark:bg-indigo-500/20', icon: Bot },
  plan_edited: { label: 'Plan Edited by User', color: 'text-[#687588] dark:text-slate-300 bg-[#f0f2f5] dark:bg-slate-800', icon: Bot },
  tool_call: { label: 'Tool Called', color: 'text-[#347db2] dark:text-sky-300 bg-[#e7f5ff] dark:bg-sky-500/20', icon: Wrench },
  observation: { label: 'Observation', color: 'text-[#16876a] dark:text-emerald-300 bg-[#e6f7ef] dark:bg-emerald-500/20', icon: Eye },
  replan: { label: 'Auto-Replan Triggered', color: 'text-[#b46a11] dark:text-amber-300 bg-[#fff1dc] dark:bg-amber-500/20', icon: GitBranch },
  approval_requested: { label: 'Awaiting Approval', color: 'text-[#b46a11] dark:text-amber-300 bg-[#fff1dc] dark:bg-amber-500/20', icon: ShieldCheck },
  approval_resolved: { label: 'Approval Decision', color: 'text-[#16876a] dark:text-emerald-300 bg-[#e6f7ef] dark:bg-emerald-500/20', icon: ShieldCheck },
  summary: { label: 'Final Summary', color: 'text-[#16876a] dark:text-emerald-300 bg-[#e6f7ef] dark:bg-emerald-500/20', icon: CheckCircle2 },
  error: { label: 'Error / Retry', color: 'text-[#ba4d52] dark:text-rose-300 bg-[#fdecec] dark:bg-rose-500/20', icon: AlertTriangle }
};

export default function TraceTimeline({ traces }) {
  if (!traces || traces.length === 0) {
    return (
      <div className="p-8 text-center text-xs text-[#7c8797] dark:text-slate-400 border border-dashed border-[#dfe3ea] dark:border-slate-700 rounded-xl bg-[#fafbfe] dark:bg-slate-900/50">
        No agent trace events recorded yet. Generate a plan and run it to inspect live tool calls.
      </div>
    );
  }

  return (
    <div className="space-y-3 min-w-0">
      {traces.map((ev) => {
        const cfg = EVENT_CONFIG[ev.event_type] || EVENT_CONFIG.tool_call;
        const Icon = cfg.icon;
        return (
          <div
            key={ev.id}
            className="min-w-0 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#e8ebf0] dark:border-slate-800 space-y-2 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${cfg.color}`}>
                <Icon className="w-3.5 h-3.5" />
                {cfg.label}
              </span>
              <span className="text-[10px] text-[#98a1ae] dark:text-slate-500 font-mono">
                {new Date(ev.created_at).toLocaleTimeString()}
              </span>
            </div>

            {ev.payload?.replan_reason && (
              <div className="text-xs text-[#b46a11] dark:text-amber-300 bg-[#fff5e6] dark:bg-amber-500/15 border border-[#f4d7aa] dark:border-amber-500/30 rounded-lg px-2.5 py-1.5 break-words">
                Constraint / Trigger: {ev.payload.replan_reason}
              </div>
            )}

            <pre className="text-[11px] text-[#334155] dark:text-slate-300 bg-[#f7f8fa] dark:bg-slate-950 border border-[#edf0f3] dark:border-slate-800 rounded-lg p-2.5 overflow-x-auto whitespace-pre-wrap break-words max-h-60 font-mono">
              {JSON.stringify(ev.payload, null, 2)}
            </pre>
          </div>
        );
      })}
    </div>
  );
}
