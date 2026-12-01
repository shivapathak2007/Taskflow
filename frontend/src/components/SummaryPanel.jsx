import { AlertCircle, CheckCircle2, Download } from 'lucide-react';
import MarkdownView from './MarkdownView';

export default function SummaryPanel({ summary, goalText, onDownloaded }) {
  if (!summary) {
    return (
      <div className="p-8 text-center text-xs text-[#7c8797] dark:text-slate-400 border border-dashed border-[#dfe3ea] dark:border-slate-700 rounded-xl bg-[#fafbfe] dark:bg-slate-900/50">
        Final outcome summary will appear here once the agent completes its run.
      </div>
    );
  }

  const downloadMarkdown = () => {
    const content = `# ${summary.headline || 'TaskFlow AI Output'}\n\n**Goal:** ${goalText}\n\n${
      summary.final_output_markdown || ''
    }`;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'taskflow-output.md';
    a.click();
    URL.revokeObjectURL(url);
    if (onDownloaded) onDownloaded();
  };

  return (
    <div className="space-y-4 min-w-0">
      <div className="p-4 rounded-xl bg-[#f8f7ff] dark:bg-indigo-500/10 border border-[#e5e6fb] dark:border-indigo-500/30 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-mono text-[#4e55e8] dark:text-indigo-300 font-medium uppercase tracking-wider">
            Final Outcome Summary
          </div>
          <h3 className="text-base font-extrabold text-[#17202d] dark:text-white mt-0.5 break-words">
            {summary.headline}
          </h3>
        </div>
        <button
          type="button"
          onClick={downloadMarkdown}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#e8ebf0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#eff0ff] dark:hover:bg-slate-700 text-xs font-bold text-[#4e55e8] dark:text-indigo-300 shrink-0 transition"
        >
          <Download className="w-3.5 h-3.5" />
          Download .md
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-[#e6f7ef]/60 dark:bg-emerald-500/10 border border-[#c4ebd9] dark:border-emerald-500/30 space-y-2.5 min-w-0">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#16876a] dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Done by Agent
          </div>
          <ul className="space-y-1.5 text-xs text-[#263245] dark:text-slate-200">
            {(summary.done_by_agent || []).map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-[#16876a] dark:text-emerald-400 font-bold mt-0.5">•</span>
                <span className="break-words">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-4 rounded-xl bg-[#fff5e6]/80 dark:bg-amber-500/10 border border-[#f4d7aa] dark:border-amber-500/30 space-y-2.5 min-w-0">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#b46a11] dark:text-amber-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            Needs Your Attention
          </div>
          {summary.needs_user_attention?.length ? (
            <ul className="space-y-1.5 text-xs text-[#263245] dark:text-slate-200">
              {summary.needs_user_attention.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-[#b46a11] dark:text-amber-400 font-bold mt-0.5">•</span>
                  <span className="break-words">{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[#667284] dark:text-slate-400">
              Nothing pending — all planned actions finished cleanly.
            </p>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-[#e8ebf0] dark:border-slate-800 space-y-2 min-w-0">
        <div className="text-[10px] font-mono font-semibold text-[#7c8797] dark:text-slate-400 uppercase tracking-wider">
          Deliverable Output
        </div>
        <MarkdownView content={summary.final_output_markdown} />
      </div>
    </div>
  );
}
