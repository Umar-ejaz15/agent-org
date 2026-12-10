import crypto from "node:crypto";
import { normalizeModelId } from "@/server/ai/model-router";
import type { Agent, ApprovalItem, Mission, MissionStep, SystemHealth } from "@/types/domain";

/**
 * Operator access.
 * The API keys, model routing, costs and balances belong to whoever runs Nizaam.ai, not to the client.
 * The operator signs in once at /operator with OPERATOR_KEY from .env.local; the browser then holds an
 * httpOnly cookie. Everyone else is a client and never receives model or billing data from the server.
 */

export const OPERATOR_COOKIE = "agentorg_operator";

function operatorKey() {
  return process.env.OPERATOR_KEY?.trim() || "";
}

export function operatorConfigured() {
  return operatorKey().length >= 12;
}

/** Cookie value is a hash of the key, so the key itself never sits in the browser. */
export function operatorToken() {
  return crypto.createHash("sha256").update(`agentorg:${operatorKey()}`).digest("hex");
}

export function checkOperatorKey(candidate: string) {
  if (!operatorConfigured()) return false;
  const a = Buffer.from(crypto.createHash("sha256").update(candidate.trim()).digest("hex"));
  const b = Buffer.from(crypto.createHash("sha256").update(operatorKey()).digest("hex"));
  return crypto.timingSafeEqual(a, b);
}

export function isOperator(request: Request) {
  if (!operatorConfigured()) return false;
  const cookie = request.headers.get("cookie") ?? "";
  const value = cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${OPERATOR_COOKIE}=`))
    ?.slice(OPERATOR_COOKIE.length + 1);
  if (!value) return false;
  const a = Buffer.from(value);
  const b = Buffer.from(operatorToken());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Same check for Server Components, which read cookies instead of a Request. */
export async function isOperatorSession() {
  if (!operatorConfigured()) return false;
  const { cookies } = await import("next/headers");
  const value = (await cookies()).get(OPERATOR_COOKIE)?.value;
  if (!value) return false;
  const a = Buffer.from(value);
  const b = Buffer.from(operatorToken());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const MANAGED = "managed";

export function redactStep(step: MissionStep): MissionStep {
  return { ...step, modelUsed: "", fallbackTriggered: false, tokensUsed: 0, costUsd: 0, promptSummary: "" };
}

export function redactMission(mission: Mission): Mission {
  return { ...mission, totalTokens: 0, totalCostUsd: 0, steps: mission.steps.map(redactStep) };
}

export function redactAgent(agent: Agent): Agent {
  return { ...agent, primaryModel: MANAGED, fallbackModels: [] };
}

export function redactApproval(approval: ApprovalItem): ApprovalItem {
  return {
    ...approval,
    revisionNotes: approval.revisionNotes ? approval.revisionNotes.replace(/^Revised by ([^(:]+?)\s*\(.*\):/, "Revised by $1:") : null,
  };
}

export function clientHealth(health: SystemHealth): SystemHealth {
  return {
    databaseMode: health.databaseMode,
    openRouterConfigured: false,
    deepseekConfigured: false,
    deepseekBalance: null,
    demoResilienceEnabled: true,
    openRouterKeyInfo: null,
    configuredEnvConnectors: health.configuredEnvConnectors,
    storageConfigured: health.storageConfigured,
    vercelConfigured: health.vercelConfigured,
  };
}

/** Clients may not choose models; anything they send is ignored in favour of the operator's routing. */
export function stripModelFields<T extends Record<string, unknown>>(body: T): T {
  const { primaryModel: _p, fallbackModels: _f, ...rest } = body;
  return rest as T;
}

export { normalizeModelId };
