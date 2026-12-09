"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { OperatorContext } from "@/features/workspace/operator-context";
import { useMissionRuns, type MissionRequest, type MissionRun } from "@/features/missions/use-mission-runs";
import type { WorkspacePayload } from "@/types/domain";

interface WorkspaceContextValue {
  data: WorkspacePayload;
  operator: boolean;
  /** Re-reads the workspace after a change. Keeps showing the last data if the request fails. */
  refresh: () => Promise<void>;
  refreshError: string | null;
  clearRefreshError: () => void;
  forceSandbox: boolean;
  setForceSandbox: (value: boolean) => void;
  missionRuns: Record<string, MissionRun>;
  startMission: (request: MissionRequest) => Promise<boolean>;
  clearMissionError: (companyId: string) => void;
  createCompanyOpen: boolean;
  setCreateCompanyOpen: (open: boolean) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return value;
}

/**
 * Holds the workspace data loaded by the server layout. It sits above the [company] segment,
 * so switching pages or companies never drops a live mission stream.
 */
export function WorkspaceProvider({ initial, children }: { initial: WorkspacePayload; children: React.ReactNode }) {
  const [data, setData] = useState(initial);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [forceSandbox, setForceSandbox] = useState(false);
  const [createCompanyOpen, setCreateCompanyOpen] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/workspace", { cache: "no-store" });
      if (!res.ok) throw new Error("The workspace could not be refreshed.");
      setData((await res.json()) as WorkspacePayload);
      setRefreshError(null);
    } catch (err) {
      setRefreshError(err instanceof Error ? err.message : "Workspace error");
    }
  }, []);

  const { runs, start, clearError } = useMissionRuns(refresh);
  const operator = data.viewer === "operator";

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      data,
      operator,
      refresh,
      refreshError,
      clearRefreshError: () => setRefreshError(null),
      forceSandbox: operator && forceSandbox,
      setForceSandbox,
      missionRuns: runs,
      startMission: start,
      clearMissionError: clearError,
      createCompanyOpen,
      setCreateCompanyOpen,
    }),
    [data, operator, refresh, refreshError, forceSandbox, runs, start, clearError, createCompanyOpen]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      <OperatorContext.Provider value={operator}>{children}</OperatorContext.Provider>
    </WorkspaceContext.Provider>
  );
}

/** The company named in the URL, plus its rows. */
export function useCompanyScope(slug: string) {
  const { data } = useWorkspace();
  return useMemo(() => {
    const company = data.companies.find((c) => c.slug === slug) ?? null;
    const id = company?.id;
    return {
      company,
      agents: data.agents.filter((a) => a.companyId === id),
      missions: data.missions.filter((m) => m.companyId === id),
      approvals: data.approvals.filter((a) => a.companyId === id),
      connectors: data.connectors.filter((c) => c.companyId === id),
      memories: data.memories.filter((m) => m.companyId === id),
      publishLogs: data.publishLogs.filter((l) => l.companyId === id),
    };
  }, [data, slug]);
}
