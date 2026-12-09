import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { completeConnection } from "@/server/google/google";

export const dynamic = "force-dynamic";

/** Google sends the owner back here after they agree. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const [nonce, companyId] = (url.searchParams.get("state") ?? "").split(".");
  const cookie = request.headers.get("cookie")?.match(/agentorg_google_state=([a-f0-9]+)/)?.[1];
  const company = companyId ? await repo.getCompany(companyId) : null;
  const back = (result: string) => {
    const res = NextResponse.redirect(new URL(`/app/${company?.slug ?? ""}/company?section=channels&google=${result}`, url.origin));
    res.cookies.delete("agentorg_google_state");
    return res;
  };
  if (!company || !nonce || nonce !== cookie) return back("expired");
  if (url.searchParams.get("error")) return back("declined");
  const code = url.searchParams.get("code");
  if (!code) return back("expired");
  try {
    await completeConnection(company.id, code, url.origin);
    return back("connected");
  } catch (error) {
    console.error("[google] connection failed:", error);
    return back("failed");
  }
}
