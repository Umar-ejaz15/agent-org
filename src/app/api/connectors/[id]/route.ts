import { NextResponse } from "next/server";
import { z } from "zod";
import { maskConnectorForClient, repo } from "@/server/db/repository";
import { assertSafePublicHttpUrl } from "@/server/security/url-guard";

const patchConnectorSchema = z.object({
  accountHandle: z.string().max(160).optional(),
  mode: z.enum(["live", "sandbox"]).optional(),
  status: z.enum(["connected_live", "sandbox_ready", "disconnected"]).optional(),
  config: z.record(z.string().max(60), z.string().max(2000)).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parsed = patchConnectorSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid connector configuration", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { accountHandle, config } = parsed.data;
    if (config?.webhookUrl?.trim() && !config.webhookUrl.includes("••••")) {
      assertSafePublicHttpUrl(config.webhookUrl, "Webhook URL");
    }
    if (config?.defaultImageUrl?.trim()) {
      assertSafePublicHttpUrl(config.defaultImageUrl, "Default image URL");
    }

    const mode = parsed.data.mode === "live" ? "live" : "sandbox";
    const status = parsed.data.status ?? (mode === "live" ? "connected_live" : "sandbox_ready");

    const updated = await repo.updateConnector(id, {
      ...(accountHandle !== undefined ? { accountHandle: accountHandle.trim() } : {}),
      mode,
      status,
      ...(config !== undefined ? { config } : {}),
      lastError: null,
    });

    if (!updated) {
      return NextResponse.json({ error: "Connector not found" }, { status: 404 });
    }
    return NextResponse.json({ connector: maskConnectorForClient(updated) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update connector" },
      { status: 400 }
    );
  }
}
