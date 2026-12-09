"use client";

import { useState } from "react";
import { Check, Copy, Download, Trash2, ExternalLink, ImageIcon, Loader2, Pencil, RefreshCw, Signature, X } from "lucide-react";
import { PlatformPreview } from "@/features/inbox/platform-preview";
import { DesignPreview, HiringPreview, LeadsPreview, WebsitePreview } from "@/features/inbox/deliverable-preview";
import { Initials } from "@/components/ui/initials";
import { BrandIcon } from "@/components/ui/brand-icon";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Notice } from "@/components/ui/notice";
import { GoogleActions } from "@/features/inbox/google-actions";
import { PageHeader } from "@/components/ui/page-header";
import { api, errorText } from "@/lib/api-client";
import { DELIVERABLE_NAME, deliverableOf, PLATFORM_NAME } from "@/lib/constants";
import { cx, plain, splitName } from "@/lib/utils";
import type { Agent, ApprovalItem, Company, Connector, DeliverableKind, PublishLog } from "@/types/domain";

type Filter = "pending" | "published" | "all";

const QUICK_NOTES: Record<DeliverableKind, string[]> = {
  post: ["Punchier first line", "Half as long", "Clear call to action"],
  website: ["Sharper editorial typography", "Add a pricing section", "Shorter hero copy"],
  design: ["Bolder headline", "Use more white space", "Try a dark solid background"],
  hiring: ["Tighten the scorecard", "Add a practical task", "Focus on senior profiles"],
  leads: ["Refine outreach playbook", "Focus on Hot leads", "Shorter cold email"],
  document: ["Make it shorter", "More direct", "Add an executive summary"],
};

const isOpen = (a: ApprovalItem) => a.status === "pending" || a.status === "revision_requested";

const PRIMARY_LABEL: Record<DeliverableKind, [string, string]> = {
  post: ["Sign and publish", "Publishing"],
  website: ["Publish to Vercel", "Publishing"],
  design: ["Approve design", "Approving"],
  hiring: ["Approve candidates", "Approving"],
  leads: ["Approve lead list", "Approving"],
  document: ["Approve", "Approving"],
};

const STATUS_LABEL: Record<ApprovalItem["status"], string> = {
  pending: "Waiting for you",
  approved: "Approved",
  scheduled: "Scheduled",
  published: "Published",
  revision_requested: "Being rewritten",
  rejected: "Rejected",
};

const STATUS_TONE: Record<ApprovalItem["status"], string> = {
  pending: "wait",
  approved: "ok",
  scheduled: "wait",
  published: "ok",
  revision_requested: "wait",
  rejected: "off",
};

