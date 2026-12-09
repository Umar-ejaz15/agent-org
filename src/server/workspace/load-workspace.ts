import "server-only";
import { cache } from "react";
import { maskConnectorForClient, repo } from "@/server/db/repository";
import {
  getDeepSeekBalance,
  getOpenRouterKeyInfo,
  isDeepSeekConfigured,
  isOpenRouterConfigured,
} from "@/server/ai/model-router";
import { getConfiguredEnvConnectors } from "@/server/connectors/publish";
import { OPENROUTER_MODEL_CATALOG } from "@/server/db/seed-data";
import { isStorageConfigured } from "@/server/storage/files";
import { isCloudinaryConfigured } from "@/server/media/cloudinary";
import {
  clientHealth,
  operatorConfigured,
  redactAgent,
  redactApproval,
  redactMission,
} from "@/server/auth/operator";
import { forStream } from "@/server/missions/mission-engine";
import { publishDuePosts } from "@/server/approvals/publish-post";
import { isVercelConfigured } from "@/server/deploy/vercel";
import type { SystemHealth, WorkspacePayload } from "@/types/domain";

/**
 * Everything the workspace UI needs, shaped for the viewer.
 * Clients never receive models, keys, costs or balances. Cached per request, so the layout
 * and a page asking for it in the same render share one database round trip.
 */
export const loadWorkspace = cache(async (operator: boolean): Promise<WorkspacePayload> => {
  // Scheduled posts go out the first time anyone opens the workspace after their time.
  await publishDuePosts().catch((err) => console.warn("[Schedule]", err));
  const [snapshot, openRouterKeyInfo, deepseekBalance] = await Promise.all([
    repo.getFullSnapshot(),
    operator ? getOpenRouterKeyInfo() : null,
    operator ? getDeepSeekBalance() : null,
  ]);

  const health: SystemHealth = {
    databaseMode: repo.isNeon() ? "neon_postgres" : "local_sandbox",
    openRouterConfigured: isOpenRouterConfigured(),
    deepseekConfigured: isDeepSeekConfigured(),
    deepseekBalance,
    storageConfigured: isStorageConfigured(),
    cloudinaryConfigured: isCloudinaryConfigured(),
    vercelConfigured: isVercelConfigured(),
    demoResilienceEnabled: true,
    openRouterKeyInfo,
    configuredEnvConnectors: getConfiguredEnvConnectors(),
  };

  const connectors = snapshot.connectors.map(maskConnectorForClient);
  // Website HTML is served by /api/sites/[id], not shipped with every page load.
  snapshot.approvals = snapshot.approvals.map(forStream);

  if (!operator) {
    return {
      ...snapshot,
      agents: snapshot.agents.map(redactAgent),
      missions: snapshot.missions.map(redactMission),
      approvals: snapshot.approvals.map(redactApproval),
      connectors,
      health: clientHealth(health),
      modelCatalog: [],
      viewer: "client",
      operatorAvailable: operatorConfigured(),
    };
  }

  return {
    ...snapshot,
    connectors,
    health,
    modelCatalog: OPENROUTER_MODEL_CATALOG,
    viewer: "operator",
    operatorAvailable: true,
  };
});
