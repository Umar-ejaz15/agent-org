"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { FormattedMarkdown } from "@/components/markdown/formatted-markdown";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Initials } from "@/components/ui/initials";
import { ProviderTag } from "@/components/ui/provider-tag";
import { useOperator } from "@/features/workspace/operator-context";
import { DEPARTMENT_NAME, DEPARTMENT_ORDER, PLATFORM_NAME } from "@/lib/constants";
import { shortModel } from "@/lib/models";
import { cx, money, plain, plural, seconds, splitName } from "@/lib/utils";
import type { Agent, ApprovalItem, Mission, MissionStep, OpenRouterModelOption } from "@/types/domain";

type SlipState = "queued" | "live" | "done" | "failed";

/** A request in flight or finished: who was chosen, what each person did, and what came back. */
export function RunPanel({
  mission,
  approvals,
  answer,
  running,
  startedAt,
  stepStartedAt,
  agents,
  modelCatalog,
  inboxHref,
}: {
  mission: Mission | null;
  approvals: ApprovalItem[];
  answer: string | null;
  running: boolean;
  startedAt: number;
  stepStartedAt: number;
  agents: Agent[];
  modelCatalog: OpenRouterModelOption[];
  inboxHref: (id?: string) => string;
}) {
  const operator = useOperator();
  const [pinned, setPinned] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [running]);
  useEffect(() => setPinned(null), [mission?.id]);

  if (!mission) {
    return (
      <div className="card flex items-center gap-3 p-5 text-[14px] text-ink-2" role="status">
        <Loader2 className="h-4 w-4 animate-spin" />
        Sending your request to the Chief of Staff
      </div>
    );
  }

  const steps = mission.steps;
  const plan = steps[0]?.artifactType === "routing_plan" || (steps.length === 1 && steps[0]?.department === "executive") ? steps[0] : null;
  const work = steps.filter((s) => s !== plan);
  const finished = !running && mission.status !== "running";
  const direct = !!mission.directAgentId;
  const chosen = work.filter((s) => s.artifactType !== "quality_check").map((s) => s.department);
  const idle = DEPARTMENT_ORDER.filter((d) => d !== "executive" && agents.some((a) => a.department === d) && !chosen.includes(d)).length;
  const stateOf = (s: MissionStep): SlipState =>
    s.status === "completed" ? "done" : s.status === "failed" ? "failed" : s.status === "running" && running ? "live" : "queued";
  // A long step (design) reports its progress while it runs; show that instead of the previous team's result.
  const lastDone = [...steps].reverse().find((s) => (s.status === "completed" || (s.status === "running" && running)) && s.outputMarkdown);
  const shown = steps.find((s) => s.id === pinned) ?? lastDone;
  const live = running ? steps.find((s) => s.status === "running") : undefined;
  const initials = (s: MissionStep) =>
    s.artifactType === "quality_check" ? "QA" : agents.find((a) => a.id === s.agentId)?.avatarInitials ?? splitName(s.agentName).first.slice(0, 2);
  const results = approvals.filter((a) => a.missionId === mission.id);
  const elapsed = running ? Math.max(0, now - startedAt) : mission.totalDurationMs;

  return (
    <section className="card enter" aria-live="polite">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-[18px] font-medium break-words">{plain(mission.title)}</h2>
          <p className="mt-1 line-clamp-2 text-[13px] text-ink-2">{plain(mission.objective)}</p>
        </div>
        <span className="flex shrink-0 items-center gap-2 text-[13px]">
          {running ? (
            <span className="flex items-center gap-1.5 font-medium text-co-ink">
              <span className="dot !bg-co-ink" />
              Working, {seconds(elapsed)}
            </span>
          ) : finished ? (
            <span className="flex items-center gap-1.5 text-signed">
              <Check className="h-4 w-4" />
              Done in {seconds(elapsed)}
            </span>
          ) : (
            <span className="text-danger">Stopped</span>
          )}
        </span>
      </header>

      {/* Who was chosen */}
      <div className="border-b border-line bg-page px-5 py-3 text-[13px] text-ink-2">
        {direct ? (
          <>Sent straight to <strong className="font-medium text-ink">{splitName(work[0]?.agentName ?? "").first}</strong>. {work.some((s) => s.artifactType === "quality_check") ? "Quality Check then verified every fact." : "Nobody else was involved."}</>
        ) : chosen.length === 0 && finished ? (
          <>The Chief of Staff answered this directly. No team was needed.</>
        ) : chosen.length === 0 ? (
          <>The Chief of Staff is choosing who should work on this</>
        ) : (
          <>
            Sent to{" "}
            {chosen.map((d, i) => (
              <span key={d}>
                <strong className="font-medium text-ink">{DEPARTMENT_NAME[d]}</strong>
                {i < chosen.length - 2 ? ", " : i === chosen.length - 2 ? " and " : ""}
              </span>
            ))}
            . {plural(idle, "other team")} stayed idle.
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)]">
        <ol className="border-b border-line lg:border-b-0 lg:border-r">
          {steps.map((s) => {
            const state = stateOf(s);
            const isPlan = s === plan;
            return (
              <li key={s.id} className="border-b border-line last:border-b-0">
                <button
                  type="button"
                  disabled={!s.outputMarkdown}
                  onClick={() => setPinned(s.id)}
                  aria-current={shown?.id === s.id ? "true" : undefined}
                  className={cx(
                    "grid w-full grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 text-left transition-colors",
                    shown?.id === s.id ? "bg-page" : "enabled:hover:bg-page"
                  )}
                >
                  <Initials text={initials(s)} state={state} label={`${DEPARTMENT_NAME[s.department]}, ${state}`} />
                  <span className="min-w-0">
                    <span className={cx("block text-[14px]", state === "queued" ? "text-ink-3" : "font-medium")}>
                      {splitName(s.agentName).first}
                    </span>
                    <span className="block truncate text-[12px] text-ink-3">
                      {isPlan
                        ? chosen.length ? "Chose the teams" : "Answered you"
                        : s.artifactType === "quality_check"
                        ? state === "done" ? "Checked every fact" : "Checking facts"
                        : state === "done" ? (s === work[work.length - 1] || work[work.length - 1]?.artifactType === "quality_check" && s === work[work.length - 2] ? "Delivered" : "Handed over") : state === "live" ? "Working" : "Up next"}
                      {operator && `, ${shortModel(s.modelUsed, modelCatalog)}`}
                    </span>
                  </span>
                  <span className={cx("t-meta", state === "live" && "!text-co-ink")}>
                    {state === "done" ? seconds(s.durationMs) : state === "live" ? seconds(Math.max(0, now - stepStartedAt)) : state === "failed" ? "Failed" : "Next"}
                  </span>
                </button>
                {state === "live" && <div className="live-track mx-4 mb-2" />}
              </li>
            );
          })}
        </ol>

        <div className="min-w-0 p-5">
          {live && (
            <p className="mb-4 flex items-center gap-2 text-[14px]">
              <Loader2 className="h-4 w-4 animate-spin text-co-ink" />
              <span className="font-medium">{splitName(live.agentName).first}</span>
              <span className="text-ink-2">
                {live === plan ? "is reading your request" : live.artifactType === "website" ? "is building your website" : live.department === "design" ? "is thinking it through, drafting and checking every option" : `is working: ${plain(live.promptSummary).slice(0, 90)}`}
              </span>
              <ProviderTag model={live.modelUsed} sandbox={mission.executionMode === "sandbox_simulated"} />
            </p>
          )}

          {finished && answer && !direct && chosen.length === 0 ? (
            <div className="enter">
              <FormattedMarkdown content={answer} size="lg" />
            </div>
          ) : shown ? (
            <article key={shown.id} className="enter">
              <p className="t-meta mb-3">
                {splitName(shown.agentName).first}
                {operator && `, ${seconds(shown.durationMs)}, ${money(shown.costUsd)}`}
              </p>
              <FormattedMarkdown content={shown.outputMarkdown} size="lg" reveal />
            </article>
          ) : (
            running && (
              <div className="space-y-3" role="status" aria-label="Waiting for the first result">
                <div className="skeleton h-4 w-2/5" />
                <div className="skeleton h-3 w-11/12" />
                <div className="skeleton h-3 w-4/5" />
              </div>
            )
          )}
        </div>
      </div>

      {finished &&
        results
          .filter((a) => a.artifact?.kind === "design")
          .map((a) => (
            <div key={`designs-${a.id}`} className="enter border-t border-line px-5 py-5">
              <p className="mb-3 text-[14px] font-medium">Design options</p>
              <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-4">
                {(a.artifact?.kind === "design" ? a.artifact.variants : []).map((v, i) => (
                  <Link key={i} href={inboxHref(a.id)} className="group block overflow-hidden rounded-lg border border-line bg-sunk">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/designs/${a.id}/${i}?v=${encodeURIComponent(a.revisionNotes ?? a.id)}`}
                      alt={`Option ${i + 1}, ${v.format}`}
                      loading="lazy"
                      className="block h-auto w-full transition-transform group-hover:scale-[1.02]"
                    />
                  </Link>
                ))}
              </div>
            </div>
          ))}

      {finished &&
        results
          .filter((a) => a.artifact?.kind === "website")
          .map((a) => (
            <div key={`site-${a.id}`} className="enter border-t border-line px-5 py-5">
              <p className="mb-3 text-[14px] font-medium">Website preview</p>
              <div className="relative h-[300px] overflow-hidden rounded-lg border border-line bg-white">
                <iframe
                  src={`/api/sites/${a.id}`}
                  title={a.title}
                  sandbox="allow-scripts"
                  className="pointer-events-none absolute left-0 top-0 origin-top-left"
                  style={{ width: 1280, height: 750, transform: "scale(0.4)" }}
                />
                <Link href={inboxHref(a.id)} className="absolute inset-0" aria-label="Open the website in your inbox" />
              </div>
            </div>
          ))}

      {finished &&
        results
          .filter((a) => a.artifact?.kind === "leads")
          .map((a) => {
            const pack = a.artifact?.kind === "leads" ? a.artifact.pack : null;
            if (!pack) return null;
            return (
              <div key={`leads-${a.id}`} className="enter border-t border-line px-5 py-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[14px] font-medium">
                    Verified Leads ({pack.leads.length} found · {pack.verifiedEmails} emails)
                  </p>
                  <div className="flex gap-2">
                    <a href={`/api/leads/${a.id}/excel`} className="btn btn-primary btn-sm">
                      Download Excel (.xlsx)
                    </a>
                    <Link href={inboxHref(a.id)} className="btn btn-secondary btn-sm">
                      Inspect all leads
                    </Link>
                  </div>
                </div>
                {pack.leads.length > 0 && (
                  <ul className="divide-y divide-line rounded-xl border border-line bg-page text-[13px]">
                    {pack.leads.slice(0, 4).map((l) => (
                      <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                        <span className="font-medium text-ink">{l.companyName}</span>
                        <span className="text-ink-2">{l.email || l.website || l.location}</span>
                        <span className="tag">{l.fitScore}/100 · {l.priority}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}

      {finished &&
        results
          .filter((a) => a.artifact?.kind === "hiring")
          .map((a) => {
            const plan = a.artifact?.kind === "hiring" ? a.artifact.plan : null;
            const people = plan?.sourcedCandidates ?? [];
            if (!plan) return null;
            return (
              <div key={`hiring-${a.id}`} className="enter border-t border-line px-5 py-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[14px] font-medium">
                    Fetched Candidates for {plan.role} ({people.length} real profiles)
                  </p>
                  <div className="flex gap-2">
                    <a href={`/api/hiring/${a.id}/excel`} className="btn btn-secondary btn-sm">
                      Excel (.xlsx)
                    </a>
                    <Link href={inboxHref(a.id)} className="btn btn-primary btn-sm">
                      View all candidates
                    </Link>
                  </div>
                </div>
                {people.length > 0 && (
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {people.slice(0, 4).map((c) => (
                      <li key={c.id} className="flex items-center gap-3 rounded-xl border border-line bg-page px-3.5 py-2.5 text-[13px]">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-card font-semibold text-[11px]">
                          {c.name.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-ink">{c.name}</span>
                          <span className="block truncate text-[12px] text-ink-3">{c.source} · {c.location} · {c.matchScore}/100</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}

      {finished && results.length > 0 && (
        <footer className="enter border-t border-line bg-waiting-wash px-5 py-4">
          <p className="mb-3 text-[15px] font-medium">
            {plural(results.length, "result")} {results.length === 1 ? "is" : "are"} in your inbox
          </p>
          <ul className="flex flex-wrap gap-2">
            {results.map((a) => (
              <li key={a.id}>
                <Link href={inboxHref(a.id)} className="btn btn-secondary btn-sm !bg-card">
                  <BrandIcon platform={a.platform} className="h-4 w-4" />
                  {PLATFORM_NAME[a.platform]}
                  <span className="max-w-[220px] truncate text-ink-3">{plain(a.title.replace(/^(Website|Designs|Hiring plan): /, ""))}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </li>
            ))}
          </ul>
        </footer>
      )}
    </section>
  );
}
