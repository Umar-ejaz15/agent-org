"use client";

import { useCompanyRoute } from "@/features/workspace/use-company-route";
import { SocialStudioView } from "@/features/social/social-studio-view";
import { companyHref } from "@/features/workspace/navigation";

export function SocialStudioScreen() {
  const { company, agents, approvals, connectors, workspace } = useCompanyRoute();
  if (!company) return null;

  const designAgent = agents.find((a) => a.department === "design");
  const askDesignHref = designAgent
    ? `${companyHref(company.slug, "home")}?agent=${designAgent.id}`
    : companyHref(company.slug, "home");

  return (
    <SocialStudioView
      company={company}
      approvals={approvals}
      connectors={connectors}
      onRefresh={workspace.refresh}
      askDesignHref={askDesignHref}
      channelsHref={`${companyHref(company.slug, "company")}?section=channels`}
    />
  );
}
