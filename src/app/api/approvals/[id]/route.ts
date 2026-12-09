import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { forStream } from "@/server/missions/mission-engine";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    // The owner can change status and wording here; generated artifacts change only through revise.
    const patch: Record<string, unknown> = {};
    for (const key of ["status", "content", "title", "hashtags", "scheduledFor"] as const) if (key in body) patch[key] = body[key];
    const updated = await repo.updateApproval(id, patch);
    if (!updated) {
      return NextResponse.json({ error: "Approval item not found" }, { status: 404 });
    }
    return NextResponse.json({ approval: forStream(updated) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update approval" },
      { status: 500 }
    );
  }
}

/** Removes an item from the inbox for good, with its publish record. */
export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const ok = await repo.deleteApproval(id);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Item not found" }, { status: 404 });
}
