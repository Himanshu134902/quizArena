const BAR_COLORS = [
  "bg-teal-500",
  "bg-cyan-500",
  "bg-emerald-500",
  "bg-indigo-500",
];

export default function LiveBarChart({
  options = [],
  counts = [],
  correctIndex = null,
  showCorrect = false,
}) {
  const total = counts.reduce((sum, n) => sum + n, 0) || 1;

  return (
    <div className="w-full space-y-3 rounded-2xl border border-slate-700 bg-slate-900/80 p-5">
      {options.map((opt, idx) => {
        const count = counts[idx] || 0;
        const pct = Math.round((count / total) * 100);
        const isCorrect = showCorrect && idx === correctIndex;
        const isDimmed = showCorrect && correctIndex !== null && idx !== correctIndex;

        return (
          <div key={idx} className={`transition-opacity duration-300 ${isDimmed ? "opacity-50" : "opacity-100"}`}>
            <div className="mb-1 flex items-center justify-between text-sm font-medium text-slate-200">
              <span className="flex items-center gap-2">
                {opt}
                {isCorrect && (
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-400">
                    Correct
                  </span>
                )}
              </span>
              <span className="text-slate-400">
                {count} ({pct}%)
              </span>
            </div>
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-700 ease-out ${
                  isCorrect ? "bg-emerald-400" : BAR_COLORS[idx % BAR_COLORS.length]
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}