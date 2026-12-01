import { Fragment } from 'react';

function renderInline(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[#17202d] dark:text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-[#eff0ff] dark:bg-indigo-500/20 text-[#4e55e8] dark:text-indigo-300 font-mono text-xs"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function parseTableCells(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function isTableSeparator(line) {
  return /^\|?(\s*:?-+:?\s*\|)+\s*$/.test(line.trim());
}

export default function MarkdownView({ content }) {
  const lines = String(content || '').split('\n');
  const blocks = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trimEnd();

    if (line.trim().startsWith('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = parseTableCells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseTableCells(lines[i]));
        i++;
      }
      i -= 1;
      blocks.push(
        <div key={`tbl-${i}`} className="overflow-x-auto my-2 rounded-lg border border-[#e8ebf0] dark:border-slate-800">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#f7f8fa] dark:bg-slate-800/80 text-[#17202d] dark:text-slate-100">
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi} className="px-3 py-2 border-b border-[#e8ebf0] dark:border-slate-700 font-bold">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0f2f5] dark:divide-slate-800 bg-white dark:bg-slate-900">
              {rows.map((r, ri) => (
                <tr key={ri} className="hover:bg-[#fafaff] dark:hover:bg-slate-800/50">
                  {r.map((cell, ci) => (
                    <td key={ci} className="px-3 py-2 text-[#475467] dark:text-slate-300">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (!line.trim()) {
      blocks.push(<div key={i} className="h-1" />);
    } else if (/^---+$/.test(line.trim())) {
      blocks.push(<hr key={i} className="border-[#e8ebf0] dark:border-slate-800 my-2" />);
    } else if (line.startsWith('### ')) {
      blocks.push(
        <h4 key={i} className="text-sm font-bold text-[#4e55e8] dark:text-indigo-300 pt-2">
          {renderInline(line.slice(4))}
        </h4>
      );
    } else if (line.startsWith('## ')) {
      blocks.push(
        <h3 key={i} className="text-base font-bold text-[#17202d] dark:text-slate-100 pt-2">
          {renderInline(line.slice(3))}
        </h3>
      );
    } else if (line.startsWith('# ')) {
      blocks.push(
        <h2 key={i} className="text-lg font-extrabold text-[#17202d] dark:text-white pt-1 tracking-tight">
          {renderInline(line.slice(2))}
        </h2>
      );
    } else if (/^[-*]\s+/.test(line.trim())) {
      blocks.push(
        <div key={i} className="flex items-start gap-2 pl-2">
          <span className="text-[#4e55e8] dark:text-indigo-400 mt-0.5 font-bold">•</span>
          <span>{renderInline(line.trim().replace(/^[-*]\s+/, ''))}</span>
        </div>
      );
    } else if (/^\d+\.\s+/.test(line.trim())) {
      const match = line.trim().match(/^(\d+\.)\s+(.*)$/);
      blocks.push(
        <div key={i} className="flex items-start gap-2 pl-2">
          <span className="text-[#4e55e8] dark:text-indigo-400 font-bold">{match[1]}</span>
          <span>{renderInline(match[2])}</span>
        </div>
      );
    } else {
      blocks.push(<p key={i}>{renderInline(line)}</p>);
    }
  }

  return (
    <div className="space-y-2 text-[13px] text-[#475467] dark:text-slate-300 leading-relaxed break-words">
      {blocks}
    </div>
  );
}
