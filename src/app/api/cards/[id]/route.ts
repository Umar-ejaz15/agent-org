import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { renderCard } from "@/server/media/card-image";
import { renderDesign } from "@/server/media/design-image";
import { renderSvg } from "@/server/media/svg-design";

export const dynamic = "force-dynamic";

/**
 * Returns the visual PNG for a social post draft.
 * If the post carries an attached Approved Design, returns that exact Design PNG;
 * otherwise renders the flat editorial social card.
 */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const approval = await repo.getApproval(id);
  if (!approval?.visualCardData) {
    return NextResponse.json({ error: "This draft has no card." }, { status: 404 });
  }
  const snap = await repo.getFullSnapshot();
  const company = snap.companies.find((c) => c.id === approval.companyId);
  if (!company) return NextResponse.json({ error: "Company not found" }, { status: 404 });

  const { designApprovalId, designIndex } = approval.visualCardData;
  if (designApprovalId && typeof designIndex === "number") {
    const sourceDesign = snap.approvals.find((a) => a.id === designApprovalId);
    const variant = sourceDesign?.artifact?.kind === "design" ? sourceDesign.artifact.variants[designIndex] : null;
    if (variant) {
      const headers = new Headers({ "Content-Type": "image/png", "Cache-Control": "private, max-age=60" });
      if (variant.svg) {
        try {
          const png = await renderSvg(variant.svg);
          return new Response(new Uint8Array(png), { status: 200, headers });
        } catch {}
      }
      const img = renderDesign(variant, company, sourceDesign!.id);
      return new Response(img.body, { status: 200, headers });
    }
  }

  return renderCard(approval, company);
}
