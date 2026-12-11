import { useState, type ReactNode } from 'react';
import { GLOSSARY, type GlossaryId } from '../../lib/glossary';

export function Term({ id, children }: { id: GlossaryId; children?: ReactNode }) {
  const entry = GLOSSARY[id];
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline">
      <button
        type="button"
        className="underline decoration-dotted decoration-slate-400 underline-offset-2 text-inherit"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {children ?? entry.label}
      </button>
      {open && (
        <span
          role="note"
          className="absolute left-0 top-full z-20 mt-1 w-64 rounded-lg border border-slate-200 bg-white p-2 text-left text-[11px] font-normal normal-case leading-relaxed tracking-normal text-slate-700 shadow-sm"
        >
          <span className="font-semibold text-slate-900">{entry.kind === 'rule' ? 'LinkedIn rule. ' : ''}</span>
          {entry.definition}
        </span>
      )}
    </span>
  );
}

export function LearnWhy({ children }: { children: ReactNode }) {
  return (
    <details className="mt-1 text-[11px] text-slate-600">
      <summary className="cursor-pointer font-medium text-slate-700">Learn why</summary>
      <div className="mt-1 leading-relaxed">{children}</div>
    </details>
  );
}
