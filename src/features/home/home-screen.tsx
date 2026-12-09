"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { HomeView } from "@/features/home/home-view";
import { companyHref } from "@/features/workspace/navigation";
import { useCompanyRoute } from "@/features/workspace/use-company-route";
import type { Mission } from "@/types/domain";

export function HomeScreen() {
  const { company, agents, missions, approvals, workspace } = useCompanyRoute();
  const params = useSearchParams();
  const [viewed, setViewed] = useState<Mission | null>(null);
  if (!company) return null;
  const { data, missionRuns, startMission, forceSandbox, setCreateCompanyOpen } = workspace;
  return (
    <HomeView
      company={company}
      companies={data.companies}
      agents={agents}
      missions={missions}
      approvals={approvals}
      allApprovals={data.approvals}
      allMissions={data.missions}
      modelCatalog={data.modelCatalog}
      run={missionRuns[company.id]}
      viewed={viewed}
      storageReady={data.health.storageConfigured !== false}
      initialAgentId={params.get("agent")}
      initialText={params.get("ask")}
      inboxHref={(id) => `${companyHref(company.slug, "inbox")}${id ? `?item=${id}` : ""}`}
      companyHref={(slug) => companyHref(slug)}
      onAsk={({ objective, agentId, attachments }) =>
        startMission({ companyId: company.id, objective, agentId, attachments, forceSandbox })
      }
      onView={setViewed}
      onOpenCreateCompany={() => setCreateCompanyOpen(true)}
    />
  );
}
