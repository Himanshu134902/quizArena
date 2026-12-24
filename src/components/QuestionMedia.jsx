import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";

export default function QuestionMedia({ imageUrl, codeSnippet, codeLanguage = "javascript" }) {
  if (!imageUrl && !codeSnippet) return null;

  return (
    <div className="my-4 space-y-3 text-left">
      {imageUrl && (
        <div className="overflow-hidden rounded-xl border border-slate-700 bg-slate-900/60">
          <img
            src={imageUrl}
            alt="Question visual"
            className="mx-auto max-h-64 w-auto object-contain p-2"
          />
        </div>
      )}

      {codeSnippet && (
        <div className="overflow-hidden rounded-xl border border-slate-700 text-sm">
          <div className="flex items-center justify-between bg-slate-800 px-3 py-1.5 text-xs text-slate-400">
            <span className="uppercase tracking-wider">{codeLanguage}</span>
          </div>
          <SyntaxHighlighter
            language={codeLanguage}
            style={vscDarkPlus}
            customStyle={{ margin: 0, background: "#0b1120", padding: "1rem" }}
          >
            {codeSnippet}
          </SyntaxHighlighter>
        </div>
      )}
    </div>
  );
}