"use client";

import { useSearchParams } from "next/navigation";
import { InboxView } from "@/features/inbox/inbox-view";
import { useCompanyRoute } from "@/features/workspace/use-company-route";

export function InboxScreen() {
  const { company, approvals, connectors, publishLogs, agents, workspace, go } = useCompanyRoute();
  const item = useSearchParams().get("item");
  if (!company) return null;
  return (
    <InboxView
      key={`${company.id}:${item ?? ""}`}
      company={company}
      approvals={approvals}
      connectors={connectors}
      publishLogs={publishLogs}
      agents={agents}
      vercelReady={!!workspace.data.health.vercelConfigured}
      initialId={item}
      forceSandbox={workspace.forceSandbox}
      onRefresh={workspace.refresh}
      onNewDirective={() => go("home")}
    />
  );
}
