import { NextResponse } from "next/server";
import { repo } from "@/server/db/repository";
import { isOperator } from "@/server/auth/operator";
import { loadWorkspace } from "@/server/workspace/load-workspace";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    return NextResponse.json(await loadWorkspace(isOperator(request)));
  } catch (err) {
    console.error("[GET /api/workspace]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load workspace" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { action?: string };
    if (body.action === "reset_demo") {
      if (!isOperator(request)) {
        return NextResponse.json({ error: "Only the operator can reset the workspace." }, { status: 403 });
      }
      await repo.resetDemoData();
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to execute action" },
      { status: 500 }
    );
  }
}
