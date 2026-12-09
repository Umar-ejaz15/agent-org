import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { buildLeadsCsv, buildLeadsWorkbookBuffer } from "@/server/export/excel";

export const dynamic = "force-dynamic";

/** Downloads verified generated leads as a formatted Excel (.xlsx) workbook (or ?format=csv). */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const approval = await repo.getApproval(id);
  if (!approval || approval.artifact?.kind !== "leads") {
    return NextResponse.json({ error: "Lead list not found." }, { status: 404 });
  }
  const company = await repo.getCompany(approval.companyId);
  if (!company) return NextResponse.json({ error: "Company not found." }, { status: 404 });

  const format = new URL(request.url).searchParams.get("format");
  const slug = approval.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "leads";

  if (format === "csv") {
    const csv = buildLeadsCsv(approval.artifact.pack);
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${company.slug}-${slug}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  const xlsx = await buildLeadsWorkbookBuffer(approval.artifact.pack, company);
  return new Response(new Uint8Array(xlsx), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${company.slug}-${slug}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
