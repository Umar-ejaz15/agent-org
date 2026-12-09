"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, FileText, Loader2, Paperclip, X } from "lucide-react";
import { DEPARTMENT_ORDER } from "@/lib/constants";
import { cx, splitName } from "@/lib/utils";
import type { Agent, Company, RequestAttachment } from "@/types/domain";

interface Pending extends RequestAttachment {
  preview?: string;
}

const ACCEPT = "image/png,image/jpeg,image/webp,.pdf,.docx,.txt,.md,.csv,.tsv,.xlsx";

/**
 * The one place an owner asks for work. Leave "Send to" on the whole company and the
 * Chief of Staff picks the teams; pick a person to ask them alone.
 */
export function Composer({
  company,
  agents,
  busy,
  storageReady,
  initialAgentId,
  initialText,
  onSubmit,
}: {
  company: Company;
  agents: Agent[];
  busy: boolean;
  storageReady: boolean;
  initialAgentId: string | null;
  initialText: string | null;
  onSubmit: (request: { objective: string; agentId: string | null; attachments: RequestAttachment[] }) => Promise<boolean>;
}) {
  const [text, setText] = useState(initialText ?? "");
  const [agentId, setAgentId] = useState<string>(initialAgentId ?? "");
  const [files, setFiles] = useState<Pending[]>([]);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (initialAgentId) setAgentId(initialAgentId);
    if (initialText) setText(initialText);
    if (initialAgentId || initialText) area.current?.focus();
  }, [initialAgentId, initialText]);

  const target = agents.find((a) => a.id === agentId) ?? null;
  const people = DEPARTMENT_ORDER.flatMap((d) => agents.filter((a) => a.department === d && a.status === "active"));

  const starters = [
    { label: "Build a website", text: `Build a studio website for ${company.products[0] || company.name} with real photography and clean layout` },
    { label: "Design a poster", text: `Design 4 flat editorial posters announcing ${company.products[0] || "our new launch"}` },
    { label: "Generate leads (.xlsx)", text: `Generate verified B2B leads in ${company.industry} with emails, websites, and an Excel file` },
    { label: "Fetch HR candidates", text: "Find React and Next.js developers in Lahore, Karachi and Islamabad and show their profiles" },
    { label: "Launch social posts", text: `Announce ${company.products[0] || "our launch"} on LinkedIn, Instagram, Facebook, and X` },
  ];

  async function upload(list: FileList | null) {
    if (!list?.length) return;
    setError(null);
    for (const file of Array.from(list).slice(0, 8)) {
      setUploading((n) => n + 1);
      try {
        const body = new FormData();
        body.append("file", file);
        body.append("companyId", company.id);
        const res = await fetch("/api/uploads", { method: "POST", body });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Upload failed.");
        setFiles((f) => [
          ...f,
          {
            fileKey: data.fileKey,
            fileName: data.fileName,
            mimeType: data.mimeType,
            kind: data.kind,
            preview: data.kind === "image" ? URL.createObjectURL(file) : undefined,
          },
        ]);
      } catch (err) {
        setError(`${file.name}: ${err instanceof Error ? err.message : "upload failed"}`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }

  async function send() {
    if (busy || uploading > 0 || text.trim().length < 2) return;
    const ok = await onSubmit({
      objective: text.trim(),
      agentId: agentId || null,
      attachments: files.map(({ preview: _p, ...a }) => a),
    });
    if (ok) {
      setText("");
      setFiles([]);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (storageReady) upload(e.dataTransfer.files);
      }}
      className="card overflow-hidden transition-shadow focus-within:border-co-line focus-within:shadow-[0_0_0_3px_var(--co-soft)]"
    >
      <label htmlFor="ask" className="sr-only">
        What do you need?
      </label>
      <textarea
        id="ask"
        ref={area}
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            send();
          }
        }}
        placeholder={target ? `What should ${splitName(target.name).first} do?` : `What do you need done at ${company.name}?`}
        className="block w-full resize-none bg-transparent px-5 pb-3 pt-5 text-[18px] leading-[1.5] outline-none placeholder:text-[#7d7589]"
      />

      {(files.length > 0 || uploading > 0) && (
        <ul className="flex flex-wrap gap-2 px-5 pb-3">
          {files.map((f) => (
            <li key={f.fileKey} className="flex items-center gap-2 rounded-lg border border-line bg-page py-1 pl-1 pr-2 text-[13px]">
              {f.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.preview} alt="" className="h-8 w-8 rounded object-cover" />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded bg-raised">
                  <FileText className="h-4 w-4 text-ink-3" />
                </span>
              )}
              <span className="max-w-[180px] truncate">{f.fileName}</span>
              <button
                type="button"
                onClick={() => setFiles((all) => all.filter((x) => x.fileKey !== f.fileKey))}
                aria-label={`Remove ${f.fileName}`}
                className="text-ink-3 hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
          {uploading > 0 && (
            <li className="flex items-center gap-2 px-2 text-[13px] text-ink-3">
              <Loader2 className="h-4 w-4 animate-spin" />
              Uploading
            </li>
          )}
        </ul>
      )}
      {error && <p className="px-5 pb-3 text-[13px] text-danger">{error}</p>}

      <div className="flex flex-col gap-3 border-t border-line bg-page px-4 py-3 md:flex-row md:items-center">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <input
            ref={fileInput}
            type="file"
            multiple
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => {
              upload(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={!storageReady}
            title={storageReady ? "Attach reference images, CVs or documents" : "File storage is not set up"}
            className="btn btn-ghost btn-sm"
          >
            <Paperclip className="h-4 w-4" />
            Attach
          </button>
          <label className="flex min-w-0 items-center gap-2 text-[13px] text-ink-2">
            <span className="shrink-0">Send to</span>
            <select
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              className="field !h-8 !w-auto min-w-0 max-w-[260px] !py-0 !text-[13px]"
            >
              <option value="">Whole company</option>
              {people.map((a) => (
                <option key={a.id} value={a.id}>
                  {splitName(a.name).first}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="submit"
          disabled={busy || uploading > 0 || text.trim().length < 2}
          className="btn btn-primary shrink-0"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
          {busy ? "Your team is working" : target ? `Ask ${splitName(target.name).first}` : "Send"}
        </button>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
        {starters.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => {
              setText(s.text);
              setAgentId("");
              area.current?.focus();
            }}
            className={cx("toggle !h-8 !text-[13px]")}
          >
            {s.label}
          </button>
        ))}
      </div>
    </form>
  );
}
