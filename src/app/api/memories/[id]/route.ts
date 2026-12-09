import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { deleteStoredFile } from "@/server/storage/files";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const snap = await repo.getFullSnapshot();
    const key = snap.memories.find((m) => m.id === id)?.fileKey;
    await repo.deleteMemory(id);
    if (key) await deleteStoredFile(key);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete memory" },
      { status: 500 }
    );
  }
}
