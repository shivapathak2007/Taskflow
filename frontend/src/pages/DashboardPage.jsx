import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  GraduationCap,
  History,
  Layers,
  LogOut,
  Menu,
  PartyPopper,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wand2,
  X
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import PlanEditor from '../components/PlanEditor';
import TraceTimeline from '../components/TraceTimeline';
import ApprovalBanner from '../components/ApprovalBanner';
import SummaryPanel from '../components/SummaryPanel';
import SavedItemsPanel from '../components/SavedItemsPanel';
import TutorPanel from '../components/TutorPanel';
import Footer from '../components/Footer';
import ThemeToggle from '../components/ThemeToggle';

const MODES = [
  { id: 'auto', label: 'All-in-One', icon: Sparkles, desc: 'Auto-detect & combine tools' },
  { id: 'event', label: 'Event Planner', icon: PartyPopper, desc: 'Weather, venues, budget & invites' },
  { id: 'research', label: 'Research & Report', icon: FileText, desc: 'Search, read URLs & synthesize' },
  { id: 'schedule', label: 'Schedule Organizer', icon: Calendar, desc: 'Conflict check & time-blocking' },
  { id: 'tutor', label: 'AI Tutor', icon: GraduationCap, desc: 'Web-verified answers & quiz' }
];

const DEMO_GOALS = [
  {
    mode: 'event',
    label: 'Birthday Demo',
    text: 'Organize a 25-person birthday party in Mumbai this Sunday with cake, food, decor, and music—tell me where to host it, total cost breakdown, and step-by-step how to execute it.'
  },
  {
    mode: 'event',
    label: 'Event Demo',
    text: 'Plan a 35-person outdoor AI builder meetup in Bengaluru this Saturday under ₹15,000, check the weather, compute per-person catering budget, draft the agenda, and email invites to builders@example.com.'
  },
  {
    mode: 'research',
    label: 'Research Demo',
    text: 'Research Supabase pgvector vs Pinecone for a startup RAG app, inspect at least one official webpage, compare pricing/tradeoffs, and save a structured markdown report.'
  },
  {
    mode: 'schedule',
    label: 'Schedule Demo',
    text: 'Organize a conflict-free 3-day hackathon build schedule (2 hours each evening from 19:00 to 21:00 UTC starting tomorrow) around my existing saved schedule and commit the blocks.'
  }
];

function extractApiError(err, fallback) {
  const base = err.response?.data?.error || err.message || fallback;
  const details = err.response?.data?.details;
  if (Array.isArray(details) && details.length > 0) {
    return `${base}: ${details.map((d) => `${d.path ? d.path + ' ' : ''}${d.message}`).join('; ')}`;
  }
  return base;
}

