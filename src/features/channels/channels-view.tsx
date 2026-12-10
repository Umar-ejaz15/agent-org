"use client";

import { useEffect, useState } from "react";
import { BookOpen, FlaskConical, Link2, Loader2, Settings2 } from "lucide-react";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { GoogleCard } from "@/features/channels/google-card";
import { api, errorText } from "@/lib/api-client";
import { cx, plain } from "@/lib/utils";
import type { Company, Connector, ConnectorPlatform } from "@/types/domain";

const DATA_CONNECTOR_PLATFORMS = new Set<ConnectorPlatform>(["serper", "apollo", "pexels", "github_token"]);
/** Platforms a company can connect in one click (sign in with the platform, handled through Zernio). */
const ONE_CLICK_PLATFORMS = new Set<ConnectorPlatform>(["linkedin", "facebook", "instagram", "x"]);
const SOCIAL_NOTICE: Record<string, { ok: boolean; text: (p: string) => string }> = {
  connected: { ok: true, text: (p) => `${p} is connected. Posts you approve will publish to it live.` },
  declined: { ok: false, text: (p) => `${p} was not connected. The sign in was cancelled or permission was not given.` },
  expired: { ok: false, text: (p) => `The ${p} sign in expired. Please press Connect again.` },
  failed: { ok: false, text: (p) => `${p} could not be connected. Please try again in a moment.` },
  not_set_up: { ok: false, text: () => "One click social connections are not switched on yet. The app owner needs to add ZERNIO_API_KEY." },
  unsupported: { ok: false, text: (p) => `${p} cannot be connected in one click yet.` },
};
const PLATFORM_LABEL: Record<string, string> = { linkedin: "LinkedIn", facebook: "Facebook", instagram: "Instagram", x: "X" };

const CONNECTOR_FIELDS: Record<
  ConnectorPlatform,
  {
    subtitle: string;
    devModeHint: string;
    steps: string[];
    fields: Array<{ key: string; label: string; placeholder: string; secret?: boolean }>;
  }
