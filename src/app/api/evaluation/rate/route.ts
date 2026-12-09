import { z } from "zod";
import { isOperator } from "@/server/auth/operator";
import { rateOutput } from "@/server/evaluation/evaluation";

export const dynamic = "force-dynamic";

const schema = z.object({
  runId: z.string().min(1),
  taskId: z.string().min(1),
  side: z.enum(["agentorg", "baseline"]),
  rating: z.number().int().min(1).max(5).nullable(),
});

/** Operator only: a human 1 to 5 rating of one output. */
export async function POST(request: Request) {
  if (!isOperator(request)) return new Response(JSON.stringify({ error: "Operator only." }), { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(JSON.stringify({ error: "Rate from 1 to 5." }), { status: 400 });
  try {
    const run = await rateOutput(parsed.data.runId, parsed.data.taskId, parsed.data.side, parsed.data.rating);
    return new Response(JSON.stringify({ run }), { headers: { "Content-Type": "application/json" } });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Could not save the rating." }), { status: 400 });
  }
}
