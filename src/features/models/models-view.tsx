"use client";

import { useState } from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
import { BrandIcon } from "@/components/ui/brand-icon";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { ProviderTag } from "@/components/ui/provider-tag";
import { api, errorText } from "@/lib/api-client";
import { BudgetCard } from "@/features/models/budget-card";
import { DEPARTMENT_ICON, DEPARTMENT_NAME, DEPARTMENT_ORDER } from "@/lib/constants";
import { isDeepSeek, isFreeModel, shortModel } from "@/lib/models";
import { cx, money, splitName } from "@/lib/utils";
import type { Agent, Company, OpenRouterModelOption, SystemHealth } from "@/types/domain";

const ENV_TEMPLATE = `# Neon Postgres (optional, the app runs on a local file without it)
DATABASE_URL=""

# DeepSeek, paid, used for models named deepseek:...
DEEPSEEK_API_KEY="sk-..."

# OpenRouter, AgentOrg only ever calls free models with this key
OPENROUTER_API_KEY="sk-or-v1-..."
OPENROUTER_SITE_URL="http://localhost:3001"
OPENROUTER_APP_NAME="AgentOrg OS"

# Optional channel defaults (or set them per company in Channels)
LINKEDIN_ACCESS_TOKEN=""
LINKEDIN_AUTHOR_URN=""
META_PAGE_ACCESS_TOKEN=""
META_FACEBOOK_PAGE_ID=""
META_INSTAGRAM_ACCOUNT_ID=""
WHATSAPP_ACCESS_TOKEN=""
WHATSAPP_PHONE_NUMBER_ID=""
WHATSAPP_DEFAULT_RECIPIENT=""`;

