"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Check,
  CheckCircle2,
  ExternalLink,
  ImageIcon,
  Loader2,
  Palette,
  Pencil,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { PlatformPreview } from "@/features/inbox/platform-preview";
import { api, errorText } from "@/lib/api-client";
import {
  ALL_SOCIAL_CHANNELS,
  checkSocialCompliance,
  SOCIAL_PLAYBOOKS,
  type SocialChannel,
} from "@/lib/social-playbooks";
import { cx, plain } from "@/lib/utils";
import type { ApprovalItem, Company, Connector, DesignVariant } from "@/types/domain";

interface DesignTile {
  approvalId: string;
  approvalTitle: string;
  status: ApprovalItem["status"];
  index: number;
  variant: DesignVariant;
  src: string;
}

const FORMAT_LABEL: Record<string, string> = {
  square: "Square 1:1",
  poster: "Portrait 4:5",
  story: "Story 9:16",
  banner: "Banner 3:1",
};

export function SocialStudioView({
  company,
  approvals,
  connectors,
  onRefresh,
  askDesignHref,
  channelsHref,
}: {
  company: Company;
  approvals: ApprovalItem[];
  connectors: Connector[];
  onRefresh: () => Promise<void>;
  askDesignHref: string;
  channelsHref: string;
}) {
  // Flatten all company designs into selectable individual PNG cards
  const allDesignTiles = useMemo<DesignTile[]>(() => {
    const tiles: DesignTile[] = [];
    for (const a of approvals) {
      if (a.artifact?.kind !== "design" || a.status === "rejected") continue;
      const key = encodeURIComponent(a.revisionNotes ?? a.id);
      a.artifact.variants.forEach((variant, index) => {
        tiles.push({
          approvalId: a.id,
          approvalTitle: a.title,
          status: a.status,
          index,
          variant,
          src: `/api/designs/${a.id}/${index}?v=${key}`,
        });
      });
    }
    // Sort approved designs first!
    return tiles.sort((x, y) => {
      const xApp = x.status === "approved" || x.status === "published" ? 0 : 1;
      const yApp = y.status === "approved" || y.status === "published" ? 0 : 1;
      return xApp - yApp;
    });
  }, [approvals]);

  const approvedCount = allDesignTiles.filter((t) => t.status === "approved" || t.status === "published").length;

  const [designFilter, setDesignFilter] = useState<"approved" | "all">(approvedCount > 0 ? "approved" : "all");
  const [selectedTile, setSelectedTile] = useState<DesignTile | null>(allDesignTiles[0] ?? null);
  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialChannel[]>(["linkedin", "instagram"]);
  const [activePlaybook, setActivePlaybook] = useState<SocialChannel>("linkedin");
  const [topic, setTopic] = useState("");
  const [composing, setComposing] = useState(false);
  const [banner, setBanner] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  // Active post selected in the Publishing Desk below
  const socialPosts = useMemo(
    () =>
      approvals.filter((a) =>
        ALL_SOCIAL_CHANNELS.includes(a.platform as SocialChannel)
      ),
    [approvals]
  );
  const [activePostId, setActivePostId] = useState<string | null>(socialPosts[0]?.id ?? null);
  const [editingText, setEditingText] = useState<string | null>(null);
  const [editingTags, setEditingTags] = useState<string>("");
  const [scheduleAt, setScheduleAt] = useState("");
  const [busyPostId, setBusyPostId] = useState<string | null>(null);

  const visibleDesigns =
    designFilter === "approved"
      ? allDesignTiles.filter((t) => t.status === "approved" || t.status === "published")
      : allDesignTiles;

  const activePost = socialPosts.find((p) => p.id === activePostId) ?? socialPosts[0] ?? null;
  const activeConnector = activePost ? connectors.find((c) => c.platform === activePost.platform) : undefined;
  const compliance = activePost
    ? checkSocialCompliance(
        activePost.platform,
        editingText ?? activePost.content,
        editingText !== null
          ? editingTags
              .split(/\s+/)
              .map((t) => t.trim())
              .filter(Boolean)
          : activePost.hashtags
      )
    : null;

  function togglePlatform(p: SocialChannel) {
    setActivePlaybook(p);
    setSelectedPlatforms((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));
  }

  async function handleCompose(publishNow: boolean) {
    if (!selectedPlatforms.length) return;
    if (!topic.trim() && !selectedTile) {
      setBanner({ tone: "err", text: "Select an approved design above or describe what you want to post about." });
      return;
    }
    setComposing(true);
    setBanner(null);
    try {
      const res = (await api("/api/social/compose", "POST", {
        companyId: company.id,
        platforms: selectedPlatforms,
        topic: topic.trim(),
        designApprovalId: selectedTile?.approvalId ?? null,
        designIndex: selectedTile?.index ?? 0,
        publishNow,
      })) as { approvals?: ApprovalItem[]; message?: string };
      await onRefresh();
      if (res.approvals?.[0]) {
        setActivePostId(res.approvals[0].id);
        setEditingText(null);
      }
      setBanner({
        tone: "ok",
        text: res.message || "Platform-specific posts ready.",
      });
    } catch (err) {
      setBanner({ tone: "err", text: errorText(err) });
    } finally {
      setComposing(false);
    }
  }

  async function handlePublishNow(item: ApprovalItem) {
    setBusyPostId(item.id);
    setBanner(null);
    try {
      const res = (await api(`/api/approvals/${item.id}/publish`, "POST")) as {
        publishResult?: { success: boolean; message: string; externalUrl?: string | null };
      };
      await onRefresh();
      if (!res.publishResult?.success) {
        setBanner({ tone: "err", text: res.publishResult?.message || "Publishing failed." });
      } else {
        setBanner({ tone: "ok", text: res.publishResult.message });
      }
    } catch (err) {
      setBanner({ tone: "err", text: errorText(err) });
    } finally {
      setBusyPostId(null);
    }
  }

  async function handleSaveEdits(item: ApprovalItem) {
    if (editingText === null) return;
    setBusyPostId(item.id);
    setBanner(null);
    try {
      const hashtags = editingTags
        .split(/\s+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => (t.startsWith("#") ? t : `#${t}`));
      await api(`/api/approvals/${item.id}`, "PATCH", {
        content: editingText.trim(),
        hashtags,
      });
      await onRefresh();
      setEditingText(null);
      setBanner({ tone: "ok", text: "Post edits saved." });
    } catch (err) {
      setBanner({ tone: "err", text: errorText(err) });
    } finally {
      setBusyPostId(null);
    }
  }

  async function handleSchedule(item: ApprovalItem) {
    if (!scheduleAt) return;
    setBusyPostId(item.id);
    setBanner(null);
    try {
      await api(`/api/approvals/${item.id}`, "PATCH", {
        status: "scheduled",
        scheduledFor: new Date(scheduleAt).toISOString(),
      });
      await onRefresh();
      setScheduleAt("");
      setBanner({ tone: "ok", text: "Post scheduled." });
    } catch (err) {
      setBanner({ tone: "err", text: errorText(err) });
    } finally {
      setBusyPostId(null);
    }
  }

  const pb = SOCIAL_PLAYBOOKS[activePlaybook];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Social Media Posting Studio"
        sub={`Pick any approved ${company.name} design, write platform-specific posts for LinkedIn, Instagram, Facebook, X, or WhatsApp, and post directly from inside the app.`}
      >
        <Link href={channelsHref} className="btn btn-secondary">
          Configure Channels
        </Link>
      </PageHeader>

      {banner && (
        <Notice tone={banner.tone} onDismiss={() => setBanner(null)}>
          {banner.text}
        </Notice>
      )}

      {/* 1. APPROVED COMPANY DESIGNS LIBRARY */}
      <section className="card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="t-section flex items-center gap-2">
              <Palette className="h-4 w-4 text-orange" />
              1. Pick a Design from {company.name}
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-2">
              Shows every approved design created by your Design Agent. Click one to attach its real PNG to your social posts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={designFilter === "approved"}
              onClick={() => setDesignFilter("approved")}
              className="toggle !h-8"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-signed" />
              Approved ({approvedCount})
            </button>
            <button
              type="button"
              aria-pressed={designFilter === "all"}
              onClick={() => setDesignFilter("all")}
              className="toggle !h-8"
            >
              All Company Designs ({allDesignTiles.length})
            </button>
            {selectedTile && (
              <button
                type="button"
                onClick={() => setSelectedTile(null)}
                className="btn btn-ghost btn-sm"
              >
                <X className="h-3.5 w-3.5" />
                Clear selection
              </button>
            )}
          </div>
        </div>

        {visibleDesigns.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-page p-5">
            <div>
              <p className="font-medium text-ink">
                {designFilter === "approved"
                  ? "No approved designs yet."
                  : "No designs created for this company yet."}
              </p>
              <p className="mt-0.5 text-[13px] text-ink-2">
                {designFilter === "approved" && allDesignTiles.length > 0
                  ? `You have ${allDesignTiles.length} design options waiting in Inbox — approve one or switch to "All Company Designs" to use them right now.`
                  : "Ask the Design Agent to generate 4 studio-grade graphics, approve your favorites, and they appear here automatically."}
              </p>
            </div>
            <div className="flex gap-2">
              {designFilter === "approved" && allDesignTiles.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDesignFilter("all")}
                  className="btn btn-secondary btn-sm"
                >
                  Show all {allDesignTiles.length} designs
                </button>
              )}
              <Link href={askDesignHref} className="btn btn-primary btn-sm">
                <Palette className="h-4 w-4" />
                Create a Design
              </Link>
            </div>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {visibleDesigns.map((tile) => {
              const isSelected =
                selectedTile?.approvalId === tile.approvalId && selectedTile?.index === tile.index;
              const isApproved = tile.status === "approved" || tile.status === "published";
              return (
                <li key={`${tile.approvalId}-${tile.index}`}>
                  <button
                    type="button"
                    onClick={() => setSelectedTile(isSelected ? null : tile)}
                    aria-pressed={isSelected}
                    className={cx(
                      "group relative block w-full overflow-hidden rounded-xl border bg-card text-left transition-colors",
                      isSelected
                        ? "border-ink ring-2 ring-co-soft"
                        : "border-line hover:border-line-strong"
                    )}
                  >
                    <span className="relative flex h-36 items-center justify-center bg-sunk p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={tile.src}
                        alt={tile.variant.headline}
                        loading="lazy"
                        className="max-h-full max-w-full rounded object-contain"
                      />
                      {isSelected && (
                        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </span>
                    <span className="block space-y-1 p-2.5 text-[12px]">
                      <span className="flex items-center justify-between gap-1">
                        <span className="font-medium text-ink-3">{FORMAT_LABEL[tile.variant.format] || tile.variant.format}</span>
                        <span
                          className={cx(
                            "rounded px-1.5 py-0.5 text-[10.5px] font-semibold",
                            isApproved ? "bg-signed-wash text-signed" : "bg-waiting-wash text-waiting"
                          )}
                        >
                          {isApproved ? "Approved" : "Draft"}
                        </span>
                      </span>
                      <span className="line-clamp-2 block font-medium text-ink">
                        {plain(tile.variant.headline)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 2. PLATFORM-SPECIFIC COMPOSER & PLAYBOOK ENGINE */}
      <section className="card space-y-5 p-5 sm:p-6">
        <div>
          <h2 className="t-section flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-orange" />
            2. Choose Social Platforms & Write Platform-Specific Copy
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-2">
            Each platform uses its own native writing formula (hook structure, length limits, hashtag strategy, and CTA style).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {ALL_SOCIAL_CHANNELS.map((ch) => {
            const active = selectedPlatforms.includes(ch);
            const conn = connectors.find((c) => c.platform === ch);
            const isLive = conn?.mode === "live";
            return (
              <button
                key={ch}
                type="button"
                aria-pressed={active}
                onClick={() => togglePlatform(ch)}
                className="toggle !h-9"
              >
                <BrandIcon platform={ch} className="h-4 w-4" />
                <span>{SOCIAL_PLAYBOOKS[ch].name}</span>
                <span className="dot" data-tone={isLive ? "ok" : "off"} title={isLive ? "Live connector" : "Sandbox mode"} />
              </button>
            );
          })}
        </div>

        {/* Active Platform Writing Blueprint card */}
        <div className="rounded-xl border border-line bg-page p-4 text-[13px]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
            <p className="flex items-center gap-2 font-semibold text-ink">
              <BrandIcon platform={pb.id} className="h-4 w-4" />
              {pb.name} Writing Playbook (applied automatically)
            </p>
            <div className="flex flex-wrap gap-1.5">
              <span className="tag">{pb.idealLengthLabel}</span>
              <span className="tag">{pb.hashtagRule}</span>
            </div>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div>
              <p className="font-medium text-ink">Hook & Structure</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-ink-2">
                {pb.structure.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <div>
                <p className="font-medium text-ink">Native CTA Style</p>
                <p className="mt-0.5 text-ink-2">{pb.ctaStyle}</p>
              </div>
              <div>
                <p className="font-medium text-ink">Best Graphic Ratio</p>
                <p className="mt-0.5 text-ink-2">{pb.idealFormat}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Topic / Angle input */}
        <div className="space-y-3">
          {selectedTile && (
            <div className="flex items-center gap-3 rounded-xl border border-line bg-page px-3.5 py-2.5 text-[13px]">
              <ImageIcon className="h-4 w-4 text-signed shrink-0" />
              <span className="min-w-0 flex-1 truncate">
                Attached Design: <strong className="text-ink">{plain(selectedTile.variant.headline)}</strong> ({FORMAT_LABEL[selectedTile.variant.format]})
              </span>
              <button type="button" onClick={() => setSelectedTile(null)} className="text-ink-3 hover:text-ink">
                Remove
              </button>
            </div>
          )}

          <label className="block">
            <span className="label">Post topic, offer, or caption angle {selectedTile ? "(optional — defaults to your selected design)" : "(required if no design selected)"}</span>
            <textarea
              rows={3}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={`e.g. Announce ${company.products[0] || "our new offer"} for ${company.targetAudience.split(",")[0]} and invite comments`}
              className="field"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={composing || selectedPlatforms.length === 0}
              onClick={() => void handleCompose(false)}
              className="btn btn-primary btn-lg"
            >
              {composing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {composing ? "Writing platform-native posts..." : `Write for ${selectedPlatforms.length} platform${selectedPlatforms.length === 1 ? "" : "s"}`}
            </button>
            <button
              type="button"
              disabled={composing || selectedPlatforms.length === 0}
              onClick={() => void handleCompose(true)}
              className="btn btn-sign btn-lg"
            >
              {composing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Write & Post Now
            </button>
          </div>
        </div>
      </section>

      {/* 3. DIRECT POSTING DESK & PREVIEW */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="t-section">3. Review, Edit & Post Directly ({socialPosts.length})</h2>
            <p className="text-[13px] text-ink-3">Every social draft for {company.name} with live platform previews, compliance checks, and 1-click posting.</p>
          </div>
        </div>

        {socialPosts.length === 0 ? (
          <div className="card p-6 text-[14px] text-ink-2">
            No social posts drafted yet. Pick an approved design and platforms above, then click <strong>Write</strong>.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[270px_minmax(0,1fr)_320px]">
            {/* Left queue list */}
            <ul className="card max-h-[640px] divide-y divide-line overflow-y-auto self-start">
              {socialPosts.map((post) => {
                const selected = post.id === activePost?.id;
                return (
                  <li key={post.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActivePostId(post.id);
                        setEditingText(null);
                      }}
                      className={cx(
                        "block w-full px-4 py-3 text-left transition-colors",
                        selected ? "bg-co-wash" : "hover:bg-page"
                      )}
                    >
                      <span className="flex items-center gap-2 text-[12px] text-ink-3">
                        <BrandIcon platform={post.platform} className="h-3.5 w-3.5" />
                        <span className="font-medium capitalize text-ink-2">{post.platform === "x" ? "X" : post.platform}</span>
                        <span className="ml-auto flex items-center gap-1">
                          <span
                            className="dot"
                            data-tone={post.status === "published" ? "ok" : post.status === "rejected" ? "off" : "wait"}
                          />
                          {post.status === "published" ? "Posted" : post.status === "scheduled" ? "Scheduled" : "Draft"}
                        </span>
                      </span>
                      <span className="mt-1 line-clamp-2 block text-[13.5px] font-medium text-ink">
                        {plain(post.title)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {/* Center live native platform preview */}
            {activePost && (
              <div className="flex flex-col items-center justify-start rounded-2xl border border-line bg-sunk p-4 sm:p-6">
                <PlatformPreview
                  item={
                    editingText !== null
                      ? {
                          ...activePost,
                          content: editingText,
                          hashtags: editingTags
                            .split(/\s+/)
                            .map((t) => t.trim())
                            .filter(Boolean),
                        }
                      : activePost
                  }
                  company={company}
                  connector={activeConnector}
                />
              </div>
            )}

            {/* Right publishing & compliance controls */}
            {activePost && (
              <aside className="card space-y-4 p-5 self-start">
                <div>
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                    <BrandIcon platform={activePost.platform} className="h-4 w-4" />
                    {SOCIAL_PLAYBOOKS[activePost.platform as SocialChannel]?.name || activePost.platform}
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-[12.5px] text-ink-2">
                    <span className="dot" data-tone={activeConnector?.mode === "live" ? "ok" : "off"} />
                    {activeConnector?.mode === "live"
                      ? `Live connector (${activeConnector.accountHandle})`
                      : "Sandbox mode (switch to Live in Channels)"}
                  </p>
                </div>

                {/* Real-time Platform Playbook Compliance Checklist */}
                {compliance && (
                  <div className="rounded-xl border border-line bg-page p-3 text-[12px] space-y-1.5">
                    <p className="font-semibold text-ink">Platform Rule Compliance</p>
                    {compliance.checks.map((c, idx) => (
                      <p key={idx} className="flex items-center gap-1.5">
                        <span className="dot" data-tone={c.pass ? "ok" : "err"} />
                        <span className={c.pass ? "text-ink-2" : "font-medium text-danger"}>{c.label}</span>
                      </p>
                    ))}
                  </div>
                )}

                {activePost.status !== "published" && activePost.status !== "rejected" ? (
                  <>
                    <button
                      type="button"
                      disabled={busyPostId === activePost.id || editingText !== null}
                      onClick={() => void handlePublishNow(activePost)}
                      className="btn btn-sign btn-lg w-full"
                    >
                      {busyPostId === activePost.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      {activeConnector?.mode === "live" ? "Post Live Now" : "Post Now (Sandbox)"}
                    </button>

                    <div className="flex items-center gap-2">
                      <input
                        type="datetime-local"
                        value={scheduleAt}
                        min={new Date(Date.now() + 5 * 60000).toISOString().slice(0, 16)}
                        onChange={(e) => setScheduleAt(e.target.value)}
                        aria-label="Schedule post time"
                        className="field !h-9 min-w-0 flex-1 !text-[12.5px]"
                      />
                      <button
                        type="button"
                        disabled={!scheduleAt || busyPostId === activePost.id}
                        onClick={() => void handleSchedule(activePost)}
                        className="btn btn-secondary btn-sm shrink-0"
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        Schedule
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (editingText === null) {
                          setEditingText(activePost.content);
                          setEditingTags(activePost.hashtags.join(" "));
                        } else {
                          setEditingText(null);
                        }
                      }}
                      className="btn btn-secondary w-full"
                    >
                      <Pencil className="h-4 w-4" />
                      {editingText === null ? "Edit caption & hashtags" : "Cancel editing"}
                    </button>

                    {editingText !== null && (
                      <div className="space-y-3 border-t border-line pt-3">
                        <label className="block">
                          <span className="label">Caption</span>
                          <textarea
                            rows={7}
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            className="field"
                          />
                        </label>
                        {activePost.platform !== "whatsapp" && (
                          <label className="block">
                            <span className="label">Hashtags (space separated)</span>
                            <input
                              type="text"
                              value={editingTags}
                              onChange={(e) => setEditingTags(e.target.value)}
                              className="field"
                            />
                          </label>
                        )}
                        <button
                          type="button"
                          disabled={busyPostId === activePost.id}
                          onClick={() => void handleSaveEdits(activePost)}
                          className="btn btn-primary w-full"
                        >
                          Save changes
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-2.5">
                    <p className="rounded-lg bg-signed-wash px-3 py-2 text-[13px] text-signed">
                      {activePost.publishResponse || "Published."}
                    </p>
                    {activePost.publishedUrl && (
                      <a
                        href={activePost.publishedUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-secondary w-full"
                      >
                        <ExternalLink className="h-4 w-4" />
                        View live post
                      </a>
                    )}
                  </div>
                )}
              </aside>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
