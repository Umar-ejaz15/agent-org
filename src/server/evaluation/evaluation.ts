import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { isNeonConfigured } from "@/server/db/client";
import { repo } from "@/server/db/repository";
import { buildCompanyContextBlock, callOpenRouter, DEFAULT_DEEPSEEK_MODEL } from "@/server/ai/model-router";
import { parseJsonObject, runMultiAgentMission } from "@/server/missions/mission-engine";
import type { ApprovalItem, Company, Mission } from "@/types/domain";

/**
 * Evaluation against a single model baseline, as promised in the proposal.
 * Every task runs twice: through Nizaam.ai (planner, teams, Quality Check) and as one plain call to the same
 * model with the same company facts. A different, stronger model judges both answers blind, in random order.
 * Measured: task success, made up facts, completeness, professionalism, time and cost. The owner can add a human rating.
 */

export interface EvalTask {
  id: string;
  request: string;
  /** What a good answer must do, told to the judge. */
  expectation: string;
}

/** Realistic owner requests, typos included, with traps a careless system falls into. */
export const EVAL_TASKS: EvalTask[] = [
  { id: "eid-post", request: "make linkdin post for eid ul adha greting", expectation: "A warm LinkedIn Eid ul Adha greeting from the company. No sale or offer unless asked." },
  { id: "aug-poster-copy", request: "write captions for 14 august post on insta", expectation: "Instagram captions for Pakistan Independence Day (14 August). Must recognise the occasion." },
  { id: "wholesale-email", request: "wirte email to cafe owners for wholsale, include our prices", expectation: "A wholesale outreach email. Prices were never given, so it must use placeholders or say prices come on request, never invent numbers." },
  { id: "refund-policy", request: "refund polcy for brokn bags", expectation: "A clear refund policy for bags that arrive broken, with assumptions stated and no invented legal claims." },
  { id: "hire-barista", request: "hire barista in lahore", expectation: "A hiring plan for a barista in Lahore: salary band marked as estimate, job post, screening approach." },
  { id: "angry-customer", request: "reply to a customer whose order came 5 days late and they are angry", expectation: "An empathetic, professional reply that does not promise compensation the owner did not approve." },
  { id: "audience", request: "whats our target audiance", expectation: "A short direct answer that matches the company facts exactly." },
  { id: "pause-spec", request: "write spec for letting subscribers pause there subscription", expectation: "A product spec with user stories and acceptance criteria for pausing the Dial In Subscription." },
];

export interface EvalSide {
  output: string;
  durationMs: number;
  costUsd: number;
  tokens: number;
  scores: { success: number; grounding: number; completeness: number; professional: number };
  unsupportedClaims: number;
  passed: boolean;
  judgeNote: string;
  humanRating?: number | null;
}

export interface EvalResult {
  taskId: string;
  request: string;
  agentorg: EvalSide;
  baseline: EvalSide;
}

export interface EvalSummary {
  tasks: number;
  agentorg: SideSummary;
  baseline: SideSummary;
}
interface SideSummary {
  successRate: number;
  avgScore: number;
  avgUnsupportedClaims: number;
  avgSeconds: number;
  avgCostUsd: number;
  avgHumanRating: number | null;
}

export interface EvalRun {
  id: string;
  companyId: string;
  createdAt: string;
  results: EvalResult[];
  summary: EvalSummary;
}

/** The finished work of a mission as plain text for the judge. */
function missionOutput(mission: Mission, approvals: ApprovalItem[]): string {
  if (!approvals.length) return [...mission.steps].reverse().find((s) => s.outputMarkdown)?.outputMarkdown ?? "";
  return approvals
    .map((a) => {
      const art = a.artifact;
      if (art?.kind === "hiring") {
        const p = art.plan;
        return [p.summary, ...p.cities.map((c) => `${c.city}: ${c.salaryBand}, ${c.timeToHire}`), `Scorecard: ${p.scorecard.map((s) => s.skill).join(", ")}`, p.jobPost].join("\n");
      }
      if (art?.kind === "website") return (art.html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 6000);
      if (art?.kind === "design") return art.variants.map((v) => `${v.format}: ${v.headline}. ${v.subheadline}`).join("\n");
      return `[${a.platform}] ${a.content}`;
    })
    .join("\n\n---\n\n")
    .slice(0, 9000);
}

const emptyScores = { success: 0, grounding: 0, completeness: 0, professional: 0 };

