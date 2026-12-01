import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  FileText,
  PartyPopper,
  ShieldCheck,
  Sparkles,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Footer from '../components/Footer';
import ThemeToggle from '../components/ThemeToggle';

export default function AuthPage() {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { user, login, register } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    document.title = isRegister
      ? 'Create Account — TaskFlow AI'
      : 'Sign In — TaskFlow AI';
  }, [isRegister]);

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (isRegister && name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register(name.trim(), email.trim(), password);
        setSuccess('Account created. Redirecting to command center...');
      } else {
        await login(email.trim(), password);
        setSuccess('Signed in successfully. Redirecting to command center...');
      }
      navigate('/');
    } catch (err) {
      const apiDetails = err.response?.data?.details;
      const detailText =
        Array.isArray(apiDetails) && apiDetails.length
          ? `: ${apiDetails.map((d) => d.message).join(', ')}`
          : '';
      setError((err.response?.data?.error || err.message || 'Authentication failed') + detailText);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relay-canvas text-[#17202d] dark:text-slate-100 flex flex-col">
      <header className="h-[66px] bg-white/80 dark:bg-slate-900/80 backdrop-blur border-b border-[#e8ebf0] dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between gap-2">
        <Link to="/" className="inline-flex items-center gap-2.5 hover:opacity-90 transition">
          <span className="w-[29px] h-[29px] rounded-[9px] relay-brandmark text-white grid place-items-center">
            <ArrowUpRight className="w-4 h-4" />
          </span>
          <span className="text-[17px] font-extrabold tracking-tight text-[#17202d] dark:text-white">
            taskflow
          </span>
          <span className="text-[9px] font-semibold tracking-wider text-[#9aa4b1] dark:text-slate-400">BETA</span>
        </Link>
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex font-mono text-[10px] text-[#16876a] dark:text-emerald-300 bg-[#e6f7ef] dark:bg-emerald-500/15 px-2.5 py-1 rounded-full items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#2caf7b] relay-dot" />
            GEMINI &amp; SUPABASE READY
          </span>
          <ThemeToggle />
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-5xl w-full grid md:grid-cols-2 gap-8 items-center min-w-0">
          <div className="space-y-6 min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#eff0ff] dark:bg-indigo-500/20 text-[#4e55e8] dark:text-indigo-300 font-mono text-[10px] font-medium uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              Hackathon Theme 1 • Autonomous Task Agent
            </div>

            <div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight relay-gradient-text leading-tight">
                Your autonomous workforce, in one command center.
              </h1>
              <p className="text-[#667284] dark:text-slate-300 text-sm leading-relaxed mt-3">
                Turn a plain-language goal into an editable task plan, watch live tool calls, recover automatically via replanning, and approve consequential actions before they run.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relay-card p-3.5">
                <div className="w-8 h-8 rounded-lg bg-[#fff1dc] dark:bg-amber-500/20 text-[#b46a11] dark:text-amber-300 grid place-items-center mb-2.5">
                  <PartyPopper className="w-4 h-4" />
                </div>
                <div className="text-xs font-extrabold text-[#17202d] dark:text-white">Event Planner</div>
                <div className="text-[11px] text-[#7c8797] dark:text-slate-400 mt-1">Weather, venues, budget &amp; invites</div>
              </div>
              <div className="relay-card p-3.5">
                <div className="w-8 h-8 rounded-lg bg-[#e7f5ff] dark:bg-sky-500/20 text-[#347db2] dark:text-sky-300 grid place-items-center mb-2.5">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="text-xs font-extrabold text-[#17202d] dark:text-white">Research &amp; Reports</div>
                <div className="text-[11px] text-[#7c8797] dark:text-slate-400 mt-1">Live search, web reader &amp; export</div>
              </div>
              <div className="relay-card p-3.5">
                <div className="w-8 h-8 rounded-lg bg-[#e6f7ef] dark:bg-emerald-500/20 text-[#16876a] dark:text-emerald-300 grid place-items-center mb-2.5">
                  <Calendar className="w-4 h-4" />
                </div>
                <div className="text-xs font-extrabold text-[#17202d] dark:text-white">Schedule Organizer</div>
                <div className="text-[11px] text-[#7c8797] dark:text-slate-400 mt-1">Conflict check &amp; time blocks</div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#667284] dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-[#16876a] dark:text-emerald-400 shrink-0" />
              <span>Human-in-the-Loop approval gate protects every external write and email.</span>
            </div>
          </div>

          <div className="relay-card p-6 sm:p-8 min-w-0">
            <div className="flex items-center gap-3 mb-6">
              <Link to="/" className="w-9 h-9 rounded-xl relay-brandmark text-white grid place-items-center shrink-0">
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <div>
                <h2 className="text-lg font-extrabold text-[#17202d] dark:text-white">
                  {isRegister ? 'Create your workspace' : 'Sign in to TaskFlow AI'}
                </h2>
                <p className="text-xs text-[#7c8797] dark:text-slate-400">
                  {isRegister
                    ? 'Register with Supabase and JWT authentication'
                    : 'Access your agent runs, traces, and saved outputs'}
                </p>
              </div>
            </div>

            {success && (
              <div
                role="status"
                className="mb-4 p-3 rounded-lg bg-[#e6f7ef] dark:bg-emerald-500/15 border border-[#c4ebd9] dark:border-emerald-500/30 text-[#16876a] dark:text-emerald-300 text-xs font-semibold flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {success}
                </span>
                <button type="button" onClick={() => setSuccess('')} aria-label="Dismiss success message">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-4 p-3 rounded-lg bg-[#fdecec] dark:bg-rose-500/15 border border-[#f6c9cb] dark:border-rose-500/30 text-[#ba4d52] dark:text-rose-300 text-xs font-semibold flex items-center justify-between gap-2"
              >
                <span>{error}</span>
                <button type="button" onClick={() => setError('')} aria-label="Dismiss error message">
                  <X className="w-4 h-4 shrink-0" />
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {isRegister && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-bold text-[#334155] dark:text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#f7f8fa] dark:bg-slate-950 border border-[#e8ebf0] dark:border-slate-700 text-sm text-[#17202d] dark:text-white focus:outline-none focus:border-[#4e55e8] focus:bg-white dark:focus:bg-slate-900"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-bold text-[#334155] dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#f7f8fa] dark:bg-slate-950 border border-[#e8ebf0] dark:border-slate-700 text-sm text-[#17202d] dark:text-white focus:outline-none focus:border-[#4e55e8] focus:bg-white dark:focus:bg-slate-900"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-bold text-[#334155] dark:text-slate-300 mb-1.5">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#f7f8fa] dark:bg-slate-950 border border-[#e8ebf0] dark:border-slate-700 text-sm text-[#17202d] dark:text-white focus:outline-none focus:border-[#4e55e8] focus:bg-white dark:focus:bg-slate-900"
                />
                <p className="text-[11px] text-[#8d97a5] dark:text-slate-500 mt-1">Minimum 6 characters.</p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="relay-primary-btn w-full py-2.5 px-4 rounded-lg disabled:opacity-50 font-bold text-sm text-white"
              >
                {submitting ? 'Please wait...' : isRegister ? 'Create Account' : 'Sign In'}
              </button>
            </form>

            <div className="mt-5 text-center text-xs text-[#7c8797] dark:text-slate-400">
              {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
              <button
                type="button"
                onClick={() => {
                  setIsRegister(!isRegister);
                  setError('');
                  setSuccess('');
                }}
                className="text-[#4e55e8] dark:text-indigo-400 hover:text-[#3b42c4] dark:hover:text-indigo-300 font-bold"
              >
                {isRegister ? 'Sign in' : 'Create one'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
