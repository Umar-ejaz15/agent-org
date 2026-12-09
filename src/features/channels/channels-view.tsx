"use client";

import { useState } from "react";
import { FlaskConical, Loader2, Settings2 } from "lucide-react";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { GoogleCard } from "@/features/channels/google-card";
import { api, errorText } from "@/lib/api-client";
import { cx, plain } from "@/lib/utils";
import type { Company, Connector, ConnectorPlatform } from "@/types/domain";

const CONNECTOR_FIELDS: Record<
  ConnectorPlatform,
  {
    subtitle: string;
    devModeHint: string;
    fields: Array<{ key: string; label: string; placeholder: string; secret?: boolean }>;
  }
> = {
  linkedin: {
    subtitle: "Posts to your profile or company page through the LinkedIn API",
    devModeHint:
      "Create an app on LinkedIn Developer Portal, enable 'Share on LinkedIn' + 'Sign In with LinkedIn using OpenID Connect', and paste your Bearer Token & urn:li:person:... URN.",
    fields: [
      { key: "accessToken", label: "OAuth access token", placeholder: "AQV...", secret: true },
      { key: "authorUrn", label: "Author URN", placeholder: "urn:li:person:XXXXXX or urn:li:organization:XXXXXX" },
    ],
  },
  facebook: {
    subtitle: "Posts to your Facebook Page through the Graph API",
    devModeHint:
      "Works immediately in Meta Development Mode for your own Facebook Page without waiting 20 days for App Review. Generate a Page Access Token in Graph API Explorer.",
    fields: [
      { key: "accessToken", label: "Meta Page access token", placeholder: "EAAB...", secret: true },
      { key: "pageId", label: "Facebook Page ID", placeholder: "e.g. 102938475610293" },
    ],
  },
  instagram: {
    subtitle: "Posts to an Instagram professional account linked to a Meta Page",
    devModeHint:
      "Requires an Instagram Business/Creator account linked to your Facebook Page. Works immediately in Meta Dev Mode for your own account.",
    fields: [
      { key: "accessToken", label: "Meta access token", placeholder: "EAAB...", secret: true },
      { key: "igUserId", label: "Instagram business account ID", placeholder: "e.g. 17841400000000000" },
      { key: "defaultImageUrl", label: "Default public image URL", placeholder: "https://..." },
    ],
  },
  whatsapp: {
    subtitle: "Sends broadcasts through the WhatsApp Business Cloud API",
    devModeHint:
      "Use Meta's free WhatsApp Cloud API Sandbox Test Number for instant stage demos. Add your personal phone as a verified test recipient.",
    fields: [
      { key: "accessToken", label: "WhatsApp Cloud bearer token", placeholder: "EAAB...", secret: true },
      { key: "phoneNumberId", label: "Phone Number ID", placeholder: "e.g. 112233445566778" },
      { key: "recipientPhone", label: "Recipient phone, E.164 format", placeholder: "e.g. 923001234567" },
    ],
  },
  webhook: {
    subtitle: "Forwards signed posts to Composio, Postiz, n8n or Zapier",
    devModeHint:
      "Drop any REST webhook URL to bridge 100+ external tools (Slack, X, TikTok, GitHub, HubSpot) with zero extra OAuth boilerplate.",
    fields: [
      { key: "webhookUrl", label: "Webhook URL", placeholder: "https://your-n8n-or-composio-endpoint" },
    ],
  },
};

const STATE = {
  connected_live: { label: "Live", tone: "ok", hint: "Signed posts go to the real account" },
  sandbox_ready: { label: "Sandbox", tone: "off", hint: "Publishing is simulated" },
  disconnected: { label: "Off", tone: "off", hint: "Not set up yet" },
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

  function openConfig(conn: Connector) {
    setConfiguring(conn);
    setSaveError(null);
    setHandleInput(conn.accountHandle);
    setModeInput(conn.mode);
    setConfigInputs({ ...(conn.config || {}) });
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!configuring) return;
    setSaving(true);
    setSaveError(null);
    try {
      await api(`/api/connectors/${configuring.id}`, "PATCH", {
        accountHandle: handleInput,
        mode: modeInput,
        status: modeInput === "live" ? "connected_live" : "sandbox_ready",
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

  const liveCount = connectors.filter((c) => c.status === "connected_live").length;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Channels"
        sub={`${liveCount} of ${connectors.length} channels post for real at ${company.name}. Keys stay with this company.`}
      />

      <GoogleCard company={company} />

      <ul className="card">
        {connectors.map((conn) => {
          const meta = CONNECTOR_FIELDS[conn.platform];
          const state = STATE[conn.status];
          const result = results[conn.id];
          return (
            <li key={conn.id} className="border-b border-line last:border-0">
              <div className="grid items-center gap-4 px-5 py-4 md:grid-cols-[minmax(0,1fr)_180px_auto]">
                <div className="flex min-w-0 items-start gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-page text-ink-2">
                    <BrandIcon platform={conn.platform} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-medium">{plain(conn.displayName)}</h2>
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

      <p className="max-w-[80ch] text-[13px] text-ink-2">
        You can post for real before Meta App Review. Meta Development Mode, with your own Page, linked Instagram
        account and WhatsApp test number, and LinkedIn Share on LinkedIn both publish to your own accounts straight away.
      </p>

      {configuring && (
        <Dialog label={`Set up ${configuring.displayName}`} side="right" width={500} onClose={() => setConfiguring(null)}>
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
            <fieldset>
              <legend className="label">Publishing</legend>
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
                  In live mode, signing a draft posts it to the real account.
                </p>
              )}
            </fieldset>
            <label className="block">
              <span className="label">Account name or handle</span>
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
            <p className="rounded-lg border border-line bg-page p-3 text-[13px] leading-relaxed text-ink-2">
              {plain(CONNECTOR_FIELDS[configuring.platform].devModeHint)}
            </p>
            <button type="submit" disabled={saving} className="btn btn-primary btn-lg w-full">
              {saving ? "Saving" : "Save channel"}
            </button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
