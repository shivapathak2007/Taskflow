import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Footer() {
  const { user } = useAuth();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#e8ebf0] dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur px-4 sm:px-6 py-4 text-xs text-[#7c8797] dark:text-slate-400">
      <div className="max-w-[1400px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-[#17202d] dark:text-slate-100 hover:text-[#4e55e8] dark:hover:text-indigo-400 font-bold transition"
        >
          <span className="w-6 h-6 rounded-lg relay-brandmark text-white grid place-items-center">
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
          <span>TaskFlow AI</span>
        </Link>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-4 font-medium">
          <Link to="/" className="hover:text-[#4e55e8] dark:hover:text-indigo-400 transition">
            Command Center
          </Link>
          {!user && (
            <Link to="/auth" className="hover:text-[#4e55e8] dark:hover:text-indigo-400 transition">
              Sign In
            </Link>
          )}
          <a
            href="https://ai.google.dev/"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#4e55e8] dark:hover:text-indigo-400 transition"
          >
            Gemini API
          </a>
          <a
            href="https://supabase.com/"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#4e55e8] dark:hover:text-indigo-400 transition"
          >
            Supabase
          </a>
        </nav>

        <div className="font-mono text-[11px] text-[#8d97a5] dark:text-slate-500 text-center sm:text-right">
          &copy; {year} TaskFlow AI &middot; AUTONOMY WITH OVERSIGHT
        </div>
      </div>
    </footer>
  );
}
