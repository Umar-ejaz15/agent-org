"use client";

import { ModelsView } from "@/features/models/models-view";
import { APP_BASE } from "@/features/workspace/navigation";
import { useCompanyRoute } from "@/features/workspace/use-company-route";

export function ModelsScreen() {
  const { company, agents, workspace, router } = useCompanyRoute();
  if (!company) return null;
  const { data, forceSandbox, setForceSandbox, refresh } = workspace;
  return (
    <ModelsView
      key={company.id}
      company={company}
      agents={agents}
      modelCatalog={data.modelCatalog}
      health={data.health}
      forceSandbox={forceSandbox}
      onToggleForceSandbox={() => setForceSandbox(!forceSandbox)}
      onRefresh={refresh}
      onAfterReset={() => router.push(APP_BASE)}
    />
  );
}
