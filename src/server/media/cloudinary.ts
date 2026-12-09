import { v2 as cloudinary } from "cloudinary";
import { renderCard } from "@/server/media/card-image";
import type { ApprovalItem, Company } from "@/types/domain";

/**
 * Cloudinary hosts the rendered design cards, so a signed post can carry its real image
 * (Instagram requires a public image URL). Keys live in .env and never reach the browser.
 */
export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim()
  );
}

function configure() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME!.trim(),
    api_key: process.env.CLOUDINARY_API_KEY!.trim(),
    api_secret: process.env.CLOUDINARY_API_SECRET!.trim(),
    secure: true,
  });
}

/** Renders the card and uploads it. Returns the public HTTPS URL. */
export async function uploadCardImage(approval: ApprovalItem, company: Company): Promise<string> {
  configure();
  const png = Buffer.from(await renderCard(approval, company).arrayBuffer());
  const result = await cloudinary.uploader.upload(`data:image/png;base64,${png.toString("base64")}`, {
    folder: `agentorg/${company.slug}`,
    public_id: approval.id,
    overwrite: true,
    resource_type: "image",
  });
  return result.secure_url;
}

export async function cloudinaryPing() {
  configure();
  return cloudinary.api.ping();
}
