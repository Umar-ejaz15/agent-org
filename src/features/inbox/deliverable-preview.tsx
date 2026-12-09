"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, Monitor, Smartphone } from "lucide-react";
import { FormattedMarkdown } from "@/components/markdown/formatted-markdown";
import { cx } from "@/lib/utils";
import type { ApprovalItem, HiringPlan } from "@/types/domain";

const FORMAT_LABEL = { square: "Square post", story: "Story", banner: "Banner", poster: "Poster" } as const;
const FORMAT_RATIO = { square: "1 / 1", story: "9 / 16", banner: "3 / 1", poster: "1240 / 1754" } as const;

/** Live preview of a generated website, in a sandboxed frame. */
export function WebsitePreview({ item }: { item: ApprovalItem }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const src = `/api/sites/${item.id}?v=${encodeURIComponent(item.revisionNotes ?? "")}`;
  const deployUrl = item.artifact?.kind === "website" ? item.artifact.deployUrl : null;
  // The desktop view renders the page at a real 1280 px width, then scales it to fit the column.
  const frameBox = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  useEffect(() => {
    const el = frameBox.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBoxWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const DESKTOP = 1280;
  const HEIGHT = 640;
  const scale = device === "desktop" && boxWidth ? Math.min(1, boxWidth / DESKTOP) : 1;
  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-lg border border-line bg-card p-0.5" role="group" aria-label="Preview size">
          {(["desktop", "mobile"] as const).map((d) => (
            <button
              key={d}
              aria-pressed={device === d}
              onClick={() => setDevice(d)}
              className={cx(
                "flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px]",
                device === d ? "bg-raised font-medium text-ink" : "text-ink-2 hover:text-ink"
              )}
            >
              {d === "desktop" ? <Monitor className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
              {d === "desktop" ? "Desktop" : "Phone"}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={src} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
            <ExternalLink className="h-4 w-4" />
            Open full screen
          </a>
          <a href={`/api/sites/${item.id}?download=1`} className="btn btn-secondary btn-sm">
            <Download className="h-4 w-4" />
            HTML file
          </a>
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border border-line-strong bg-white shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
        <div className="flex items-center gap-2 border-b border-line bg-raised px-3 py-2">
          <span className="flex gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-[#d4d4cf]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#d4d4cf]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#d4d4cf]" />
          </span>
          <span className="t-meta min-w-0 flex-1 truncate rounded-md bg-card px-2.5 py-1">
            {deployUrl ? deployUrl.replace(/^https:\/\//, "") : "Local preview, not public yet"}
          </span>
        </div>
        <div ref={frameBox} className={cx("flex overflow-hidden bg-sunk", device === "desktop" ? "justify-start" : "justify-center")} style={{ height: HEIGHT }}>
          {device === "desktop" ? (
            <iframe
              key={src}
              src={src}
              title={item.title}
              sandbox="allow-scripts allow-popups allow-forms"
              style={{ width: DESKTOP, height: HEIGHT / scale, transform: `scale(${scale})`, transformOrigin: "top left" }}
              className="block shrink-0 self-start bg-white"
            />
          ) : (
            <iframe
              key={`${src}-m`}
              src={src}
              title={item.title}
              sandbox="allow-scripts allow-popups allow-forms"
              className="block h-full w-[390px] border-x border-line bg-white"
            />
          )}
        </div>
      </div>
    </div>
  );
}

export function DesignPreview({ item }: { item: ApprovalItem }) {
  const variants = item.artifact?.kind === "design" ? item.artifact.variants : [];
  const [open, setOpen] = useState(0);
  const [failed, setFailed] = useState(false);
  const v = variants[open];
  if (!v) return null;
  const key = encodeURIComponent(item.revisionNotes ?? item.id);
  return (
    <div className="w-full space-y-4">
      <div className="flex justify-center rounded-xl bg-sunk p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          onError={() => setFailed(true)}
          onLoad={() => setFailed(false)}
          key={`${open}-${key}`}
          src={`/api/designs/${item.id}/${open}?v=${key}`}
          alt={`${FORMAT_LABEL[v.format]}: ${v.headline}`}
          style={{ aspectRatio: FORMAT_RATIO[v.format] }}
          className="enter max-h-[480px] w-auto max-w-full rounded-md bg-card object-contain shadow-[0_2px_10px_rgba(0,0,0,0.12)]"
        />
      </div>
      {failed && (
        <p className="rounded-lg bg-danger-wash px-3 py-2 text-[13px] text-danger">
          This image could not be drawn. Refresh the page; if it stays blank, restart the app with pnpm dev.
        </p>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {variants.map((x, i) => (
          <li key={i}>
            <button
              onClick={() => setOpen(i)}
              aria-pressed={open === i}
              className={cx(
                "block w-full overflow-hidden rounded-lg border bg-card text-left transition-colors",
                open === i ? "border-co-ink ring-2 ring-co-soft" : "border-line hover:border-line-strong"
              )}
            >
              <span className="flex h-24 items-center justify-center bg-raised p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/designs/${item.id}/${i}?v=${key}`} alt="" className="max-h-full max-w-full object-contain" loading="lazy" />
              </span>
              <span className="block px-2.5 py-2 text-[12px]">
                <span className="block font-medium">Option {i + 1}</span>
                <span className="text-ink-3">{FORMAT_LABEL[x.format]}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <a href={`/api/designs/${item.id}/${open}?download=1`} className="btn btn-secondary btn-sm">
        <Download className="h-4 w-4" />
        Download option {open + 1}
      </a>
    </div>
  );
}

/**
 * Real people, found where they already list themselves: search links for each city, opened in a new tab.
 * Nothing here is invented; the owner sees live public profiles on each site.
 */
function sourcingLinks(role: string, city: string) {
  const q = encodeURIComponent;
  const keyword = role.replace(/\b(senior|junior|lead|head of|principal|intern)\b/gi, "").replace(/\s+/g, " ").trim() || role;
  const links = [
    { label: "LinkedIn", url: `https://www.linkedin.com/search/results/people/?keywords=${q(`${keyword} ${city}`)}` },
    { label: "Google", url: `https://www.google.com/search?q=${q(`site:linkedin.com/in "${keyword}" "${city}"`)}` },
  ];
  if (/develop|engineer|program|react|node|python|java|stack|devops|data|software|mobile|web/i.test(role)) {
    const tech = (role.match(/react|node|python|java|flutter|kotlin|swift|php|laravel|django|go|rust|typescript/i)?.[0] ?? "").toLowerCase();
    links.push({
      label: "GitHub",
      url: `https://github.com/search?q=${q(`location:"${city}"${tech ? ` language:${tech === "react" || tech === "node" ? "typescript" : tech}` : ""}`)}&type=users`,
    });
  }
  if (/design|ux|ui|graphic|brand|illustrat/i.test(role)) {
    links.push({ label: "Behance", url: `https://www.behance.net/search/users?search=${q(`${keyword} ${city}`)}` });
  }
  return links;
}

const DEPTH_TONE = { High: "ok", Medium: "wait", Low: "off" } as const;
const VERDICT_TONE = { Interview: "ok", Maybe: "wait", Pass: "off" } as const;

export function HiringPreview({ item }: { item: ApprovalItem }) {
  if (item.artifact?.kind !== "hiring") return null;
  const plan: HiringPlan = item.artifact.plan;
  return (
    <div className="w-full max-w-[860px] space-y-5 rounded-xl border border-line bg-white p-6 sm:p-8">
      <header>
        <p className="t-meta">Hiring plan by {item.agentName.replace(/\s*\(.*\)$/, "")}</p>
        <h2 className="mt-1 text-[24px] font-semibold tracking-tight">{plan.role}</h2>
        <p className="mt-2 max-w-[70ch] text-ink-2">{plan.summary}</p>
        <p className="mt-3 inline-flex items-center gap-2 rounded-lg bg-co-wash px-3 py-1.5 text-[14px]">
          Best city to hire in: <strong>{plan.recommendedCity}</strong>
        </p>
      </header>

      <section>
        <h3 className="t-section mb-2">Where the talent is</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-line text-[12px] text-ink-3">
                <th className="py-2 pr-3 font-medium">City</th>
                <th className="px-3 py-2 font-medium">Talent</th>
                <th className="px-3 py-2 font-medium">Monthly salary, estimate</th>
                <th className="px-3 py-2 font-medium">Time to hire</th>
                <th className="py-2 pl-3 font-medium">Where to find them</th>
              </tr>
            </thead>
            <tbody>
              {plan.cities.map((c) => (
                <tr key={c.city} className={cx("border-b border-line align-top last:border-0", c.city === plan.recommendedCity && "bg-co-wash")}>
                  <td className="py-2.5 pr-3">
                    <span className="font-medium">{c.city}</span>
                    {c.note && <span className="mt-0.5 block text-[12px] text-ink-3">{c.note}</span>}
                    <span className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="text-[12px] font-medium text-ink-2">Find people:</span>
                      {sourcingLinks(plan.role, c.city).map((l) => (
                        <a
                          key={l.label}
                          href={l.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-card px-2.5 py-0.5 text-[12px] font-medium hover:bg-raised"
                        >
                          {l.label}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="flex items-center gap-1.5">
                      <span className="dot" data-tone={DEPTH_TONE[c.talentDepth]} />
                      {c.talentDepth}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">{c.salaryBand}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{c.timeToHire}</td>
                  <td className="py-2.5 pl-3 text-ink-2">{c.whereToSource.join(", ")}</td>

                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl bg-page p-4">
        <h3 className="t-section">Find candidates now</h3>
        <p className="mt-1 text-[13.5px] text-ink-2">
          The Find people links open live searches for people who list this role in each city. To search anywhere else,
          paste this into LinkedIn, Google or a job board:
        </p>
        <code className="mt-2 block break-words rounded-lg border border-line bg-card px-3 py-2 text-[13px] text-ink">
          {`"${plan.role}" AND (${plan.cities.map((c) => `"${c.city}"`).join(" OR ")})`}
        </code>
        <p className="mt-2 text-[12.5px] text-ink-3">When people apply, attach their CVs to a request to People and Hiring and they are ranked here.</p>
      </section>

      {plan.candidates.length > 0 && (
        <section>
          <h3 className="t-section mb-2">CVs screened, best first</h3>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {plan.candidates.map((c, i) => (
              <li key={`${c.name}-${i}`} className="grid grid-cols-[44px_minmax(0,1fr)_auto] gap-3 px-4 py-3">
                <span className="t-figure text-[20px] font-semibold">{c.score}</span>
                <span className="min-w-0">
                  <span className="block font-medium">{c.name}</span>
                  <span className="block text-[13px] text-ink-2">{c.strengths}</span>
                  {c.gaps && <span className="block text-[13px] text-ink-3">Gaps: {c.gaps}</span>}
                </span>
                <span className="flex items-center gap-1.5 self-start text-[13px]">
                  <span className="dot" data-tone={VERDICT_TONE[c.verdict]} />
                  {c.verdict}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <section>
          <h3 className="t-section mb-2">Scorecard</h3>
          <ul className="space-y-2 text-[13.5px]">
            {plan.scorecard.map((s) => (
              <li key={s.skill} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3">
                <span className="font-medium">{s.skill}</span>
                <span className="t-figure text-ink-3">{s.weight}%</span>
                <span className="col-span-2 text-ink-2">{s.signal}</span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3 className="t-section mb-2">Interview loop</h3>
          <ol className="list-decimal space-y-1.5 pl-5 text-[13.5px] text-ink-2">
            {plan.interviewLoop.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>
      </div>

      <section className="border-t border-line pt-5">
        <h3 className="t-section mb-2">Job post</h3>
        <FormattedMarkdown content={plan.jobPost} />
      </section>
    </div>
  );
}
