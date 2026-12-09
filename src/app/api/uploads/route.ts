import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { isStorageConfigured, MAX_UPLOAD_BYTES, storeCompanyFile } from "@/server/storage/files";
import { extractText, isImageFile, isReadableDocument } from "@/server/storage/extract-text";

export const dynamic = "force-dynamic";

/**
 * Uploads a file to Neon Object Storage: Brand brain sources and request attachments.
 * PDF, Word and text files also return their text so the caller can show or store it.
 */
export async function POST(request: Request) {
  try {
    if (!isStorageConfigured()) {
      return NextResponse.json({ error: "File storage is not set up yet." }, { status: 503 });
    }
    const form = await request.formData();
    const file = form.get("file");
    const companyId = String(form.get("companyId") ?? "");
    if (!(file instanceof File) || !companyId) {
      return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "Files can be at most 10 MB." }, { status: 413 });
    }
    const snap = await repo.getFullSnapshot();
    if (!snap.companies.some((c) => c.id === companyId)) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }
    const image = isImageFile(file.name, file.type);
    if (!image && !isReadableDocument(file.name)) {
      return NextResponse.json(
        { error: "Attach an image (PNG, JPG, WebP) or a document (PDF, Word, TXT, CSV, Markdown)." },
        { status: 415 }
      );
    }
    const fileKey = await storeCompanyFile(companyId, file);
    const text = image ? null : (await extractText(file.name, new Uint8Array(await file.arrayBuffer()), 4000)) || null;
    return NextResponse.json(
      {
        fileKey,
        fileName: file.name,
        mimeType: file.type || (image ? "image/png" : "application/octet-stream"),
        kind: image ? "image" : "document",
        text,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Upload failed" }, { status: 500 });
  }
}
