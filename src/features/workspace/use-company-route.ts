"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback } from "react";
import { companyHref, type NavTab } from "@/features/workspace/navigation";
import { useCompanyScope, useWorkspace } from "@/features/workspace/workspace-provider";

/** The company in the URL with its rows, plus a navigate helper scoped to it. */
export function useCompanyRoute() {
  const { company: slug } = useParams<{ company: string }>();
  const router = useRouter();
  const scope = useCompanyScope(slug);
  const workspace = useWorkspace();
  const go = useCallback((tab: NavTab) => router.push(companyHref(slug, tab)), [router, slug]);
  return { ...scope, slug, workspace, router, go };
}
