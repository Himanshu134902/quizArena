import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  doc,
  onSnapshot,
  collection,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  where,
} from "firebase/firestore";
import { QRCodeSVG } from "qrcode.react";
import { db } from "../firebase";
import Navbar from "../components/Navbar";
import Button from "../components/Button";
import Card from "../components/Card";
import QuestionCard from "../components/QuestionCard";
import QuestionMedia from "../components/QuestionMedia";
import LiveBarChart from "../components/LiveBarChart";
import LiveWordCloud from "../components/LiveWordCloud";
import Podium from "../components/Podium";
import { exportQuizReport } from "../utils/exportQuizReport";

export default function HostRoom() {
  const { quizId } = useParams();
  const [quiz, setQuiz] = useState(null);
  const [topParticipants, setTopParticipants] = useState([]);
  const [recentJoins, setRecentJoins] = useState([]);
  const [responses, setResponses] = useState([]);
  const [exporting, setExporting] = useState(false);

  const handleDownloadReport = async () => {
    setExporting(true);
    try {
      await exportQuizReport(quizId, quiz);
    } catch (err) {
      console.error("Failed to export report:", err);
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    if (!quizId) return;

    const unsubQuiz = onSnapshot(doc(db, "quizzes", quizId), (docSnap) => {
      if (docSnap.exists()) setQuiz({ id: docSnap.id, ...docSnap.data() });
    });

    const leaderboardQuery = query(
      collection(db, "quizzes", quizId, "participants"),
      orderBy("score", "desc"),
      limit(15)
    );
    const unsubLeaderboard = onSnapshot(leaderboardQuery, (snap) => {
      setTopParticipants(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const lobbyQuery = query(
      collection(db, "quizzes", quizId, "participants"),
      orderBy("joinedAt", "desc"),
      limit(40)
    );
    const unsubLobby = onSnapshot(lobbyQuery, (snap) => {
      setRecentJoins(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    return () => {
      unsubQuiz();
      unsubLeaderboard();
      unsubLobby();
    };
  }, [quizId]);

  // Listen only to responses for the current question during active/results
  useEffect(() => {
    if (!quizId || !quiz || (quiz.status !== "active" && quiz.status !== "results")) {
      setResponses([]);
      return;
    }

    const respQuery = query(
      collection(db, "quizzes", quizId, "responses"),
      where("questionIndex", "==", quiz.currentQuestionIndex)
    );
    const unsubResp = onSnapshot(respQuery, (snap) => {
      setResponses(snap.docs.map((d) => d.data()));
    });

    return () => unsubResp();
  }, [quizId, quiz?.status, quiz?.currentQuestionIndex]);

  if (!quiz) return <div className="p-10 text-center text-slate-300">Loading Session...</div>;

  const currentQ = quiz.questions[quiz.currentQuestionIndex];
  const qType = currentQ?.type || "mcq";

  const updateQuizStatus = async (status, incrementIndex = false) => {
    const updates = { status };
    if (incrementIndex) updates.currentQuestionIndex = quiz.currentQuestionIndex + 1;
    if (status === "active") updates.questionStartedAt = Date.now();
    await updateDoc(doc(db, "quizzes", quizId), updates);
  };

  const handleToggleLock = async () => {
    await updateDoc(doc(db, "quizzes", quizId), {
      isLocked: !quiz.isLocked,
    });
  };

  const handleKickPlayer = async (participantId) => {
    await deleteDoc(doc(db, "quizzes", quizId, "participants", participantId));
  };

  const joinUrl = `${window.location.origin}/?pin=${quiz.roomCode}`;

  const optionCounts = (currentQ?.options || []).map(
    (_, idx) => responses.filter((r) => r.answer === idx).length
  );

  return (
    <>
      <Navbar />
      <div className="flex flex-col min-h-[calc(100vh-4rem)] p-6">
        {/* Top Info Bar */}
        <div className="flex justify-between items-center bg-[#1e293b] p-4 rounded-xl border border-[#334155] mb-8 shadow-md">
          <div>
            <h1 className="text-xl font-bold text-white">{quiz.title}</h1>
            <p className="text-sm text-teal-400">
              {quiz.status === "active" || quiz.status === "results"
                ? `${responses.length} responses received`
                : "Live Session Active"}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm font-semibold text-[#94a3b8] uppercase tracking-wider">Join Code</span>
            <div className="bg-[#0f172a] border border-teal-500 px-6 py-2 rounded-lg text-4xl font-mono font-black text-teal-400 shadow-[0_0_15px_rgba(20,184,166,0.2)]">
              {quiz.roomCode}
            </div>
          </div>
        </div>

        {/* Main Display Area */}
        <div className="flex-1 flex flex-col items-center justify-center">
          {quiz.status === "lobby" && (
            <div className="w-full max-w-4xl space-y-8">
              {/* QR Code + Room Lock Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-6 bg-[#1e293b] border border-[#334155] rounded-2xl p-6 shadow-lg">
                <div className="bg-white p-3 rounded-xl shadow-md">
                  <QRCodeSVG value={joinUrl} size={136} bgColor="#ffffff" fgColor="#0f172a" />
                </div>
                <div className="text-center sm:text-left space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-teal-400">
                    Scan to Join Instantly
                  </span>
                  <h2 className="text-2xl font-bold text-white">Waiting for players...</h2>
                  <p className="text-xs font-mono text-slate-400 break-all">{joinUrl}</p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleToggleLock}
                      className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-colors ${
                        quiz.isLocked
                          ? "bg-rose-500/20 border-rose-500/40 text-rose-300 hover:bg-rose-500/30"
                          : "bg-[#0f172a] border-[#334155] text-slate-300 hover:border-teal-500"
                      }`}
                    >
                      {quiz.isLocked ? "🔒 Room Locked (Click to Unlock)" : "🔓 Lock Room"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Player Chips with Kick Button */}
              <div className="text-center">
                <p className="text-[#94a3b8] text-sm mb-4">
                  Click <span className="text-rose-400 font-bold">×</span> on any player to remove them from the lobby
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  {recentJoins.length === 0 && <span className="text-[#94a3b8]">No one is here yet.</span>}
                  {recentJoins.map((p) => (
                    <span
                      key={p.id}
                      className="lobby-chip animate-fade-in inline-flex items-center gap-2 pr-2"
                    >
                      <span>{p.name}</span>
                      <button
                        type="button"
                        onClick={() => handleKickPlayer(p.id)}
                        title={`Kick ${p.name}`}
                        className="w-5 h-5 rounded-full flex items-center justify-center text-xs text-slate-400 hover:bg-rose-500/20 hover:text-rose-400 transition-colors"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  {recentJoins.length >= 40 && (
                    <span className="lobby-chip border-dashed border-slate-500 text-slate-400">
                      ...and more!
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {quiz.status === "active" && (
            <div className="w-full max-w-4xl space-y-4">
              <QuestionCard
                questionNumber={quiz.currentQuestionIndex + 1}
                questionText={currentQ.questionText}
                options={currentQ.options || []}
              />
              <QuestionMedia
                imageUrl={currentQ.imageUrl}
                codeSnippet={currentQ.codeSnippet}
                codeLanguage={currentQ.codeLanguage}
              />
            </div>
          )}

          {quiz.status === "results" && (
            <div className="w-full max-w-3xl space-y-4">
              <h2 className="text-2xl font-bold text-white text-center">{currentQ.questionText}</h2>

              {(qType === "mcq" || qType === "true_false" || qType === "poll") && (
                <LiveBarChart
                  options={currentQ.options}
                  counts={optionCounts}
                  correctIndex={currentQ.correctOptionIndex}
                  showCorrect={qType !== "poll"}
                />
              )}

              {qType === "word_cloud" && (
                <LiveWordCloud words={responses.map((r) => String(r.answer || ""))} />
              )}

              {qType === "short_text" && (
                <Card className="space-y-4">
                  <div className="text-center">
                    <span className="text-xs uppercase tracking-wider text-slate-400">Correct Answer</span>
                    <p className="text-2xl font-bold text-emerald-400 mt-1">{currentQ.correctAnswerText}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 justify-center pt-2">
                    {responses.slice(0, 20).map((r, i) => (
                      <span
                        key={i}
                        className="px-3 py-1 rounded-full bg-[#0f172a] border border-[#334155] text-sm text-slate-200"
                      >
                        {r.answer}
                      </span>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}

          {quiz.status === "leaderboard" && (
            <Card className="w-full max-w-xl text-center">
              <h2 className="text-3xl font-black text-teal-400 mb-6">Top 15 Standings</h2>
              <div className="space-y-3">
                {topParticipants.map((p, rank) => (
                  <div
                    key={p.id}
                    className="flex justify-between items-center bg-[#0f172a] p-4 rounded-lg border border-[#334155]"
                  >
                    <span className="font-bold text-lg text-white">
                      <span className="text-teal-500 w-6 inline-block mr-2">#{rank + 1}</span> {p.name}
                    </span>
                    {p.streak >= 2 && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        🔥 {p.streak}x
                      </span>
                    )}
                    {p.tabSwitches > 0 && (
                      <span
                        title="Player switched tabs during active questions"
                        className="text-xs px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40"
                      >
                        ⚠️ {p.tabSwitches} tab {p.tabSwitches === 1 ? "switch" : "switches"}
                      </span>
                    )}
                    <span className="font-mono text-teal-400 font-bold">{p.score} pts</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {quiz.status === "finished" && (
            <div className="w-full flex flex-col items-center gap-8">
              <Podium topThree={topParticipants.slice(0, 3)} />
              <Button onClick={handleDownloadReport} disabled={exporting}>
                {exporting ? "Generating CSV..." : "Download Report (.csv)"}
              </Button>
            </div>
          )}
        </div>

        {/* Host Controls */}
        <div className="mt-8 flex justify-end pt-4 border-t border-[#334155]">
          {quiz.status === "lobby" && (
            <Button onClick={() => updateQuizStatus("active")}>
              Start Quiz
            </Button>
          )}
          {quiz.status === "active" && (
            <Button variant="secondary" onClick={() => updateQuizStatus("results")}>
              Show Live Results
            </Button>
          )}
          {quiz.status === "results" && (
            <Button variant="secondary" onClick={() => updateQuizStatus("leaderboard")}>
              Show Leaderboard
            </Button>
          )}
          {quiz.status === "leaderboard" && (
            <Button
              onClick={() => {
                if (quiz.currentQuestionIndex + 1 < quiz.questions.length) {
                  updateQuizStatus("active", true);
                } else {
                  updateQuizStatus("finished");
                }
              }}
            >
              {quiz.currentQuestionIndex + 1 < quiz.questions.length ? "Next Question" : "Finish Quiz"}
            </Button>
          )}
        </div>
      </div>
    </>
  );
}