function getInitials(name, email) {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function formatRunStatusBadge(status) {
  if (status === 'running') return 'bg-[#e4f7ef] dark:bg-emerald-500/20 text-[#16805d] dark:text-emerald-300';
  if (status === 'awaiting_approval') return 'bg-[#fff0da] dark:bg-amber-500/20 text-[#a96b12] dark:text-amber-300';
  if (status === 'completed') return 'bg-[#efedff] dark:bg-indigo-500/20 text-[#6655bd] dark:text-indigo-300';
  if (status === 'failed') return 'bg-[#fdecec] dark:bg-rose-500/20 text-[#ba4d52] dark:text-rose-300';
  return 'bg-[#f0f2f5] dark:bg-slate-800 text-[#687588] dark:text-slate-300';
}

export default function DashboardPage() {
  const { user, logout, connectionWarning, clearConnectionWarning } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mode, setMode] = useState('auto');
  const [goalText, setGoalText] = useState('');
  const [activeTab, setActiveTab] = useState('plan');
  const [currentRun, setCurrentRun] = useState(null);
  const [tutorResult, setTutorResult] = useState(null);
  const [steps, setSteps] = useState([]);
  const [traces, setTraces] = useState([]);
  const [history, setHistory] = useState([]);
  const [savedItems, setSavedItems] = useState([]);
  const [historyFilter, setHistoryFilter] = useState('');
  const [health, setHealth] = useState(null);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const goalInputRef = useRef(null);
  const busyRef = useRef(false);
  const deletingIdsRef = useRef(new Set());
  const activeRunIdRef = useRef(null);

  useEffect(() => {
    document.title = 'Command Center — TaskFlow AI';
  }, []);

  useEffect(() => {
    if (!success) return undefined;
    const t = setTimeout(() => setSuccess(''), 5000);
    return () => clearTimeout(t);
  }, [success]);

  const loadSidebarData = async () => {
    try {
      const [histRes, savedRes] = await Promise.all([
        api.get('/tasks'),
        api.get('/tasks/saved-items')
      ]);
      setHistory(histRes.data.runs || []);
      setSavedItems(savedRes.data.items || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load task history'));
    }
  };

  useEffect(() => {
    api
      .get('/health')
      .then((res) => setHealth(res.data))
      .catch(() => {});
    loadSidebarData();
  }, []);

  const loadRun = async (runId, { updateUrl = true } = {}) => {
    try {
      const res = await api.get(`/tasks/${runId}`);
      activeRunIdRef.current = res.data.run.id;
      setCurrentRun(res.data.run);
      setSteps(res.data.steps || []);
      setTraces(res.data.traces || []);
      if (res.data.run?.summary_json?.tutor_response) {
        setTutorResult({
          run_id: res.data.run.id,
          answer: res.data.run.summary_json.tutor_response
        });
        setActiveTab('tutor');
      } else {
        setTutorResult(null);
      }
      if (updateUrl) {
        setSearchParams({ run: res.data.run.id });
      }
      setMobileMenuOpen(false);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 400 || status === 404) {
        activeRunIdRef.current = null;
        setSearchParams({}, { replace: true });
      }
      setError(extractApiError(err, 'Failed to load task run'));
    }
  };

  const urlRunId = searchParams.get('run');
  useEffect(() => {
    if (!urlRunId) {
      if (activeRunIdRef.current) {
        activeRunIdRef.current = null;
        setCurrentRun(null);
        setSteps([]);
        setTraces([]);
        setTutorResult(null);
      }
      return;
    }
    if (urlRunId !== activeRunIdRef.current) {
      activeRunIdRef.current = urlRunId;
      loadRun(urlRunId, { updateUrl: false });
    }
  }, [urlRunId]);

  useEffect(() => {
    if (!currentRun || currentRun.status !== 'running') return undefined;
    let pollFailures = 0;
    const timer = setInterval(async () => {
      try {
        const res = await api.get(`/tasks/${currentRun.id}`);
        pollFailures = 0;
        setCurrentRun(res.data.run);
        setSteps(res.data.steps || []);
        setTraces(res.data.traces || []);
        if (res.data.run.status !== 'running') {
          loadSidebarData();
          if (res.data.run.status === 'completed') {
            setActiveTab('summary');
            setSuccess('Agent completed all steps. Review your Final Summary.');
          } else if (res.data.run.status === 'awaiting_approval') {
            setSuccess('Agent paused at Approval Gate for your review.');
          } else if (res.data.run.status === 'failed') {
            setError('Agent run finished with errors. Check Agent Trace for details.');
          }
        }
      } catch (err) {
        pollFailures += 1;
        if (pollFailures >= 10) {
          clearInterval(timer);
          setError('Lost connection while polling run progress. Please refresh the page once backend recovers.');
        } else if (pollFailures >= 3) {
          setError(`Live status check interrupted (${extractApiError(err, 'network error')}). Retrying...`);
        }
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [currentRun?.id, currentRun?.status]);

  const handleGeneratePlan = async (e) => {
    e.preventDefault();
    if (busyRef.current) return;
    const trimmed = goalText.trim();
    if (trimmed.length < 5) {
      setError('Please enter a goal of at least 5 characters.');
      return;
    }
    if (trimmed.length > 1000) {
      setError('Goal must be 1,000 characters or fewer.');
      return;
    }
    busyRef.current = true;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const res = await api.post('/tasks/plan', { goal_text: trimmed, mode });
      activeRunIdRef.current = res.data.run.id;
      setCurrentRun(res.data.run);
      setSteps(res.data.steps || []);
      setTraces(res.data.traces || []);
      setTutorResult(null);
      setActiveTab('plan');
      setSearchParams({ run: res.data.run.id });
      setSuccess('Task plan generated. Edit steps below or click Approve Plan & Run.');
      await loadSidebarData();
    } catch (err) {
      setError(extractApiError(err, 'Failed to generate plan'));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleSaveAndRun = async () => {
    if (!currentRun || busyRef.current) return;
    if (steps.length > 10) {
      setError('Maximum 10 steps allowed per plan.');
      return;
    }
    const invalidStep = steps.find(
      (s) => s.title.trim().length < 2 || s.description.trim().length < 2
    );
    if (invalidStep) {
      setError('Every step must have a title and description (at least 2 characters each).');
      return;
    }

    busyRef.current = true;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await api.put(`/tasks/${currentRun.id}/plan`, {
        goal_text: currentRun.goal_text,
        steps: steps.map((s) => ({
          title: s.title.trim(),
          description: s.description.trim(),
          tool_name: s.tool_name,
          requires_approval: s.tool_name === 'commit_or_send_action' ? true : Boolean(s.requires_approval),
          tool_args: s.tool_args || {}
        }))
      });
      await api.post(`/tasks/${currentRun.id}/run`);
      setCurrentRun((prev) => (prev ? { ...prev, status: 'running' } : prev));
      await loadRun(currentRun.id, { updateUrl: false });
      setSuccess('Autonomous execution started.');
      await loadSidebarData();
    } catch (err) {
      setError(extractApiError(err, 'Failed to start execution'));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleApprovalDecision = async (stepId, decision, editedArgs) => {
    if (!currentRun || busyRef.current) return;
    busyRef.current = true;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await api.post(`/tasks/${currentRun.id}/approve`, {
        step_id: stepId,
        decision,
        edited_args: editedArgs
      });
      await loadRun(currentRun.id, { updateUrl: false });
      setSuccess(
        decision === 'approve'
          ? 'Action approved. Resuming agent execution...'
          : 'Action skipped. Finalizing summary...'
      );
      await loadSidebarData();
    } catch (err) {
      setError(extractApiError(err, 'Approval decision failed'));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleRerun = async (runId) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const res = await api.post(`/tasks/${runId}/rerun`);
      activeRunIdRef.current = res.data.run.id;
      setCurrentRun(res.data.run);
      setSteps(res.data.steps || []);
      setTraces(res.data.traces || []);
      setTutorResult(null);
      setGoalText(res.data.run.goal_text);
      setMode(res.data.run.mode);
      setActiveTab('plan');
      setSearchParams({ run: res.data.run.id });
      setMobileMenuOpen(false);
      setSuccess('Cloned goal into a fresh editable plan.');
      await loadSidebarData();
    } catch (err) {
      setError(extractApiError(err, 'Failed to rerun goal'));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleDeleteSavedItem = async (itemId) => {
    if (deletingIdsRef.current.has(itemId)) return;
    deletingIdsRef.current.add(itemId);
    setDeletingId(itemId);
    setError('');
    try {
      await api.delete(`/tasks/saved-items/${itemId}`);
      setSavedItems((prev) => prev.filter((item) => item.id !== itemId));
      setSuccess('Saved item deleted.');
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete saved item'));
    } finally {
      deletingIdsRef.current.delete(itemId);
      setDeletingId(null);
    }
  };

  const handleAskTutor = async (question, level) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const res = await api.post('/tutor/ask', { question, level });
      await loadRun(res.data.run_id);
      setTutorResult(res.data);
      setTraces(res.data.traces || []);
      setActiveTab('tutor');
      setSuccess('Verified answer generated from live web sources.');
      await loadSidebarData();
    } catch (err) {
      setError(extractApiError(err, 'AI Tutor failed to answer'));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleSaveTutorNotes = async (payload) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setError('');
    setBusy(true);
    try {
      await api.post('/tutor/save-notes', payload);
      await loadSidebarData();
      setSuccess('Study notes saved to Saved Workspace.');
    } catch (err) {
      setError(extractApiError(err, 'Failed to save study notes'));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const resetToWorkspaceHome = () => {
    activeRunIdRef.current = null;
    setCurrentRun(null);
    setSteps([]);
    setTraces([]);
    setTutorResult(null);
    setSearchParams({});
    setMobileMenuOpen(false);
    setActiveTab('plan');
    setError('');
  };

  const awaitingStep = useMemo(() => {
    if (currentRun?.status !== 'awaiting_approval') return null;
    return steps.find((s) => s.requires_approval && s.status === 'running') || null;
  }, [currentRun?.status, steps]);

  const completedCount = useMemo(
    () => history.filter((r) => r.status === 'completed').length,
    [history]
  );

  const reviewCount = useMemo(
    () => history.filter((r) => r.status === 'awaiting_approval').length,
    [history]
  );

  const filteredHistory = useMemo(() => {
    const q = historyFilter.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (r) => r.goal_text.toLowerCase().includes(q) || r.mode.toLowerCase().includes(q)
    );
  }, [history, historyFilter]);

  const firstName = (user?.name || user?.email || 'Builder').split(/[\s@]/)[0];
  const todayLabel = new Date()
    .toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    })
    .toUpperCase();

  const tabLabels = {
    plan: 'Command center',
    tutor: 'AI Tutor',
    trace: 'Activity log',
    summary: 'Final summary',
    saved: 'Saved workspace'
  };

  const sidebarContent = (
    <div className="flex flex-col h-full gap-6">
      <div className="flex items-center justify-between px-2">
        <Link to="/" onClick={resetToWorkspaceHome} className="flex items-center gap-2.5">
          <span className="w-[29px] h-[29px] rounded-[9px] relay-brandmark text-white grid place-items-center">
            <ArrowUpRight className="w-4 h-4" />
          </span>
          <span className="text-[17px] font-extrabold tracking-tight text-[#17202d] dark:text-white">
            taskflow
          </span>
          <span className="text-[9px] font-semibold tracking-wider text-[#9aa4b1] dark:text-slate-400">BETA</span>
        </Link>
      </div>

      <div className="mx-1 p-3 rounded-[11px] border border-[#e8ebf0] dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2.5">
        <span className="w-[29px] h-[29px] rounded-lg bg-[#ece8de] dark:bg-slate-800 text-[#665638] dark:text-amber-300 grid place-items-center font-extrabold text-xs shrink-0">
          T
        </span>
        <div className="min-w-0">
          <strong className="text-[11px] font-bold block text-[#17202d] dark:text-slate-100 truncate">
            TaskFlow Studio
          </strong>
          <small className="text-[10px] text-[#7c8797] dark:text-slate-400 block truncate">
            Gemini + Supabase
          </small>
        </div>
      </div>

      <div>
        <div className="px-2.5 text-[10px] font-mono uppercase tracking-[1.3px] text-[#a0a8b4] dark:text-slate-500 mb-2">
          Task Mode
        </div>
        <nav className="grid gap-1" aria-label="Task modes">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  if (m.id === 'tutor') setActiveTab('tutor');
                  setMobileMenuOpen(false);
                }}
                className={`h-[38px] px-2.5 rounded-lg text-left flex items-center gap-2.5 text-xs transition ${
                  active
                    ? 'bg-gradient-to-r from-[#eeeefe] to-[#f5f0ff] dark:from-indigo-500/20 dark:to-purple-500/20 text-[#514fcb] dark:text-indigo-300 font-bold'
                    : 'text-[#657183] dark:text-slate-400 hover:bg-[#f4f6fa] dark:hover:bg-slate-800/70 font-medium'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#6953da] dark:text-indigo-300' : 'text-[#7c8797] dark:text-slate-500'}`} />
                <span className="truncate">{m.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div>
        <div className="px-2.5 text-[10px] font-mono uppercase tracking-[1.3px] text-[#a0a8b4] dark:text-slate-500 mb-2">
          Manage
        </div>
        <nav className="grid gap-1" aria-label="Workspace views">
          {[
            { id: 'plan', label: 'Command center', icon: Layers, count: steps.length || null },
            { id: 'tutor', label: 'AI Tutor', icon: GraduationCap, count: null },
            { id: 'trace', label: 'Activity log', icon: Activity, count: traces.length || null },
            { id: 'summary', label: 'Final summary', icon: CheckCircle2, count: null },
            { id: 'saved', label: 'Saved outputs', icon: BookmarkCheck, count: savedItems.length || null }
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`h-[38px] px-2.5 rounded-lg text-left flex items-center gap-2.5 text-xs transition ${
                  active
                    ? 'bg-gradient-to-r from-[#eeeefe] to-[#f5f0ff] dark:from-indigo-500/20 dark:to-purple-500/20 text-[#514fcb] dark:text-indigo-300 font-bold'
                    : 'text-[#657183] dark:text-slate-400 hover:bg-[#f4f6fa] dark:hover:bg-slate-800/70 font-medium'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#6953da] dark:text-indigo-300' : 'text-[#7c8797] dark:text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
                {item.count !== null && (
                  <span className="ml-auto font-mono text-[10px] text-[#969eaa] dark:text-slate-500">
                    {String(item.count).padStart(2, '0')}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto space-y-3 pt-2">
        <div className="p-3 rounded-[10px] border border-[#e8ebf0] dark:border-slate-800 bg-gradient-to-br from-white to-[#faf8ff] dark:from-slate-900 dark:to-slate-900/60">
          <div className="flex justify-between text-[11px] font-bold text-[#17202d] dark:text-slate-200">
            <span>Tool Coverage</span>
            <small className="font-medium text-[#7c8797] dark:text-slate-400">6 / 6</small>
          </div>
          <div className="h-[5px] bg-[#edf0f4] dark:bg-slate-800 rounded-full mt-2.5 overflow-hidden">
            <div className="h-full w-full rounded-full bg-gradient-to-r from-[#5864ee] to-[#a45ddb]" />
          </div>
          <div className="text-[9px] text-[#98a1ae] dark:text-slate-500 mt-2 font-mono">
            Weather • Web • Fetch • Math • DB • Email
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <span className="w-[31px] h-[31px] rounded-full bg-[#dceaf5] dark:bg-indigo-500/20 text-[#305d7c] dark:text-indigo-200 grid place-items-center font-extrabold text-xs shrink-0">
            {getInitials(user?.name, user?.email)}
          </span>
          <div className="min-w-0 flex-1">
            <strong className="text-[11px] font-bold text-[#17202d] dark:text-slate-100 block truncate">
              {user?.name || 'Builder'}
            </strong>
            <small className="text-[10px] text-[#7c8797] dark:text-slate-400 block truncate">{user?.email}</small>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
            className="p-1.5 rounded-lg border border-[#e8ebf0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#fdecec] dark:hover:bg-rose-500/20 hover:text-[#ba4d52] dark:hover:text-rose-300 text-[#637083] dark:text-slate-300 shrink-0 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f5fb] dark:bg-[#0b1120] text-[#17202d] dark:text-slate-100">
      <div className="flex-1 grid lg:grid-cols-[240px_minmax(0,1fr)] min-h-0">
        <aside className="hidden lg:flex flex-col min-w-0 relay-sidebar border-r border-[#e8ebf0] dark:border-slate-800 px-[15px] py-6">
          {sidebarContent}
        </aside>

        <div className="min-w-0 flex flex-col relay-canvas">
          <header className="sticky top-0 z-30 h-[66px] bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-[#e8ebf0] dark:border-slate-800 px-4 sm:px-8 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-2 rounded-lg border border-[#e8ebf0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#f4f6fa] dark:hover:bg-slate-700 text-[#17202d] dark:text-slate-100 shrink-0"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>

            <Link
              to="/"
              onClick={resetToWorkspaceHome}
              className="lg:hidden inline-flex items-center gap-2 min-w-0"
            >
              <span className="w-7 h-7 rounded-lg relay-brandmark text-white grid place-items-center shrink-0">
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
              <span className="text-sm font-extrabold tracking-tight text-[#17202d] dark:text-white truncate">
                taskflow
              </span>
            </Link>

            <div className="hidden sm:flex items-center gap-2 text-xs min-w-0">
              <span className="text-[#929baa] dark:text-slate-400">Workspace</span>
              <span className="text-[#c6cbd3] dark:text-slate-600">/</span>
              <span className="font-bold text-[#17202d] dark:text-slate-100 truncate">{tabLabels[activeTab]}</span>
            </div>

            <div className="ml-auto flex items-center gap-2 shrink-0">
              {health && health.missing_env?.length > 0 ? (
                <span className="font-mono text-[10px] text-[#b46a11] dark:text-amber-300 bg-[#fff1dc] dark:bg-amber-500/20 px-2.5 py-1.5 rounded-full">
                  MISSING ENV: {health.missing_env.join(', ')}
                </span>
              ) : (
                <span className="font-mono text-[10px] text-[#148565] dark:text-emerald-300 bg-gradient-to-r from-[#e7f8ef] to-[#effaf7] dark:from-emerald-500/15 dark:to-emerald-500/10 px-2.5 py-1.5 rounded-full inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2caf7b] relay-dot" />
                  <span className="hidden md:inline">ALL SYSTEMS NORMAL</span>
                  <span className="md:hidden">LIVE</span>
                </span>
              )}

              <ThemeToggle />

              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e8ebf0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#f4f6fa] dark:hover:bg-slate-700 text-xs font-semibold text-[#475467] dark:text-slate-200 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </header>

          {mobileMenuOpen && (
            <div className="lg:hidden border-b border-[#e8ebf0] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-md">
              {sidebarContent}
            </div>
          )}

          <main className="min-w-0 flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
            <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="min-w-0">
                <div className="font-mono text-[10px] tracking-[1.1px] uppercase text-[#7472cc] dark:text-indigo-400 mb-1.5">
                  {todayLabel}
                </div>
                <h1 className="text-2xl sm:text-[27px] font-bold tracking-tight relay-gradient-text leading-tight">
                  Your agents are on it, {firstName}.
                </h1>
                <p className="text-xs text-[#7e8998] dark:text-slate-400 mt-1.5">
                  Plan events, research reports, and conflict-free schedules in one autonomous command center.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('plan');
                  goalInputRef.current?.focus();
                }}
                className="relay-primary-btn h-[39px] px-4 rounded-lg text-xs font-bold text-white inline-flex items-center justify-center gap-2 shrink-0"
              >
                <Plus className="w-4 h-4" />
                Launch a goal
              </button>
            </section>

            <section aria-label="Agent performance" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <article className="relay-card relay-stat-bar relay-stat-1 p-4">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#7c8796] dark:text-slate-400">
                  <span>Total runs</span>
                  <span className="w-[27px] h-[27px] rounded-lg bg-[#eeefff] dark:bg-indigo-500/20 text-[#515de3] dark:text-indigo-300 grid place-items-center">
                    <Activity className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-[#202a40] dark:text-white mt-2.5 tracking-tight">
                  {String(history.length).padStart(2, '0')}
                </div>
                <div className="text-[10px] text-[#8a94a2] dark:text-slate-500 mt-0.5">Saved in Supabase</div>
              </article>

              <article className="relay-card relay-stat-bar relay-stat-2 p-4">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#7c8796] dark:text-slate-400">
                  <span>Completed</span>
                  <span className="w-[27px] h-[27px] rounded-lg bg-[#e7f7ed] dark:bg-emerald-500/20 text-[#20875d] dark:text-emerald-300 grid place-items-center">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-[#187a5e] dark:text-emerald-300 mt-2.5 tracking-tight">
                  {String(completedCount).padStart(2, '0')}
                </div>
                <div className="text-[10px] text-[#8a94a2] dark:text-slate-500 mt-0.5">Verified end-to-end</div>
              </article>

              <article className="relay-card relay-stat-bar relay-stat-3 p-4">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#7c8796] dark:text-slate-400">
                  <span>Saved outputs</span>
                  <span className="w-[27px] h-[27px] rounded-lg bg-[#fff1e6] dark:bg-amber-500/20 text-[#dc843c] dark:text-amber-300 grid place-items-center">
                    <BookmarkCheck className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-[#bd7135] dark:text-amber-300 mt-2.5 tracking-tight">
                  {String(savedItems.length).padStart(2, '0')}
                </div>
                <div className="text-[10px] text-[#8a94a2] dark:text-slate-500 mt-0.5">Events, reports &amp; schedules</div>
              </article>

              <article className="relay-card relay-stat-bar relay-stat-4 p-4">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#7c8796] dark:text-slate-400">
                  <span>Needs review</span>
                  <span className="w-[27px] h-[27px] rounded-lg bg-[#f9eafa] dark:bg-purple-500/20 text-[#a64ea8] dark:text-purple-300 grid place-items-center">
                    <ShieldAlert className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-[#a54c85] dark:text-purple-300 mt-2.5 tracking-tight">
                  {String(reviewCount).padStart(2, '0')}
                </div>
                <div className="text-[10px] text-[#8a94a2] dark:text-slate-500 mt-0.5">Approval gates waiting</div>
              </article>
            </section>

            {success && (
              <div
                role="status"
                className="p-3.5 rounded-xl bg-[#e6f7ef] dark:bg-emerald-500/15 border border-[#c4ebd9] dark:border-emerald-500/30 text-[#16876a] dark:text-emerald-300 text-xs font-semibold flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="break-words">{success}</span>
                </span>
                <button type="button" onClick={() => setSuccess('')} aria-label="Dismiss success message">
                  <X className="w-4 h-4 shrink-0" />
                </button>
              </div>
            )}

            {connectionWarning && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[#fff1dc] dark:bg-amber-500/15 border border-[#f4d7aa] dark:border-amber-500/30 text-[#b46a11] dark:text-amber-300 text-xs font-semibold flex items-center justify-between gap-2"
              >
                <span className="break-words">{connectionWarning}</span>
                <button type="button" onClick={clearConnectionWarning} aria-label="Dismiss connection warning">
                  <X className="w-4 h-4 shrink-0" />
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[#fdecec] dark:bg-rose-500/15 border border-[#f6c9cb] dark:border-rose-500/30 text-[#ba4d52] dark:text-rose-300 text-xs font-semibold flex items-center justify-between gap-2"
              >
                <span className="break-words">{error}</span>
                <button type="button" onClick={() => setError('')} aria-label="Dismiss error message">
                  <X className="w-4 h-4 shrink-0" />
                </button>
              </div>
            )}

            {awaitingStep && (
              <ApprovalBanner
                step={awaitingStep}
                onDecision={handleApprovalDecision}
                submitting={busy}
              />
            )}

            <section className="grid xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.9fr)] gap-4 items-start min-w-0">
              <div className="space-y-4 min-w-0">
                <form onSubmit={handleGeneratePlan} className="relay-card p-4 sm:p-5 space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label htmlFor="goal-input" className="text-xs font-extrabold text-[#17202d] dark:text-white block">
                        Autonomous Goal Input
                      </label>
                      <span className="text-[11px] text-[#7c8797] dark:text-slate-400">
                        Describe an event, research report, or schedule goal in plain language.
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {DEMO_GOALS.map((demo) => (
                        <button
                          key={demo.label}
                          type="button"
                          onClick={() => {
                            setMode(demo.mode);
                            setGoalText(demo.text);
                            setError('');
                          }}
                          className="px-2.5 py-1 rounded-md bg-[#f0f2ff] dark:bg-indigo-500/20 hover:bg-[#e3e6ff] dark:hover:bg-indigo-500/30 text-[#4e55e8] dark:text-indigo-300 text-[11px] font-bold transition"
                        >
                          Try {demo.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <textarea
                        ref={goalInputRef}
                        id="goal-input"
                        rows={2}
                        value={goalText}
                        onChange={(e) => setGoalText(e.target.value)}
                        className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#f7f8fa] dark:bg-slate-950 border border-[#e8ebf0] dark:border-slate-700 text-sm text-[#17202d] dark:text-white focus:outline-none focus:border-[#4e55e8] focus:bg-white dark:focus:bg-slate-900 min-w-0"
                      />
                      <button
                        type="submit"
                        disabled={busy || !goalText.trim()}
                        className="relay-primary-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg disabled:opacity-50 text-xs font-bold text-white shrink-0"
                      >
                        <Wand2 className="w-4 h-4" />
                        {busy ? 'Working...' : 'Generate Plan'}
                      </button>
                    </div>
                    <div className={`text-[10px] font-mono text-right ${goalText.trim().length > 1000 ? 'text-[#ba4d52] dark:text-rose-400 font-bold' : 'text-[#8d97a5] dark:text-slate-500'}`}>
                      {goalText.trim().length} / 1000
                    </div>
                  </div>
                </form>

                <div className="relay-card overflow-hidden min-w-0">
                  <div className="px-4 sm:px-5 py-4 border-b border-[#edf0f3] dark:border-slate-800 bg-gradient-to-r from-white to-[#fcfbff] dark:from-slate-900 dark:to-slate-900 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#17202d] dark:text-white">
                        Agent execution &amp; outputs
                      </div>
                      <div className="text-[11px] text-[#8d97a5] dark:text-slate-400 mt-0.5">
                        Edit steps, inspect every tool call, and review final deliverables.
                      </div>
                    </div>
                    {currentRun && (
                      <button
                        type="button"
                        onClick={() => handleRerun(currentRun.id)}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#4e55e8] dark:text-indigo-400 hover:text-[#373ec7] dark:hover:text-indigo-300 disabled:opacity-50 shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Rerun Goal
                      </button>
                    )}
                  </div>

                  {currentRun && (
                    <div className="px-4 sm:px-5 py-3 border-b border-[#f0f2f5] dark:border-slate-800 bg-[#fafbff] dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="uppercase font-bold px-2 py-0.5 rounded-full bg-[#eff0ff] dark:bg-indigo-500/20 text-[#4e55e8] dark:text-indigo-300">
                          {currentRun.mode}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full font-bold ${formatRunStatusBadge(currentRun.status)}`}>
                          status: {currentRun.status}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#fff1dc] dark:bg-amber-500/20 text-[#b46a11] dark:text-amber-300 font-bold">
                          replans: {currentRun.replan_count}
                        </span>
                      </div>
                      <p className="text-xs text-[#475467] dark:text-slate-300 font-medium break-words [overflow-wrap:anywhere] w-full">
                        {currentRun.goal_text}
                      </p>
                    </div>
                  )}

                  <div className="px-4 sm:px-5 py-2.5 border-b border-[#f0f2f5] dark:border-slate-800 flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'plan', label: `Plan & Steps (${steps.length})` },
                      { id: 'tutor', label: 'AI Tutor' },
                      { id: 'trace', label: `Agent Trace (${traces.length})` },
                      { id: 'summary', label: 'Final Summary' },
                      { id: 'saved', label: `Saved Workspace (${savedItems.length})` }
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                          activeTab === tab.id
                            ? 'bg-[#eceeff] dark:bg-indigo-500/20 text-[#4b50d6] dark:text-indigo-300 font-bold'
                            : 'text-[#657183] dark:text-slate-400 hover:bg-[#f4f6fa] dark:hover:bg-slate-800'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="p-4 sm:p-5 min-w-0">
                    {activeTab === 'plan' && (
                      currentRun ? (
                        <PlanEditor
                          runStatus={currentRun.status}
                          steps={steps}
                          onChangeSteps={setSteps}
                          onSaveAndRun={handleSaveAndRun}
                          savingRun={busy}
                        />
                      ) : (
                        <div className="p-8 text-center border border-dashed border-[#dfe3ea] dark:border-slate-700 rounded-xl bg-[#fafbfe] dark:bg-slate-900/50 space-y-2">
                          <Layers className="w-8 h-8 text-[#4e55e8] dark:text-indigo-400 mx-auto" />
                          <h3 className="text-sm font-extrabold text-[#17202d] dark:text-white">Ready for your goal</h3>
                          <p className="text-xs text-[#7c8797] dark:text-slate-400 max-w-md mx-auto">
                            Choose a Task Mode on the left, enter a goal above, or click a Demo button to generate an editable plan and inspect live tool execution.
                          </p>
                        </div>
                      )
                    )}

                    {activeTab === 'tutor' && (
                      <TutorPanel
                        onAskTutor={handleAskTutor}
                        onSaveNotes={handleSaveTutorNotes}
                        onInspectTrace={() => setActiveTab('trace')}
                        onValidationError={setError}
                        tutorResult={tutorResult}
                        busy={busy}
                      />
                    )}

                    {activeTab === 'trace' && <TraceTimeline traces={traces} />}

                    {activeTab === 'summary' && (
                      <SummaryPanel
                        summary={currentRun?.summary_json}
                        goalText={currentRun?.goal_text}
                        onDownloaded={() => setSuccess('Markdown deliverable downloaded.')}
                      />
                    )}

                    {activeTab === 'saved' && (
                      <SavedItemsPanel
                        items={savedItems}
                        onDelete={handleDeleteSavedItem}
                        deletingId={deletingId}
                      />
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-4 min-w-0">
                <section className="relay-card overflow-hidden">
                  <div className="px-4 py-3.5 border-b border-[#edf0f3] dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-extrabold text-[#17202d] dark:text-white">Live activity</div>
                      <div className="text-[10px] text-[#8d97a5] dark:text-slate-400 mt-0.5">Recent agent actions</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('trace')}
                      className="text-[11px] font-bold text-[#4e55e8] dark:text-indigo-400 hover:text-[#373ec7] dark:hover:text-indigo-300"
                    >
                      Full log →
                    </button>
                  </div>
                  <div className="px-4 py-2 divide-y divide-[#f1f3f6] dark:divide-slate-800">
                    {traces.length === 0 ? (
                      <p className="py-4 text-xs text-[#8d97a5] dark:text-slate-400">
                        Start a run to stream live planning, tool calls, and observations here.
                      </p>
                    ) : (
                      traces.slice(-4).reverse().map((ev) => (
                        <div key={ev.id} className="py-2.5 flex items-start gap-2.5">
                          <span className="w-6 h-6 rounded-md bg-[#efefff] dark:bg-indigo-500/20 text-[#5b5bd4] dark:text-indigo-300 grid place-items-center shrink-0 mt-0.5">
                            <Clock className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] text-[#475467] dark:text-slate-300 leading-snug break-words">
                              <strong className="text-[#17202d] dark:text-white font-bold">{ev.event_type}</strong>{' '}
                              {ev.payload?.tool_name || ev.payload?.step_title || ev.payload?.headline || ''}
                            </div>
                            <div className="font-mono text-[9px] text-[#a3acb9] dark:text-slate-500 mt-1">
                              {new Date(ev.created_at).toLocaleTimeString()}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="relay-card overflow-hidden">
                  <div className="px-4 py-3.5 border-b border-[#edf0f3] dark:border-slate-800">
                    <div className="text-xs font-extrabold text-[#17202d] dark:text-white">Connected stack</div>
                    <div className="text-[10px] text-[#8d97a5] dark:text-slate-400 mt-0.5">
                      Tools &amp; services powering your agent
                    </div>
                  </div>
                  <div className="p-4 space-y-2.5">
                    <div className="p-3 rounded-lg bg-gradient-to-r from-[#f8f7ff] to-[#f5faff] dark:from-slate-800/70 dark:to-slate-900 border border-[#e9e8f7] dark:border-slate-700">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-[#17202d] dark:text-white">
                          Gemini {health?.gemini_model || '3.6-flash'} + Supabase
                        </span>
                        <span className="font-mono text-[9px] text-[#16805d] dark:text-emerald-300 bg-[#e3f5ea] dark:bg-emerald-500/20 px-1.5 py-0.5 rounded font-medium">
                          CONNECTED
                        </span>
                      </div>
                      <p className="text-[11px] text-[#697587] dark:text-slate-400 mt-1.5 leading-relaxed">
                        Weather forecast, live web search, webpage reader, budget math, and Supabase persistence active.
                      </p>
                      <div className="flex items-center justify-between mt-2.5 font-mono text-[9px] text-[#98a1ae] dark:text-slate-500">
                        <span>6 TOOLS ACTIVE</span>
                        <span className="flex items-end gap-0.5 h-4" aria-hidden="true">
                          <i className="w-1 h-2 bg-[#acb9ff] dark:bg-indigo-500/50 rounded-full" />
                          <i className="w-1 h-3 bg-[#acb9ff] dark:bg-indigo-500/70 rounded-full" />
                          <i className="w-1 h-2.5 bg-[#acb9ff] dark:bg-indigo-500/60 rounded-full" />
                          <i className="w-1 h-4 bg-[#4e55e8] dark:bg-indigo-400 rounded-full" />
                          <i className="w-1 h-3 bg-[#acb9ff] dark:bg-indigo-500/70 rounded-full" />
                          <i className="w-1 h-3.5 bg-[#acb9ff] dark:bg-indigo-500/80 rounded-full" />
                        </span>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="relay-card overflow-hidden">
                  <div className="px-4 py-3.5 border-b border-[#edf0f3] dark:border-slate-800 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-[#4e55e8] dark:text-indigo-400" />
                      <span className="text-xs font-extrabold text-[#17202d] dark:text-white">Task history</span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await loadSidebarData();
                        setSuccess('History refreshed.');
                      }}
                      className="p-1 rounded hover:bg-[#f4f6fa] dark:hover:bg-slate-800 text-[#7c8797] dark:text-slate-400"
                      title="Refresh history"
                      aria-label="Refresh task history"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="px-4 py-2.5 border-b border-[#f0f2f5] dark:border-slate-800">
                    <label htmlFor="history-filter" className="sr-only">
                      Filter task history
                    </label>
                    <input
                      id="history-filter"
                      type="search"
                      value={historyFilter}
                      onChange={(e) => setHistoryFilter(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#f7f8fa] dark:bg-slate-950 border border-[#e8ebf0] dark:border-slate-700 text-xs text-[#17202d] dark:text-white focus:outline-none focus:border-[#4e55e8] focus:bg-white dark:focus:bg-slate-900"
                    />
                    <span className="text-[10px] text-[#98a1ae] dark:text-slate-500 block mt-1">
                      Filter runs by keyword or mode
                    </span>
                  </div>

                  <div className="divide-y divide-[#f0f2f5] dark:divide-slate-800 max-h-[340px] overflow-y-auto">
                    {filteredHistory.length === 0 ? (
                      <p className="p-4 text-xs text-[#8d97a5] dark:text-slate-400">No matching runs found.</p>
                    ) : (
                      filteredHistory.map((run) => (
                        <div
                          key={run.id}
                          className={`p-3.5 transition ${
                            currentRun?.id === run.id
                              ? 'bg-[#f8f7ff] dark:bg-indigo-500/10'
                              : 'hover:bg-[#fcfaff] dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => loadRun(run.id)}
                              className="text-left min-w-0 flex-1 space-y-1"
                            >
                              <div className="flex items-center gap-1.5">
                                <span className="uppercase text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#eff0ff] dark:bg-indigo-500/20 text-[#4e55e8] dark:text-indigo-300">
                                  {run.mode}
                                </span>
                                <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${formatRunStatusBadge(run.status)}`}>
                                  {run.status}
                                </span>
                              </div>
                              <div className="text-xs font-bold text-[#17202d] dark:text-slate-100 line-clamp-2 break-words">
                                {run.goal_text}
                              </div>
                            </button>
                            <ChevronRight className="w-4 h-4 text-[#9da6b3] dark:text-slate-500 shrink-0 mt-1" />
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[10px] text-[#8d97a5] dark:text-slate-500">
                            <span className="font-mono">{new Date(run.created_at).toLocaleDateString()}</span>
                            <button
                              type="button"
                              onClick={() => handleRerun(run.id)}
                              className="inline-flex items-center gap-1 text-[#4e55e8] dark:text-indigo-400 hover:text-[#373ec7] dark:hover:text-indigo-300 font-bold"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Rerun
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            </section>
          </main>

          <Footer />
        </div>
      </div>
    </div>
  );
}
