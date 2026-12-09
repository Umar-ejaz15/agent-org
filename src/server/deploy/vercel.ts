import "server-only";

/**
 * Publishes a generated website to Vercel with the operator's token (VERCEL_TOKEN in .env).
 * Each company gets its own Vercel project, named from its slug, so every publish updates the same address.
 */
export function isVercelConfigured() {
  return Boolean(process.env.VERCEL_TOKEN?.trim());
}

export async function deployToVercel(params: { projectName: string; html: string }): Promise<{ url: string; id: string }> {
  const token = process.env.VERCEL_TOKEN?.trim();
  if (!token) throw new Error("Vercel is not connected yet.");
  const team = process.env.VERCEL_TEAM_ID?.trim();
  const qs = team ? `?teamId=${encodeURIComponent(team)}` : "";
  const name = params.projectName.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90) || "agentorg-site";

  const res = await fetch(`https://api.vercel.com/v13/deployments${qs}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      target: "production",
      files: [{ file: "index.html", data: params.html }],
      projectSettings: { framework: null, buildCommand: null, outputDirectory: null, installCommand: null },
    }),
    signal: AbortSignal.timeout(60000),
  });
  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    url?: string;
    alias?: string[];
    error?: { message?: string };
  };
  if (!res.ok || !data.url) throw new Error(data.error?.message || `Vercel returned ${res.status}.`);
  // Wait briefly for the build so the owner gets the public production address, not a protected preview URL.
  let alias = data.alias ?? [];
  for (let i = 0; i < 12 && data.id; i++) {
    const check = await fetch(`https://api.vercel.com/v13/deployments/${data.id}${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10000),
    }).then((r) => r.json() as Promise<{ readyState?: string; alias?: string[] }>).catch(() => null);
    if (check?.alias?.length) alias = check.alias;
    if (check?.readyState === "READY" && alias.length) break;
    if (check?.readyState === "ERROR") throw new Error("Vercel could not build the site.");
    await new Promise((r) => setTimeout(r, 1500));
  }
  const host = alias.find((a) => a.endsWith(".vercel.app")) ?? data.url;
  return { url: `https://${host}`, id: data.id ?? "" };
}