> = {
  linkedin: {
    subtitle: "Posts text AND finished Design PNGs to your LinkedIn profile or company page",
    devModeHint:
      "Create an app on LinkedIn Developer Portal, enable 'Share on LinkedIn' + 'Sign In with LinkedIn using OpenID Connect', and paste your Bearer Token & Author URN.",
    steps: [
      "Go to linkedin.com/developers/apps and create an app.",
      "Under Products, request 'Share on LinkedIn' and 'Sign In with LinkedIn using OpenID Connect'.",
      "Use LinkedIn's OAuth 2.0 Token Generator tool with scopes: openid, profile, w_member_social.",
      "Copy your Access Token and your Author URN (urn:li:person:YOUR_ID or urn:li:organization:ORG_ID).",
    ],
    fields: [
      { key: "accessToken", label: "OAuth access token", placeholder: "AQV...", secret: true },
      { key: "authorUrn", label: "Author URN", placeholder: "urn:li:person:XXXXXX or urn:li:organization:XXXXXX" },
    ],
  },
  facebook: {
    subtitle: "Posts captions and finished Design PNGs to your Facebook Page via Meta Graph API",
    devModeHint:
      "Works immediately in Meta Development Mode for your own Page. Generate a Page Access Token in Graph API Explorer.",
    steps: [
      "Open developers.facebook.com -> My Apps -> Create App (Business type).",
      "Open Tools -> Graph API Explorer, select your App, and grant pages_manage_posts + pages_read_engagement.",
      "Switch 'User or Page' to your Facebook Page and copy the Page Access Token and Page ID.",
    ],
    fields: [
      { key: "accessToken", label: "Meta Page access token", placeholder: "EAAB...", secret: true },
      { key: "pageId", label: "Facebook Page ID", placeholder: "e.g. 102938475610293" },
    ],
  },
  instagram: {
    subtitle: "Publishes finished Design PNGs + captions to your linked Instagram Business account",
    devModeHint:
      "Requires an Instagram Business or Creator account linked to your Facebook Page. Set CLOUDINARY_CLOUD_NAME in .env so Design PNGs are auto-hosted for Instagram.",
    steps: [
      "Link your Instagram Business/Creator account to your Facebook Page.",
      "In Meta Graph API Explorer, add permissions: instagram_basic, instagram_content_publish, pages_show_list.",
      "Query GET /me/accounts?fields=instagram_business_account to copy your IG Business Account ID.",
      "Paste the Meta Access Token and IG Business Account ID below.",
    ],
    fields: [
      { key: "accessToken", label: "Meta access token", placeholder: "EAAB...", secret: true },
      { key: "igUserId", label: "Instagram business account ID", placeholder: "e.g. 17841400000000000" },
      { key: "defaultImageUrl", label: "Fallback public image URL (optional)", placeholder: "https://..." },
    ],
  },
  x: {
    subtitle: "Posts short updates and launch threads directly to X (Twitter) via v2 API",
    devModeHint:
      "Create a Free/Basic app in developer.x.com, enable OAuth 2.0 with Read and Write permissions, and generate a User Access Token with tweet.write and users.read scopes.",
    steps: [
      "Go to developer.x.com -> Projects & Apps -> Create App.",
      "Under User authentication settings, enable OAuth 2.0 with Read and Write permissions.",
      "Generate a User Access Token with scopes: tweet.read, tweet.write, users.read.",
      "Paste the Bearer User Access Token below and click Test.",
    ],
    fields: [
      { key: "accessToken", label: "OAuth 2.0 User Access Token", placeholder: "Bearer token with tweet.write...", secret: true },
    ],
  },
  whatsapp: {
    subtitle: "Sends VIP broadcasts through the WhatsApp Business Cloud API",
    devModeHint:
      "Use Meta's free WhatsApp Cloud API Sandbox Test Number for instant broadcasts to verified recipient phones.",
    steps: [
      "In Meta Developer Portal, add the WhatsApp product to your app.",
      "Copy your temporary or permanent System User token and Phone Number ID.",
      "Add your recipient phone in E.164 format (e.g. 923001234567).",
    ],
    fields: [
      { key: "accessToken", label: "WhatsApp Cloud bearer token", placeholder: "EAAB...", secret: true },
      { key: "phoneNumberId", label: "Phone Number ID", placeholder: "e.g. 112233445566778" },
      { key: "recipientPhone", label: "Recipient phone, E.164 format", placeholder: "e.g. 923001234567" },
    ],
  },
  webhook: {
    subtitle: "Forwards signed posts + Design image URLs to n8n, Make, Zapier, Composio, or Postiz",
    devModeHint:
      "Paste any REST webhook URL to bridge 100+ external platforms (TikTok, Slack, HubSpot, Buffer, Postiz) with zero extra OAuth.",
    steps: [
      "Create a Webhook trigger in n8n, Make.com, Zapier, or Postiz.",
      "Copy the POST Webhook URL and paste it below.",
      "Switch mode to Live and click Test.",
    ],
    fields: [
      { key: "webhookUrl", label: "Webhook URL", placeholder: "https://your-n8n-or-make-endpoint" },
    ],
  },
  serper: {
    subtitle: "Unlocks real Google Search, Google LinkedIn dorking (HR), Google Lead discovery, and Google Images",
    devModeHint:
      "Serper.dev gives 2,500 free Google Search & Image queries right after signup — fastest way to unlock live LinkedIn candidate fetching and Google Images for websites.",
    steps: [
      "Sign up at serper.dev (2,500 free queries, no credit card needed).",
      "Copy your API Key from the dashboard.",
      "Paste it below, set mode to Live, and click Test.",
    ],
    fields: [
      { key: "apiKey", label: "Serper.dev API Key", placeholder: "Paste your X-API-KEY...", secret: true },
    ],
  },
  apollo: {
    subtitle: "Enriches Lead Generation with verified B2B companies, industries, and direct contacts",
    devModeHint:
      "Optional upgrade for the Lead Generation Agent. Even without Apollo, Lead Gen discovers real companies via OpenStreetMap, GitHub Orgs, and live website scraping.",
    steps: [
      "Sign in to app.apollo.io -> Settings -> Integrations -> API Keys.",
      "Create a new API key and paste it below.",
    ],
    fields: [
      { key: "apiKey", label: "Apollo.io API Key", placeholder: "Paste Apollo API key...", secret: true },
    ],
  },
  pexels: {
    subtitle: "Supplies curated editorial photography for Websites and Designs (falls back to free Openverse automatically)",
    devModeHint:
      "Both Pexels and Unsplash offer free high-limit API keys. Even without keys, Nizaam.ai uses zero-key Openverse CC photography automatically.",
    steps: [
      "Get a free Pexels key at pexels.com/api (200 requests/hour free).",
      "Optionally get a free Unsplash Access Key at unsplash.com/developers.",
      "Paste either or both keys below and click Test.",
    ],
    fields: [
      { key: "apiKey", label: "Pexels API Key (optional)", placeholder: "Pexels API key...", secret: true },
      { key: "unsplashKey", label: "Unsplash Access Key (optional)", placeholder: "Unsplash Access Key...", secret: true },
    ],
  },
  github_token: {
    subtitle: "Boosts live HR developer candidate fetching & tech lead org lookup from 60 to 5,000 requests/hour",
    devModeHint:
      "Public GitHub sourcing works right out of the box without a token. Adding a free classic Personal Access Token (no special scopes needed) prevents rate limits.",
    steps: [
      "Go to github.com/settings/tokens -> Generate new token (classic).",
      "Leave scopes unchecked (public read access only) and generate.",
      "Paste the ghp_... token below and click Test.",
    ],
    fields: [
      { key: "accessToken", label: "GitHub Personal Access Token", placeholder: "ghp_...", secret: true },
    ],
  },
};

