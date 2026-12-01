import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#e8ebf0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-[#f4f6fa] dark:hover:bg-slate-700 text-xs font-semibold text-[#475467] dark:text-slate-200 transition shrink-0"
    >
      {isDark ? (
        <>
          <Sun className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">Light</span>
        </>
      ) : (
        <>
          <Moon className="w-3.5 h-3.5 text-[#4e55e8]" />
          <span className="hidden sm:inline">Dark</span>
        </>
      )}
    </button>
  );
}
