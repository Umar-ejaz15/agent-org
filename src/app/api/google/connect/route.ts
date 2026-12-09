import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { consentUrl, googleConfigured } from "@/server/google/google";

export const dynamic = "force-dynamic";

/** Starts "Connect Google" for one company: off to Google's own consent screen. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const companyId = url.searchParams.get("companyId") ?? "";
  const company = (await repo.getCompany(companyId)) ?? null;
  if (!company) return NextResponse.json({ error: "Company not found." }, { status: 404 });
  if (!googleConfigured()) {
    return NextResponse.redirect(new URL(`/app/${company.slug}/company?section=channels&google=not_set_up`, url.origin));
  }
  const nonce = crypto.randomBytes(16).toString("hex");
  const res = NextResponse.redirect(consentUrl(url.origin, `${nonce}.${company.id}`));
  res.cookies.set("agentorg_google_state", nonce, { httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", path: "/", maxAge: 600 });
  return res;
}
