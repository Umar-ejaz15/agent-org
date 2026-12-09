import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const patch = await request.json();
    const updated = await repo.updateCompany(id, patch);
    if (!updated) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }
    return NextResponse.json({ company: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update company" },
      { status: 500 }
    );
  }
}
