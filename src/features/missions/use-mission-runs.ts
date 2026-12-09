"use client";

import { useCallback, useState } from "react";
import type { ApprovalItem, ApprovalPlatform, Mission, MissionStep, RequestAttachment } from "@/types/domain";

/** One live or finished run, kept per company so it survives page and company switches. */
export interface MissionRun {
  mission: Mission | null;
  approvals: ApprovalItem[];
  /** Set when the Chief of Staff answered directly instead of sending the work to a team. */
  answer: string | null;
  running: boolean;
  error: string | null;
  startedAt: number;
  stepStartedAt: number;
}

export interface MissionRequest {
  companyId: string;
  objective: string;
  /** Ask one person directly; leave empty and the Chief of Staff picks the teams. */
  agentId?: string | null;
  attachments?: RequestAttachment[];
  targetPlatforms?: ApprovalPlatform[];
  forceSandbox: boolean;
}

const EMPTY: MissionRun = { mission: null, approvals: [], answer: null, running: false, error: null, startedAt: 0, stepStartedAt: 0 };

type StreamEvent =
  | { type: "mission_started" | "mission_updated"; mission: Mission }
  | { type: "mission_completed"; mission: Mission; answer?: string | null }
  | { type: "step_started" | "step_completed" | "step_progress"; step: MissionStep }
  | { type: "approval_created"; approval: ApprovalItem }
  | { type: "error"; message: string };

function withStep(mission: Mission, step: MissionStep): Mission {
  // A step can arrive that the plan did not list (the quality check is added after the work is done).
  const known = mission.steps.some((s) => s.id === step.id);
  const steps = known ? mission.steps.map((s) => (s.id === step.id ? step : s)) : [...mission.steps, step];
  return {
    ...mission,
    steps,
    totalTokens: steps.reduce((sum, s) => sum + s.tokensUsed, 0),
    totalCostUsd: steps.reduce((sum, s) => sum + s.costUsd, 0),
    totalDurationMs: steps.reduce((sum, s) => sum + s.durationMs, 0),
  };
}

/** Streams POST /api/missions/run (server-sent events) into per-company run state. */
export function useMissionRuns(onFinished: () => Promise<void>) {
  const [runs, setRuns] = useState<Record<string, MissionRun>>({});

  const update = useCallback((companyId: string, change: (run: MissionRun) => MissionRun) => {
    setRuns((all) => ({ ...all, [companyId]: change(all[companyId] ?? EMPTY) }));
  }, []);

  const start = useCallback(
    async (request: MissionRequest): Promise<boolean> => {
      const { companyId } = request;
      const now = Date.now();
      update(companyId, () => ({ ...EMPTY, running: true, startedAt: now, stepStartedAt: now }));

      let started = false;
      try {
        const response = await fetch("/api/missions/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
        });
        if (!response.ok || !response.body) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || "Your request could not start.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const chunks = buffer.split("\n\n");
          buffer = chunks.pop() ?? "";
          for (const chunk of chunks) {
            const line = chunk.split("\n").find((l) => l.startsWith("data: "));
            if (!line) continue;
            const event = JSON.parse(line.slice(6)) as StreamEvent;
            switch (event.type) {
              case "mission_started":
                started = true;
                update(companyId, (r) => ({ ...r, mission: event.mission }));
                break;
              case "mission_updated":
                update(companyId, (r) => ({ ...r, mission: event.mission, stepStartedAt: Date.now() }));
                break;
              case "mission_completed":
                update(companyId, (r) => ({ ...r, mission: event.mission, answer: event.answer ?? null }));
                break;
              case "step_started":
              case "step_completed":
              case "step_progress":
                update(companyId, (r) => ({
                  ...r,
                  stepStartedAt: event.type === "step_started" ? Date.now() : r.stepStartedAt,
                  mission: r.mission ? withStep(r.mission, event.step) : r.mission,
                }));
                break;
              case "approval_created":
                update(companyId, (r) => ({ ...r, approvals: [...r.approvals, event.approval] }));
                break;
              case "error":
                update(companyId, (r) => ({ ...r, error: event.message }));
                break;
            }
          }
        }
        await onFinished();
      } catch (err) {
        update(companyId, (r) => ({ ...r, error: err instanceof Error ? err.message : "Your request failed." }));
      } finally {
        update(companyId, (r) => ({ ...r, running: false }));
      }
      return started;
    },
    [update, onFinished]
  );

  const clearError = useCallback((companyId: string) => update(companyId, (r) => ({ ...r, error: null })), [update]);

  return { runs, start, clearError };
}