export function InboxView({
  company,
  approvals,
  connectors,
  publishLogs,
  agents,
  vercelReady,
  initialId,
  forceSandbox,
  onRefresh,
  onNewDirective,
}: {
  company: Company;
  approvals: ApprovalItem[];
  connectors: Connector[];
  publishLogs: PublishLog[];
  agents: Agent[];
  vercelReady: boolean;
  initialId: string | null;
  forceSandbox: boolean;
  onRefresh: () => Promise<void>;
  onNewDirective: () => void;
}) {
  const startItem = initialId ? approvals.find((a) => a.id === initialId) : undefined;
  const [filter, setFilter] = useState<Filter>(startItem && !isOpen(startItem) ? "all" : "pending");
  const [kind, setKind] = useState<DeliverableKind | "all">("all");
  const [from, setFrom] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [when, setWhen] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(initialId);
  const [draft, setDraft] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState<{ id: string; action: "publish" | "revise" | "save" | "reject" } | null>(null);
  const [banner, setBanner] = useState<{ id: string; type: "ok" | "err"; text: string } | null>(null);
  const [stampId, setStampId] = useState<string | null>(null);

  const inFilter = (item: ApprovalItem, f: Filter) =>
    f === "pending"
      ? isOpen(item) || item.status === "scheduled"
      : f === "published"
      ? item.status === "published" || item.status === "approved"
      : true;

  const byStatus = approvals.filter((a) => inFilter(a, filter));
  const kinds = (Object.keys(DELIVERABLE_NAME) as DeliverableKind[]).filter((k) => byStatus.some((a) => deliverableOf(a.platform) === k));
  const people = [...new Set(byStatus.map((a) => a.agentName))];
  const filtered = byStatus.filter(
    (a) =>
      (kind === "all" || deliverableOf(a.platform) === kind) &&
      (from === "all" || a.agentName === from) &&
      (!query.trim() || `${a.title} ${a.content}`.toLowerCase().includes(query.trim().toLowerCase()))
  );
  // The selected draft stays on screen after publishing so the result is visible.
  const selected = approvals.find((a) => a.id === selectedId) ?? filtered[0] ?? null;
  const next = filtered.find((a) => a.id !== selected?.id);
  const connector = connectors.find((c) => c.platform === selected?.platform);
  const live = connector?.mode === "live";
  const working = busy?.id === selected?.id ? busy?.action : null;
  const selectedKind: DeliverableKind = selected ? deliverableOf(selected.platform) : "post";
  const social = selectedKind === "post";
  const editable = selectedKind === "post" || selectedKind === "document";
  // Websites, designs, hiring directories and lead tables need full width; their actions sit above the preview.
  const rich = selectedKind === "website" || selectedKind === "design" || selectedKind === "hiring" || selectedKind === "leads";
  const blocked = selectedKind === "website" && !vercelReady;
  const initialsOf = (name: string) => agents.find((a) => a.name === name)?.avatarInitials ?? splitName(name).first.slice(0, 2);

  function select(id: string | null) {
    setSelectedId(id);
    setDraft(null);
    setFeedback("");
  }

  async function run(item: ApprovalItem, action: NonNullable<typeof busy>["action"], task: () => Promise<void>) {
    setBusy({ id: item.id, action });
    setSelectedId(item.id);
    setBanner(null);
    try {
      await task();
      await onRefresh();
    } catch (err) {
      setBanner({ id: item.id, type: "err", text: errorText(err) });
    } finally {
      setBusy(null);
    }
  }

  const publish = (item: ApprovalItem) =>
    run(item, "publish", async () => {
      const data = await api(`/api/approvals/${item.id}/publish`, "POST");
      if (!data.publishResult?.success) {
        await onRefresh();
        throw new Error(data.publishResult?.message || data.error || "Publishing failed.");
      }
      setStampId(item.id);
      if (data.publishResult?.externalUrl && deliverableOf(item.platform) === "website") {
        setBanner({ id: item.id, type: "ok", text: `Your site is live at ${data.publishResult.externalUrl}` });
      }
    });

  const save = (item: ApprovalItem) =>
    run(item, "save", async () => {
      await api(`/api/approvals/${item.id}`, "PATCH", { content: draft });
      setDraft(null);
    });

  const revise = (item: ApprovalItem) =>
    feedback.trim() &&
    run(item, "revise", async () => {
      await api(`/api/approvals/${item.id}/revise`, "POST", { feedback: feedback.trim(), forceSandbox });
      setFeedback("");
      setBanner({ id: item.id, type: "ok", text: `${splitName(item.agentName).first} made the changes.` });
    });

  const schedule = (item: ApprovalItem, at: string | null) =>
    run(item, "save", async () => {
      await api(`/api/approvals/${item.id}`, "PATCH", at ? { status: "scheduled", scheduledFor: new Date(at).toISOString() } : { status: "pending", scheduledFor: null });
      setWhen("");
    });

  const remove = (item: ApprovalItem) =>
    run(item, "reject", async () => {
      await api(`/api/approvals/${item.id}`, "DELETE");
      select(null);
    });

  function download(item: ApprovalItem) {
    const blob = new Blob([`# ${plain(item.title)}\n\n${item.content}\n`], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${item.title.replace(/[^\w ]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "document"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const reject = (item: ApprovalItem) =>
    run(item, "reject", async () => {
      await api(`/api/approvals/${item.id}`, "PATCH", { status: "rejected" });
      select(null);
    });

  const lastLog = selected ? publishLogs.find((l) => l.approvalId === selected.id) : undefined;

  return (
    <div className="space-y-8">
      <PageHeader title="Inbox" sub={`Everything your team at ${company.name} made, in one place. Nothing goes out until you approve it.`}>
        <div className="flex rounded-lg border border-line bg-card p-0.5" role="group" aria-label="Filter drafts">
          {(["pending", "published", "all"] as const).map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => {
                setFilter(f);
                setKind("all");
                setFrom("all");
                select(null);
              }}
              className={cx(
                "flex h-8 items-center gap-2 rounded-md px-3 text-[13px] transition-colors",
                filter === f ? "bg-raised font-medium text-ink" : "text-ink-2 hover:text-ink"
              )}
            >
              {f === "pending" ? "Waiting" : f === "published" ? "Done" : "All"}
              <span className="t-figure text-[12px] text-ink-3">{approvals.filter((a) => inFilter(a, f)).length}</span>
            </button>
          ))}
        </div>
      </PageHeader>

      {byStatus.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button aria-pressed={kind === "all"} onClick={() => { setKind("all"); select(null); }} className="toggle">
            Everything
          </button>
          {kinds.map((k) => (
            <button key={k} aria-pressed={kind === k} onClick={() => { setKind(k); select(null); }} className="toggle">
              <BrandIcon platform={k === "post" ? "linkedin" : k === "document" ? "internal" : k} />
              {DELIVERABLE_NAME[k]}
              <span className="t-figure text-[12px] text-ink-3">{byStatus.filter((a) => deliverableOf(a.platform) === k).length}</span>
            </button>
          ))}
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              select(null);
            }}
            placeholder="Search your inbox"
            aria-label="Search your inbox"
            className="field !h-9 !w-[220px] !rounded-full md:ml-auto"
          />
          {people.length > 1 && (
            <label className="flex items-center gap-2 text-[13px] text-ink-2">
              From
              <select
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  select(null);
                }}
                className="field !h-9 !w-auto !py-0"
              >
                <option value="all">Everyone</option>
                {people.map((p) => (
                  <option key={p} value={p}>
                    {splitName(p).first}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {!selected ? (
        <div className="card flex flex-col items-start gap-3 p-8">
          <h2 className="text-[20px] font-medium">
            {filter === "published" ? "Nothing finished yet" : "Nothing waiting for you"}
          </h2>
          <p className="max-w-[56ch] text-ink-2">
            {filter === "published"
              ? "Approve or publish something and it is kept here."
              : "Ask your team for a website, a design, posts, a hiring plan or a document. Their work lands here."}
          </p>
          <button onClick={onNewDirective} className="btn btn-primary mt-2">
            Ask your team
          </button>
        </div>
      ) : (
        <div
          className={cx(
            "grid grid-cols-1 gap-6 md:grid-cols-[260px_minmax(0,1fr)]",
            !rich && "xl:grid-cols-[260px_minmax(0,1fr)_320px]"
          )}
        >
          <ul className={cx(rich && "md:row-span-2", "card flex gap-0 self-start overflow-x-auto md:max-h-[calc(100vh-200px)] md:flex-col md:overflow-y-auto md:overflow-x-hidden")}>
            {filtered.map((item) => (
              <li key={item.id} className="w-[240px] shrink-0 border-r border-line md:w-auto md:border-b md:border-r-0 md:last:border-b-0">
                <button
                  onClick={() => select(item.id)}
                  aria-current={item.id === selected.id}
                  className={cx(
                    "block w-full px-4 py-3 text-left transition-colors",
                    item.id === selected.id ? "bg-co-wash" : "hover:bg-page"
                  )}
                >
                  <span className="flex items-center gap-2 text-[12px] text-ink-3">
                    <BrandIcon platform={item.platform} className="h-3.5 w-3.5" />
                    {PLATFORM_NAME[item.platform]}
                    {splitName(item.agentName).first !== PLATFORM_NAME[item.platform] && (
                      <span className="truncate">by {splitName(item.agentName).first}</span>
                    )}
                    {item.status !== "pending" && (
                      <span className="ml-auto flex items-center gap-1.5">
                        <span className="dot" data-tone={STATUS_TONE[item.status]} />
                        {STATUS_LABEL[item.status]}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 line-clamp-2 block text-[14px] font-medium">{plain(item.title)}</span>
                </button>
              </li>
            ))}
          </ul>

          <div
            className={cx(
              "relative flex min-w-0 justify-center self-start rounded-2xl border border-line",
              rich && "md:col-start-2 md:row-start-2",
              selectedKind === "website" || selectedKind === "design" ? "bg-card p-3 sm:p-4" : "bg-sunk p-4 sm:p-8"
            )}
          >
            <div key={`${selected.id}:${selected.content.length}:${selected.revisionNotes ?? ""}`} className="enter flex w-full justify-center">
              {selectedKind === "website" ? (
                <WebsitePreview item={selected} />
              ) : selectedKind === "design" ? (
                <DesignPreview
                  item={selected}
                  onRefresh={onRefresh}
                  onSelectApproval={(id) => {
                    setFilter("all");
                    setKind("all");
                    select(id);
                  }}
                />
              ) : selectedKind === "hiring" ? (
                <HiringPreview item={selected} />
              ) : selectedKind === "leads" ? (
                <LeadsPreview item={selected} />
              ) : (
                <PlatformPreview item={selected} company={company} connector={connector} />
              )}
            </div>
            {(selected.status === "published" || selected.status === "approved") && (
              <div
                className={cx(
                  "pointer-events-none absolute right-4 top-4 rotate-[-4deg] rounded-md border-2 border-signed bg-card px-3 py-1 text-[15px] font-semibold text-signed shadow-[0_1px_2px_rgba(0,0,0,0.06)]",
                  stampId === selected.id && "stamp"
                )}
              >
                {selectedKind === "website" ? "Live on Vercel" : lastLog?.mode === "live" ? "Signed and published" : "Signed, sandbox"}
              </div>
            )}
          </div>

          <aside
            className={cx(
              rich
                ? "grid grid-cols-1 gap-4 md:col-start-2 md:row-start-1 lg:grid-cols-2 lg:items-start"
                : "space-y-4 md:col-start-2 xl:sticky xl:top-20 xl:col-start-3 xl:self-start"
            )}
          >
            <div className="card space-y-4 p-5">
              <div>
                <h2 className="t-section break-words">{plain(selected.title)}</h2>
                <p className="mt-2 flex items-center gap-2.5 text-[13px] text-ink-2">
                  <Initials text={initialsOf(selected.agentName)} />
                  <span>
                    <span className="block font-medium text-ink">{splitName(selected.agentName).first}</span>
                    <span className="block">{splitName(selected.agentName).title}</span>
                  </span>
                </p>
                <p className="mt-2 flex items-center gap-2 text-[13px] text-ink-2">
                  <span className="dot" data-tone={STATUS_TONE[selected.status]} />
                  {STATUS_LABEL[selected.status]}
                </p>
                {social && (
                  <p className="mt-1 flex items-center gap-2 text-[13px] text-ink-2">
                    <span className="dot" data-tone={live ? "ok" : "off"} />
                    {live ? `Live, posts to ${connector?.accountHandle}` : "Sandbox, nothing leaves this app"}
                  </p>
                )}
              </div>

              {selected.visualCardData && social && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
                  <a
                    href={`/api/cards/${selected.id}`}
                    download={`${selected.id}.png`}
                    className="inline-flex items-center gap-1.5 text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Card image
                  </a>
                  {selected.visualCardData.imageUrl && (
                    <a
                      href={selected.visualCardData.imageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      Hosted copy
                    </a>
                  )}
                </div>
              )}

              {banner?.id === selected.id && (
                <Notice tone={banner.type} onDismiss={() => setBanner(null)}>
                  {banner.text}
                </Notice>
              )}

              {isOpen(selected) ? (
                <>
                  <button
                    onClick={() => publish(selected)}
                    disabled={!!busy || draft !== null || blocked}
                    className="btn btn-sign btn-lg w-full"
                  >
                    {working === "publish" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Signature className="h-4 w-4" />}
                    {PRIMARY_LABEL[selectedKind][working === "publish" ? 1 : 0]}
                  </button>
                  {social && (
                    <div className="flex items-center gap-2">
                      <input
                        type="datetime-local"
                        value={when}
                        min={new Date(Date.now() + 5 * 60000).toISOString().slice(0, 16)}
                        onChange={(e) => setWhen(e.target.value)}
                        aria-label="Publish later at"
                        className="field !h-9 min-w-0 flex-1 !text-[13px]"
                      />
                      <button onClick={() => schedule(selected, when)} disabled={!when || !!busy} className="btn btn-secondary btn-sm shrink-0">
                        Schedule
                      </button>
                    </div>
                  )}
                  {blocked && (
                    <p className="text-[12px] text-ink-3">
                      Publishing needs Vercel connected on the operator side. Preview and download work now.
                    </p>
                  )}
                  {live && social && (
                    <p className="text-[12px] text-ink-3">
                      {selected.platform === "instagram" || selected.platform === "facebook"
                        ? "The card shown is uploaded and posted with the text."
                        : "This channel receives the text only. The card shown is not attached."}
                    </p>
                  )}
                  <div className="flex gap-2">
                    {editable && (
                      <button
                        onClick={() => setDraft(draft === null ? selected.content : null)}
                        disabled={!!busy}
                        className="btn btn-secondary flex-1"
                      >
                        <Pencil className="h-4 w-4" />
                        {draft === null ? "Edit text" : "Close editor"}
                      </button>
                    )}
                    <ConfirmButton disabled={!!busy} confirmLabel="Confirm" onConfirm={() => reject(selected)}>
                      <X className="h-4 w-4" />
                      Reject
                    </ConfirmButton>
                  </div>
                </>
              ) : selected.status === "scheduled" ? (
                <>
                  <p className="rounded-lg bg-marigold-wash px-3 py-2.5 text-[13.5px] text-ink" suppressHydrationWarning>
                    Goes out {selected.scheduledFor ? new Date(selected.scheduledFor).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "later"}.
                  </p>
                  <button onClick={() => publish(selected)} disabled={!!busy} className="btn btn-sign w-full">
                    <Signature className="h-4 w-4" />
                    Publish now instead
                  </button>
                  <button onClick={() => schedule(selected, null)} disabled={!!busy} className="btn btn-secondary w-full">
                    Cancel the schedule
                  </button>
                </>
              ) : (
                <>
                  {selected.publishResponse && (selected.status === "published" || selected.status === "approved") && (
                    <p className="rounded-lg bg-page px-3 py-2.5 text-[13px] text-ink-2">{plain(selected.publishResponse)}</p>
                  )}
                  {selected.publishedUrl && (lastLog?.mode === "live" || selectedKind === "website") && (
                    <a href={selected.publishedUrl} target="_blank" rel="noreferrer" className="btn btn-secondary w-full">
                      <ExternalLink className="h-4 w-4" />
                      {selectedKind === "website" ? "Open the live site" : "View the post"}
                    </a>
                  )}
                  {next && (
                    <button onClick={() => select(next.id)} className="btn btn-primary w-full">
                      <Check className="h-4 w-4" />
                      Next item
                    </button>
                  )}
                </>
              )}
              {selectedKind && (
                <div className="border-t border-line pt-3">
                  <GoogleActions item={selected} company={company} kind={selectedKind} onChanged={() => void onRefresh()} />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3 text-[13px]">
                {(selectedKind === "document" || selectedKind === "post") && (
                  <button onClick={() => download(selected)} className="inline-flex items-center gap-1.5 text-ink-2 hover:text-ink">
                    <Download className="h-3.5 w-3.5" />
                    Download text
                  </button>
                )}
                {(selectedKind === "document" || selectedKind === "post") && (
                  <button
                    onClick={() => navigator.clipboard?.writeText(selected.content)}
                    className="inline-flex items-center gap-1.5 text-ink-2 hover:text-ink"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </button>
                )}
                <ConfirmButton disabled={!!busy} confirmLabel="Delete for good" onConfirm={() => remove(selected)} className="ml-auto !h-8 !text-[13px]">
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </ConfirmButton>
              </div>
              {isOpen(selected) && selected.publishResponse && banner?.id !== selected.id && (
                <Notice tone="err">Last attempt: {selected.publishResponse}</Notice>
              )}
            </div>

            {draft !== null && isOpen(selected) && (
              <div className="card enter space-y-3 p-5">
                <label className="block">
                  <span className="label">Text</span>
                  <textarea rows={10} value={draft} onChange={(e) => setDraft(e.target.value)} className="field" />
                </label>
                <button onClick={() => save(selected)} disabled={!!busy || !draft.trim()} className="btn btn-primary w-full">
                  {working === "save" ? "Saving" : "Save text"}
                </button>
              </div>
            )}

            {isOpen(selected) && (
              <form
                className="card space-y-3 p-5"
                onSubmit={(e) => {
                  e.preventDefault();
                  revise(selected);
                }}
              >
                <label className="block">
                  <span className="label">Ask {splitName(selected.agentName).first} for changes</span>
                  <textarea
                    rows={2}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Say what should change, in plain words"
                    className="field"
                  />
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_NOTES[selectedKind].map((n) => (
                    <button type="button" key={n} onClick={() => setFeedback(n)} className="toggle !h-7 !px-2.5 !text-[12px]">
                      {n}
                    </button>
                  ))}
                </div>
                <button type="submit" disabled={!!busy || !feedback.trim()} className="btn btn-secondary w-full">
                  <RefreshCw className={cx("h-4 w-4", working === "revise" && "animate-spin")} />
                  {working === "revise" ? "Working on it" : "Send to " + splitName(selected.agentName).first}
                </button>
                {selected.revisionNotes && <p className="text-[12px] text-ink-3">{plain(selected.revisionNotes)}</p>}
              </form>
            )}
          </aside>
        </div>
      )}

      {publishLogs.length > 0 && (
        <section className="card">
          <h2 className="t-section border-b border-line px-5 py-3.5">Publish record</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-line text-[12px] text-ink-3">
                  <th className="px-5 py-2.5 font-medium">Time</th>
                  <th className="px-3 py-2.5 font-medium">Channel</th>
                  <th className="px-3 py-2.5 font-medium">Result</th>
                  <th className="px-5 py-2.5 font-medium">Message</th>
                </tr>
              </thead>
              <tbody>
                {publishLogs.slice(0, 8).map((log) => (
                  <tr key={log.id} className="border-b border-line last:border-0 align-top">
                    <td className="t-meta px-5 py-3 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-3 py-3">
                      <span className="flex items-center gap-2 whitespace-nowrap">
                        <BrandIcon platform={log.platform} className="h-3.5 w-3.5 text-ink-3" />
                        {PLATFORM_NAME[log.platform]}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="flex items-center gap-2">
                        <span className="dot" data-tone={log.status === "success" ? "ok" : "err"} />
                        {log.status === "success" ? (log.mode === "live" ? "Live" : "Sandbox") : "Failed"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-ink-2 break-words">{plain(log.message)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