const STATE = {
  connected_live: { label: "Live", tone: "ok", hint: "Active with your real credentials" },
  sandbox_ready: { label: "Sandbox", tone: "off", hint: "Safe demo mode" },
  disconnected: { label: "Optional / Built-in fallback", tone: "off", hint: "Not configured yet" },
} as const;

export function ChannelsView({
  company,
  connectors,
  onRefresh,
}: {
  company: Company;
  connectors: Connector[];
  onRefresh: () => Promise<void>;
}) {
  const [configuring, setConfiguring] = useState<Connector | null>(null);
  const [handleInput, setHandleInput] = useState("");
  const [modeInput, setModeInput] = useState<"live" | "sandbox">("sandbox");
  const [configInputs, setConfigInputs] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, { ok: boolean; message: string }>>({});
  const [showGuide, setShowGuide] = useState(false);
  const [socialNotice, setSocialNotice] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get("social");
    if (!result || !SOCIAL_NOTICE[result]) return;
    const label = PLATFORM_LABEL[params.get("platform") ?? ""] ?? "Your account";
    setSocialNotice({ ok: SOCIAL_NOTICE[result].ok, message: SOCIAL_NOTICE[result].text(label) });
    params.delete("social");
    params.delete("platform");
    window.history.replaceState(null, "", `${window.location.pathname}${params.toString() ? `?${params}` : ""}`);
  }, []);

  function openConfig(conn: Connector) {
    setConfiguring(conn);
    setSaveError(null);
    setHandleInput(conn.accountHandle);
    setModeInput(DATA_CONNECTOR_PLATFORMS.has(conn.platform) ? "live" : conn.mode);
    setConfigInputs({ ...(conn.config || {}) });
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!configuring) return;
    setSaving(true);
    setSaveError(null);
    try {
      const isData = DATA_CONNECTOR_PLATFORMS.has(configuring.platform);
      const hasAnyValue = Object.values(configInputs).some((v) => v && v.trim().length > 0);
      const finalMode = isData ? (hasAnyValue ? "live" : "sandbox") : modeInput;
      const finalStatus =
        finalMode === "live" ? "connected_live" : isData ? "disconnected" : "sandbox_ready";

      await api(`/api/connectors/${configuring.id}`, "PATCH", {
        accountHandle: handleInput,
        mode: finalMode,
        status: finalStatus,
        config: configInputs,
      });
      setResults(({ [configuring.id]: _old, ...rest }) => rest);
      setConfiguring(null);
      await onRefresh();
    } catch (err) {
      setSaveError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleTestConnector(conn: Connector) {
    setTestingId(conn.id);
    setResults(({ [conn.id]: _old, ...rest }) => rest);
    try {
      const data = await api(`/api/connectors/${conn.id}/test`, "POST");
      setResults((r) => ({
        ...r,
        [conn.id]: {
          ok: Boolean(data.testResult?.ok),
          message: data.testResult?.message || data.error || "Test finished",
        },
      }));
      await onRefresh();
    } catch (err) {
      setResults((r) => ({ ...r, [conn.id]: { ok: false, message: errorText(err) } }));
    } finally {
      setTestingId(null);
    }
  }

  const socialConnectors = connectors.filter((c) => !DATA_CONNECTOR_PLATFORMS.has(c.platform));
  const sourcingConnectors = connectors.filter((c) => DATA_CONNECTOR_PLATFORMS.has(c.platform));
  const liveCount = connectors.filter((c) => c.status === "connected_live").length;

  const renderList = (list: Connector[]) => (
    <>
    {socialNotice && list.some((c) => ONE_CLICK_PLATFORMS.has(c.platform)) ? (
      <div className="mb-3">
        <Notice tone={socialNotice.ok ? "ok" : "err"} onDismiss={() => setSocialNotice(null)}>
          {socialNotice.message}
        </Notice>
      </div>
    ) : null}
    <ul className="card">
      {list.map((conn) => {
        const meta = CONNECTOR_FIELDS[conn.platform];
        if (!meta) return null;
        const state = STATE[conn.status];
        const result = results[conn.id];
        return (
          <li key={conn.id} className="border-b border-line last:border-0">
            <div className="grid items-center gap-4 px-5 py-4 md:grid-cols-[minmax(0,1fr)_185px_auto]">
              <div className="flex min-w-0 items-start gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-page text-ink-2">
                  <BrandIcon platform={conn.platform} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-medium">{plain(conn.displayName)}</h3>
                  <p className="t-meta mt-0.5 [overflow-wrap:anywhere]">{conn.accountHandle}</p>
                  <p className="mt-1 text-[13px] text-ink-2">{meta.subtitle}</p>
                </div>
              </div>
              <div className="pl-14 md:pl-0">
                <p className="flex items-center gap-2 text-[14px] font-medium">
                  <span className="dot" data-tone={state.tone} />
                  <span className={cx(conn.status === "connected_live" && "text-signed")}>{state.label}</span>
                </p>
                <p className="text-[12px] text-ink-3">{state.hint}</p>
              </div>
              <div className="flex gap-2 pl-14 md:pl-0">
                {ONE_CLICK_PLATFORMS.has(conn.platform) ? (
                  <a
                    href={`/api/social/connect?companyId=${encodeURIComponent(company.id)}&platform=${conn.platform}`}
                    className="btn btn-primary"
                  >
                    <Link2 className="h-4 w-4" />
                    {conn.status === "connected_live" ? "Reconnect" : "Connect"}
                  </a>
                ) : null}
                <button onClick={() => openConfig(conn)} className="btn btn-secondary">
                  <Settings2 className="h-4 w-4" />
                  Set up
                </button>
                <button onClick={() => handleTestConnector(conn)} disabled={testingId === conn.id} className="btn btn-ghost">
                  {testingId === conn.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FlaskConical className="h-4 w-4" />}
                  {testingId === conn.id ? "Testing" : "Test"}
                </button>
              </div>
            </div>
            {result ? (
              <div className="px-5 pb-4">
                <Notice tone={result.ok ? "ok" : "err"} onDismiss={() => setResults(({ [conn.id]: _old, ...rest }) => rest)}>
                  {plain(result.message)}
                </Notice>
              </div>
            ) : conn.lastError ? (
              <p className="mx-5 mb-4 rounded-lg bg-danger-wash px-3 py-2 text-[13px] text-danger">{plain(conn.lastError)}</p>
            ) : null}
          </li>
        );
      })}
    </ul>
    </>
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Connectors & Channels"
        sub={`${liveCount} of ${connectors.length} connectors live for ${company.name}. Add credentials here or in .env — keys stay isolated per company.`}
      >
        <button type="button" onClick={() => setShowGuide((g) => !g)} className="btn btn-secondary">
          <BookOpen className="h-4 w-4" />
          {showGuide ? "Hide Setup Guide" : "How to add connectors"}
        </button>
      </PageHeader>

      {showGuide && (
        <section className="card enter space-y-4 p-6">
          <h2 className="t-section">Quick Connector Setup Guide</h2>
          <p className="text-[13.5px] text-ink-2">
            You can add any connector right here by clicking <strong>Set up</strong> on a row below, or by pasting the keys into{" "}
            <code className="rounded bg-raised px-1.5 py-0.5 text-[12px]">D:\agent-org\.env</code> and restarting the app.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-line bg-page p-4 text-[13px] space-y-1.5">
              <p className="font-semibold text-ink">1. Best High-Impact Connectors to Add First</p>
              <p className="text-ink-2"><strong>Serper.dev (Free 2,500 searches):</strong> Unlocks live Google LinkedIn candidate fetching (HR), Google B2B leads, and Google Images for websites.</p>
              <p className="text-ink-2"><strong>Pexels / Unsplash (Free):</strong> Premium editorial photos for websites and designs (zero-key Openverse works already).</p>
              <p className="text-ink-2"><strong>Cloudinary Cloud Name:</strong> You already have API Key + Secret set in .env — just add <code className="rounded bg-card px-1">CLOUDINARY_CLOUD_NAME</code> so Instagram/Facebook receive hosted Design PNGs automatically.</p>
            </div>
            <div className="rounded-xl border border-line bg-page p-4 text-[13px] space-y-1.5">
              <p className="font-semibold text-ink">2. Direct Social Posting Connectors</p>
              <p className="text-ink-2"><strong>LinkedIn:</strong> OAuth Access Token + Author URN (<code className="rounded bg-card px-1">urn:li:person:...</code>). Automatically attaches your finished Design PNG!</p>
              <p className="text-ink-2"><strong>Meta (Instagram + Facebook):</strong> Meta Page Access Token + Page ID / IG Business Account ID (works immediately in Meta Dev Mode).</p>
              <p className="text-ink-2"><strong>X (Twitter):</strong> OAuth 2.0 User Access Token with <code className="rounded bg-card px-1">tweet.write</code> scope.</p>
              <p className="text-ink-2"><strong>n8n / Make / Postiz Webhook:</strong> Paste 1 webhook URL to forward posts + Design images anywhere.</p>
            </div>
          </div>
        </section>
      )}

      <GoogleCard company={company} />

      <section className="space-y-3">
        <div>
          <h2 className="t-section">Social Publishing Connectors</h2>
          <p className="text-[13px] text-ink-3">Used by Social Media Agent and the 1-click Send Design to Social Media button.</p>
        </div>
        {renderList(socialConnectors)}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="t-section">Live Search, Sourcing & Photography Connectors</h2>
          <p className="text-[13px] text-ink-3">
            Power live HR LinkedIn/GitHub candidate fetching, B2B Lead Generation, and verified Website/Design photography. Free zero-key sources work automatically even before adding keys.
          </p>
        </div>
        {renderList(sourcingConnectors)}
      </section>

      {configuring && (
        <Dialog label={`Set up ${configuring.displayName}`} side="right" width={520} onClose={() => setConfiguring(null)}>
          <DialogHeader
            title={plain(configuring.displayName)}
            sub={`Used by ${company.name} only`}
            onClose={() => setConfiguring(null)}
            leading={
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-page text-ink-2">
                <BrandIcon platform={configuring.platform} className="h-[18px] w-[18px]" />
              </span>
            }
          />
          <form onSubmit={handleSaveConfig} className="space-y-5 p-6">
            {saveError && <Notice tone="err">{saveError}</Notice>}
            {!DATA_CONNECTOR_PLATFORMS.has(configuring.platform) && (
              <fieldset>
                <legend className="label">Publishing mode</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(["sandbox", "live"] as const).map((m) => (
                    <button
                      type="button"
                      key={m}
                      aria-pressed={modeInput === m}
                      onClick={() => setModeInput(m)}
                      className="toggle !h-10 justify-center"
                    >
                      {m === "sandbox" ? "Sandbox, safe demo" : "Live, real posts"}
                    </button>
                  ))}
                </div>
                {modeInput === "live" && (
                  <p className="mt-2 rounded-lg bg-waiting-wash px-3 py-2 text-[13px] text-waiting">
                    In live mode, signing a post publishes it directly to your real account.
                  </p>
                )}
              </fieldset>
            )}
            <label className="block">
              <span className="label">Account label or handle</span>
              <input className="field" value={handleInput} onChange={(e) => setHandleInput(e.target.value)} />
            </label>
            {CONNECTOR_FIELDS[configuring.platform].fields.map((f) => (
              <label key={f.key} className="block">
                <span className="label">{f.label}</span>
                <input
                  type={f.secret ? "password" : "text"}
                  autoComplete="off"
                  className="field font-mono !text-[13px]"
                  value={configInputs[f.key] ?? ""}
                  onChange={(e) => setConfigInputs({ ...configInputs, [f.key]: e.target.value })}
                  placeholder={f.placeholder}
                />
              </label>
            ))}
            <div className="space-y-2 rounded-xl border border-line bg-page p-3.5 text-[13px] leading-relaxed text-ink-2">
              <p className="font-semibold text-ink">Step-by-step setup</p>
              <ol className="list-decimal space-y-1 pl-4">
                {CONNECTOR_FIELDS[configuring.platform].steps.map((st, idx) => (
                  <li key={idx}>{st}</li>
                ))}
              </ol>
            </div>
            <button type="submit" disabled={saving} className="btn btn-primary btn-lg w-full">
              {saving ? "Saving" : "Save connector"}
            </button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
