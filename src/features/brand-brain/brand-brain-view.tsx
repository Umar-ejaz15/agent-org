"use client";

import { useState } from "react";
import { Download, FileText, Loader2, Paperclip, Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { api, errorText } from "@/lib/api-client";
import { plain, plural } from "@/lib/utils";
import type { BrandMemory, Company } from "@/types/domain";

const CATEGORY: Record<BrandMemory["category"], string> = {
  product: "Product",
  brand_guide: "Brand guide",
  competitor: "Competitor",
  audience: "Audience",
  campaign: "Campaign",
  sop: "SOP",
};

const toForm = (c: Company) => ({
  tagline: c.tagline,
  mission: c.mission,
  targetAudience: c.targetAudience,
  brandVoice: c.brandVoice,
  prohibitedTerms: c.prohibitedTerms,
  websiteUrl: c.websiteUrl,
  productsText: c.products.join(", "),
});

const list = (text: string) =>
  text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

function Row({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-t border-line px-6 py-4 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-6">
      <h3 className="text-[13px] font-medium text-ink-3">{heading}</h3>
      <div className="min-w-0 break-words text-[15px] leading-relaxed">{children}</div>
    </div>
  );
}

export function BrandBrainView({
  company,
  memories,
  onRefresh,
}: {
  company: Company;
  memories: BrandMemory[];
  onRefresh: () => Promise<void>;
}) {
  const [form, setForm] = useState(() => toForm(company));
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [adding, setAdding] = useState(false);
  const [storing, setStoring] = useState(false);
  const [newMem, setNewMem] = useState({
    title: "",
    category: "product" as BrandMemory["category"],
    content: "",
    tagsText: "",
    fileKey: null as string | null,
    fileName: null as string | null,
  });
  const [uploading, setUploading] = useState(false);
  const [siteUrl, setSiteUrl] = useState("");
  const [importing, setImporting] = useState(false);

  async function attachFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("companyId", company.id);
      const res = await fetch("/api/uploads", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setNewMem((m) => ({
        ...m,
        fileKey: data.fileKey,
        fileName: data.fileName,
        title: m.title || file.name.replace(/\.[^.]+$/, ""),
        content: m.content || data.text || "",
      }));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setUploading(false);
    }
  }
  const [error, setError] = useState<string | null>(null);

  async function handleSaveBrand(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { productsText, ...rest } = form;
      await api(`/api/companies/${company.id}`, "PATCH", { ...rest, products: list(productsText) });
      await onRefresh();
      setEditing(false);
      setSaved(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleAddMemory(e: React.FormEvent) {
    e.preventDefault();
    if (!newMem.title.trim() || !newMem.content.trim()) return;
    setStoring(true);
    setError(null);
    try {
      await api("/api/memories", "POST", {
        companyId: company.id,
        title: newMem.title.trim(),
        category: newMem.category,
        content: newMem.content.trim(),
        tags: list(newMem.tagsText),
        fileKey: newMem.fileKey,
        fileName: newMem.fileName,
      });
      setNewMem({ title: "", category: "product", content: "", tagsText: "", fileKey: null, fileName: null });
      setAdding(false);
      await onRefresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setStoring(false);
    }
  }

  async function handleDeleteMemory(id: string) {
    try {
      await api(`/api/memories/${id}`, "DELETE");
      await onRefresh();
    } catch (err) {
      setError(errorText(err));
    }
  }

  const input = (key: keyof ReturnType<typeof toForm>, label: string, rows?: number) => (
    <label className="block">
      <span className="label">{label}</span>
      {rows ? (
        <textarea rows={rows} className="field" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
      ) : (
        <input className="field" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
      )}
    </label>
  );

  return (
    <div className="space-y-8">
      <PageHeader title="Brand brain" sub={`Every team at ${company.name} reads this before writing anything.`}>
        {!editing && (
          <button
            onClick={() => {
              setForm(toForm(company));
              setSaved(false);
              setEditing(true);
            }}
            className="btn btn-secondary"
          >
            <Pencil className="h-4 w-4" />
            Edit brand book
          </button>
        )}
      </PageHeader>

      {error && !adding && (
        <Notice tone="err" onDismiss={() => setError(null)}>
          {error}
        </Notice>
      )}
      {saved && (
        <Notice tone="ok" onDismiss={() => setSaved(false)}>
          Brand book saved. Every team uses it from the next request.
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        {editing ? (
          <form onSubmit={handleSaveBrand} className="card space-y-5 self-start p-6">
            {input("tagline", "Tagline")}
            {input("mission", "Mission", 3)}
            {input("targetAudience", "Audience", 2)}
            {input("brandVoice", "Voice", 2)}
            {input("prohibitedTerms", "Words we never use, separated by commas", 2)}
            {input("productsText", "Products, separated by commas")}
            {input("websiteUrl", "Website")}
            <div className="flex gap-2 pt-1">
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving ? "Saving" : "Save brand book"}
              </button>
              <button type="button" onClick={() => setEditing(false)} className="btn btn-ghost">
                Discard
              </button>
            </div>
          </form>
        ) : (
          <article className="card self-start overflow-hidden">
            <div className="px-6 pb-6 pt-6">
              <p className="text-[13px] text-ink-3">{company.industry}</p>
              <p className="mt-2 max-w-[28ch] text-[26px] font-medium leading-[1.2] tracking-[-0.01em] break-words">
                {plain(company.tagline)}
              </p>
              <div className="mt-6 flex flex-wrap gap-6" aria-label="Brand colours">
                {[
                  ["Primary", company.brandColor],
                  ["Accent", company.accentColor],
                ].map(([name, hex]) => (
                  <div key={name} className="flex items-center gap-3">
                    <span className="h-10 w-10 rounded-lg border border-line" style={{ background: hex }} />
                    <span>
                      <span className="block text-[13px] font-medium">{name}</span>
                      <span className="t-meta">{hex}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <Row heading="Mission">{plain(company.mission)}</Row>
            <Row heading="Audience">{plain(company.targetAudience)}</Row>
            <Row heading="Voice">{plain(company.brandVoice)}</Row>
            <Row heading="Never say">
              {list(company.prohibitedTerms).length ? (
                <ul className="flex flex-wrap gap-2">
                  {list(company.prohibitedTerms).map((t) => (
                    <li key={t} className="tag !bg-danger-wash !text-danger line-through decoration-1">
                      {t}
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-ink-3">No banned words yet</span>
              )}
            </Row>
            <Row heading="Products">
              {company.products.length ? (
                <ul className="space-y-1">
                  {company.products.map((p) => (
                    <li key={p} className="font-medium">
                      {p}
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-ink-3">No products listed yet</span>
              )}
            </Row>
            <Row heading="Website">
              <span className="t-figure text-[14px] [overflow-wrap:anywhere]">{company.websiteUrl || "Not set"}</span>
            </Row>
          </article>
        )}

        <section className="card min-w-0 self-start">
          <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3">
            <h2 className="t-section">
              Knowledge base <span className="t-meta ml-1">{plural(memories.length, "document")}</span>
            </h2>
            <button
              onClick={() => {
                setError(null);
                setAdding(true);
              }}
              className="btn btn-secondary btn-sm"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setImporting(true);
              setError(null);
              try {
                await api(`/api/companies/${company.id}/import-site`, "POST", { url: siteUrl });
                await onRefresh();
                setSiteUrl("");
              } catch (err) {
                setError(errorText(err));
              } finally {
                setImporting(false);
              }
            }}
            className="flex gap-2 border-b border-line bg-page px-5 py-3"
          >
            <input
              value={siteUrl}
              onChange={(e) => setSiteUrl(e.target.value)}
              placeholder={company.websiteUrl || "yourcompany.com"}
              aria-label="Learn from a website"
              className="field !h-9 min-w-0 flex-1"
            />
            <button type="submit" disabled={importing || (!siteUrl.trim() && !company.websiteUrl)} className="btn btn-secondary btn-sm shrink-0">
              {importing ? "Reading the site" : "Learn from website"}
            </button>
          </form>
          {memories.length === 0 ? (
            <p className="px-5 py-6 text-[14px] text-ink-2">
              Add pricing, product specs or case studies so the teams can quote real facts.
            </p>
          ) : (
            <ul>
              {memories.map((m) => (
                <li key={m.id} className="border-b border-line px-5 py-4 last:border-0">
                  <div className="flex items-start gap-3">
                    <FileText className="mt-0.5 h-4 w-4 text-ink-3" />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[14px] font-medium break-words">{plain(m.title)}</h3>
                      <p className="text-[12px] text-ink-3">{CATEGORY[m.category]}</p>
                    </div>
                    <ConfirmButton
                      label={`Delete ${m.title}`}
                      confirmLabel="Delete"
                      onConfirm={() => handleDeleteMemory(m.id)}
                      className="btn-sm !px-2"
                    >
                      <Trash2 className="h-4 w-4" />
                    </ConfirmButton>
                  </div>
                  <p className="mt-2 pl-7 text-[14px] leading-relaxed whitespace-pre-wrap break-words text-ink-2">{plain(m.content)}</p>
                  {m.tags.length > 0 && <p className="t-meta mt-2 pl-7">{m.tags.join(", ")}</p>}
                  {m.fileKey && (
                    <a
                      href={`/api/memories/${m.id}/file`}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-7 mt-2 inline-flex items-center gap-1.5 text-[13px] text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {m.fileName ?? "Original file"}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {adding && (
        <Dialog label="Add a document" side="right" width={500} onClose={() => setAdding(false)}>
          <DialogHeader title="Add a document" sub={`Stored for ${company.name} only`} onClose={() => setAdding(false)} />
          <form onSubmit={handleAddMemory} className="space-y-5 p-6">
            {error && <Notice tone="err">{error}</Notice>}
            <div>
              <span className="label">Source file, optional</span>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-line-strong bg-page px-4 py-3 text-[13px] text-ink-2 transition-colors hover:border-ink hover:text-ink">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
                <span className="min-w-0 flex-1 truncate">
                  {uploading ? "Uploading" : newMem.fileName ?? "Attach a PDF, Word, text or CSV file, up to 10 MB"}
                </span>
                <input
                  type="file"
                  className="sr-only"
                  accept=".pdf,.doc,.docx,.txt,.md,.csv,.xlsx,.json,.png,.jpg,.jpeg"
                  onChange={(e) => attachFile(e.target.files?.[0])}
                />
              </label>
              <span className="mt-1.5 block text-[12px] text-ink-3">
                Text files fill in the content for you. The original is kept in file storage.
              </span>
            </div>
            <label className="block">
              <span className="label">Title</span>
              <input
                required
                className="field"
                placeholder="Pricing tiers"
                value={newMem.title}
                onChange={(e) => setNewMem({ ...newMem, title: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="label">Category</span>
              <select
                className="field"
                value={newMem.category}
                onChange={(e) => setNewMem({ ...newMem, category: e.target.value as BrandMemory["category"] })}
              >
                {Object.entries(CATEGORY).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Content</span>
              <textarea
                required
                rows={8}
                className="field"
                placeholder="Paste specs, launch details, pricing or guidelines"
                value={newMem.content}
                onChange={(e) => setNewMem({ ...newMem, content: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="label">Tags, separated by commas</span>
              <input className="field" value={newMem.tagsText} onChange={(e) => setNewMem({ ...newMem, tagsText: e.target.value })} />
            </label>
            <button type="submit" disabled={storing || uploading} className="btn btn-primary btn-lg w-full">
              {storing ? "Saving" : "Save document"}
            </button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
