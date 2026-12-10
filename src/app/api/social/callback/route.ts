import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import type { ConnectorPlatform } from "@/types/domain";

export const dynamic = "force-dynamic";

/** The platform (through Zernio) sends the user back here once their account is connected. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const [nonce, companyId, platform] = (url.searchParams.get("state") ?? "").split(".");
  const cookie = request.headers.get("cookie")?.match(/nizaam_social_state=([a-f0-9]+)/)?.[1];
  const company = companyId ? await repo.getCompany(companyId) : null;
  const back = (result: string) => {
    const res = NextResponse.redirect(
      new URL(`/app/${company?.slug ?? ""}/company?section=channels&social=${result}&platform=${platform ?? ""}`, url.origin)
    );
    res.cookies.delete("nizaam_social_state");
    return res;
  };
  if (!company || !nonce || nonce !== cookie) return back("expired");
  if (url.searchParams.get("error") || !url.searchParams.get("connected")) return back("declined");

  const accountId = url.searchParams.get("accountId") ?? "";
  const username = url.searchParams.get("username") ?? "";
  const profileId = url.searchParams.get("profileId") || url.searchParams.get("pid") || "";
  const connector = await repo.getRawConnector(company.id, platform as ConnectorPlatform);
  if (!connector || !accountId) return back("failed");

  await repo.updateConnector(connector.id, {
    mode: "live",
    status: "connected_live",
    accountHandle: username ? `@${username.replace(/^@/, "")}` : connector.accountHandle,
    lastError: null,
    config: { zernioAccountId: accountId, zernioProfileId: profileId },
  });
  return back("connected");
}
