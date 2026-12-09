import { NextResponse } from "next/server";
import { maskConnectorForClient, repo } from "@/server/db/repository";
import { testConnectorConnection } from "@/server/connectors/publish";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const snap = await repo.getFullSnapshot();
    const rawConnector = snap.connectors.find((c) => c.id === id);
    if (!rawConnector) {
      return NextResponse.json({ error: "Connector not found" }, { status: 404 });
    }

    const testResult = await testConnectorConnection(rawConnector);
    const updated = await repo.updateConnector(id, {
      status: testResult.ok
        ? testResult.mode === "live"
          ? "connected_live"
          : "sandbox_ready"
        : "disconnected",
      accountHandle: testResult.accountLabel || rawConnector.accountHandle,
      lastTestedAt: new Date().toISOString(),
      lastError: testResult.ok ? null : testResult.message,
    });

    return NextResponse.json({
      testResult,
      connector: updated ? maskConnectorForClient(updated) : null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Connector test failed" },
      { status: 500 }
    );
  }
}
