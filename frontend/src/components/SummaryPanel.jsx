import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  IndianRupee,
  MapPin
} from 'lucide-react';
import MarkdownView from './MarkdownView';

export default function SummaryPanel({ summary, goalText, onDownloaded }) {
  if (!summary) {
    return (
      <div className="p-8 text-center text-xs text-[#7c8797] dark:text-slate-400 border border-dashed border-[#dfe3ea] dark:border-slate-700 rounded-xl bg-[#fafbfe] dark:bg-slate-900/50">
        Final outcome summary will appear here once the agent completes its run.
      </div>
    );
  }

  const guide = summary.action_guide || {};
  const whereOptions = guide.where_options || [];
  const costRows = guide.cost_breakdown || [];
  const howSteps = guide.how_to_execute_steps || [];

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
    <div className="space-y-5 min-w-0">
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

      {whereOptions.length > 0 && (
        <section className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-[#e8ebf0] dark:border-slate-800 space-y-3 min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#eff0ff] dark:bg-indigo-500/20 text-[#4e55e8] dark:text-indigo-300 grid place-items-center shrink-0">
              <MapPin className="w-4 h-4" />
            </span>
            <div>
              <h4 className="text-sm font-extrabold text-[#17202d] dark:text-white">
                Where to Host / Venue Options
              </h4>
              <p className="text-[11px] text-[#7c8797] dark:text-slate-400">
                Recommended places matched to your city, headcount, and weather
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {whereOptions.map((place, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-[#fafbfe] dark:bg-slate-950 border border-[#e8ebf0] dark:border-slate-800 space-y-2 min-w-0"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#17202d] dark:text-white break-words">
                      {place.name}
                    </div>
                    <div className="text-[11px] text-[#7c8797] dark:text-slate-400 break-words">
                      {place.area}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#e6f7ef] dark:bg-emerald-500/20 text-[#16876a] dark:text-emerald-300 text-[10px] font-bold shrink-0">
                    {place.setting}
                  </span>
                </div>

                <div className="text-xs font-bold text-[#4e55e8] dark:text-indigo-300">
                  Est. Venue Cost: {place.estimated_cost}
                </div>
                <p className="text-[11px] text-[#475467] dark:text-slate-300 leading-relaxed break-words">
                  {place.why_it_fits}
                </p>

                {place.link && /^https?:\/\//i.test(place.link) && (
                  <a
                    href={place.link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#4e55e8] dark:text-indigo-400 hover:underline"
                  >
                    View location <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {costRows.length > 0 && (
        <section className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-[#e8ebf0] dark:border-slate-800 space-y-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-[#e6f7ef] dark:bg-emerald-500/20 text-[#16876a] dark:text-emerald-300 grid place-items-center shrink-0">
                <IndianRupee className="w-4 h-4" />
              </span>
              <div>
                <h4 className="text-sm font-extrabold text-[#17202d] dark:text-white">
                  Estimated Cost &amp; Budget Breakdown
                </h4>
                <p className="text-[11px] text-[#7c8797] dark:text-slate-400">
                  Itemized budget estimate so you know how much it will cost
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {guide.total_estimated_cost && (
                <span className="px-3 py-1 rounded-full bg-[#e6f7ef] dark:bg-emerald-500/20 text-[#16876a] dark:text-emerald-300 text-xs font-extrabold">
                  Total: {guide.total_estimated_cost}
                </span>
              )}
              {guide.per_person_cost && (
                <span className="px-3 py-1 rounded-full bg-[#eff0ff] dark:bg-indigo-500/20 text-[#4e55e8] dark:text-indigo-300 text-xs font-bold">
                  Per Person: {guide.per_person_cost}
                </span>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#e8ebf0] dark:border-slate-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#f7f8fa] dark:bg-slate-800/80 text-[#17202d] dark:text-slate-100">
                <tr>
                  <th className="px-3 py-2 border-b border-[#e8ebf0] dark:border-slate-700 font-bold">
                    Category
                  </th>
                  <th className="px-3 py-2 border-b border-[#e8ebf0] dark:border-slate-700 font-bold">
                    Estimated Cost
                  </th>
                  <th className="px-3 py-2 border-b border-[#e8ebf0] dark:border-slate-700 font-bold">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f2f5] dark:divide-slate-800 bg-white dark:bg-slate-900">
                {costRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#fafaff] dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-bold text-[#17202d] dark:text-slate-100">
                      {row.category}
                    </td>
                    <td className="px-3 py-2 font-mono font-bold text-[#16876a] dark:text-emerald-300 whitespace-nowrap">
                      {row.estimate}
                    </td>
                    <td className="px-3 py-2 text-[#475467] dark:text-slate-300">
                      {row.notes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {howSteps.length > 0 && (
        <section className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-[#e8ebf0] dark:border-slate-800 space-y-3 min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#fff1dc] dark:bg-amber-500/20 text-[#b46a11] dark:text-amber-300 grid place-items-center shrink-0">
              <ClipboardList className="w-4 h-4" />
            </span>
            <div>
              <h4 className="text-sm font-extrabold text-[#17202d] dark:text-white">
                How to Execute Step-by-Step
              </h4>
              <p className="text-[11px] text-[#7c8797] dark:text-slate-400">
                Practical checklist from booking to event day
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {howSteps.map((step, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg bg-[#fafbfe] dark:bg-slate-950 border border-[#e8ebf0] dark:border-slate-800 flex items-start gap-3"
              >
                <span className="w-6 h-6 rounded-md bg-[#eff0ff] dark:bg-indigo-500/20 text-[#4e55e8] dark:text-indigo-300 font-mono text-[11px] font-bold grid place-items-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <span className="inline-block text-[10px] font-mono font-bold uppercase tracking-wider text-[#b46a11] dark:text-amber-300">
                    {step.phase}
                  </span>
                  <p className="text-xs text-[#263245] dark:text-slate-200 leading-relaxed break-words">
                    {step.action}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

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
          Full Detailed Brief
        </div>
        <MarkdownView content={summary.final_output_markdown} />
      </div>
    </div>
  );
}
