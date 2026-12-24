import { useState } from "react";

const SAMPLE_JSON = [
  {
    type: "mcq",
    questionText: "Which HTTP status code means 'Unauthorized'?",
    options: ["400", "401", "403", "404"],
    correctOptionIndex: 1,
    timeLimit: 15,
  },
  {
    type: "true_false",
    questionText: "HTTPS encrypts data in transit using TLS.",
    options: ["True", "False"],
    correctOptionIndex: 0,
    timeLimit: 10,
  },
  {
    type: "word_cloud",
    questionText: "One word to describe today's session:",
    timeLimit: 20,
  },
];

// Parses a CSV line while respecting quoted fields containing commas
function parseCsvLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeQuestion(raw) {
  const type = raw.type || "mcq";
  return {
    type,
    questionText: raw.questionText || raw.question || "",
    options:
      type === "true_false"
        ? ["True", "False"]
        : type === "short_text" || type === "word_cloud"
        ? []
        : Array.isArray(raw.options) && raw.options.length
        ? raw.options
        : ["", "", "", ""],
    correctOptionIndex:
      type === "poll" || type === "short_text" || type === "word_cloud"
        ? null
        : Number(raw.correctOptionIndex ?? 0),
    correctAnswerText: raw.correctAnswerText || "",
    imageUrl: raw.imageUrl || "",
    codeSnippet: raw.codeSnippet || "",
    codeLanguage: raw.codeLanguage || "javascript",
    timeLimit: Number(raw.timeLimit || 15),
  };
}

export default function BulkImporter({ onImport }) {
  const [statusMsg, setStatusMsg] = useState("");

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = String(event.target.result || "").trim();
        let parsed = [];

        if (file.name.endsWith(".json")) {
          const json = JSON.parse(text);
          if (!Array.isArray(json)) throw new Error("JSON must be an array of questions.");
          parsed = json.map(normalizeQuestion);
        } else if (file.name.endsWith(".csv")) {
          // Expected CSV header: type,questionText,optA,optB,optC,optD,correctOptionIndex,timeLimit
          const lines = text.split(/\r?\n/).filter(Boolean);
          if (lines.length < 2) throw new Error("CSV needs a header row and at least 1 question.");
          parsed = lines.slice(1).map((line) => {
            const [type, questionText, a, b, c, d, correctIdx, timeLimit] = parseCsvLine(line);
            return normalizeQuestion({
              type: type || "mcq",
              questionText,
              options: [a, b, c, d].filter(Boolean),
              correctOptionIndex: Number(correctIdx || 0),
              timeLimit: Number(timeLimit || 15),
            });
          });
        } else {
          throw new Error("Please upload a .json or .csv file.");
        }

        const valid = parsed.filter((q) => q.questionText.trim().length > 0);
        if (!valid.length) throw new Error("No valid questions found in file.");

        onImport(valid);
        setStatusMsg(`Imported ${valid.length} question${valid.length > 1 ? "s" : ""} successfully.`);
      } catch (err) {
        setStatusMsg(`Import failed: ${err.message}`);
      }
    };

    reader.readAsText(file);
    e.target.value = "";
  };

  const handleDownloadSample = () => {
    const blob = new Blob([JSON.stringify(SAMPLE_JSON, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "quizarena-sample.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-xl border border-dashed border-[#334155] bg-[#1e293b]/70 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h3 className="text-sm font-bold text-white">Bulk Import Questions</h3>
        <p className="text-xs text-[#94a3b8]">
          Upload a <span className="font-mono text-teal-400">.json</span> or{" "}
          <span className="font-mono text-teal-400">.csv</span> file to auto-fill questions.
        </p>
        {statusMsg && <p className="text-xs mt-1 text-teal-400">{statusMsg}</p>}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleDownloadSample}
          className="px-3 py-2 text-xs font-semibold rounded-lg border border-[#334155] bg-[#0f172a] text-slate-300 hover:border-teal-500 transition-colors"
        >
          Sample JSON
        </button>
        <label className="cursor-pointer px-3 py-2 text-xs font-bold rounded-lg bg-[#14b8a6] text-slate-950 hover:bg-teal-400 transition-colors">
          Upload File
          <input
            type="file"
            accept=".json,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>
    </div>
  );
}