import { NextResponse } from "next/server";
import { maskConnectorForClient, repo } from "@/server/db/repository";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const mode = body.mode === "live" ? "live" : "sandbox";
    const status =
      body.status ?? (mode === "live" ? "connected_live" : "sandbox_ready");

    const updated = await repo.updateConnector(id, {
      accountHandle: body.accountHandle,
      mode,
      status,
      config: body.config,
      lastError: null,
    });

    if (!updated) {
      return NextResponse.json({ error: "Connector not found" }, { status: 404 });
    }
    return NextResponse.json({ connector: maskConnectorForClient(updated) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update connector" },
      { status: 500 }
    );
  }
}
