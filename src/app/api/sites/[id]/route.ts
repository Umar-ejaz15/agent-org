import { repo } from "@/server/db/repository";

export const dynamic = "force-dynamic";

/**
 * Serves a generated website for the local preview. The sandbox policy runs it on an opaque origin,
 * so its scripts can never read the workspace session. Add ?download=1 to save the HTML file.
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const approval = await repo.getApproval(id);
  const html = approval?.artifact?.kind === "website" ? approval.artifact.html : null;
  if (!approval || !html) return new Response("Website not found.", { status: 404 });
  const headers: Record<string, string> = {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": "sandbox allow-scripts allow-popups allow-forms",
    "Cache-Control": "no-store",
  };
  if (new URL(request.url).searchParams.has("download")) {
    headers["Content-Disposition"] = `attachment; filename="website-${approval.id}.html"`;
  }
  return new Response(html, { headers });
}
