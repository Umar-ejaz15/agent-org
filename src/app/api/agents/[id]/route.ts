import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { isOperator, redactAgent, stripModelFields } from "@/server/auth/operator";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const operator = isOperator(request);
    const raw = await request.json();
    const patch = operator ? raw : stripModelFields(raw);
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
    await repo.deleteAgent(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete agent" },
      { status: 500 }
    );
  }
}
