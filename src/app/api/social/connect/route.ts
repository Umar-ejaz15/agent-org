import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { zernioConnectUrl, zernioPlatform, zernioProfileId, zernioReady } from "@/server/connectors/publish";

export const dynamic = "force-dynamic";

/** Starts "Connect LinkedIn / Facebook / Instagram / X" for one company: off to that platform's own sign in. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const companyId = url.searchParams.get("companyId") ?? "";
  const platform = url.searchParams.get("platform") ?? "";
  const company = (await repo.getCompany(companyId)) ?? null;
  if (!company) return NextResponse.json({ error: "Company not found." }, { status: 404 });
  const back = (result: string) =>
    NextResponse.redirect(new URL(`/app/${company.slug}/company?section=channels&social=${result}&platform=${platform}`, url.origin));
  if (!zernioReady()) return back("not_set_up");
  if (!zernioPlatform(platform)) return back("unsupported");

  try {
    const profileId = await zernioProfileId(company);
    const nonce = crypto.randomBytes(16).toString("hex");
    const callback = new URL("/api/social/callback", url.origin);
    callback.searchParams.set("state", `${nonce}.${company.id}.${platform}`);
    callback.searchParams.set("pid", profileId);
    const authUrl = await zernioConnectUrl(profileId, platform, callback.toString(), company.name);
    const res = NextResponse.redirect(authUrl);
    res.cookies.set("nizaam_social_state", nonce, { httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", path: "/", maxAge: 900 });
    return res;
  } catch (error) {
    console.error("[social] connect failed:", error);
    return back("failed");
  }
}
