import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { publishPost } from "@/server/approvals/publish-post";
import { deployToVercel, isVercelConfigured } from "@/server/deploy/vercel";
import { forStream } from "@/server/missions/mission-engine";

export const maxDuration = 90;

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    let approval = await repo.getApproval(id);
    if (!approval) {
      return NextResponse.json({ error: "Approval item not found" }, { status: 404 });
    }
    if (approval.status === "rejected") {
      return NextResponse.json({ error: "Rejected items cannot be published. Ask for changes or restore first." }, { status: 409 });
    }

    // A website goes live on Vercel.
    if (approval.platform === "website") {
      const art = approval.artifact?.kind === "website" ? approval.artifact : null;
      if (!art?.html) return NextResponse.json({ error: "This website has no page yet." }, { status: 400 });
      if (!isVercelConfigured()) {
        return NextResponse.json(
          { error: "Publishing to Vercel is not connected yet. You can still preview and download the site." },
          { status: 503 }
        );
      }
      const company = await repo.getCompany(approval.companyId);
      const { url } = await deployToVercel({ projectName: `${company?.slug ?? "site"}-site`, html: art.html });
      const now = new Date().toISOString();
      const log = await repo.createPublishLog({
        companyId: approval.companyId,
        approvalId: approval.id,
        platform: "website",
        mode: "live",
        status: "success",
        externalId: null,
        externalUrl: url,
        message: `Published to ${url}`,
      });
      const updated = await repo.updateApproval(approval.id, {
        status: "published",
        publishedUrl: url,
        publishedAt: now,
        publishResponse: `Live on Vercel at ${url}`,
        artifact: { ...art, deployUrl: url, deployedAt: now },
      });
      return NextResponse.json({
        approval: updated && forStream(updated),
        publishResult: { success: true, mode: "live", message: `Live at ${url}`, externalUrl: url },
        log,
      });
    }

    // Designs, hiring candidate lists, lead sheets and documents are approved and kept.
    if (["design", "hiring", "leads", "internal", "github"].includes(approval.platform)) {
      const updated = await repo.updateApproval(approval.id, { status: "approved", publishResponse: "Approved by the owner." });
      return NextResponse.json({
        approval: updated,
        publishResult: { success: true, mode: "live", message: "Approved and saved.", externalUrl: null },
      });
    }

    const { approval: updatedApproval, publishResult, log } = await publishPost(approval);
    return NextResponse.json({
      approval: updatedApproval,
      publishResult,
      log,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Publish failed" },
      { status: 500 }
    );
  }
}
