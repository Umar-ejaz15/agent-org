"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Download, Play } from "lucide-react";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { FormattedMarkdown } from "@/components/markdown/formatted-markdown";
import { useCompanyRoute } from "@/features/workspace/use-company-route";
import { cx, money } from "@/lib/utils";
import type { EvalResult, EvalRun, EvalSide, EvalTask } from "@/server/evaluation/evaluation";

const SIDES = [
  { key: "agentorg" as const, label: "Nizaam.ai" },
  { key: "baseline" as const, label: "One plain model" },
];

export function EvaluationScreen() {
  const { company } = useCompanyRoute();
  const [tasks, setTasks] = useState<EvalTask[]>([]);
  const [runs, setRuns] = useState<EvalRun[]>([]);
  const [progress, setProgress] = useState<{ message: string; done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!company) return;
    let alive = true;
    fetch(`/api/evaluation?companyId=${company.id}`)
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        setTasks(d.tasks ?? []);
        setRuns(d.runs ?? []);
      })
      .catch(() => alive && setError("Could not load past evaluations."));
    return () => {
      alive = false;
    };
  }, [company?.id]);

  if (!company) return null;
  const run = runs[0] ?? null;

  async function start() {
    setError(null);
    setProgress({ message: "Starting", done: 0, total: tasks.length });
    try {
      const res = await fetch("/api/evaluation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: company!.id }),
      });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => ({}))).error || "The evaluation could not start.");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const e = JSON.parse(line);
          if (e.type === "progress") setProgress(e);
          if (e.type === "done") setRuns((r) => [e.run, ...r]);
          if (e.type === "error") setError(e.message);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "The evaluation stopped.");
    } finally {
      setProgress(null);
    }
  }

  async function rate(taskId: string, side: "agentorg" | "baseline", rating: number) {
    if (!run) return;
    const current = run.results.find((r) => r.taskId === taskId)?.[side].humanRating;
    const res = await fetch("/api/evaluation/rate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ runId: run.id, taskId, side, rating: current === rating ? null : rating }),
    });
    const d = await res.json();
    if (d.run) setRuns((rs) => [d.run, ...rs.slice(1)]);
  }

  function exportCsv() {
    if (!run) return;
    const head = ["Request", "System", "Passed", "Success", "Grounding", "Completeness", "Professional", "Unsupported claims", "Seconds", "Cost USD", "Human rating"];
    const rows = run.results.flatMap((r) =>
      SIDES.map(({ key, label }) => {
        const s = r[key];
        return [r.request, label, s.passed ? "yes" : "no", s.scores.success, s.scores.grounding, s.scores.completeness, s.scores.professional, s.unsupportedClaims, (s.durationMs / 1000).toFixed(1), s.costUsd.toFixed(5), s.humanRating ?? ""];
      })
    );
    const csv = [head, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `nizaam-evaluation-${run.createdAt.slice(0, 10)}.csv`;
    a.click();
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Evaluation"
        sub={`Each task runs through Nizaam.ai and through one plain call to the same model with the same company facts. A stronger model judges both blind, in random order.`}
      >
        <div className="flex items-center gap-2">
          {run && (
            <button className="btn btn-secondary" onClick={exportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </button>
          )}
          <button className="btn btn-marigold" onClick={() => void start()} disabled={!!progress || !tasks.length}>
            <Play className="h-4 w-4" />
            {progress ? "Running" : `Run ${tasks.length} tasks`}
          </button>
        </div>
      </PageHeader>

      {error && <Notice tone="err">{error}</Notice>}
      {progress && (
        <div className="card p-5">
          <p className="text-[14px] font-medium">{progress.message}</p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunk">
            <div className="h-full bg-orange transition-all" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} />
          </div>
          <p className="t-meta mt-2">
            {progress.done} of {progress.total} tasks finished. Nizaam.ai takes longer because it plans, works and checks.
          </p>
        </div>
      )}

      {run ? (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            {SIDES.map(({ key, label }) => {
              const s = run.summary[key];
              return (
                <section key={key} className={cx("rounded-[18px] p-6", key === "agentorg" ? "bg-ink text-white" : "border border-line bg-card")}>
                  <h2 className="text-[15px] font-semibold">{label}</h2>
                  <dl className="mt-5 grid grid-cols-2 gap-y-5 sm:grid-cols-3">
                    {[
                      ["Success rate", `${s.successRate.toFixed(0)}%`],
                      ["Judge score", `${s.avgScore.toFixed(1)} / 10`],
                      ["Made up facts per task", s.avgUnsupportedClaims.toFixed(1)],
                      ["Time per task", `${s.avgSeconds.toFixed(1)} s`],
                      ["Cost per task", money(s.avgCostUsd)],
                      ["Your rating", s.avgHumanRating === null ? "Not rated" : `${s.avgHumanRating.toFixed(1)} / 5`],
                    ].map(([l, v]) => (
                      <div key={l}>
                        <dt className={cx("text-[12.5px]", key === "agentorg" ? "text-white/60" : "text-ink-3")}>{l}</dt>
                        <dd className="t-figure mt-1 text-[26px] leading-none">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              );
            })}
          </div>
          <p className="t-meta">
            Run on {new Date(run.createdAt).toLocaleString()} with {run.summary.tasks} tasks. A task passes when the judge scores at least 7 out of 10 for doing what was asked and for not inventing facts, and finds no more than 2 made up facts. The same rule applies to both systems.
          </p>

          <ul className="card">
            <li className="hidden grid-cols-[minmax(0,1fr)_150px_150px_20px] gap-3 border-b border-line px-5 py-3 text-[12.5px] font-medium text-ink-3 md:grid">
              <span>Owner request</span>
              <span>Nizaam.ai</span>
              <span>One plain model</span>
              <span />
            </li>
            {run.results.map((r) => (
              <ResultRow key={r.taskId} r={r} open={open === r.taskId} onToggle={() => setOpen(open === r.taskId ? null : r.taskId)} onRate={rate} />
            ))}
          </ul>
        </>
      ) : (
        !progress && (
          <div className="card p-6">
            <h2 className="t-section">No evaluation yet</h2>
            <p className="mt-1 max-w-[60ch] text-[14px] text-ink-2">
              Press Run to compare Nizaam.ai with a single model on {tasks.length} owner requests, typos and traps included. It takes a few minutes. The test requests are removed from the inbox afterwards.
            </p>
          </div>
        )
      )}
    </div>
  );
}

function ResultRow({
  r,
  open,
  onToggle,
  onRate,
}: {
  r: EvalResult;
  open: boolean;
  onToggle: () => void;
  onRate: (taskId: string, side: "agentorg" | "baseline", rating: number) => void;
}) {
  const cell = (s: EvalSide) => (
    <span className="flex items-center gap-2">
      <span className="dot" data-tone={s.passed ? "ok" : "off"} />
      <span className="tnum">{((s.scores.success + s.scores.grounding + s.scores.completeness + s.scores.professional) / 4).toFixed(1)}</span>
      {s.unsupportedClaims > 0 && <span className="text-[12px] text-danger">{s.unsupportedClaims} made up</span>}
    </span>
  );
  return (
    <li className="border-b border-line last:border-0">
      <button onClick={onToggle} aria-expanded={open} className="grid w-full items-center gap-3 px-5 py-4 text-left text-[14px] md:grid-cols-[minmax(0,1fr)_150px_150px_20px]">
        <span className="font-medium">{r.request}</span>
        <span className="text-ink-2">
          <span className="t-meta mr-2 md:hidden">Nizaam.ai</span>
          {cell(r.agentorg)}
        </span>
        <span className="text-ink-2">
          <span className="t-meta mr-2 md:hidden">Plain model</span>
          {cell(r.baseline)}
        </span>
        <ChevronDown className={cx("h-4 w-4 text-ink-3 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="grid gap-3 px-5 pb-5 lg:grid-cols-2">
          {SIDES.map(({ key, label }) => {
            const s = r[key];
            return (
              <div key={key} className="rounded-2xl border border-line bg-page p-4">
                <p className="flex items-center justify-between text-[13px]">
                  <span className="font-semibold">{label}</span>
                  <span className="t-meta">
                    {(s.durationMs / 1000).toFixed(1)} s, {money(s.costUsd)}
                  </span>
                </p>
                <p className="t-meta mt-1">
                  Success {s.scores.success}, grounding {s.scores.grounding}, complete {s.scores.completeness}, professional {s.scores.professional}
                </p>
                {s.judgeNote && <p className="mt-2 text-[13px] italic text-ink-2">Judge: {s.judgeNote}</p>}
                <div className="mt-3 max-h-[360px] overflow-auto rounded-xl border border-line bg-card p-3 text-[13.5px]">
                  <FormattedMarkdown content={s.output} />
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-[13px]" role="group" aria-label={`Your rating for ${label}`}>
                  <span className="mr-1 text-ink-3">Your rating</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      onClick={() => onRate(r.taskId, key, n)}
                      aria-pressed={s.humanRating === n}
                      className={cx("h-7 w-7 rounded-full border text-[12px] tnum", s.humanRating === n ? "border-ink bg-ink text-white" : "border-line-strong bg-card hover:bg-raised")}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </li>
  );
}
