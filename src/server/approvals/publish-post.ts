import "server-only";
import { repo } from "@/server/db/repository";
import { publishViaConnector } from "@/server/connectors/publish";
import { isCloudinaryConfigured, uploadCardImage, uploadPngBuffer } from "@/server/media/cloudinary";
import { renderDesign } from "@/server/media/design-image";
import { renderSvg } from "@/server/media/svg-design";
import type { ApprovalItem, Company, ConnectorPlatform } from "@/types/domain";

/** Renders the attached finished Design PNG buffer when a social post originated from a Design deliverable. */
async function renderAttachedDesignPng(approval: ApprovalItem, company: Company): Promise<Buffer | null> {
  const designId = approval.visualCardData?.designApprovalId;
  const designIndex = approval.visualCardData?.designIndex;
  if (!designId || typeof designIndex !== "number") return null;

  const sourceDesign = await repo.getApproval(designId);
  const variant = sourceDesign?.artifact?.kind === "design" ? sourceDesign.artifact.variants[designIndex] : null;
  if (!variant) return null;

  if (variant.svg) {
    try {
      return await renderSvg(variant.svg);
    } catch {
      // fall through to layout renderer
    }
  }
  const imgRes = renderDesign(variant, company, sourceDesign!.id);
  return Buffer.from(await imgRes.arrayBuffer());
}

/** In-flight lock to prevent double-publishing the same approval on rapid clicks or concurrent cron/load triggers. */
const inFlightPublishes = new Set<string>();

/** Sends one signed post through its channel and records the result. Used by Publish and by scheduled posts. */
export async function publishPost(input: ApprovalItem) {
  if (inFlightPublishes.has(input.id)) {
    throw new Error("This post is already being published.");
  }
  inFlightPublishes.add(input.id);
  try {
    const latest = (await repo.getApproval(input.id)) ?? input;
    if (latest.status === "published") {
      return {
        approval: latest,
        publishResult: {
          success: true,
          mode: "sandbox" as const,
          externalId: null,
          externalUrl: latest.publishedUrl,
          message: "Already published.",
        },
        log: null,
      };
    }
    if (latest.status === "rejected") {
      throw new Error("Rejected posts cannot be published. Restore or edit the draft first.");
    }
    let approval = latest;
    let imageNote = "";
    let imageBuffer: Buffer | null = null;

    const snap = await repo.getFullSnapshot();
    const company = snap.companies.find((c) => c.id === approval.companyId);

    if (company && approval.visualCardData) {
      // 1. Render the exact Design PNG if this social post came from a finished Design
      imageBuffer = await renderAttachedDesignPng(approval, company).catch(() => null);

      // 2. Host the Design PNG or Editorial Card on Cloudinary when configured
      if (!approval.visualCardData.imageUrl && isCloudinaryConfigured()) {
        try {
          const imageUrl = imageBuffer
            ? await uploadPngBuffer(imageBuffer, company.slug, `${approval.id}-design`)
            : await uploadCardImage(approval, company);
          approval =
            (await repo.updateApproval(approval.id, {
              visualCardData: { ...approval.visualCardData, imageUrl },
            })) ?? approval;
        } catch (err) {
          console.warn("[Cloudinary] image upload failed:", err);
          imageNote = " Image hosting upload failed; posted with text/fallback.";
        }
      }
    }

    const connectorPlatforms: ConnectorPlatform[] = [
      "linkedin",
      "instagram",
      "facebook",
      "x",
      "whatsapp",
      "webhook",
    ];
    const connector = connectorPlatforms.includes(approval.platform as ConnectorPlatform)
      ? await repo.getRawConnector(approval.companyId, approval.platform as ConnectorPlatform)
      : null;

    const publishResult = await publishViaConnector({ approval, connector, imageBuffer });
    if (imageNote) publishResult.message += imageNote;

    const log = await repo.createPublishLog({
      companyId: approval.companyId,
      approvalId: approval.id,
      platform: approval.platform,
      mode: publishResult.mode,
      status: publishResult.success ? "success" : "failed",
      externalId: publishResult.externalId,
      externalUrl: publishResult.externalUrl,
      message: publishResult.message,
    });

    const updatedApproval = await repo.updateApproval(approval.id, {
      status: publishResult.success ? "published" : "pending",
      publishedUrl: publishResult.externalUrl,
      publishResponse: publishResult.message,
      publishedAt: publishResult.success ? new Date().toISOString() : null,
    });

    return { approval: updatedApproval, publishResult, log };
  } finally {
    inFlightPublishes.delete(input.id);
  }
}

/** Publishes every scheduled post whose time has come. Runs when the workspace loads. */
export async function publishDuePosts(): Promise<number> {
  const snap = await repo.getFullSnapshot();
  const now = Date.now();
  const due = snap.approvals.filter(
    (a) => a.status === "scheduled" && a.scheduledFor && new Date(a.scheduledFor).getTime() <= now
  );
  for (const a of due) {
    try {
      await publishPost(a);
    } catch (err) {
      console.warn("[Schedule] could not publish", a.id, err);
    }
  }
  return due.length;
}
