import { NextResponse } from "next/server";
import { z } from "zod";
import { repo } from "@/server/db/repository";
import { isOperator, redactAgent } from "@/server/auth/operator";

const patchAgentSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  roleTitle: z.string().min(2).max(120).optional(),
  description: z.string().min(4).max(400).optional(),
  systemPrompt: z.string().min(10).max(8000).optional(),
  temperature: z.number().min(0).max(1.5).optional(),
  tools: z.array(z.string().max(60)).max(20).optional(),
  status: z.enum(["active", "paused"]).optional(),
  primaryModel: z.string().min(2).max(120).optional(),
  fallbackModels: z.array(z.string().max(120)).max(8).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const operator = isOperator(request);
    const parsed = patchAgentSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid agent update payload", details: parsed.error.flatten() }, { status: 400 });
    }
    const { primaryModel, fallbackModels, ...safeClientFields } = parsed.data;
    const patch = operator ? parsed.data : safeClientFields;

    const updated = await repo.updateAgent(id, patch);
    if (!updated) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }
    return NextResponse.json({ agent: operator ? updated : redactAgent(updated) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update agent" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const snap = await repo.getFullSnapshot();
    const target = snap.agents.find((a) => a.id === id);
    if (!target) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }
    if (target.department === "executive") {
      return NextResponse.json(
        { error: "The Chief of Staff orchestrator cannot be deleted." },
        { status: 400 }
      );
    }
    await repo.deleteAgent(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete agent" },
      { status: 500 }
    );
  }
}
