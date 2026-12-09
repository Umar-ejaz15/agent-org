"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Monitor,
  Phone,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import { FormattedMarkdown } from "@/components/markdown/formatted-markdown";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Notice } from "@/components/ui/notice";
import { api, errorText } from "@/lib/api-client";
import { cx } from "@/lib/utils";
import type { ApprovalItem, HiringPlan, LeadPack, QaReport } from "@/types/domain";

const FORMAT_LABEL = { square: "Square post", story: "Story", banner: "Banner", poster: "Poster" } as const;
const FORMAT_RATIO = { square: "1 / 1", story: "9 / 16", banner: "3 / 1", poster: "4 / 5" } as const;

/** Compact QA Engineering verification strip displayed on websites, designs, HR candidates, and leads. */
function QaBadgeBar({ report }: { report?: QaReport }) {
  const [open, setOpen] = useState(false);
  if (!report) return null;
  return (
    <div className="rounded-xl border border-line bg-page px-4 py-3 text-[13px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-signed" />
          <span className="font-medium text-ink">QA Engineering Verified</span>
          <span className="tag !bg-signed-wash !text-signed">Score {report.score}/100</span>
          {report.zeroGradientsPassed && <span className="tag">0 Gradients</span>}
          {typeof report.imagesVerified === "number" && report.imagesVerified > 0 && (
            <span className="tag">{report.imagesVerified} Verified Photos</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="text-[12.5px] font-medium text-ink-2 underline underline-offset-4 hover:text-ink"
        >
          {open ? "Hide checks" : `View ${report.checks.length} QA checks`}
        </button>
      </div>
      {open && (
        <ul className="mt-3 space-y-1.5 border-t border-line pt-2.5">
          {report.checks.map((c, idx) => (
            <li key={idx} className="flex items-start gap-2 text-[12.5px]">
              <span
                className={cx(
                  "mt-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase",
                  c.status === "pass"
                    ? "bg-signed-wash text-signed"
                    : c.status === "fixed"
                    ? "bg-waiting-wash text-waiting"
                    : "bg-danger-wash text-danger"
                )}
              >
                {c.status}
              </span>
              <span>
                <strong className="font-medium text-ink">{c.label}:</strong>{" "}
                <span className="text-ink-2">{c.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Live preview of a generated zero-gradient website with verified real photography. */
export function WebsitePreview({ item }: { item: ApprovalItem }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const src = `/api/sites/${item.id}?v=${encodeURIComponent(item.revisionNotes ?? "")}`;
  const art = item.artifact?.kind === "website" ? item.artifact : null;
  const deployUrl = art?.deployUrl ?? null;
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
    <div className="w-full space-y-3">
      <QaBadgeBar report={art?.qaReport} />

      <div className="flex flex-wrap items-center justify-between gap-2">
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

      <div className="overflow-hidden rounded-xl border border-line-strong bg-white">
        <div className="flex items-center gap-2 border-b border-line bg-raised px-3 py-2">
          <span className="flex gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-[#d4d4cf]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#d4d4cf]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#d4d4cf]" />
          </span>
          <span className="t-meta min-w-0 flex-1 truncate rounded-md bg-card px-2.5 py-1">
            {deployUrl ? deployUrl.replace(/^https:\/\//, "") : "Local preview, flat zero-gradient build"}
          </span>
        </div>
        <div
          ref={frameBox}
          className={cx("flex overflow-hidden bg-sunk", device === "desktop" ? "justify-start" : "justify-center")}
          style={{ height: HEIGHT }}
        >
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

      {art?.imagesUsed && art.imagesUsed.length > 0 && (
        <div className="rounded-xl border border-line bg-page p-3 text-[12.5px]">
          <p className="font-medium text-ink">Verified real photography sourced ({art.imagesUsed.length})</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {art.imagesUsed.map((im, idx) => (
              <a
                key={idx}
                href={im.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 py-1 text-ink-2 hover:text-ink"
              >
                <span className="max-w-[180px] truncate">{im.alt}</span>
                <span className="text-[11px] text-ink-3">({im.source})</span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const SOCIAL_TARGETS = [
  { id: "linkedin" as const, label: "LinkedIn" },
  { id: "instagram" as const, label: "Instagram" },
  { id: "facebook" as const, label: "Facebook" },
  { id: "x" as const, label: "X (Twitter)" },
  { id: "whatsapp" as const, label: "WhatsApp" },
];

/** Finished studio designs with 1-click "Send to Social Media" handoff & direct connector publishing. */
export function DesignPreview({
  item,
  onRefresh,
  onSelectApproval,
}: {
  item: ApprovalItem;
  onRefresh?: () => Promise<void>;
  onSelectApproval?: (id: string) => void;
}) {
  const art = item.artifact?.kind === "design" ? item.artifact : null;
  const variants = art?.variants ?? [];
  const [open, setOpen] = useState(0);
  const [failed, setFailed] = useState(false);

  // Send to Social Media drawer state
  const [socialOpen, setSocialOpen] = useState(false);
  const [selectedPlatforms, setSelectedPlatforms] = useState<Array<"linkedin" | "instagram" | "facebook" | "x" | "whatsapp">>([
    "linkedin",
    "instagram",
  ]);
  const [angle, setAngle] = useState("");
  const [sendingSocial, setSendingSocial] = useState(false);
  const [socialStatus, setSocialStatus] = useState<{
    tone: "ok" | "err";
    text: string;
    createdIds?: Array<{ id: string; platform: string }>;
  } | null>(null);

  const v = variants[open];
  if (!v) return null;
  const key = encodeURIComponent(item.revisionNotes ?? item.id);

  function togglePlatform(p: "linkedin" | "instagram" | "facebook" | "x" | "whatsapp") {
    setSelectedPlatforms((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));
  }

  async function handleSendToSocial(publishNow: boolean) {
    if (!selectedPlatforms.length) return;
    setSendingSocial(true);
    setSocialStatus(null);
    try {
      const res = (await api(`/api/designs/${item.id}/to-social`, "POST", {
        designIndex: open,
        platforms: selectedPlatforms,
        angle: angle.trim() || undefined,
        publishNow,
      })) as {
        approvals?: Array<{ id: string; platform: string }>;
        message?: string;
      };
      if (onRefresh) await onRefresh();
      setSocialStatus({
        tone: "ok",
        text: res.message || "Social posts created with your Design image attached.",
        createdIds: res.approvals?.map((a) => ({ id: a.id, platform: a.platform })),
      });
      setAngle("");
    } catch (err) {
      setSocialStatus({ tone: "err", text: errorText(err) });
    } finally {
      setSendingSocial(false);
    }
  }

  return (
    <div className="w-full space-y-4">
      <QaBadgeBar report={art?.qaReport} />

      <div className="flex justify-center rounded-xl border border-line bg-sunk p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          onError={() => setFailed(true)}
          onLoad={() => setFailed(false)}
          key={`${open}-${key}`}
          src={`/api/designs/${item.id}/${open}?v=${key}`}
          alt={`${FORMAT_LABEL[v.format]}: ${v.headline}`}
          style={{ aspectRatio: FORMAT_RATIO[v.format] }}
          className="enter max-h-[500px] w-auto max-w-full rounded-md bg-card object-contain border border-line"
        />
      </div>

      {failed && (
        <p className="rounded-lg bg-danger-wash px-3 py-2 text-[13px] text-danger">
          This image could not be rendered. Refresh the page or restart the dev server.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <a href={`/api/designs/${item.id}/${open}?download=1`} className="btn btn-secondary btn-sm">
          <Download className="h-4 w-4" />
          Download PNG (Option {open + 1})
        </a>
        <button
          type="button"
          onClick={() => {
            setSocialOpen((s) => !s);
            setSocialStatus(null);
          }}
          className="btn btn-marigold btn-sm"
        >
          <Share2 className="h-4 w-4" />
          {socialOpen ? "Close Social Media Handoff" : "Send Design to Social Media Agent"}
        </button>
        {v.photoCredit && <span className="t-meta ml-auto">Photo: {v.photoCredit}</span>}
      </div>

      {/* Inline Design -> Social Media Agent Panel */}
      {socialOpen && (
        <div className="enter space-y-4 rounded-xl border border-line-strong bg-page p-4">
          <div>
            <p className="text-[14.5px] font-semibold text-ink">
              Send Option {open + 1} ({FORMAT_LABEL[v.format]}) to Social Media Agent
            </p>
            <p className="mt-0.5 text-[13px] text-ink-2">
              The Social Media Agent will attach this exact PNG, write platform-native captions and hashtags, and queue or publish directly through your Connectors.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {SOCIAL_TARGETS.map((t) => {
              const active = selectedPlatforms.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => togglePlatform(t.id)}
                  className="toggle"
                >
                  <BrandIcon platform={t.id} className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          <label className="block">
            <span className="label">Caption direction or call-to-action (optional)</span>
            <input
              type="text"
              value={angle}
              onChange={(e) => setAngle(e.target.value)}
              placeholder="e.g. Emphasize limited availability, ask followers to comment DEMO"
              className="field"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={sendingSocial || selectedPlatforms.length === 0}
              onClick={() => void handleSendToSocial(false)}
              className="btn btn-primary btn-sm"
            >
              {sendingSocial ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Draft captions in Inbox
            </button>
            <button
              type="button"
              disabled={sendingSocial || selectedPlatforms.length === 0}
              onClick={() => void handleSendToSocial(true)}
              className="btn btn-sign btn-sm"
            >
              {sendingSocial ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Write caption & Post now
            </button>
          </div>

          {socialStatus && (
            <Notice tone={socialStatus.tone} onDismiss={() => setSocialStatus(null)}>
              <div className="space-y-2">
                <p>{socialStatus.text}</p>
                {socialStatus.createdIds && socialStatus.createdIds.length > 0 && onSelectApproval && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {socialStatus.createdIds.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onSelectApproval(c.id)}
                        className="btn btn-secondary btn-sm !h-7 !text-[12px]"
                      >
                        <BrandIcon platform={c.platform} className="h-3.5 w-3.5" />
                        Open {c.platform} post
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </Notice>
          )}
        </div>
      )}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {variants.map((x, i) => (
          <li key={i}>
            <button
              onClick={() => setOpen(i)}
              aria-pressed={open === i}
              className={cx(
                "block w-full overflow-hidden rounded-lg border bg-card text-left transition-colors",
                open === i ? "border-ink ring-2 ring-co-soft" : "border-line hover:border-line-strong"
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
    </div>
  );
}

const VERDICT_TONE = {
  Interview: "ok",
  "Strong Match": "ok",
  Maybe: "wait",
  "Good Fit": "wait",
  Pass: "off",
  Review: "off",
} as const;

/**
 * Reworked HR Candidate Sourcing UI:
 * Shows ALL real fetched people directly inside the app (searchable cards + filter + outreach copy + Excel export)
 * instead of dumping Google dork links or salary tables!
 */
export function HiringPreview({ item }: { item: ApprovalItem }) {
  const [tab, setTab] = useState<"people" | "cvs" | "scorecard" | "job">("people");
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (item.artifact?.kind !== "hiring") return null;
  const plan: HiringPlan = item.artifact.plan;
  const sourced = plan.sourcedCandidates ?? [];
  const sources = Array.from(new Set(sourced.map((c) => c.source)));

  const filteredPeople = sourced.filter((c) => {
    const matchesSource = sourceFilter === "all" || c.source === sourceFilter;
    const q = search.trim().toLowerCase();
    const matchesQ =
      !q ||
      `${c.name} ${c.headline} ${c.company} ${c.location} ${c.bio} ${c.skills.join(" ")}`
        .toLowerCase()
        .includes(q);
    return matchesSource && matchesQ;
  });

  function copyOutreach(id: string, text: string) {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
  }

  return (
    <div className="w-full space-y-5 rounded-xl border border-line bg-white p-5 sm:p-7">
      <QaBadgeBar report={item.artifact.qaReport} />

      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div className="min-w-0 flex-1">
          <p className="t-meta">HR & Talent Sourcing · Verified live public profiles</p>
          <h2 className="mt-1 text-[24px] font-semibold tracking-tight">{plan.role}</h2>
          <p className="mt-1.5 max-w-[72ch] text-[14px] text-ink-2">{plan.summary}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/hiring/${item.id}/excel`} className="btn btn-primary btn-sm">
            <FileSpreadsheet className="h-4 w-4" />
            Download Excel (.xlsx)
          </a>
        </div>
      </header>

      {/* Metrics bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-line bg-page p-3.5">
          <p className="text-[12px] text-ink-3">Real People Fetched</p>
          <p className="t-figure mt-1 text-[26px] font-semibold text-ink">{sourced.length}</p>
        </div>
        <div className="rounded-xl border border-line bg-page p-3.5">
          <p className="text-[12px] text-ink-3">Strong Matches</p>
          <p className="t-figure mt-1 text-[26px] font-semibold text-signed">
            {sourced.filter((c) => c.verdict === "Strong Match").length}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-page p-3.5">
          <p className="text-[12px] text-ink-3">Primary Hub</p>
          <p className="mt-1 truncate text-[16px] font-semibold text-ink">{plan.recommendedCity}</p>
        </div>
        <div className="rounded-xl border border-line bg-page p-3.5">
          <p className="text-[12px] text-ink-3">Live Sources</p>
          <p className="mt-1 truncate text-[13.5px] font-medium text-ink">
            {plan.sourcesUsed?.length ? plan.sourcesUsed.join(", ") : "Public Directories"}
          </p>
        </div>
      </div>

      {/* Section tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        {[
          { id: "people" as const, label: `Fetched People (${sourced.length})` },
          ...(plan.candidates.length ? [{ id: "cvs" as const, label: `Screened CVs (${plan.candidates.length})` }] : []),
          { id: "scorecard" as const, label: "Scorecard & Loop" },
          { id: "job" as const, label: "Job Post" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tab === t.id}
            onClick={() => setTab(t.id)}
            className="toggle"
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "people" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter candidates by name, skill, company, city..."
              className="field !h-9 max-w-[320px]"
            />
            {sources.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  aria-pressed={sourceFilter === "all"}
                  onClick={() => setSourceFilter("all")}
                  className="toggle !h-8"
                >
                  All sources
                </button>
                {sources.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={sourceFilter === s}
                    onClick={() => setSourceFilter(s)}
                    className="toggle !h-8"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          {filteredPeople.length === 0 ? (
            <div className="rounded-xl border border-line bg-page p-6 text-[14px] text-ink-2">
              <p className="font-medium text-ink">No live profiles matched this filter.</p>
              <p className="mt-1">
                Connect <strong>Serper.dev (Google Search)</strong> or a <strong>GitHub Token</strong> in{" "}
                <strong>Company → Channels</strong> to expand live LinkedIn, Behance, and GitHub candidate fetching.
              </p>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {filteredPeople.map((c) => (
                <li key={c.id} className="flex flex-col justify-between rounded-xl border border-line bg-card p-4">
                  <div>
                    <div className="flex items-start gap-3">
                      {c.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={c.avatarUrl}
                          alt={c.name}
                          className="h-11 w-11 shrink-0 rounded-full border border-line object-cover"
                        />
                      ) : (
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-raised text-[13px] font-semibold text-ink">
                          {c.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <a
                            href={c.profileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="truncate text-[15px] font-semibold text-ink hover:underline"
                          >
                            {c.name}
                          </a>
                          <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-page px-2 py-0.5 text-[12px] font-semibold">
                            <span className="dot" data-tone={VERDICT_TONE[c.verdict]} />
                            {c.matchScore}/100
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[13px] text-ink-2">{c.headline}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-3">
                          <span className="tag !h-5 !text-[11px]">{c.source}</span>
                          {c.company && <span>{c.company}</span>}
                          {c.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {c.location}
                            </span>
                          )}
                          {typeof c.repos === "number" && c.repos > 0 && <span>{c.repos} repos</span>}
                          {typeof c.followers === "number" && c.followers > 0 && <span>{c.followers} followers</span>}
                        </div>
                      </div>
                    </div>

                    <p className="mt-3 text-[13px] leading-relaxed text-ink-2">{c.fitSummary}</p>

                    {(c.email || c.website) && (
                      <div className="mt-2.5 flex flex-wrap gap-3 text-[12.5px]">
                        {c.email && (
                          <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1 font-medium text-ink hover:underline">
                            <Mail className="h-3.5 w-3.5 text-ink-3" />
                            {c.email}
                          </a>
                        )}
                        {c.website && (
                          <a href={c.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-ink-2 hover:text-ink hover:underline">
                            <Globe className="h-3.5 w-3.5 text-ink-3" />
                            Portfolio / Link
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                    <button
                      type="button"
                      onClick={() => copyOutreach(c.id, c.outreachHook)}
                      className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink-2 hover:text-ink"
                    >
                      {copiedId === c.id ? <Check className="h-3.5 w-3.5 text-signed" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedId === c.id ? "Outreach message copied" : "Copy outreach note"}
                    </button>
                    <a
                      href={c.profileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary btn-sm !h-7 !text-[12px]"
                    >
                      View profile
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "cvs" && plan.candidates.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line">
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
      )}

      {tab === "scorecard" && (
        <div className="grid gap-6 md:grid-cols-2">
          <section>
            <h3 className="t-section mb-2.5">Weighted Scorecard</h3>
            <ul className="space-y-2.5 text-[13.5px]">
              {plan.scorecard.map((s) => (
                <li key={s.skill} className="rounded-lg border border-line bg-page p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{s.skill}</span>
                    <span className="t-figure font-semibold text-ink">{s.weight}%</span>
                  </div>
                  <p className="mt-1 text-[13px] text-ink-2">{s.signal}</p>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3 className="t-section mb-2.5">Interview Loop</h3>
            <ol className="list-decimal space-y-2 pl-5 text-[13.5px] text-ink-2">
              {plan.interviewLoop.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </section>
        </div>
      )}

      {tab === "job" && (
        <div className="rounded-xl border border-line bg-page p-5">
          <FormattedMarkdown content={plan.jobPost} />
        </div>
      )}
    </div>
  );
}

/**
 * Interactive Lead Generation Dashboard rendered directly inside the app,
 * with live search/filtering, copyable contacts, Outreach Playbook, and 1-click Excel (.xlsx) & CSV export!
 */
export function LeadsPreview({ item }: { item: ApprovalItem }) {
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState<"all" | "Hot" | "Warm" | "Research">("all");
  const [onlyEmail, setOnlyEmail] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  if (item.artifact?.kind !== "leads") return null;
  const pack: LeadPack = item.artifact.pack;

  const filtered = pack.leads.filter((l) => {
    if (priority !== "all" && l.priority !== priority) return false;
    if (onlyEmail && !l.email) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${l.companyName} ${l.contactName} ${l.industry} ${l.location} ${l.email} ${l.website} ${l.buyingSignal}`
      .toLowerCase()
      .includes(q);
  });

  function copyVal(key: string, val: string) {
    navigator.clipboard?.writeText(val);
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1600);
  }

  return (
    <div className="w-full space-y-5 rounded-xl border border-line bg-white p-5 sm:p-7">
      <QaBadgeBar report={item.artifact.qaReport} />

      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div className="min-w-0 flex-1">
          <p className="t-meta">Lead Generation · Live web & directory enrichment</p>
          <h2 className="mt-1 text-[24px] font-semibold tracking-tight">{pack.targetQuery}</h2>
          <p className="mt-1.5 max-w-[72ch] text-[14px] text-ink-2">{pack.icpSummary}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/leads/${item.id}/excel`} className="btn btn-primary btn-sm">
            <FileSpreadsheet className="h-4 w-4" />
            Download Excel (.xlsx)
          </a>
          <a href={`/api/leads/${item.id}/excel?format=csv`} className="btn btn-secondary btn-sm">
            <Download className="h-4 w-4" />
            CSV
          </a>
        </div>
      </header>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-line bg-page p-3.5">
          <p className="text-[12px] text-ink-3">Verified Leads</p>
          <p className="t-figure mt-1 text-[26px] font-semibold text-ink">{pack.leads.length}</p>
        </div>
        <div className="rounded-xl border border-line bg-page p-3.5">
          <p className="text-[12px] text-ink-3">Verified Emails</p>
          <p className="t-figure mt-1 text-[26px] font-semibold text-signed">{pack.verifiedEmails}</p>
        </div>
        <div className="rounded-xl border border-line bg-page p-3.5">
          <p className="text-[12px] text-ink-3">Live Websites</p>
          <p className="t-figure mt-1 text-[26px] font-semibold text-ink">{pack.verifiedWebsites}</p>
        </div>
        <div className="rounded-xl border border-line bg-page p-3.5">
          <p className="text-[12px] text-ink-3">Hot Priority</p>
          <p className="t-figure mt-1 text-[26px] font-semibold text-waiting">
            {pack.leads.filter((l) => l.priority === "Hot").length}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search company, location, email..."
          className="field !h-9 max-w-[280px]"
        />
        {(["all", "Hot", "Warm", "Research"] as const).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={priority === p}
            onClick={() => setPriority(p)}
            className="toggle !h-8"
          >
            {p === "all" ? "All priorities" : p}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={onlyEmail}
          onClick={() => setOnlyEmail((v) => !v)}
          className="toggle !h-8"
        >
          <Mail className="h-3.5 w-3.5" />
          With Email ({pack.verifiedEmails})
        </button>
      </div>

      {/* Interactive Verified Leads Table */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-line bg-page p-6 text-[14px] text-ink-2">
          <p className="font-medium text-ink">No leads match the current filters.</p>
          <p className="mt-1">
            Add a <strong>Serper.dev</strong> or <strong>Apollo.io</strong> key in <strong>Company → Channels</strong> for expanded B2B company & email discovery.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[780px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-line bg-page text-[12px] text-ink-3">
                <th className="px-4 py-2.5 font-medium">Company</th>
                <th className="px-3 py-2.5 font-medium">Contact & Links</th>
                <th className="px-3 py-2.5 font-medium">Score</th>
                <th className="px-3 py-2.5 font-medium">Buying Signal & Outreach Angle</th>
                <th className="px-4 py-2.5 font-medium">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((l) => (
                <tr key={l.id} className="align-top hover:bg-page/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{l.companyName}</p>
                    <p className="text-[12px] text-ink-3">{l.location || pack.location}</p>
                    {l.website && (
                      <a
                        href={l.website}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[12px] text-ink-2 underline underline-offset-2 hover:text-ink"
                      >
                        <Globe className="h-3 w-3" />
                        {l.website.replace(/^https?:\/\/(www\.)?/, "").slice(0, 32)}
                      </a>
                    )}
                  </td>
                  <td className="px-3 py-3 space-y-1">
                    {l.email ? (
                      <button
                        type="button"
                        onClick={() => copyVal(`${l.id}-em`, l.email)}
                        className="flex items-center gap-1.5 font-medium text-signed hover:underline"
                      >
                        {copied === `${l.id}-em` ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Mail className="h-3.5 w-3.5" />}
                        {l.email}
                      </button>
                    ) : (
                      <span className="text-[12px] text-ink-3">Email not listed on site</span>
                    )}
                    {l.phone && (
                      <p className="flex items-center gap-1.5 text-[12px] text-ink-2">
                        <Phone className="h-3 w-3 text-ink-3" />
                        {l.phone}
                      </p>
                    )}
                    {(l.linkedinUrl || l.socialUrls[0]) && (
                      <a
                        href={l.linkedinUrl || l.socialUrls[0]}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[12px] text-ink-2 hover:text-ink hover:underline"
                      >
                        Social profile
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <span className="t-figure block text-[16px] font-semibold text-ink">{l.fitScore}</span>
                    <span
                      className={cx(
                        "mt-0.5 inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold",
                        l.priority === "Hot"
                          ? "bg-signed-wash text-signed"
                          : l.priority === "Warm"
                          ? "bg-waiting-wash text-waiting"
                          : "bg-raised text-ink-2"
                      )}
                    >
                      {l.priority}
                    </span>
                  </td>
                  <td className="px-3 py-3 max-w-[340px]">
                    <p className="text-ink-2">{l.buyingSignal}</p>
                    {l.outreachAngle && (
                      <p className="mt-1.5 rounded-md bg-page px-2.5 py-1.5 text-[12px] text-ink">
                        <strong className="font-medium">Hook:</strong> {l.outreachAngle}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <a
                      href={l.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[12px] text-ink-2 hover:text-ink hover:underline"
                    >
                      {l.source}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Outreach Playbook */}
      {pack.outreachPlaybook.length > 0 && (
        <section className="space-y-3 border-t border-line pt-5">
          <h3 className="t-section flex items-center gap-2">
            <Users className="h-4 w-4 text-ink-3" />
            Ready-to-Use Outreach Playbook
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            {pack.outreachPlaybook.map((tpl, idx) => (
              <div key={idx} className="rounded-xl border border-line bg-page p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-ink">{tpl.channel}</span>
                  <button
                    type="button"
                    onClick={() => copyVal(`tpl-${idx}`, `${tpl.subject ? `Subject: ${tpl.subject}\n\n` : ""}${tpl.body}`)}
                    className="inline-flex items-center gap-1 text-[12px] text-ink-2 hover:text-ink"
                  >
                    {copied === `tpl-${idx}` ? <Check className="h-3.5 w-3.5 text-signed" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied === `tpl-${idx}` ? "Copied" : "Copy"}
                  </button>
                </div>
                {tpl.subject && <p className="mt-1.5 text-[12.5px] font-medium text-ink">Subject: {tpl.subject}</p>}
                <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-ink-2">{tpl.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
