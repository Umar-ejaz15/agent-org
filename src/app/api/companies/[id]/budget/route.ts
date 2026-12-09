import { z } from "zod";
import { isOperator } from "@/server/auth/operator";
import { getBudgetStatus, setBudget } from "@/server/budget";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Operator only: this month's spend against the budget. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!isOperator(request)) return json({ error: "Operator only." }, 403);
  const { id } = await context.params;
  return json(await getBudgetStatus(id));
}

const bodySchema = z.object({ monthlyUsd: z.number().min(0).max(100000).nullable() });

/** Operator only: set or clear the monthly budget. */
export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!isOperator(request)) return json({ error: "Operator only." }, 403);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "Send a budget in US dollars, or null to remove it." }, 400);
  const { id } = await context.params;
  await setBudget(id, parsed.data.monthlyUsd);
  return json(await getBudgetStatus(id));
}
