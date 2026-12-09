"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { Composer } from "@/features/home/composer";
import { RunPanel } from "@/features/home/run-panel";
import { BrandIcon } from "@/components/ui/brand-icon";
import { useOperator } from "@/features/workspace/operator-context";
import { DELIVERABLE_NAME, deliverableOf, DEPARTMENT_NAME } from "@/lib/constants";
import { cx, money, plain, splitName } from "@/lib/utils";
import type { MissionRun } from "@/features/missions/use-mission-runs";
import type { Agent, ApprovalItem, Company, DeliverableKind, Mission, OpenRouterModelOption, RequestAttachment } from "@/types/domain";

function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

const ONE: Record<DeliverableKind, string> = { post: "post", website: "website", design: "design set", hiring: "candidate list", leads: "lead sheet", document: "document" };
const MANY: Record<DeliverableKind, string> = { post: "posts", website: "websites", design: "design sets", hiring: "candidate lists", leads: "lead sheets", document: "documents" };

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function HomeView({
  company,
  companies,
  agents,
  missions,
  approvals,
  allApprovals,
  allMissions,
  modelCatalog,
  run,
  viewed,
  storageReady,
  initialAgentId,
  initialText,
  inboxHref,
  companyHref,
  onAsk,
  onView,
  onOpenCreateCompany,
}: {
  company: Company;
  companies: Company[];
  agents: Agent[];
  missions: Mission[];
  approvals: ApprovalItem[];
  allApprovals: ApprovalItem[];
  allMissions: Mission[];
  modelCatalog: OpenRouterModelOption[];
  run: MissionRun | undefined;
  viewed: Mission | null;
  storageReady: boolean;
  initialAgentId: string | null;
  initialText: string | null;
  inboxHref: (id?: string) => string;
  companyHref: (slug: string) => string;
  onAsk: (request: { objective: string; agentId: string | null; attachments: RequestAttachment[] }) => Promise<boolean>;
  onView: (mission: Mission | null) => void;
  onOpenCreateCompany: () => void;
}) {
  const operator = useOperator();
  const pending = approvals.filter((a) => a.status === "pending" || a.status === "revision_requested");
  const byKind = (Object.keys(DELIVERABLE_NAME) as DeliverableKind[])
    .map((k) => ({ k, n: pending.filter((a) => deliverableOf(a.platform) === k).length }))
    .filter((x) => x.n > 0);
  const running = !!run?.running;
  const hasRun = !!run && (run.running || !!run.mission || !!run.error);
  // With nothing running, the latest request stays on screen so the page never opens empty.
  const shownPast = viewed ?? (hasRun ? null : missions[0] ?? null);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[14px] text-ink-3" suppressHydrationWarning>{greeting()}</p>
          <h1 className="mt-1 font-display text-[40px] font-semibold leading-[1.02] tracking-[-0.035em]">
            What should <span className="serif-i">{company.name}</span> get done?
          </h1>
          <p className="mt-3 max-w-[64ch] text-[16px] text-ink-2">
            Ask in plain words. The Chief of Staff sends it only to the teams that are needed, and everything they make comes
            back to your inbox for approval.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <Composer
            key={company.id}
            company={company}
            agents={agents}
            busy={running}
            storageReady={storageReady}
            initialAgentId={initialAgentId}
            initialText={initialText}
            onSubmit={async (r) => {
              onView(null);
              return onAsk(r);
            }}
          />

          {run?.error && !viewed && <p className="rounded-lg border border-[#f3c7c1] bg-danger-wash px-4 py-3 text-[14px] text-danger">{run.error}</p>}
          {shownPast ? (
            <RunPanel
              mission={shownPast}
              approvals={approvals}
              answer={shownPast.steps.length === 1 && shownPast.steps[0].department === "executive" ? shownPast.steps[0].outputMarkdown : null}
              running={false}
              startedAt={0}
              stepStartedAt={0}
              agents={agents}
              modelCatalog={modelCatalog}
              inboxHref={inboxHref}
            />
          ) : (
            hasRun &&
            run && (
              <RunPanel
                mission={run.mission}
                approvals={[...run.approvals, ...approvals.filter((a) => !run.approvals.some((x) => x.id === a.id))]}
                answer={run.answer}
                running={run.running}
                startedAt={run.startedAt}
                stepStartedAt={run.stepStartedAt}
                agents={agents}
                modelCatalog={modelCatalog}
                inboxHref={inboxHref}
              />
            )
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <section className="card">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <h2 className="t-section">Waiting for you</h2>
              <span className="t-figure text-[13px] text-waiting">{pending.length || ""}</span>
            </div>
            {pending.length === 0 ? (
              <p className="px-5 py-6 text-[14px] text-ink-2">Nothing to review. Ask for something and it lands here.</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-x-4 gap-y-1 border-b border-line px-5 py-2.5 text-[13px] text-ink-2">
                  {byKind.map(({ k, n }) => (
                    <span key={k}>
                      <span className="t-figure text-ink">{n}</span> {n === 1 ? ONE[k] : MANY[k]}
                    </span>
                  ))}
                </div>
                <ul>
                  {pending.slice(0, 5).map((item) => (
                    <li key={item.id} className="border-b border-line last:border-0">
                      <Link href={inboxHref(item.id)} className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-page">
                        <BrandIcon platform={item.platform} className="mt-0.5 h-4 w-4 text-ink-3" />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 text-[14px] font-medium">{plain(item.title)}</span>
                          <span className="t-meta mt-0.5 block" suppressHydrationWarning>
                            {splitName(item.agentName).first}, {ago(item.createdAt)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="border-t border-line p-3">
                  <Link href={inboxHref()} className="btn btn-secondary w-full">
                    Open inbox
                  </Link>
                </div>
              </>
            )}
          </section>

          <section className="card">
            <h2 className="t-section border-b border-line px-5 py-3.5">Recent requests</h2>
            {missions.length === 0 ? (
              <p className="px-5 py-6 text-[14px] text-ink-2">Nothing yet. Your requests are kept here.</p>
            ) : (
              <ul className="max-h-[420px] overflow-y-auto">
                {missions.slice(0, 12).map((m) => {
                  const teams = m.steps.filter((s) => s.artifactType !== "routing_plan" && s.artifactType !== "quality_check").map((s) => DEPARTMENT_NAME[s.department]);
                  return (
                    <li key={m.id} className="border-b border-line last:border-0">
                      <button
                        disabled={running}
                        onClick={() => {
                          onView(m);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        aria-current={viewed?.id === m.id}
                        className={cx(
                          "block w-full px-5 py-3 text-left transition-colors disabled:opacity-50",
                          viewed?.id === m.id ? "bg-co-wash" : "hover:bg-page"
                        )}
                      >
                        <span className="block text-[14px] font-medium break-words">{plain(m.title)}</span>
                        <span className="t-meta mt-0.5 block truncate" suppressHydrationWarning>
                          {teams.length ? teams.join(", ") : "Answered by the Chief of Staff"}, {ago(m.createdAt)}
                          {operator && `, ${money(m.totalCostUsd)}`}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      <section className="card">
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="t-section">Your companies</h2>
          <button onClick={onOpenCreateCompany} className="btn btn-secondary btn-sm">
            <Plus className="h-4 w-4" />
            New company
          </button>
        </div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {companies.map((c) => {
            const waiting = allApprovals.filter((a) => a.companyId === c.id && (a.status === "pending" || a.status === "revision_requested")).length;
            const done = allApprovals.filter((a) => a.companyId === c.id && (a.status === "published" || a.status === "approved")).length;
            const asks = allMissions.filter((m) => m.companyId === c.id).length;
            const active = c.id === company.id;
            return (
              <li key={c.id} className="border-b border-line sm:border-r [&:nth-child(2n)]:sm:border-r-0 lg:[&:nth-child(2n)]:border-r lg:[&:nth-child(3n)]:border-r-0">
                <Link
                  href={companyHref(c.slug)}
                  aria-current={active ? "page" : undefined}
                  className={cx("flex items-center gap-3 px-5 py-4 transition-colors", active ? "bg-co-wash" : "hover:bg-page")}
                >
                  <span className="h-8 w-8 shrink-0 rounded-lg border border-line" style={{ background: c.brandColor }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{c.name}</span>
                    <span className="block truncate text-[13px] text-ink-3">{c.industry}</span>
                  </span>
                  <span className="text-right text-[12px] text-ink-3">
                    <span className={cx("t-figure block text-[14px]", waiting ? "text-waiting" : "text-ink")}>{waiting}</span>
                    waiting
                  </span>
                  <span className="hidden text-right text-[12px] text-ink-3 sm:block">
                    <span className="t-figure block text-[14px] text-ink">{done}</span>
                    done
                  </span>
                  <span className="sr-only">{asks} requests</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