export function ModelsView({
  company,
  agents,
  modelCatalog,
  health,
  forceSandbox,
  onToggleForceSandbox,
  onRefresh,
  onAfterReset,
}: {
  company: Company;
  agents: Agent[];
  modelCatalog: OpenRouterModelOption[];
  health: SystemHealth;
  forceSandbox: boolean;
  onToggleForceSandbox: () => void;
  onRefresh: () => Promise<void>;
  onAfterReset: () => void;
}) {
  const [applyingPreset, setApplyingPreset] = useState<"free" | "pro" | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [copiedEnv, setCopiedEnv] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  async function guard(task: () => Promise<void>, done?: string) {
    setMessage(null);
    try {
      await task();
      if (done) setMessage({ tone: "ok", text: done });
    } catch (err) {
      setMessage({ tone: "err", text: errorText(err) });
    }
  }

  async function applyPreset(preset: "free" | "pro") {
    setApplyingPreset(preset);
    await guard(
      async () => {
        await api("/api/agents", "PUT", { companyId: company.id, preset });
        await onRefresh();
      },
      preset === "free"
        ? "Every department now runs on a free OpenRouter model, with DeepSeek as backup."
        : "Every department now runs on DeepSeek, with free models as backup."
    );
    setApplyingPreset(null);
  }

  async function updateAgentModel(agent: Agent, primaryModel: string) {
    setUpdatingId(agent.id);
    await guard(async () => {
      await api(`/api/agents/${agent.id}`, "PATCH", { primaryModel });
      await onRefresh();
    });
    setUpdatingId(null);
  }

  const neon = health.databaseMode === "neon_postgres";

  async function handleResetDemo() {
    setResetting(true);
    await guard(async () => {
      await api("/api/workspace", "POST", { action: "reset_demo" });
      await onRefresh();
      onAfterReset();
    }, neon ? "Missing demo records restored. Existing Neon data was kept." : "Demo workspace reset to its starting state.");
    setResetting(false);
  }

  async function copyEnv() {
    await guard(async () => {
      await navigator.clipboard.writeText(ENV_TEMPLATE);
      setCopiedEnv(true);
      setTimeout(() => setCopiedEnv(false), 2000);
    });
  }

  const allFree = agents.length > 0 && agents.every((a) => isFreeModel(a.primaryModel));
  const allDeepSeek = agents.length > 0 && agents.every((a) => isDeepSeek(a.primaryModel));
  const sorted = [...agents].sort(
    (a, b) => DEPARTMENT_ORDER.indexOf(a.department) - DEPARTMENT_ORDER.indexOf(b.department)
  );
  const paid = modelCatalog.filter((m) => m.tier === "pro");
  const free = modelCatalog.filter((m) => m.tier === "free");

  return (
    <div className="space-y-8">
      <PageHeader title="Models and keys" sub={`Which model does each job at ${company.name}, and which key pays for it.`} />

      {message && (
        <Notice tone={message.tone} onDismiss={() => setMessage(null)}>
          {message.text}
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="card p-5">
          <div className="flex items-center gap-2.5">
            <BrandIcon platform="deepseek" className="h-[18px] w-[18px] text-ink-2" />
            <h2 className="t-section">DeepSeek</h2>
            <span className="ml-auto flex items-center gap-1.5 text-[13px] text-ink-2">
              <span className="dot" data-tone={health.deepseekConfigured ? "ok" : "off"} />
              {health.deepseekConfigured ? "Key connected" : "No key"}
            </span>
          </div>
          <p className="t-figure mt-5 text-[28px] leading-none">
            {health.deepseekBalance ? money(health.deepseekBalance.total) : "No balance"}
          </p>
          <p className="mt-1.5 text-[13px] text-ink-3">Balance on your DeepSeek account</p>
          <p className="mt-4 border-t border-line pt-4 text-[13px] text-ink-2">
            Paid per use. V4.1 Flash costs about $0.30 per million input tokens and $1.20 per million output at peak, so a
            full mission costs well under a cent.
          </p>
        </section>

        <section className="card p-5">
          <div className="flex items-center gap-2.5">
            <BrandIcon platform="openrouter" className="h-[18px] w-[18px] text-ink-2" />
            <h2 className="t-section">OpenRouter</h2>
            <span className="ml-auto flex items-center gap-1.5 text-[13px] text-ink-2">
              <span className="dot" data-tone={health.openRouterConfigured ? "ok" : "off"} />
              {health.openRouterConfigured ? "Key connected" : "No key"}
            </span>
          </div>
          <p className="t-figure mt-5 text-[28px] leading-none">$0</p>
          <p className="mt-1.5 text-[13px] text-ink-3">Free models only, every request capped at zero cost</p>
          <p className="mt-4 border-t border-line pt-4 text-[13px] text-ink-2">
            Free models are often rate limited. When that happens the request moves to DeepSeek, then to sandbox output,
            so a live demo never stalls.
          </p>
        </section>

        <BudgetCard company={company} />

        <section className="card p-5">
          <h2 className="t-section">Stage safety</h2>
          <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-line bg-page px-4 py-3">
            <span>
              <span className="block text-[14px] font-medium">Force sandbox</span>
              <span className="block text-[12px] text-ink-3">Scripted output, no keys used</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={forceSandbox}
              aria-label="Force sandbox"
              onClick={onToggleForceSandbox}
              className={cx("relative h-5 w-9 shrink-0 rounded-full transition-colors", forceSandbox ? "bg-ink" : "bg-sunk")}
            >
              <span
                className={cx(
                  "absolute left-0 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
                  forceSandbox ? "translate-x-[18px]" : "translate-x-0.5"
                )}
              />
            </button>
          </div>
          <ul className="mt-4 space-y-2 text-[13px] text-ink-2">
            {[
              { on: neon, text: neon ? "Neon Postgres database" : "Local file database. Run neon deploy for Neon" },
              { on: !!health.storageConfigured, text: health.storageConfigured ? "Neon file storage for documents" : "File storage not set up" },
              { on: !!health.cloudinaryConfigured, text: health.cloudinaryConfigured ? "Cloudinary hosts post cards" : "Cloudinary needs its cloud name" },
            ].map((r) => (
              <li key={r.text} className="flex items-center gap-2">
                <span className="dot" data-tone={r.on ? "ok" : "off"} />
                {r.text}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <h2 className="t-section">Routing</h2>
          <div className="flex rounded-lg border border-line bg-page p-0.5" role="group" aria-label="Apply to every department">
            {[
              { id: "pro" as const, label: "All on DeepSeek", on: allDeepSeek },
              { id: "free" as const, label: "All on free models", on: allFree },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => applyPreset(p.id)}
                disabled={applyingPreset !== null}
                aria-pressed={p.on}
                className={cx(
                  "h-8 rounded-md px-3 text-[13px] transition-colors",
                  p.on ? "bg-card font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)]" : "text-ink-2 hover:text-ink"
                )}
              >
                {applyingPreset === p.id ? "Applying" : p.label}
              </button>
            ))}
          </div>
        </div>
        <ul>
          {sorted.map((ag) => {
            const Icon = DEPARTMENT_ICON[ag.department];
            const chain = (ag.fallbackModels.length ? ag.fallbackModels : ["openrouter/free"]).filter((m) => m !== ag.primaryModel);
            return (
              <li
                key={ag.id}
                className="grid items-center gap-x-5 gap-y-2 border-b border-line px-5 py-3 last:border-0 md:grid-cols-[200px_minmax(0,280px)_minmax(0,1fr)_auto]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Icon className="h-4 w-4 text-ink-3" />
                  <span className="min-w-0">
                    <span className="block text-[14px] font-medium">{DEPARTMENT_NAME[ag.department]}</span>
                    <span className="block truncate text-[12px] text-ink-3">{splitName(ag.name).first}</span>
                  </span>
                </div>
                <select
                  aria-label={`Model for ${ag.name}`}
                  value={ag.primaryModel}
                  disabled={updatingId === ag.id}
                  onChange={(e) => updateAgentModel(ag, e.target.value)}
                  className="field min-w-0"
                >
                  {!modelCatalog.some((m) => m.id === ag.primaryModel) && (
                    <option value={ag.primaryModel}>{ag.primaryModel}</option>
                  )}
                  <optgroup label="DeepSeek, your paid key">
                    {paid.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="OpenRouter, free models only">
                    {free.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
                <p className="min-w-0 text-[12px] text-ink-3 [overflow-wrap:anywhere]">
                  If it fails: {chain.map((m) => shortModel(m, modelCatalog)).join(", then ")}
                </p>
                <span className="justify-self-start md:justify-self-end">
                  <ProviderTag model={ag.primaryModel} />
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="card min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
            <div>
              <h2 className="t-section">.env.local template</h2>
              <p className="text-[12px] text-ink-3">Your real keys are already in agent-org/.env.local. Restart the server after changes.</p>
            </div>
            <button onClick={copyEnv} className="btn btn-secondary btn-sm">
              {copiedEnv ? <Check className="h-4 w-4 text-signed" /> : <Copy className="h-4 w-4" />}
              {copiedEnv ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="overflow-x-auto bg-page px-5 py-4 font-mono text-[12px] leading-relaxed text-ink-2">{ENV_TEMPLATE}</pre>
        </section>

        <section className="card self-start p-5">
          <h2 className="t-section">Stage reset</h2>
          <p className="mt-2 text-[13px] text-ink-2">
            {neon
              ? "On Neon this only restores missing demo records. It does not erase companies, missions or edits."
              : "Returns the demo to three companies, their teams, their brand brains and a fresh inbox. Anything you added is erased."}
          </p>
          <ConfirmButton
            onConfirm={handleResetDemo}
            disabled={resetting}
            confirmLabel={neon ? "Click again to restore" : "Click again to erase and reset"}
            className="mt-4 w-full border-[#f1cdc8]"
          >
            <RotateCcw className={cx("h-4 w-4", resetting && "animate-spin")} />
            {resetting ? "Resetting" : "Reset demo workspace"}
          </ConfirmButton>
        </section>
      </div>
    </div>
  );
}
