import { NextResponse } from "next/server";
import {
  checkOperatorKey,
  isOperator,
  OPERATOR_COOKIE,
  operatorConfigured,
  operatorToken,
} from "@/server/auth/operator";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return NextResponse.json({ operator: isOperator(request), configured: operatorConfigured() });
}

export async function POST(request: Request) {
  if (!operatorConfigured()) {
    return NextResponse.json(
      { error: "Operator access is off. Set OPERATOR_KEY in .env.local (12 characters or more) and restart the server." },
      { status: 503 }
    );
  }
  const body = (await request.json().catch(() => ({}))) as { key?: string };
  if (!body.key || !checkOperatorKey(body.key)) {
    return NextResponse.json({ error: "That operator key is not correct." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(OPERATOR_COOKIE, operatorToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(request.url).protocol === "https:",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(OPERATOR_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
