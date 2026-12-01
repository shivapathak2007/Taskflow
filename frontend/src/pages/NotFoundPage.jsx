import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Compass } from 'lucide-react';
import Footer from '../components/Footer';
import ThemeToggle from '../components/ThemeToggle';

export default function NotFoundPage() {
  useEffect(() => {
    document.title = '404 — Page Not Found | TaskFlow AI';
  }, []);

  return (
    <div className="min-h-screen relay-canvas text-[#17202d] dark:text-slate-100 flex flex-col">
      <header className="h-[66px] bg-white/80 dark:bg-slate-900/80 backdrop-blur border-b border-[#e8ebf0] dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-2.5 hover:opacity-90 transition">
          <span className="w-[29px] h-[29px] rounded-[9px] relay-brandmark text-white grid place-items-center">
            <ArrowUpRight className="w-4 h-4" />
          </span>
          <span className="text-[17px] font-extrabold tracking-tight text-[#17202d] dark:text-white">
            taskflow
          </span>
          <span className="text-[9px] font-semibold tracking-wider text-[#9aa4b1] dark:text-slate-400">BETA</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center space-y-5 relay-card p-8">
          <div className="w-12 h-12 rounded-2xl bg-[#eff0ff] dark:bg-indigo-500/20 text-[#4e55e8] dark:text-indigo-300 flex items-center justify-center mx-auto">
            <Compass className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <p className="text-[10px] font-mono font-medium uppercase tracking-widest text-[#4e55e8] dark:text-indigo-400">
              Error 404
            </p>
            <h1 className="text-2xl font-extrabold relay-gradient-text">Page not found</h1>
            <p className="text-xs text-[#7c8797] dark:text-slate-400 leading-relaxed">
              The route you requested does not exist or has moved. Return to your autonomous command center to continue.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
            <Link
              to="/"
              className="relay-primary-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold text-white"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Workspace
            </Link>
            <Link
              to="/auth"
              className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-[#e8ebf0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#f7f8fa] dark:hover:bg-slate-700 text-xs font-bold text-[#17202d] dark:text-slate-100 transition"
            >
              Sign In
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
