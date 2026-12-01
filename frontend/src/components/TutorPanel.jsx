import { useState } from 'react';
import {
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  HelpCircle,
  SearchCheck,
  Sparkles,
  XCircle
} from 'lucide-react';
import MarkdownView from './MarkdownView';

const LEVELS = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' }
];

const SAMPLE_QUESTIONS = [
  'How does photosynthesis work in plants?',
  'Explain JavaScript async and await with examples',
  "What is Newton's Third Law of Motion?"
];

export default function TutorPanel({
  onAskTutor,
  onSaveNotes,
  onInspectTrace,
  onValidationError,
  tutorResult,
  busy
}) {
  const [question, setQuestion] = useState('');
  const [level, setLevel] = useState('beginner');
  const [selectedAnswers, setSelectedAnswers] = useState({});

  const submitQuestion = async (e) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (trimmed.length < 3) {
      if (onValidationError) onValidationError('Please enter a question of at least 3 characters.');
      return;
    }
    if (trimmed.length > 800) {
      if (onValidationError) onValidationError('Tutor question must be 800 characters or fewer.');
      return;
    }
    setSelectedAnswers({});
    await onAskTutor(trimmed, level);
  };

  const askFollowUp = async (followQ) => {
    setQuestion(followQ);
    setSelectedAnswers({});
    await onAskTutor(followQ, level);
  };

  const answer = tutorResult?.answer;

  return (
    <div className="space-y-5 min-w-0">
      <form
        onSubmit={submitQuestion}
        className="p-4 sm:p-5 rounded-xl bg-[#fafbfe] dark:bg-slate-950 border border-[#e8ebf0] dark:border-slate-800 space-y-3.5 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#eff0ff] dark:bg-indigo-500/20 text-[#4e55e8] dark:text-indigo-300 grid place-items-center shrink-0">
              <GraduationCap className="w-4 h-4" />
            </span>
            <div>
              <label htmlFor="tutor-question" className="text-xs font-extrabold text-[#17202d] dark:text-white block">
                Ask AI Tutor (Web-Verified Answers)
              </label>
              <span className="text-[11px] text-[#7c8797] dark:text-slate-400">
                Searches reliable web &amp; documentation sources first, reads them, then explains clearly.
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-lg border border-[#e8ebf0] dark:border-slate-800">
            {LEVELS.map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => setLevel(lvl.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                  level === lvl.id
                    ? 'bg-[#eff0ff] dark:bg-indigo-500/25 text-[#4e55e8] dark:text-indigo-300'
                    : 'text-[#657183] dark:text-slate-400 hover:text-[#17202d] dark:hover:text-white'
                }`}
              >
                {lvl.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={busy}
              onClick={() => setQuestion(q)}
              className="px-2.5 py-1 rounded-md bg-[#f0f2ff] dark:bg-indigo-500/20 hover:bg-[#e3e6ff] dark:hover:bg-indigo-500/30 disabled:opacity-50 text-[#4e55e8] dark:text-indigo-300 text-[11px] font-bold transition text-left break-words [overflow-wrap:anywhere]"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="space-y-1">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <textarea
              id="tutor-question"
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="flex-1 px-3.5 py-2.5 rounded-lg bg-white dark:bg-slate-900 border border-[#e8ebf0] dark:border-slate-700 text-sm text-[#17202d] dark:text-white focus:outline-none focus:border-[#4e55e8] min-w-0"
            />
            <button
              type="submit"
              disabled={busy || question.trim().length < 3}
              className="relay-primary-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg disabled:opacity-50 text-xs font-bold text-white shrink-0"
            >
              <SearchCheck className="w-4 h-4" />
              {busy ? 'Researching...' : 'Ask Tutor'}
            </button>
          </div>
          <div className={`text-[10px] font-mono text-right ${question.trim().length > 800 ? 'text-[#ba4d52] dark:text-rose-400 font-bold' : 'text-[#8d97a5] dark:text-slate-500'}`}>
            {question.trim().length} / 800
          </div>
        </div>
      </form>

      {!answer ? (
        <div className="p-8 text-center border border-dashed border-[#dfe3ea] dark:border-slate-700 rounded-xl bg-[#fafbfe] dark:bg-slate-900/50 space-y-2">
          <BookOpen className="w-8 h-8 text-[#4e55e8] dark:text-indigo-400 mx-auto" />
          <h3 className="text-sm font-extrabold text-[#17202d] dark:text-white">
            Ask any study or technical question
          </h3>
          <p className="text-xs text-[#7c8797] dark:text-slate-400 max-w-md mx-auto">
            Your AI Tutor searches Wikipedia, MDN, and web articles, verifies facts from real pages, explains step by step, and tests your understanding with a quick quiz.
          </p>
        </div>
      ) : (
        <div className="space-y-4 min-w-0">
          <div className="p-4 sm:p-5 rounded-xl bg-[#f8f7ff] dark:bg-indigo-500/10 border border-[#e5e6fb] dark:border-indigo-500/30 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-mono text-[#4e55e8] dark:text-indigo-300 uppercase tracking-wider font-medium">
                  Verified Tutor Answer
                </div>
                <h3 className="text-base font-extrabold text-[#17202d] dark:text-white mt-0.5 break-words">
                  {answer.topic_title}
                </h3>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onInspectTrace}
                  className="px-3 py-1.5 rounded-lg border border-[#e8ebf0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#f4f6fa] dark:hover:bg-slate-700 text-xs font-bold text-[#475467] dark:text-slate-200 transition"
                >
                  View Tool Trace
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onSaveNotes({
                      run_id: tutorResult.run_id,
                      title: answer.topic_title,
                      markdown_content: `## Summary\n${answer.short_answer}\n\n${answer.detailed_explanation_markdown}`
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e8ebf0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#eff0ff] dark:hover:bg-slate-700 text-xs font-bold text-[#4e55e8] dark:text-indigo-300 transition"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Save Notes
                </button>
              </div>
            </div>

            <p className="text-sm text-[#17202d] dark:text-slate-100 leading-relaxed font-medium break-words">
              {answer.short_answer}
            </p>
          </div>

          {answer.key_takeaways?.length > 0 && (
            <div className="p-4 rounded-xl bg-[#e6f7ef]/60 dark:bg-emerald-500/10 border border-[#c4ebd9] dark:border-emerald-500/30 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#16876a] dark:text-emerald-300">
                <Sparkles className="w-4 h-4" />
                Key Takeaways
              </div>
              <ul className="space-y-1.5 text-xs text-[#263245] dark:text-slate-200">
                {answer.key_takeaways.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#16876a] dark:text-emerald-400 font-bold mt-0.5">•</span>
                    <span className="break-words">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-[#e8ebf0] dark:border-slate-800 space-y-2 min-w-0">
            <div className="text-[10px] font-mono font-semibold text-[#7c8797] dark:text-slate-400 uppercase tracking-wider">
              Step-by-Step Explanation
            </div>
            <MarkdownView content={answer.detailed_explanation_markdown} />
          </div>

          {answer.verified_sources?.length > 0 && (
            <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-[#e8ebf0] dark:border-slate-800 space-y-3 min-w-0">
              <div className="text-xs font-extrabold text-[#17202d] dark:text-white flex items-center gap-2">
                <SearchCheck className="w-4 h-4 text-[#16876a] dark:text-emerald-400" />
                Verified Sources Read by Agent
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {answer.verified_sources.map((src, idx) => (
                  <a
                    key={idx}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-3 rounded-lg bg-[#fafbfe] dark:bg-slate-950 border border-[#e8ebf0] dark:border-slate-800 hover:border-[#4e55e8] dark:hover:border-indigo-400 transition block space-y-1 min-w-0"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#4e55e8] dark:text-indigo-300">
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </div>
                    <p className="text-[11px] text-[#667284] dark:text-slate-400 line-clamp-2 break-words">
                      {src.relevance_note}
                    </p>
                  </a>
                ))}
              </div>
            </div>
          )}

          {answer.practice_quiz?.length > 0 && (
            <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-[#e8ebf0] dark:border-slate-800 space-y-3 min-w-0">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#17202d] dark:text-white">
                <HelpCircle className="w-4 h-4 text-[#4e55e8] dark:text-indigo-400" />
                Quick Self-Check Quiz
              </div>

              <div className="space-y-3">
                {answer.practice_quiz.map((qItem, qIdx) => {
                  const chosen = selectedAnswers[qIdx];
                  const answered = typeof chosen === 'number';
                  const isCorrect = answered && chosen === qItem.correct_index;

                  return (
                    <div
                      key={qIdx}
                      className="p-3.5 rounded-xl bg-[#fafbfe] dark:bg-slate-950 border border-[#e8ebf0] dark:border-slate-800 space-y-2.5"
                    >
                      <div className="text-xs font-bold text-[#17202d] dark:text-white break-words [overflow-wrap:anywhere]">
                        {qIdx + 1}. {qItem.question}
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {qItem.options.map((opt, optIdx) => {
                          let btnClass =
                            'bg-white dark:bg-slate-900 border-[#e8ebf0] dark:border-slate-700 text-[#334155] dark:text-slate-200 hover:border-[#4e55e8]';
                          if (answered) {
                            if (optIdx === qItem.correct_index) {
                              btnClass =
                                'bg-[#e6f7ef] dark:bg-emerald-500/20 border-[#16876a] text-[#16876a] dark:text-emerald-300 font-bold';
                            } else if (optIdx === chosen) {
                              btnClass =
                                'bg-[#fdecec] dark:bg-rose-500/20 border-[#ba4d52] text-[#ba4d52] dark:text-rose-300';
                            }
                          }
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              onClick={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                              }
                              className={`text-left px-3 py-2 rounded-lg border text-xs transition ${btnClass}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>

                      {answered && (
                        <div
                          className={`text-xs rounded-lg px-3 py-2 flex items-start gap-2 ${
                            isCorrect
                              ? 'bg-[#e6f7ef] dark:bg-emerald-500/15 text-[#16876a] dark:text-emerald-300'
                              : 'bg-[#fff1dc] dark:bg-amber-500/15 text-[#b46a11] dark:text-amber-300'
                          }`}
                        >
                          {isCorrect ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          )}
                          <span>{qItem.explanation}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {answer.follow_up_questions?.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-[#7c8797] dark:text-slate-400">
                Ask next:
              </span>
              {answer.follow_up_questions.map((fq, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={busy}
                  onClick={() => askFollowUp(fq)}
                  className="px-3 py-1.5 rounded-full bg-[#eff0ff] dark:bg-indigo-500/20 hover:bg-[#e1e3ff] dark:hover:bg-indigo-500/30 disabled:opacity-50 text-[#4e55e8] dark:text-indigo-300 text-xs font-semibold transition text-left break-words [overflow-wrap:anywhere]"
                >
                  {fq}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
