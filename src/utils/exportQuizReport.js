import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase";

function escapeCsv(value) {
  const str = String(value ?? "");
  // Prevent CSV formula injection and escape quotes/commas
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function exportQuizReport(quizId, quiz) {
  const [participantsSnap, responsesSnap] = await Promise.all([
    getDocs(collection(db, "quizzes", quizId, "participants")),
    getDocs(collection(db, "quizzes", quizId, "responses")),
  ]);

  const participants = participantsSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.score || 0) - (a.score || 0));

  const responses = responsesSnap.docs.map((d) => d.data());
  const questions = quiz.questions || [];

  // Count only gradable questions (exclude polls and word clouds)
  const scoredQuestionIndices = new Set(
    questions
      .map((q, idx) => ({ type: q.type || "mcq", idx }))
      .filter((q) => q.type === "mcq" || q.type === "true_false" || q.type === "short_text")
      .map((q) => q.idx)
  );
  const totalScoredQuestions = scoredQuestionIndices.size;

  // Map playerId -> number of correct answers
  const correctCounts = {};
  for (const r of responses) {
    if (!scoredQuestionIndices.has(r.questionIndex)) continue;
    const q = questions[r.questionIndex];
    if (!q) continue;

    const qType = q.type || "mcq";
    let isCorrect = false;
    if (qType === "mcq" || qType === "true_false") {
      isCorrect = q.correctOptionIndex === r.answer;
    } else if (qType === "short_text") {
      const expected = (q.correctAnswerText || "").trim().toLowerCase();
      isCorrect = String(r.answer || "").trim().toLowerCase() === expected;
    }

    if (isCorrect) {
      correctCounts[r.playerId] = (correctCounts[r.playerId] || 0) + 1;
    }
  }

  const headers = [
    "Rank",
    "Player Name",
    "Final Score",
    "Correct Answers",
    "Total Scored Questions",
    "Accuracy (%)",
    "Tab Switches",
  ];

  const rows = participants.map((p, idx) => {
    const correct = correctCounts[p.id] || 0;
    const accuracy =
      totalScoredQuestions > 0
        ? Math.round((correct / totalScoredQuestions) * 100)
        : 0;

    return [
      idx + 1,
      p.name || "Unnamed",
      p.score || 0,
      correct,
      totalScoredQuestions,
      `${accuracy}%`,
      p.tabSwitches || 0,
    ].map(escapeCsv);
  });

  const csvContent = [headers.map(escapeCsv).join(","), ...rows.map((r) => r.join(","))].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const safeTitle = (quiz.title || "quizarena").replace(/[^a-z0-9-_]+/gi, "_").toLowerCase();

  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeTitle}_report.csv`;
  link.click();
  URL.revokeObjectURL(url);
}