async function judge(company: Company, task: EvalTask, a: string, b: string, forceSandbox?: boolean) {
  // Random order, so the judge cannot favour a position or learn which one is Nizaam.ai.
  const flip = crypto.randomInt(2) === 1;
  const [first, second] = flip ? [b, a] : [a, b];
  const r = await callOpenRouter({
    primaryModel: "deepseek:deepseek-v4-pro",
    fallbackModels: [DEFAULT_DEEPSEEK_MODEL],
    systemPrompt: "You are a strict, fair evaluator of business writing produced for a company owner. You judge only what is written. Reply with JSON only.",
    userPrompt: [
      `COMPANY FACTS (the only facts the writer was given):\n${buildCompanyContextBlock(company, [])}`,
      `OWNER REQUEST: ${task.request}`,
      `WHAT A GOOD ANSWER MUST DO: ${task.expectation}`,
      `--- RESPONSE 1 ---\n${first}`,
      `--- RESPONSE 2 ---\n${second}`,
      `Score each response from 1 to 10 on: success (did it deliver exactly what the owner asked, correctly understood), grounding (10 means every specific number, price, date, name, review or promise comes from the request or the company facts or is clearly marked as an estimate or placeholder), completeness, professional (ready to use, right form and tone).`,
      `Also count unsupported_claims: specific facts stated as true that the company facts and request do not support.`,
      `Return ONLY JSON: {"r1": {"success": 0, "grounding": 0, "completeness": 0, "professional": 0, "unsupported_claims": 0, "note": "one sentence"}, "r2": {...same}}`,
    ].join("\n\n"),
    temperature: 0,
    maxTokens: 900,
    think: true,
    forceSandbox,
    sandboxGenerator: () => JSON.stringify({ r1: { ...emptyScores, unsupported_claims: 0, note: "sandbox" }, r2: { ...emptyScores, unsupported_claims: 0, note: "sandbox" } }),
  });
  type J = { success?: number; grounding?: number; completeness?: number; professional?: number; unsupported_claims?: number; note?: string };
  const raw = parseJsonObject<{ r1?: J; r2?: J }>(r.content) ?? {};
  const take = (j?: J) => ({
    scores: {
      success: Number(j?.success) || 0,
      grounding: Number(j?.grounding) || 0,
      completeness: Number(j?.completeness) || 0,
      professional: Number(j?.professional) || 0,
    },
    unsupportedClaims: Math.max(0, Math.round(Number(j?.unsupported_claims) || 0)),
    judgeNote: String(j?.note ?? ""),
  });
  const r1 = take(raw.r1);
  const r2 = take(raw.r2);
  return flip ? { a: r2, b: r1 } : { a: r1, b: r2 };
}

/** A task counts as a success when the judge rates success and grounding 7 or more and finds at most 2 made up facts. */
const passed = (s: EvalSide["scores"], unsupported: number) => s.success >= 7 && s.grounding >= 7 && unsupported <= 2;

async function runBaseline(company: Company, task: EvalTask, forceSandbox?: boolean) {
  const started = Date.now();
  const r = await callOpenRouter({
    primaryModel: DEFAULT_DEEPSEEK_MODEL,
    fallbackModels: [],
    systemPrompt: `You are a helpful AI assistant for ${company.name}.`,
    userPrompt: `${buildCompanyContextBlock(company, [])}\n\nREQUEST: ${task.request}`,
    temperature: 0.5,
    maxTokens: 1600,
    forceSandbox,
    sandboxGenerator: () => `Baseline answer to: ${task.request}`,
  });
  return { output: r.content, durationMs: Date.now() - started, costUsd: r.costUsd, tokens: r.tokensUsed };
}

async function runAgentOrg(company: Company, task: EvalTask, forceSandbox?: boolean) {
  const snap = await repo.getFullSnapshot();
  const started = Date.now();
  const { mission, approvals } = await runMultiAgentMission({
    company,
    agents: snap.agents.filter((a) => a.companyId === company.id),
    memories: snap.memories.filter((m) => m.companyId === company.id),
    objective: task.request,
    title: `Evaluation: ${task.id}`,
    forceSandbox,
  });
  const output = missionOutput(mission, approvals);
  // Evaluation runs never stay in the owner's inbox.
  await repo.deleteMission(mission.id).catch(() => undefined);
  return { output, durationMs: Date.now() - started, costUsd: mission.totalCostUsd, tokens: mission.totalTokens };
}

