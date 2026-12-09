import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { renderCard } from "@/server/media/card-image";

export const dynamic = "force-dynamic";

/** The design card for a draft as a PNG, for download and for checking before it is signed. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const approval = await repo.getApproval(id);
  if (!approval?.visualCardData) return NextResponse.json({ error: "This draft has no card." }, { status: 404 });
  const snap = await repo.getFullSnapshot();
  const company = snap.companies.find((c) => c.id === approval.companyId);
  if (!company) return NextResponse.json({ error: "Company not found" }, { status: 404 });
  return renderCard(approval, company);
}
