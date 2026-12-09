import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { renderDesign } from "@/server/media/design-image";
import { renderSvg } from "@/server/media/svg-design";

export const dynamic = "force-dynamic";

/** One design option as a PNG. Add ?download=1 to save it. */
export async function GET(request: Request, context: { params: Promise<{ id: string; index: string }> }) {
  const { id, index } = await context.params;
  const approval = await repo.getApproval(id);
  const variants = approval?.artifact?.kind === "design" ? approval.artifact.variants : null;
  const variant = variants?.[Number(index)];
  if (!approval || !variant) return NextResponse.json({ error: "Design not found." }, { status: 404 });
  const company = await repo.getCompany(approval.companyId);
  if (!company) return NextResponse.json({ error: "Company not found." }, { status: 404 });
  const headers = new Headers({ "Content-Type": "image/png", "Cache-Control": "private, max-age=60" });
  if (new URL(request.url).searchParams.has("download")) {
    headers.set("Content-Disposition", `attachment; filename="${company.slug}-${variant.format}-${Number(index) + 1}.png"`);
  }
  // A design the team drew itself.
  if (variant.svg) {
    try {
      const png = await renderSvg(variant.svg);
      return new Response(new Uint8Array(png), { status: 200, headers });
    } catch (error) {
      console.error("[designs] drawing could not be rendered, showing the layout version:", error);
    }
  }
  const image = renderDesign(variant, company, approval.id);
  return new Response(image.body, { status: 200, headers });
}
