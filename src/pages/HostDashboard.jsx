import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { auth, googleProvider, db } from "../firebase";
import Navbar from "../components/Navbar";
import Card from "../components/Card";
import Button from "../components/Button";

export default function HostDashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [quizzes, setQuizzes] = useState([]);
  const [loadingQuizzes, setLoadingQuizzes] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) {
      setQuizzes([]);
      return;
    }

    const fetchMyQuizzes = async () => {
      setLoadingQuizzes(true);
      try {
        const q = query(collection(db, "quizzes"), where("hostId", "==", user.uid));
        const snap = await getDocs(q);
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setQuizzes(list);
      } catch (err) {
        console.error("Failed to fetch host quizzes:", err);
      } finally {
        setLoadingQuizzes(false);
      }
    };

    fetchMyQuizzes();
  }, [user]);

  const handleGoogleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error("Google sign-in failed:", err);
    }
  };

  const handleRelaunch = async (quiz) => {
    const newPin = Math.floor(100000 + Math.random() * 900000).toString();
    const docRef = await addDoc(collection(db, "quizzes"), {
      title: quiz.title,
      roomCode: newPin,
      status: "lobby",
      isLocked: false,
      currentQuestionIndex: 0,
      questions: quiz.questions || [],
      hostId: user.uid,
      createdAt: new Date(),
    });
    navigate(`/host/${docRef.id}`);
  };

  const handleDelete = async (quizId) => {
    await deleteDoc(doc(db, "quizzes", quizId));
    setQuizzes((prev) => prev.filter((q) => q.id !== quizId));
  };

  if (authLoading) {
    return <div className="p-10 text-center text-[#94a3b8]">Checking session...</div>;
  }

  return (
    <>
      <Navbar />
      <div className="max-w-4xl mx-auto p-6 min-h-[calc(100vh-4rem)]">
        {!user ? (
          <Card className="max-w-md mx-auto mt-16 text-center space-y-5">
            <h1 className="text-2xl font-bold text-white">Host Dashboard</h1>
            <p className="text-sm text-[#94a3b8]">
              Sign in with Google to save your quizzes, reuse them across events, and manage live sessions.
            </p>
            <Button onClick={handleGoogleSignIn} className="w-full">
              Continue with Google
            </Button>
          </Card>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#1e293b] border border-[#334155] rounded-xl p-5">
              <div className="flex items-center gap-3">
                {user.photoURL && (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    className="w-10 h-10 rounded-full border border-teal-500"
                  />
                )}
                <div>
                  <h1 className="text-xl font-bold text-white">{user.displayName}</h1>
                  <p className="text-xs text-[#94a3b8]">{user.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  to="/create"
                  className="px-4 py-2 rounded-lg bg-[#14b8a6] text-slate-950 font-bold text-sm hover:bg-teal-400 transition-colors"
                >
                  + New Quiz
                </Link>
                <button
                  onClick={() => signOut(auth)}
                  className="px-4 py-2 rounded-lg border border-[#334155] bg-[#0f172a] text-slate-300 text-sm hover:border-rose-500 hover:text-rose-400 transition-colors"
                >
                  Sign Out
                </button>
              </div>
            </div>

            {loadingQuizzes ? (
              <p className="text-center text-[#94a3b8] py-10">Loading your quizzes...</p>
            ) : quizzes.length === 0 ? (
              <Card className="text-center py-12 space-y-3">
                <p className="text-slate-300 font-semibold">No saved quizzes yet.</p>
                <p className="text-sm text-[#94a3b8]">
                  Create a quiz while signed in and it will show up here for one-click relaunch.
                </p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {quizzes.map((q) => (
                  <Card key={q.id} className="flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-lg font-bold text-white truncate">{q.title}</h2>
                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#0f172a] border border-[#334155] text-teal-400">
                          {q.questions?.length || 0} Qs
                        </span>
                      </div>
                      <p className="text-xs text-[#94a3b8] mt-1">
                        Last PIN: <span className="font-mono text-slate-300">{q.roomCode}</span> • Status: {q.status}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleRelaunch(q)}
                        className="flex-1 py-2 rounded-lg bg-[#14b8a6] text-slate-950 font-bold text-sm hover:bg-teal-400 transition-colors"
                      >
                        Relaunch Live
                      </button>
                      <button
                        onClick={() => handleDelete(q.id)}
                        className="px-3 py-2 rounded-lg border border-[#334155] bg-[#0f172a] text-rose-400 text-sm hover:bg-rose-500/10 transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}