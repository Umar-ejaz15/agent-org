import { NextResponse } from "next/server";
import { z } from "zod";
import { repo } from "@/server/db/repository";

const createMemorySchema = z.object({
  companyId: z.string().min(1),
  title: z.string().min(2).max(120),
  category: z.enum(["brand_guide", "product", "audience", "competitor", "sop", "campaign"]),
  content: z.string().min(5).max(4000),
  tags: z.array(z.string()).optional(),
  fileKey: z.string().max(400).nullable().optional(),
  fileName: z.string().max(200).nullable().optional(),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = createMemorySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid memory payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const memory = await repo.createMemory({
      ...parsed.data,
      tags: parsed.data.tags ?? [],
      fileKey: parsed.data.fileKey ?? null,
      fileName: parsed.data.fileName ?? null,
    });
    return NextResponse.json({ memory }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save memory" },
      { status: 500 }
    );
  }
}
