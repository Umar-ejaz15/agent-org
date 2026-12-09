import { NextResponse } from "next/server";
import { z } from "zod";
import { repo } from "@/server/db/repository";
import { forStream } from "@/server/missions/mission-engine";

const patchApprovalSchema = z.object({
  // Note: "published" can ONLY be set by POST /api/approvals/[id]/publish, never spoofed via PATCH.
  status: z.enum(["pending", "approved", "scheduled", "rejected"]).optional(),
  content: z.string().min(1).max(40000).optional(),
  title: z.string().min(1).max(200).optional(),
  hashtags: z.array(z.string().max(60)).max(20).optional(),
  scheduledFor: z.string().datetime({ offset: true }).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parsed = patchApprovalSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await repo.updateApproval(id, parsed.data);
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
