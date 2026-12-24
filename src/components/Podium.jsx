import { useEffect, useState } from "react";

export default function Podium({ topThree = [] }) {
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setRevealed(true), 120);
    return () => clearTimeout(timer);
  }, []);

  if (!topThree.length) {
    return <p className="text-slate-400 text-center">No participants scored yet.</p>;
  }

  // Display order: 2nd (left), 1st (center), 3rd (right)
  const slots = [
    {
      player: topThree[1],
      rank: 2,
      medal: "🥈",
      height: revealed ? "h-36" : "h-0",
      barStyle: "bg-slate-400/20 border-slate-400/50 text-slate-200",
      delay: "delay-200",
    },
    {
      player: topThree[0],
      rank: 1,
      medal: "🥇",
      height: revealed ? "h-48" : "h-0",
      barStyle: "bg-teal-500/20 border-teal-400 text-teal-300 shadow-[0_0_25px_rgba(20,184,166,0.25)]",
      delay: "delay-500",
    },
    {
      player: topThree[2],
      rank: 3,
      medal: "🥉",
      height: revealed ? "h-28" : "h-0",
      barStyle: "bg-amber-600/20 border-amber-500/50 text-amber-300",
      delay: "delay-0",
    },
  ];

  return (
    <div className="w-full max-w-2xl mx-auto pt-6">
      <h2 className="text-4xl font-black text-center text-white mb-2">
        Final Podium
      </h2>
      <p className="text-center text-sm text-teal-400 mb-10">
        Top performers of the session
      </p>

      <div className="grid grid-cols-3 items-end gap-4 h-64 px-4">
        {slots.map(({ player, rank, medal, height, barStyle, delay }) =>
          player ? (
            <div key={player.id} className="flex flex-col items-center justify-end h-full">
              <div className="text-center mb-2">
                <div className="text-3xl mb-1">{medal}</div>
                <p className="font-bold text-white text-sm sm:text-base truncate max-w-[140px]">
                  {player.name}
                </p>
                <p className="font-mono text-xs text-teal-400 font-bold">
                  {player.score} pts
                </p>
              </div>
              <div
                className={`w-full rounded-t-xl border-t-2 border-x-2 flex items-center justify-center transition-all duration-700 ease-out ${delay} ${height} ${barStyle}`}
              >
                <span className="text-3xl font-black opacity-75">#{rank}</span>
              </div>
            </div>
          ) : (
            <div key={rank} />
          )
        )}
      </div>
    </div>
  );
}