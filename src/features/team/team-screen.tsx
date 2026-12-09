"use client";

import { TeamView } from "@/features/team/team-view";
import { companyHref } from "@/features/workspace/navigation";
import { useCompanyRoute } from "@/features/workspace/use-company-route";

export function TeamScreen() {
  const { company, agents, missions, approvals, workspace } = useCompanyRoute();
  if (!company) return null;
  return (
    <TeamView
      company={company}
      agents={agents}
      missions={missions}
      approvals={approvals}
      modelCatalog={workspace.data.modelCatalog}
      askHref={(agentId) => `${companyHref(company.slug)}?agent=${agentId}`}
    />
  );
}
