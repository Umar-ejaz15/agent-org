"use client";

import Link from "next/link";
import { MessageSquarePlus, Sparkles } from "lucide-react";
import { Initials } from "@/components/ui/initials";
import { PageHeader } from "@/components/ui/page-header";
import { ProviderTag } from "@/components/ui/provider-tag";
import { useOperator } from "@/features/workspace/operator-context";
import { DEPARTMENT_GROUPS, DEPARTMENT_ICON, DEPARTMENT_NAME } from "@/lib/constants";
import { shortModel } from "@/lib/models";
import { cx, splitName } from "@/lib/utils";
import type { Agent, ApprovalItem, Company, Mission, OpenRouterModelOption } from "@/types/domain";

/** Focused 9-team roster with installed Agent Skills clearly displayed. */
export function TeamView({
  company,
  agents,
  missions,
  approvals,
  modelCatalog,
  askHref,
}: {
  company: Company;
  agents: Agent[];
  missions: Mission[];
  approvals: ApprovalItem[];
  modelCatalog: OpenRouterModelOption[];
  askHref: (agentId: string) => string;
}) {
  const operator = useOperator();
  const chief = agents.find((a) => a.department === "executive");
  const jobs = (a: Agent) =>
    missions.filter((m) =>
      m.steps.some((s) => s.agentId === a.id && s.artifactType !== "routing_plan" && s.artifactType !== "quality_check")
    ).length;
  const made = (a: Agent) => approvals.filter((x) => x.agentName === a.name).length;

  const Card = ({ a }: { a: Agent }) => {
    const Icon = DEPARTMENT_ICON[a.department];
    const n = jobs(a);
    const skills = a.skills ?? [];
    return (
      <li className="card flex flex-col p-4">
        <div className="flex items-start gap-3">
          <Initials text={a.avatarInitials} />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{splitName(a.name).first}</p>
            <p className="truncate text-[13px] text-ink-3">{splitName(a.name).title || a.roleTitle}</p>
          </div>
          <Icon className="h-4 w-4 shrink-0 text-ink-3" aria-hidden />
        </div>
        <p className="mt-3 flex-1 text-[13.5px] text-ink-2">{a.description}</p>
        {skills.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {skills.map((skill) => (
              <span key={skill} className="tag !h-6 !text-[11.5px]">
                <Sparkles className="h-3 w-3 text-orange" />
                {skill}
              </span>
            ))}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <span className="t-meta">
            {n ? `${n} job${n === 1 ? "" : "s"}${made(a) ? `, ${made(a)} delivered` : ""}` : "Ready"}
            {operator && `, ${shortModel(a.primaryModel, modelCatalog)}`}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {a.department === "social_media" && (
              <Link href={`/app/${company.slug}/social`} className="btn btn-marigold btn-sm">
                Open Posting Studio
              </Link>
            )}
            <Link href={askHref(a.id)} className="btn btn-secondary btn-sm">
              <MessageSquarePlus className="h-4 w-4" />
              Ask {splitName(a.name).first}
            </Link>
          </div>
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Team & Installed Skills"
        sub={`${agents.length} focused specialist teams work for ${company.name.replace(/\.$/, "")}. Every agent is loaded with domain skills and follows a structured Research -> Execution -> QA workflow.`}
      />

      {chief && (
        <section className="card flex flex-col gap-4 p-5 md:flex-row md:items-center">
          <Initials text={chief.avatarInitials} />
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {splitName(chief.name).first} <ProviderTag model={chief.primaryModel} />
            </p>
            <p className="mt-1 max-w-[82ch] text-[14px] text-ink-2">
              {chief.description}
            </p>
            {chief.skills && chief.skills.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {chief.skills.map((s) => (
                  <span key={s} className="tag !h-6 !text-[11.5px]">
                    <Sparkles className="h-3 w-3 text-orange" />
                    {s}
                  </span>
                ))}
              </div>
            )}
          </div>
          <Link href={askHref(chief.id)} className="btn btn-secondary shrink-0">
            <MessageSquarePlus className="h-4 w-4" />
            Ask {splitName(chief.name).first}
          </Link>
        </section>
      )}

      {DEPARTMENT_GROUPS.map((g) => {
        const people = g.departments.flatMap((d) => agents.filter((a) => a.department === d));
        if (!people.length) return null;
        return (
          <section key={g.label}>
            <h2 className="t-section mb-1">{g.label}</h2>
            <p className="mb-3 text-[13px] text-ink-3">{g.departments.map((d) => DEPARTMENT_NAME[d]).join(", ")}</p>
            <ul className={cx("grid grid-cols-1 gap-4 sm:grid-cols-2", people.length >= 3 ? "xl:grid-cols-3" : "xl:grid-cols-2")}>
              {people.map((a) => (
                <Card key={a.id} a={a} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
