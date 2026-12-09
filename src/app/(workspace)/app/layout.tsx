import { AppShell } from "@/features/workspace/app-shell";
import { WorkspaceProvider } from "@/features/workspace/workspace-provider";
import { isOperatorSession } from "@/server/auth/operator";
import { loadWorkspace } from "@/server/workspace/load-workspace";

/**
 * The workspace data is loaded here on the server, so the first paint already has it.
 * This layout sits above [company], so live mission streams survive company switches.
 */
export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const initial = await loadWorkspace(await isOperatorSession());
  return (
    <WorkspaceProvider initial={initial}>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
