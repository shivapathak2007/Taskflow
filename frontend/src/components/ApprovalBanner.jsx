import { useEffect, useState } from 'react';
import { Check, ShieldAlert, X } from 'lucide-react';

export default function ApprovalBanner({ step, onDecision, submitting }) {
  const [argsText, setArgsText] = useState('');
  const [jsonError, setJsonError] = useState('');

  useEffect(() => {
    if (step) {
      setArgsText(JSON.stringify(step.tool_args || {}, null, 2));
      setJsonError('');
    }
  }, [step?.id]);

  if (!step) return null;

  const handleApprove = () => {
    try {
      const parsed = JSON.parse(argsText);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        setJsonError('Action Payload must be a JSON object ({ ... }).');
        return;
      }
      setJsonError('');
      onDecision(step.id, 'approve', parsed);
    } catch (err) {
      setJsonError(`Invalid JSON: ${err.message}`);
    }
  };

  return (
    <div className="p-4 sm:p-5 rounded-xl bg-[#fff8ec] dark:bg-amber-500/10 border border-[#f4d7aa] dark:border-amber-500/40 shadow-sm space-y-3 min-w-0">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#fff0dd] dark:bg-amber-500/20 text-[#bb7821] dark:text-amber-300 grid place-items-center shrink-0">
          <ShieldAlert className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <h4 className="text-sm font-extrabold text-[#17202d] dark:text-amber-100">
            Human Approval Required: {step.title}
          </h4>
          <p className="text-xs text-[#667284] dark:text-amber-200/80 mt-0.5">
            This action (<code className="font-mono text-[#b46a11] dark:text-amber-300">{step.tool_name}</code>) writes external data or sends notifications. Review or edit the payload below before approving.
          </p>
        </div>
      </div>

      <div>
        <label htmlFor="approval-payload" className="block text-[11px] font-bold text-[#b46a11] dark:text-amber-300 mb-1">
          Action Payload (Editable JSON)
        </label>
        <textarea
          id="approval-payload"
          rows={7}
          value={argsText}
          onChange={(e) => setArgsText(e.target.value)}
          className="w-full rounded-lg bg-white dark:bg-slate-950 border border-[#f0cfa0] dark:border-amber-500/40 p-2.5 text-xs font-mono text-[#17202d] dark:text-slate-200 focus:outline-none focus:border-[#4e55e8]"
        />
        {jsonError && <p className="text-xs text-[#ba4d52] dark:text-rose-300 mt-1 font-medium">{jsonError}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={submitting}
          onClick={handleApprove}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#16876a] hover:bg-[#127058] disabled:opacity-50 text-xs font-bold text-white transition"
        >
          <Check className="w-3.5 h-3.5" />
          Approve &amp; Execute
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => onDecision(step.id, 'reject')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#e8ebf0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#fdecec] dark:hover:bg-rose-500/20 hover:text-[#ba4d52] dark:hover:text-rose-300 disabled:opacity-50 text-xs font-bold text-[#475467] dark:text-slate-200 transition"
        >
          <X className="w-3.5 h-3.5" />
          Reject &amp; Skip
        </button>
      </div>
    </div>
  );
}
