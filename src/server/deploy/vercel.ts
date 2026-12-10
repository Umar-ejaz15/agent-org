import "server-only";

/**
 * Publishes a generated website to Vercel with the operator's token (VERCEL_TOKEN in .env).
 * Each company gets its own Vercel project, named from its slug, so every publish updates the same address.
 */
/** The token without stray quotes or spaces, which are easy to paste into a dashboard by mistake. */
function vercelToken() {
  return (process.env.VERCEL_TOKEN ?? "").trim().replace(/^["']+|["']+$/g, "").trim();
}

export function isVercelConfigured() {
  return Boolean(vercelToken());
}

type DeployFile = { file: string; data: string };

/**
 * Publishes a site. When React files are given, Vercel installs and builds them as a Vite project;
 * otherwise the plain HTML page is served as is.
 */
export async function deployToVercel(params: {
  projectName: string;
  html?: string;
  files?: DeployFile[];
  framework?: "vite" | null;
}): Promise<{ url: string; id: string; ready: boolean }> {
  const token = vercelToken();
  if (!token) throw new Error("Vercel is not connected yet. Add VERCEL_TOKEN to the environment.");
  const team = process.env.VERCEL_TEAM_ID?.trim().replace(/^["']+|["']+$/g, "");
  const qs = team ? `?teamId=${encodeURIComponent(team)}` : "";
  const name = params.projectName.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90) || "nizaam-site";
  const isReact = Boolean(params.files?.length) && params.framework === "vite";
  const files = params.files?.length ? params.files : [{ file: "index.html", data: params.html ?? "" }];

  const res = await fetch(`https://api.vercel.com/v13/deployments${qs}${qs ? "&" : "?"}skipAutoDetectionConfirmation=1`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      target: "production",
      files,
      projectSettings: isReact
        ? { framework: "vite", buildCommand: "npm run build", installCommand: "npm install", outputDirectory: "dist" }
        : { framework: null, buildCommand: null, outputDirectory: null, installCommand: null },
    }),
    signal: AbortSignal.timeout(60000),
  });
  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    url?: string;
    alias?: string[];
    error?: { message?: string; invalidToken?: boolean };
  };
  if (data.error?.invalidToken) {
    throw new Error("Vercel rejected VERCEL_TOKEN. Paste the token again in the project's Environment Variables (no quotes, nothing extra), then redeploy.");
  }
  if (!res.ok || !data.url) throw new Error(data.error?.message || `Vercel returned ${res.status}.`);
  // Wait for the build so the owner gets the public production address, not a protected preview URL.
  // A React build (npm install + vite build) usually takes 20 to 60 seconds.
  let alias = data.alias ?? [];
  let ready = false;
  const deadline = Date.now() + (isReact ? 110000 : 20000);
  while (data.id && Date.now() < deadline) {
    const check = await fetch(`https://api.vercel.com/v13/deployments/${data.id}${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10000),
    }).then((r) => r.json() as Promise<{ readyState?: string; alias?: string[]; errorMessage?: string }>).catch(() => null);
    if (check?.alias?.length) alias = check.alias;
    if (check?.readyState === "READY") { ready = true; if (alias.length) break; }
    if (check?.readyState === "ERROR" || check?.readyState === "CANCELED") {
      throw new Error(check.errorMessage ? `Vercel could not build the site: ${check.errorMessage}` : "Vercel could not build the site.");
    }
    await new Promise((r) => setTimeout(r, 2500));
  }
  const host = alias.find((a) => a.endsWith(".vercel.app")) ?? (ready ? data.url : `${name}.vercel.app`);
  return { url: `https://${host}`, id: data.id ?? "", ready };
}
