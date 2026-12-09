import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { buildCandidatesWorkbookBuffer } from "@/server/export/excel";

export const dynamic = "force-dynamic";

/** Downloads fetched HR candidates and screened CVs as a formatted Excel (.xlsx) workbook. */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const approval = await repo.getApproval(id);
  if (!approval || approval.artifact?.kind !== "hiring") {
    return NextResponse.json({ error: "Hiring plan not found." }, { status: 404 });
  }
  const company = await repo.getCompany(approval.companyId);
  if (!company) return NextResponse.json({ error: "Company not found." }, { status: 404 });

  const slug = approval.artifact.plan.role
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "candidates";

  const xlsx = await buildCandidatesWorkbookBuffer(approval.artifact.plan, company);
  return new Response(new Uint8Array(xlsx), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${company.slug}-${slug}-candidates.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
