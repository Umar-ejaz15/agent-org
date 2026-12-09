import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { publishDuePosts } from "@/server/approvals/publish-post";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Cron trigger endpoint to publish scheduled social posts whose scheduledFor timestamp has passed.
 * When CRON_SECRET is set, requires Authorization: Bearer <CRON_SECRET> (Vercel Cron standard).
 * When CRON_SECRET is unset, requires a signed-in Clerk user session — never unauthenticated.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret) {
    const header = request.headers.get("authorization") || "";
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    const a = Buffer.from(token);
    const b = Buffer.from(secret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json({ error: "Unauthorized cron caller." }, { status: 401 });
    }
  } else {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Sign in or configure CRON_SECRET." }, { status: 401 });
    }
  }
  const publishedCount = await publishDuePosts();
  return NextResponse.json({ ok: true, publishedCount, ranAt: new Date().toISOString() });
}
