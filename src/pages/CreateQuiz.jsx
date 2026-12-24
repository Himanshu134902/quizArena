import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, addDoc } from "firebase/firestore";
import { onAuthStateChanged, signInWithPopup } from "firebase/auth";
import { db, auth, googleProvider } from "../firebase";
import Navbar from "../components/Navbar";
import Card from "../components/Card";
import Button from "../components/Button";
import BulkImporter from "../components/BulkImporter";

const createEmptyQuestion = () => ({
  type: "mcq",
  questionText: "",
  options: ["", "", "", ""],
  correctOptionIndex: 0,
  correctAnswerText: "",
  imageUrl: "",
  codeSnippet: "",
  codeLanguage: "javascript",
  timeLimit: 15,
});

export default function CreateQuiz() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState([createEmptyQuestion()]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u && !u.isAnonymous ? u : null);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  const updateQuestion = (qIdx, patch) => {
    setQuestions((prev) =>
      prev.map((q, idx) => (idx === qIdx ? { ...q, ...patch } : q))
    );
  };

  const handleTypeChange = (qIdx, newType) => {
    if (newType === "true_false") {
      updateQuestion(qIdx, { type: newType, options: ["True", "False"], correctOptionIndex: 0 });
    } else if (newType === "mcq") {
      updateQuestion(qIdx, { type: newType, options: ["", "", "", ""], correctOptionIndex: 0 });
    } else if (newType === "poll") {
      updateQuestion(qIdx, { type: newType, options: ["", "", "", ""], correctOptionIndex: null });
    } else {
      updateQuestion(qIdx, { type: newType, options: [], correctOptionIndex: null });
    }
  };

  const handleOptionChange = (qIdx, optIdx, value) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx) return q;
        const nextOptions = q.options.map((o, i) => (i === optIdx ? value : o));
        return { ...q, options: nextOptions };
      })
    );
  };

  const handleSaveQuiz = async (e) => {
    e.preventDefault();
    setLoading(true);
    const pin = Math.floor(100000 + Math.random() * 900000).toString();

    try {
      const docRef = await addDoc(collection(db, "quizzes"), {
        title,
        roomCode: pin,
        status: "lobby",
        isLocked: false,
        currentQuestionIndex: 0,
        questions,
        hostId: user.uid,
        createdAt: new Date(),
      });
      navigate(`/host/${docRef.id}`);
    } catch (err) {
      console.error("Error creating quiz:", err);
      setLoading(false);
    }
  };

  if (authLoading) {
    return <div className="p-10 text-center text-slate-300">Checking session...</div>;
  }

  if (!user) {
    return (
      <>
        <Navbar />
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-4rem)] p-6">
          <div className="w-full max-w-md bg-[#1e293b] border border-[#334155] rounded-2xl p-8 text-center space-y-5 shadow-xl">
            <h2 className="text-2xl font-bold text-white">Sign in to Host a Quiz</h2>
            <p className="text-sm text-slate-400">
              Sign in with Google so your quizzes are saved to your dashboard and protected from unauthorized edits.
            </p>
            <button
              type="button"
              onClick={() => signInWithPopup(auth, googleProvider)}
              className="w-full py-3 rounded-xl bg-[#14b8a6] hover:bg-teal-400 text-slate-950 font-bold transition-colors"
            >
              Continue with Google
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="max-w-3xl mx-auto p-6 min-h-[calc(100vh-4rem)]">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-white">Create New Quiz</h1>
          <p className="text-[#94a3b8] text-sm mt-1">
            Mix MCQs, live polls, word clouds, and code snippets in one session.
          </p>
        </div>

        <form onSubmit={handleSaveQuiz} className="flex flex-col gap-6">
          <Card>
            <label className="block text-sm font-semibold mb-2 text-[#94a3b8]">Quiz Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full p-3 rounded-md bg-[#0f172a] border border-[#334155] text-white focus:outline-none focus:border-[#14b8a6]"
              placeholder="e.g. Frontend & Cybersecurity Trivia"
            />
          </Card>

          <BulkImporter
            onImport={(imported) =>
              setQuestions((prev) =>
                prev.length === 1 && !prev[0].questionText.trim()
                  ? imported
                  : [...prev, ...imported]
              )
            }
          />

          {questions.map((q, qIdx) => (
            <Card key={qIdx} className="border-[#334155] space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <h3 className="font-bold text-[#14b8a6]">Question {qIdx + 1}</h3>
                <div className="flex items-center gap-2">
                  <select
                    value={q.type}
                    onChange={(e) => handleTypeChange(qIdx, e.target.value)}
                    className="p-2 rounded-md bg-[#0f172a] border border-[#334155] text-sm text-white focus:outline-none focus:border-[#14b8a6]"
                  >
                    <option value="mcq">Multiple Choice</option>
                    <option value="true_false">True / False</option>
                    <option value="poll">Live Poll (No Score)</option>
                    <option value="short_text">Short Text Answer</option>
                    <option value="word_cloud">Live Word Cloud</option>
                  </select>

                  <select
                    value={q.timeLimit}
                    onChange={(e) => updateQuestion(qIdx, { timeLimit: Number(e.target.value) })}
                    className="p-2 rounded-md bg-[#0f172a] border border-[#334155] text-sm text-white focus:outline-none focus:border-[#14b8a6]"
                  >
                    <option value={10}>10s</option>
                    <option value={15}>15s</option>
                    <option value={20}>20s</option>
                    <option value={30}>30s</option>
                    <option value={60}>60s</option>
                  </select>
                </div>
              </div>

              <input
                type="text"
                required
                value={q.questionText}
                onChange={(e) => updateQuestion(qIdx, { questionText: e.target.value })}
                placeholder="Type your question here..."
                className="w-full p-3 rounded-md bg-[#0f172a] border border-[#334155] text-white focus:outline-none focus:border-[#14b8a6]"
              />

              {/* Optional Media Inputs */}
              <details className="rounded-md border border-[#334155] bg-[#0f172a]/60 p-3">
                <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-[#94a3b8]">
                  + Attach Image URL or Code Snippet (Optional)
                </summary>
                <div className="mt-3 space-y-3">
                  <input
                    type="url"
                    value={q.imageUrl}
                    onChange={(e) => updateQuestion(qIdx, { imageUrl: e.target.value })}
                    placeholder="https://example.com/diagram.png"
                    className="w-full p-2.5 rounded-md bg-[#0f172a] border border-[#334155] text-sm text-white focus:outline-none focus:border-[#14b8a6]"
                  />
                  <div className="flex gap-2">
                    <select
                      value={q.codeLanguage}
                      onChange={(e) => updateQuestion(qIdx, { codeLanguage: e.target.value })}
                      className="p-2 rounded-md bg-[#0f172a] border border-[#334155] text-xs text-white"
                    >
                      <option value="javascript">JavaScript</option>
                      <option value="cpp">C++</option>
                      <option value="python">Python</option>
                      <option value="java">Java</option>
                      <option value="sql">SQL</option>
                    </select>
                    <span className="text-xs text-[#94a3b8] self-center">Syntax highlight language</span>
                  </div>
                  <textarea
                    rows={3}
                    value={q.codeSnippet}
                    onChange={(e) => updateQuestion(qIdx, { codeSnippet: e.target.value })}
                    placeholder="Paste code snippet here..."
                    className="w-full p-2.5 rounded-md bg-[#0f172a] border border-[#334155] font-mono text-xs text-teal-300 focus:outline-none focus:border-[#14b8a6]"
                  />
                </div>
              </details>

              {/* Options for MCQ, True/False, and Poll */}
              {(q.type === "mcq" || q.type === "true_false" || q.type === "poll") && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {q.options.map((opt, optIdx) => (
                    <div key={optIdx} className="flex items-center gap-3 p-3 rounded-md bg-[#0f172a] border border-[#334155]">
                      {q.type !== "poll" && (
                        <input
                          type="radio"
                          name={`correct_${qIdx}`}
                          checked={q.correctOptionIndex === optIdx}
                          onChange={() => updateQuestion(qIdx, { correctOptionIndex: optIdx })}
                          className="w-4 h-4 accent-[#14b8a6]"
                        />
                      )}
                      <input
                        type="text"
                        required
                        readOnly={q.type === "true_false"}
                        value={opt}
                        onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                        placeholder={`Option ${["A", "B", "C", "D"][optIdx]}`}
                        className="w-full bg-transparent border-none text-white focus:outline-none text-sm"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Short Text Correct Answer */}
              {q.type === "short_text" && (
                <input
                  type="text"
                  required
                  value={q.correctAnswerText}
                  onChange={(e) => updateQuestion(qIdx, { correctAnswerText: e.target.value })}
                  placeholder="Exact expected answer (case-insensitive, e.g. stack)"
                  className="w-full p-3 rounded-md bg-[#0f172a] border border-[#334155] text-sm text-white focus:outline-none focus:border-[#14b8a6]"
                />
              )}

              {q.type === "word_cloud" && (
                <p className="text-xs text-[#94a3b8]">
                  Participants will submit a single word; responses appear live as a weighted word cloud.
                </p>
              )}
            </Card>
          ))}

          <div className="flex gap-4 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setQuestions((prev) => [...prev, createEmptyQuestion()])}
              className="flex-1"
            >
              + Add Question
            </Button>
            <Button type="submit" variant="primary" disabled={loading} className="flex-1">
              {loading ? "Generating PIN..." : "Create & Launch Lobby"}
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}