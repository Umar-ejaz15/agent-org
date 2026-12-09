"use client";

import { ChannelsView } from "@/features/channels/channels-view";
import { useCompanyRoute } from "@/features/workspace/use-company-route";

export function ChannelsScreen() {
  const { company, connectors, workspace } = useCompanyRoute();
  if (!company) return null;
  return <ChannelsView key={company.id} company={company} connectors={connectors} onRefresh={workspace.refresh} />;
}
