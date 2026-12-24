import { useMemo } from "react";

const COLORS = ["text-teal-400", "text-cyan-400", "text-emerald-400", "text-sky-300", "text-slate-200"];

export default function LiveWordCloud({ words = [] }) {
  const weighted = useMemo(() => {
    const freq = {};
    words.forEach((raw) => {
      const clean = raw.trim().toLowerCase();
      if (!clean) return;
      freq[clean] = (freq[clean] || 0) + 1;
    });

    const entries = Object.entries(freq);
    if (!entries.length) return [];

    const max = Math.max(...entries.map(([, count]) => count));
    return entries.map(([word, count]) => ({
      word,
      count,
      fontSize: `${1 + (count / max) * 2}rem`,
    }));
  }, [words]);

  if (!weighted.length) {
    return (
      <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-700 bg-slate-900/60 text-slate-400">
        Waiting for responses...
      </div>
    );
  }

  return (
    <div className="flex min-h-[12rem] flex-wrap items-center justify-center gap-x-6 gap-y-3 rounded-2xl border border-slate-700 bg-slate-900/80 p-8">
      {weighted.map((item, idx) => (
        <span
          key={item.word}
          className={`font-bold transition-all duration-500 ${COLORS[idx % COLORS.length]}`}
          style={{ fontSize: item.fontSize }}
          title={`${item.count} responses`}
        >
          {item.word}
        </span>
      ))}
    </div>
  );
}