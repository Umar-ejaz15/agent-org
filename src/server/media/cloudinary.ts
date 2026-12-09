import { v2 as cloudinary } from "cloudinary";
import { renderCard } from "@/server/media/card-image";
import type { ApprovalItem, Company } from "@/types/domain";

/**
 * Cloudinary hosts rendered design PNGs and social cards so live social connectors
 * (Instagram, Facebook, LinkedIn, X) receive a reliable public HTTPS image URL.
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

/** Uploads any rendered PNG buffer (such as a finished Design option) to Cloudinary. */
export async function uploadPngBuffer(
  png: Buffer,
  companySlug: string,
  publicId: string
): Promise<string> {
  configure();
  const result = await cloudinary.uploader.upload(
    `data:image/png;base64,${png.toString("base64")}`,
    {
      folder: `agentorg/${companySlug}`,
      public_id: publicId,
      overwrite: true,
      resource_type: "image",
    }
  );
  return result.secure_url;
}

/** Renders the editorial social card and uploads it. Returns the public HTTPS URL. */
export async function uploadCardImage(approval: ApprovalItem, company: Company): Promise<string> {
  const png = Buffer.from(await renderCard(approval, company).arrayBuffer());
  return uploadPngBuffer(png, company.slug, approval.id);
}

export async function cloudinaryPing() {
  configure();
  return cloudinary.api.ping();
}
