import { connectionFor, disconnect, googleConfigured, redirectUri } from "@/server/google/google";
import { isOperator } from "@/server/auth/operator";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Is Google set up, and is this company connected? The operator also gets the redirect address to register. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const companyId = url.searchParams.get("companyId") ?? "";
  const configured = googleConfigured();
  const connection = configured ? await connectionFor(companyId).catch(() => null) : null;
  return json({
    configured,
    connected: Boolean(connection),
    email: connection?.email ?? null,
    ...(isOperator(request) ? { redirectUri: redirectUri(url.origin) } : {}),
  });
}

export async function DELETE(request: Request) {
  const companyId = new URL(request.url).searchParams.get("companyId") ?? "";
  await disconnect(companyId);
  return json({ connected: false });
}
