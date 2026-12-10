import { z } from "zod";
import { isOperator } from "@/server/auth/operator";
import { repo } from "@/server/db/repository";
import { EVAL_TASKS, listRuns, runEvaluation } from "@/server/evaluation/evaluation";

export const dynamic = "force-dynamic";
// Vercel allows up to 300 seconds; run fewer tasks at a time there if a full run needs longer.
export const maxDuration = 300;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Operator only: the task set and past evaluation runs for a company. */
export async function GET(request: Request) {
  if (!isOperator(request)) return json({ error: "Operator only." }, 403);
  const companyId = new URL(request.url).searchParams.get("companyId") ?? "";
  return json({ tasks: EVAL_TASKS, runs: await listRuns(companyId) });
}

const runSchema = z.object({ companyId: z.string().min(1), taskIds: z.array(z.string()).optional(), forceSandbox: z.boolean().optional() });

/** Operator only: runs the evaluation, streaming progress as lines of JSON. */
export async function POST(request: Request) {
  if (!isOperator(request)) return json({ error: "Operator only." }, 403);
  const parsed = runSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "Choose a company." }, 400);
  const company = await repo.getCompany(parsed.data.companyId);
  if (!company) return json({ error: "Company not found." }, 404);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
      try {
        const run = await runEvaluation({
          company,
          taskIds: parsed.data.taskIds,
          forceSandbox: parsed.data.forceSandbox,
          onProgress: (message, done, total) => send({ type: "progress", message, done, total }),
        });
        send({ type: "done", run });
      } catch (error) {
        send({ type: "error", message: error instanceof Error ? error.message : "The evaluation stopped." });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
}
