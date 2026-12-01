import { Calendar, FileText, Mail, PartyPopper, Trash2 } from 'lucide-react';
import MarkdownView from './MarkdownView';

const TYPE_META = {
  schedule_block: { label: 'Schedule Block', icon: Calendar, badge: 'bg-[#e6f7ef] dark:bg-emerald-500/20 text-[#16876a] dark:text-emerald-300' },
  report: { label: 'Research Report', icon: FileText, badge: 'bg-[#e7f5ff] dark:bg-sky-500/20 text-[#347db2] dark:text-sky-300' },
  event_plan: { label: 'Event Plan', icon: PartyPopper, badge: 'bg-[#fff1dc] dark:bg-amber-500/20 text-[#b46a11] dark:text-amber-300' },
  email_outbox: { label: 'Email Invite', icon: Mail, badge: 'bg-[#eff0ff] dark:bg-indigo-500/20 text-[#4e55e8] dark:text-indigo-300' }
};

export default function SavedItemsPanel({ items, onDelete, deletingId }) {
  if (!items || items.length === 0) {
    return (
      <div className="p-8 text-center text-xs text-[#7c8797] dark:text-slate-400 border border-dashed border-[#dfe3ea] dark:border-slate-700 rounded-xl bg-[#fafbfe] dark:bg-slate-900/50">
        No saved schedules, reports, events, or emails yet. Approve a final commit step to persist outputs to Supabase.
      </div>
    );
  }

  return (
    <div className="grid gap-3 min-w-0">
      {items.map((item) => {
        const meta = TYPE_META[item.item_type] || TYPE_META.report;
        const Icon = meta.icon;
        return (
          <div
            key={item.id}
            className="min-w-0 p-4 rounded-xl bg-white dark:bg-slate-900 border border-[#e8ebf0] dark:border-slate-800 space-y-2.5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${meta.badge}`}>
                  <Icon className="w-3.5 h-3.5" />
                  {meta.label}
                </span>
                <h4 className="text-sm font-bold text-[#17202d] dark:text-white break-words [overflow-wrap:anywhere] min-w-0">{item.title}</h4>
              </div>
              <button
                type="button"
                disabled={deletingId === item.id}
                onClick={() => onDelete(item.id)}
                title="Delete saved item"
                className="p-1.5 rounded-lg hover:bg-[#fdecec] dark:hover:bg-rose-500/20 disabled:opacity-40 text-[#8d97a5] dark:text-slate-400 hover:text-[#ba4d52] dark:hover:text-rose-300 shrink-0 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {item.start_time && (
              <div className="text-xs text-[#16876a] dark:text-emerald-300 font-mono break-words">
                {new Date(item.start_time).toLocaleString()} → {new Date(item.end_time).toLocaleString()}
              </div>
            )}

            {item.content_json?.markdown_content ? (
              <div className="bg-[#f7f8fa] dark:bg-slate-950 p-3.5 rounded-lg border border-[#edf0f3] dark:border-slate-800 max-h-60 overflow-y-auto">
                <MarkdownView content={item.content_json.markdown_content} />
              </div>
            ) : (
              <pre className="text-[11px] text-[#334155] dark:text-slate-300 bg-[#f7f8fa] dark:bg-slate-950 p-3 rounded-lg border border-[#edf0f3] dark:border-slate-800 overflow-x-auto whitespace-pre-wrap break-words max-h-48 font-mono">
                {JSON.stringify(item.content_json, null, 2)}
              </pre>
            )}
          </div>
        );
      })}
    </div>
  );
}