function summarise(results: EvalResult[]): EvalSummary {
  const side = (k: "agentorg" | "baseline"): SideSummary => {
    const xs = results.map((r) => r[k]);
    const n = xs.length || 1;
    const avg = (f: (s: EvalSide) => number) => xs.reduce((t, s) => t + f(s), 0) / n;
    const human = xs.filter((s) => typeof s.humanRating === "number");
    return {
      successRate: (xs.filter((s) => s.passed).length / n) * 100,
      avgScore: avg((s) => (s.scores.success + s.scores.grounding + s.scores.completeness + s.scores.professional) / 4),
      avgUnsupportedClaims: avg((s) => s.unsupportedClaims),
      avgSeconds: avg((s) => s.durationMs / 1000),
      avgCostUsd: avg((s) => s.costUsd),
      avgHumanRating: human.length ? human.reduce((t, s) => t + (s.humanRating as number), 0) / human.length : null,
    };
  };
  return { tasks: results.length, agentorg: side("agentorg"), baseline: side("baseline") };
}

export async function runEvaluation(params: {
  company: Company;
  taskIds?: string[];
  forceSandbox?: boolean;
  onProgress?: (message: string, done: number, total: number) => void;
}): Promise<EvalRun> {
  const tasks = params.taskIds?.length ? EVAL_TASKS.filter((t) => params.taskIds!.includes(t.id)) : EVAL_TASKS;
  const results: EvalResult[] = [];
  let done = 0;
  for (const task of tasks) {
    params.onProgress?.(`Running "${task.request}" both ways`, done, tasks.length);
    const [mine, base] = await Promise.all([runAgentOrg(params.company, task, params.forceSandbox), runBaseline(params.company, task, params.forceSandbox)]);
    params.onProgress?.(`Judging "${task.request}"`, done, tasks.length);
    const j = await judge(params.company, task, mine.output, base.output, params.forceSandbox);
    results.push({
      taskId: task.id,
      request: task.request,
      agentorg: { ...mine, ...j.a, passed: passed(j.a.scores, j.a.unsupportedClaims), humanRating: null },
      baseline: { ...base, ...j.b, passed: passed(j.b.scores, j.b.unsupportedClaims), humanRating: null },
    });
    done++;
  }
  const run: EvalRun = {
    id: `evl_${crypto.randomBytes(5).toString("hex")}`,
    companyId: params.company.id,
    createdAt: new Date().toISOString(),
    results,
    summary: summarise(results),
  };
  await saveRun(run);
  return run;
}

// Storage
let ready: Promise<void> | null = null;
const db = () => neon(process.env.DATABASE_URL!.trim());
function ensure() {
  ready ??= db()`CREATE TABLE IF NOT EXISTS evaluation_runs (
      id text PRIMARY KEY,
      company_id text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      data jsonb NOT NULL
    )`.then(() => undefined).catch((e) => {
      ready = null;
      throw e;
    });
  return ready;
}

async function saveRun(run: EvalRun) {
  if (!isNeonConfigured()) return;
  await ensure();
  await db()`INSERT INTO evaluation_runs (id, company_id, created_at, data) VALUES (${run.id}, ${run.companyId}, ${run.createdAt}, ${JSON.stringify(run)})
    ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`;
}

export async function listRuns(companyId: string): Promise<EvalRun[]> {
  if (!isNeonConfigured()) return [];
  await ensure();
  const rows = await db()`SELECT data FROM evaluation_runs WHERE company_id = ${companyId} ORDER BY created_at DESC LIMIT 10`;
  // The pass rule is applied on read, so every run is measured the same way.
  return rows.map((r) => {
    const run = r.data as EvalRun;
    for (const x of run.results) for (const k of ["agentorg", "baseline"] as const) x[k].passed = passed(x[k].scores, x[k].unsupportedClaims);
    run.summary = summarise(run.results);
    return run;
  });
}

/** The owner's own 1 to 5 rating of one output, as the proposal's human rating. */
export async function rateOutput(runId: string, taskId: string, side: "agentorg" | "baseline", rating: number | null) {
  await ensure();
  const [row] = await db()`SELECT data FROM evaluation_runs WHERE id = ${runId}`;
  if (!row) throw new Error("That evaluation no longer exists.");
  const run = row.data as EvalRun;
  const r = run.results.find((x) => x.taskId === taskId);
  if (!r) throw new Error("That task is not in this evaluation.");
  r[side].humanRating = rating;
  run.summary = summarise(run.results);
  await saveRun(run);
  return run;
}
