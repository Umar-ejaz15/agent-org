"use client";

import { BrandBrainView } from "@/features/brand-brain/brand-brain-view";
import { useCompanyRoute } from "@/features/workspace/use-company-route";

export function BrandBrainScreen() {
  const { company, memories, workspace } = useCompanyRoute();
  if (!company) return null;
  return <BrandBrainView key={company.id} company={company} memories={memories} onRefresh={workspace.refresh} />;
}
