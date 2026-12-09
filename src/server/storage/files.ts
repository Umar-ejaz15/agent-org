import crypto from "node:crypto";
import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";

/**
 * Neon Object Storage, the private "uploads" bucket declared in neon.ts.
 * Holds the original files behind Brand brain documents. Rows in Postgres store only the key;
 * downloads use short-lived presigned URLs. Credentials come from the AWS_* variables `neon deploy` writes.
 */
export const UPLOADS_BUCKET = "uploads";

export function isStorageConfigured() {
  return Boolean(
    process.env.AWS_ENDPOINT_URL_S3 && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
  );
}

let files: Files | null = null;
function client() {
  if (!isStorageConfigured()) throw new Error("File storage is not set up. Run neon deploy to add the storage keys.");
  files ??= new Files({ adapter: neon({ bucket: UPLOADS_BUCKET }) });
  return files;
}

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export async function storeCompanyFile(companyId: string, file: File) {
  const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-80) || "file";
  const key = `companies/${companyId}/${crypto.randomUUID()}-${safe}`;
  await client().upload(key, new Uint8Array(await file.arrayBuffer()), {
    contentType: file.type || "application/octet-stream",
  });
  return key;
}

export async function fileDownloadUrl(key: string, expiresIn = 600) {
  return client().url(key, { expiresIn });
}

export async function deleteStoredFile(key: string) {
  if (!isStorageConfigured()) return;
  await client().delete(key).catch(() => undefined);
}

export async function readStoredFile(key: string): Promise<{ bytes: Uint8Array; contentType: string }> {
  const file = await client().download(key);
  return { bytes: new Uint8Array(await file.arrayBuffer()), contentType: file.type || "application/octet-stream" };
}
