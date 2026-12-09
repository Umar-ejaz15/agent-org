import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { fileDownloadUrl } from "@/server/storage/files";

export const dynamic = "force-dynamic";

/** Sends the browser to a ten minute presigned link for the document's original file. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const snap = await repo.getFullSnapshot();
  const memory = snap.memories.find((m) => m.id === id);
  if (!memory?.fileKey) return NextResponse.json({ error: "This document has no file." }, { status: 404 });
  try {
    return NextResponse.redirect(await fileDownloadUrl(memory.fileKey), 302);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Download failed" }, { status: 500 });
  }
}
