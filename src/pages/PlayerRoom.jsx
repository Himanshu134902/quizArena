import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  doc,
  setDoc,
  onSnapshot,
  updateDoc,
  increment,
  collection,
  query,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "../firebase";
import QuestionMedia from "../components/QuestionMedia";

export default function PlayerRoom() {
  const { quizId } = useParams();
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [textInput, setTextInput] = useState("");
  const [timeLeft, setTimeLeft] = useState(15);
  const [streak, setStreak] = useState(0);
  const [lastEarned, setLastEarned] = useState(null);
  const [tabWarning, setTabWarning] = useState(false);

  const playerId = localStorage.getItem(`player_${quizId}`);
  const playerName = localStorage.getItem(`playerName_${quizId}`);

  // 1. Listen to quiz state + Top 10 leaderboard
  useEffect(() => {
    if (!quizId) return;

    const unsubQuiz = onSnapshot(doc(db, "quizzes", quizId), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setQuiz((prev) => {
          if (prev && prev.currentQuestionIndex !== data.currentQuestionIndex) {
            setHasAnswered(false);
            setTextInput("");
            setLastEarned(null);
            setTabWarning(false);
          }
          return data;
        });
      }
    });

    const leaderboardQuery = query(
      collection(db, "quizzes", quizId, "participants"),
      orderBy("score", "desc"),
      limit(10)
    );
    const unsubLeaderboard = onSnapshot(leaderboardQuery, (snap) => {
      setLeaderboard(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsubQuiz();
      unsubLeaderboard();
    };
  }, [quizId]);

  // 2. Detect if the host kicked this player
  useEffect(() => {
    if (!quizId || !playerId) return;

    const unsubMe = onSnapshot(
      doc(db, "quizzes", quizId, "participants", playerId),
      (snap) => {
        if (!snap.exists()) {
          localStorage.removeItem(`player_${quizId}`);
          localStorage.removeItem(`playerName_${quizId}`);
          navigate("/");
        }
      }
    );

    return () => unsubMe();
  }, [quizId, playerId, navigate]);

  // 3. Countdown timer synced to host's questionStartedAt
  useEffect(() => {
    if (!quiz || quiz.status !== "active") return;
    const qLimit = quiz.questions[quiz.currentQuestionIndex]?.timeLimit || 15;
    const startedAt = quiz.questionStartedAt || Date.now();

    const tick = () => {
      const elapsed = (Date.now() - startedAt) / 1000;
      setTimeLeft(Math.max(0, Math.ceil(qLimit - elapsed)));
    };
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [quiz?.status, quiz?.currentQuestionIndex, quiz?.questionStartedAt]);

  // 4. Tab-Switch Anti-Cheat (only while question is active & unanswered)
  useEffect(() => {
    if (!quizId || !playerId || quiz?.status !== "active" || hasAnswered) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setTabWarning(true);
        updateDoc(doc(db, "quizzes", quizId, "participants", playerId), {
          tabSwitches: increment(1),
        }).catch(() => {});
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [quizId, playerId, quiz?.status, hasAnswered]);

  if (!quiz) {
    return <div className="p-8 text-center text-[#94a3b8]">Connecting...</div>;
  }

  const currentQ = quiz.questions[quiz.currentQuestionIndex];
  const qType = currentQ?.type || "mcq";

  const handleSubmitAnswer = async (answerValue) => {
    if (hasAnswered || !playerId) return;
    setHasAnswered(true);

    const responseId = `${playerId}_${quiz.currentQuestionIndex}`;
    await setDoc(doc(db, "quizzes", quizId, "responses", responseId), {
      playerId,
      playerName: playerName || "Player",
      questionIndex: quiz.currentQuestionIndex,
      type: qType,
      answer: answerValue,
      submittedAt: new Date(),
    });

    let isCorrect = false;
    if (qType === "mcq" || qType === "true_false") {
      isCorrect = currentQ.correctOptionIndex === answerValue;
    } else if (qType === "short_text") {
      const expected = (currentQ.correctAnswerText || "").trim().toLowerCase();
      isCorrect = String(answerValue).trim().toLowerCase() === expected;
    }

    const playerDocRef = doc(db, "quizzes", quizId, "participants", playerId);

    if (isCorrect) {
      const qLimit = currentQ.timeLimit || 15;
      const elapsed = quiz.questionStartedAt
        ? (Date.now() - quiz.questionStartedAt) / 1000
        : qLimit / 2;
      const remaining = Math.max(0, qLimit - elapsed);

      const speedPoints = Math.round(500 + (remaining / qLimit) * 500);
      const nextStreak = streak + 1;
      const streakBonus = nextStreak >= 2 ? Math.min(nextStreak * 100, 500) : 0;
      const totalPoints = speedPoints + streakBonus;

      setStreak(nextStreak);
      setLastEarned({ totalPoints, streakBonus, nextStreak });

      await updateDoc(playerDocRef, {
        score: increment(totalPoints),
        streak: nextStreak,
      });
    } else if (qType !== "poll" && qType !== "word_cloud") {
      setStreak(0);
      setLastEarned({ totalPoints: 0, streakBonus: 0, nextStreak: 0 });
      await updateDoc(playerDocRef, { streak: 0 });
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#0f172a] text-white overflow-y-auto">
      <div className="flex justify-between items-center p-4 bg-[#1e293b] border-b border-[#334155] sticky top-0 z-10">
        <span className="font-bold text-[#f8fafc]">{playerName}</span>
        <span className="text-xs uppercase bg-[#0f172a] px-3 py-1 rounded-full text-[#14b8a6] border border-[#334155]">
          {quiz.status}
        </span>
      </div>

      <div className="flex-1 flex flex-col justify-center items-center p-4">
        {quiz.status === "lobby" && (
          <div className="text-center w-full max-w-sm bg-[#1e293b] p-8 rounded-xl border border-[#334155] shadow-xl">
            <div className="w-16 h-16 border-4 border-[#334155] border-t-[#14b8a6] rounded-full animate-spin mx-auto mb-6" />
            <h2 className="text-2xl font-bold mb-2">You&apos;re in!</h2>
            <p className="text-[#14b8a6] text-lg font-semibold animate-pulse">
              The quiz will start shortly...
            </p>
          </div>
        )}

        {quiz.status === "active" && !hasAnswered && (
          <div className="flex flex-col w-full max-w-lg p-2">
            <div className="mb-4 text-center bg-[#1e293b] p-4 rounded-xl border border-[#334155] shadow-md">
              {tabWarning && (
                <div className="mb-3 rounded-lg bg-rose-500/20 border border-rose-500/40 px-3 py-2 text-xs text-rose-300 text-center font-semibold">
                  ⚠️ Tab switch detected and logged for the host.
                </div>
              )}
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold text-[#14b8a6] uppercase tracking-wider">
                  Question {quiz.currentQuestionIndex + 1} • {qType.replace("_", " ")}
                </span>
                <span
                  className={`font-mono text-sm font-black px-2.5 py-0.5 rounded-full ${
                    timeLeft <= 5
                      ? "bg-rose-500/20 text-rose-400 animate-pulse"
                      : "bg-[#0f172a] text-teal-400"
                  }`}
                >
                  ⏱ {timeLeft}s
                </span>
              </div>
              <h2 className="text-xl font-bold text-white">{currentQ.questionText}</h2>
              <QuestionMedia
                imageUrl={currentQ.imageUrl}
                codeSnippet={currentQ.codeSnippet}
                codeLanguage={currentQ.codeLanguage}
              />
            </div>

            {(qType === "mcq" || qType === "true_false" || qType === "poll") && (
              <div className="w-full grid grid-cols-2 gap-4">
                {currentQ.options.map((optText, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSubmitAnswer(idx)}
                    className={`answer-tile tile-${idx} flex flex-col gap-2 p-4`}
                  >
                    <span className="text-2xl opacity-80">
                      {idx === 0 && "▲"}
                      {idx === 1 && "◆"}
                      {idx === 2 && "●"}
                      {idx === 3 && "■"}
                    </span>
                    <span className="text-sm font-semibold text-white drop-shadow-md break-words">
                      {optText}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {(qType === "short_text" || qType === "word_cloud") && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!textInput.trim()) return;
                  handleSubmitAnswer(textInput.trim());
                }}
                className="space-y-3"
              >
                <input
                  type="text"
                  maxLength={qType === "word_cloud" ? 24 : 120}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={qType === "word_cloud" ? "Type one word..." : "Type your answer..."}
                  className="w-full rounded-xl border border-[#334155] bg-[#1e293b] px-4 py-3 text-white placeholder-slate-400 focus:border-[#14b8a6] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!textInput.trim()}
                  className="w-full rounded-xl bg-[#14b8a6] py-3 font-bold text-slate-950 transition hover:bg-teal-400 disabled:opacity-50"
                >
                  Submit Answer
                </button>
              </form>
            )}
          </div>
        )}

        {quiz.status === "active" && hasAnswered && (
          <div className="text-center bg-[#1e293b] p-8 rounded-xl border border-[#334155] shadow-xl">
            <div className="text-5xl mb-4 animate-bounce">⏳</div>
            <h2 className="text-2xl font-bold">Answer Submitted</h2>
            <p className="text-[#94a3b8] mt-2">Waiting for the host to show results...</p>
            {lastEarned && lastEarned.totalPoints > 0 && (
              <div className="mt-4 inline-flex flex-col items-center gap-1 rounded-xl bg-teal-500/15 border border-teal-500/40 px-5 py-2">
                <span className="font-mono text-xl font-black text-teal-300">
                  +{lastEarned.totalPoints} pts
                </span>
                {lastEarned.nextStreak >= 2 && (
                  <span className="text-xs font-bold text-amber-300">
                    🔥 {lastEarned.nextStreak}x Streak (+{lastEarned.streakBonus} bonus)
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {quiz.status === "results" && (
          <div className="text-center bg-[#1e293b] p-8 rounded-xl border border-[#334155] shadow-xl max-w-sm w-full">
            <div className="text-4xl mb-3">📊</div>
            <h2 className="text-2xl font-bold text-[#14b8a6]">Results Are Live!</h2>
            <p className="text-[#94a3b8] mt-2">Look at the host screen to see the breakdown.</p>
          </div>
        )}

        {quiz.status === "leaderboard" && (
          <div className="w-full max-w-md bg-[#1e293b] border border-[#334155] rounded-xl p-6 shadow-xl">
            <h2 className="text-2xl font-black text-[#14b8a6] text-center mb-6">
              Live Leaderboard
            </h2>
            <div className="space-y-3">
              {leaderboard.map((p, rank) => {
                const isMe = p.id === playerId;
                return (
                  <div
                    key={p.id}
                    className={`flex justify-between items-center p-4 rounded-lg border ${
                      isMe
                        ? "bg-[#14b8a6]/20 border-[#14b8a6]"
                        : "bg-[#0f172a] border-[#334155]"
                    }`}
                  >
                    <span className="font-bold text-white flex items-center">
                      <span className="text-[#14b8a6] w-6 inline-block mr-2">#{rank + 1}</span>
                      {p.name}
                      {isMe && (
                        <span className="ml-2 text-[10px] font-black bg-[#14b8a6] text-slate-900 px-2 py-0.5 rounded-full">
                          YOU
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-[#2dd4bf] font-bold">{p.score} pts</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {quiz.status === "finished" && (
          <div className="text-center w-full max-w-md bg-[#1e293b] p-8 rounded-xl border border-[#334155] shadow-xl">
            <h2 className="text-3xl font-black text-[#14b8a6] mb-2">Game Over!</h2>
            <p className="text-[#94a3b8] mb-6">Thanks for playing, {playerName}.</p>
            <div className="bg-[#0f172a] p-4 rounded-lg border border-[#334155] text-left">
              <h3 className="text-sm text-[#94a3b8] uppercase font-bold tracking-wider mb-3">
                Final Standings
              </h3>
              {leaderboard.slice(0, 3).map((p, rank) => (
                <div
                  key={p.id}
                  className="flex justify-between text-sm py-2 border-b border-[#334155] last:border-0"
                >
                  <span>
                    {rank === 0 ? "🥇" : rank === 1 ? "🥈" : "🥉"} {p.name}
                  </span>
                  <span className="font-mono text-[#2dd4bf]">{p.score}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}