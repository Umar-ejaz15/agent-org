import "server-only";
import { repo } from "@/server/db/repository";
import { publishViaConnector } from "@/server/connectors/publish";
import { isCloudinaryConfigured, uploadCardImage } from "@/server/media/cloudinary";
import type { ApprovalItem, ConnectorPlatform } from "@/types/domain";

/** Sends one signed post through its channel and records the result. Used by Publish and by scheduled posts. */
export async function publishPost(input: ApprovalItem) {
  let approval = input;
    // Host the design card on Cloudinary so the post can carry its real image.
    // A failed upload never blocks publishing; the post goes out with the connector's default image.
    let imageNote = "";
    if (approval.visualCardData && !approval.visualCardData.imageUrl && isCloudinaryConfigured()) {
      try {
        const snap = await repo.getFullSnapshot();
        const company = snap.companies.find((c) => c.id === approval.companyId);
        if (company) {
          const imageUrl = await uploadCardImage(approval, company);
          approval =
            (await repo.updateApproval(approval.id, { visualCardData: { ...approval.visualCardData, imageUrl } })) ??
            approval;
        }
      } catch (err) {
        console.warn("[Cloudinary] card upload failed:", err);
        imageNote = " The card image could not be uploaded, so the default image was used.";
      }
    }

    const connectorPlatforms: ConnectorPlatform[] = [
      "linkedin",
      "instagram",
      "facebook",
      "whatsapp",
      "webhook",
    ];
    const connector = connectorPlatforms.includes(approval.platform as ConnectorPlatform)
      ? await repo.getRawConnector(approval.companyId, approval.platform as ConnectorPlatform)
      : null;

    const publishResult = await publishViaConnector({ approval, connector });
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
