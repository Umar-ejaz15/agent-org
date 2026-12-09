import { z } from "zod";
import { repo } from "@/server/db/repository";
import { runMultiAgentMission, type MissionStreamEvent } from "@/server/missions/mission-engine";
import type { ApprovalPlatform, RequestAttachment } from "@/types/domain";
import { isOperator, redactMission, redactStep } from "@/server/auth/operator";
import { getBudgetStatus, PAUSED_MESSAGE } from "@/server/budget";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const attachmentSchema = z.object({
  fileKey: z.string().min(1).max(400),
  fileName: z.string().min(1).max(200),
  mimeType: z.string().max(120).default(""),
  kind: z.enum(["image", "document"]),
});

const runMissionSchema = z.object({
  companyId: z.string().min(1),
  title: z.string().max(120).optional(),
  objective: z.string().min(2).max(4000),
  /** Ask one person directly; otherwise the Chief of Staff routes the request. */
  agentId: z.string().max(120).nullish(),
  attachments: z.array(attachmentSchema).max(12).optional(),
  targetPlatforms: z.array(z.enum(["linkedin", "instagram", "facebook", "x", "whatsapp"])).optional(),
  forceSandbox: z.boolean().optional(),
});

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export async function POST(request: Request) {
  const parsed = runMissionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "Invalid request", details: parsed.error.flatten() }, 400);

  const snap = await repo.getFullSnapshot();
  const company = snap.companies.find((c) => c.id === parsed.data.companyId);
  if (!company) return json({ error: "Company not found" }, 404);

  // Automatic budget pause.
  const budget = await getBudgetStatus(company.id).catch(() => null);
  if (budget?.paused) return json({ error: PAUSED_MESSAGE, paused: true }, 402);

  const operator = isOperator(request);
  // Model and cost details leave the server only for the operator.
  const shape = (event: MissionStreamEvent): MissionStreamEvent => {
    if (operator) return event;
    if (event.type === "mission_started" || event.type === "mission_updated" || event.type === "mission_completed")
      return { ...event, mission: redactMission(event.mission) };
    if (event.type === "step_started" || event.type === "step_completed" || event.type === "step_progress") return { ...event, step: redactStep(event.step) };
    return event;
  };

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: MissionStreamEvent) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(shape(event))}\n\n`));
        } catch {
          // Stream closed by client; the run keeps going and is saved.
        }
      };
      try {
        await runMultiAgentMission({
          company,
          agents: snap.agents.filter((a) => a.companyId === company.id),
          memories: snap.memories.filter((m) => m.companyId === company.id),
          title: parsed.data.title,
          objective: parsed.data.objective,
          agentId: parsed.data.agentId ?? null,
          attachments: (parsed.data.attachments ?? []) as RequestAttachment[],
          targetPlatforms: parsed.data.targetPlatforms as ApprovalPlatform[] | undefined,
          forceSandbox: operator ? parsed.data.forceSandbox : false,
          onEvent: send,
        });
      } catch (err) {
        send({ type: "error", message: err instanceof Error ? err.message : "The request failed." });
      } finally {
        try {
          controller.close();
        } catch {}
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
