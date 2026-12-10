"use client";
import dynamic from "next/dynamic";
import { useState } from "react";

import { api } from "@/lib/api";

import { Icon } from "./Icon";
import "./monacoLoader";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

// Pyodide отдаётся со своего origin (public/pyodide), а не с CDN.
const PYODIDE_URL = "/pyodide/";

// Pyodide подгружается из CDN один раз и кэшируется на window.
async function getPyodide(): Promise<any> {
  const w = window as any;
  if (w.__pyodide) return w.__pyodide;
  if (!w.loadPyodide) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `${PYODIDE_URL}pyodide.js`;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Не удалось загрузить Pyodide"));
      document.head.appendChild(script);
    });
  }
  w.__pyodide = await w.loadPyodide({ indexURL: PYODIDE_URL });
  return w.__pyodide;
}

export default function CodeRunner({
  initialCode = "",
  language = "python",
}: {
  initialCode?: string;
  language?: "python" | "cpp";
}) {
  const [code, setCode] = useState(initialCode);
  const [stdin, setStdin] = useState("");
  const [output, setOutput] = useState("");
  const [isError, setIsError] = useState(false);
  const [running, setRunning] = useState(false);

  async function run() {
    setRunning(true);
    setOutput("");
    setIsError(false);
    try {
      if (language === "python") {
        const py = await getPyodide();
        const lines = stdin.split("\n");
        if (lines.length && lines[lines.length - 1] === "") lines.pop();
        py.setStdin({ stdin: () => (lines.length ? lines.shift() : undefined) });
        py.setStdout({ batched: (s: string) => setOutput((o) => o + s + "\n") });
        py.setStderr({ batched: (s: string) => setOutput((o) => o + s + "\n") });
        await py.runPythonAsync(code);
      } else {
        // C++ компилируется и запускается в серверном sandbox
        const r = await api.post<{
          status: string; stdout: string; stderr: string; compile_output: string; time_ms: number | null;
        }>("/run", { language: "cpp", source_code: code, stdin });
        if (r.status === "compile_error") {
          setIsError(true);
          setOutput("Ошибка компиляции:\n" + r.compile_output);
        } else {
          let text = r.stdout + (r.stderr ? (r.stdout ? "\n" : "") + r.stderr : "");
          if (r.status === "tle") { text += "\nПревышено время выполнения (3 с)."; setIsError(true); }
          else if (r.status === "mle") { text += "\nПревышен лимит памяти."; setIsError(true); }
          else if (r.status === "runtime_error") { text += "\nПрограмма завершилась с ошибкой."; setIsError(true); }
          setOutput(text || (r.status === "ok" ? "(программа ничего не вывела)" : ""));
        }
      }
    } catch (e: any) {
      setIsError(true);
      setOutput((o) => o + String(e?.message || e));
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border">
      <MonacoEditor
        height="220px"
        language={language}
        value={code}
        onChange={(v) => setCode(v || "")}
        theme="vs-dark"
        options={{ minimap: { enabled: false }, fontSize: 14 }}
      />
      <div className="flex items-center gap-3 bg-slate-800 px-3 py-2">
        <button
          onClick={run}
          disabled={running}
          className="btn btn-success btn-sm"
        >
          {running ? "Выполняется…" : <><Icon name="play" className="h-3.5 w-3.5" /> Запустить</>}
        </button>
        <span className="text-xs text-slate-400">{language === "python" ? "Python (в браузере)" : "C++ (сервер, g++)"}</span>
      </div>
      <div className="bg-slate-900 px-3 py-2">
        <label className="mb-1 block text-xs text-slate-400">Ввод программы (stdin) — для cin / input()</label>
        <textarea
          value={stdin}
          onChange={(e) => setStdin(e.target.value)}
          rows={2}
          placeholder="например: 2 3"
          className="w-full resize-y rounded-md border border-slate-700 bg-black px-2 py-1 font-mono text-sm text-slate-100 outline-none focus:border-slate-500"
        />
      </div>
      {output && (
        <pre className={`max-h-48 overflow-auto whitespace-pre-wrap bg-black px-3 py-2 text-sm ${isError ? "text-rose-300" : "text-slate-100"}`}>
          {output}
        </pre>
      )}
    </div>
  );
}
