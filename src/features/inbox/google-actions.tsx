"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileSpreadsheet, Mail, Send } from "lucide-react";
import { api, errorText } from "@/lib/api-client";
import type { ApprovalItem, Company } from "@/types/domain";

/** Gmail and Sheets actions for one inbox item. Sending always asks for the address and a second press. */
export function GoogleActions({ item, company, kind, onChanged }: { item: ApprovalItem; company: Company; kind: string; onChanged: () => void }) {
  const [connected, setConnected] = useState<boolean | null>(null);
  const [mode, setMode] = useState<null | "gmail">(null);
  const [to, setTo] = useState("");
  const [confirmSend, setConfirmSend] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string; url?: string } | null>(null);

  useEffect(() => {
    let alive = true;
    (api(`/api/google/status?companyId=${company.id}`, "GET") as Promise<{ connected: boolean }>)
      .then((s) => alive && setConnected(s.connected))
      .catch(() => alive && setConnected(false));
    return () => {
      alive = false;
    };
  }, [company.id]);

  useEffect(() => {
    setMode(null);
    setResult(null);
    setConfirmSend(false);
  }, [item.id]);

  const canMail = kind === "document" || kind === "post";
  const canSheet = kind === "document" || kind === "hiring" || kind === "leads" || item.artifact?.kind === "analytics";
  if (!canMail && !canSheet) return null;

  async function act(action: "gmail_draft" | "gmail_send" | "sheet") {
    setBusy(true);
    setResult(null);
    try {
      const r = (await api(`/api/approvals/${item.id}/google`, "POST", { action, to })) as { message: string; url?: string };
      setResult({ ok: true, text: r.message, url: r.url });
      setConfirmSend(false);
      if (action === "gmail_send") onChanged();
    } catch (e) {
      setResult({ ok: false, text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  if (connected === false) {
    return (
      <p className="text-[13px] text-ink-3">
        <Link href={`/app/${company.slug}/company?section=channels`} className="font-medium text-ink underline underline-offset-2">
          Connect Google
        </Link>{" "}
        to send this with Gmail or save it to Sheets.
      </p>
    );
  }
  if (connected === null) return null;

  return (
    <div className="space-y-2 text-[13px]">
      <div className="flex flex-wrap items-center gap-2">
        {canMail && (
          <button className="btn btn-secondary btn-sm" onClick={() => setMode(mode === "gmail" ? null : "gmail")} aria-expanded={mode === "gmail"}>
            <Mail className="h-3.5 w-3.5" />
            Gmail
          </button>
        )}
        {canSheet && (
          <button className="btn btn-secondary btn-sm" onClick={() => void act("sheet")} disabled={busy}>
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {busy && mode === null ? "Saving to Sheets" : "Save to Google Sheets"}
          </button>
        )}
      </div>
      {mode === "gmail" && (
        <div className="enter space-y-2 rounded-xl border border-line bg-page p-3">
          <label className="block">
            <span className="label">To</span>
            <input className="field !h-9" type="text" inputMode="email" placeholder="name@cafe.com, second@cafe.com" value={to} onChange={(e) => { setTo(e.target.value); setConfirmSend(false); }} />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn btn-primary btn-sm" onClick={() => void act("gmail_draft")} disabled={busy}>
              Save as Gmail draft
            </button>
            {confirmSend ? (
              <button className="btn btn-marigold btn-sm" onClick={() => void act("gmail_send")} disabled={busy || !to.trim()}>
                <Send className="h-3.5 w-3.5" />
                Yes, send to {to.trim()}
              </button>
            ) : (
              <button className="btn btn-ghost btn-sm" onClick={() => setConfirmSend(true)} disabled={busy || !to.trim()}>
                Send now
              </button>
            )}
          </div>
          <p className="text-[12px] text-ink-3">A draft waits in Gmail for you to check. Sending goes out at once from your Google account.</p>
        </div>
      )}
      {result && (
        <p className={result.ok ? "text-signed" : "text-danger"}>
          {result.text}{" "}
          {result.url && (
            <a href={result.url} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">
              Open
            </a>
          )}
        </p>
      )}
    </div>
  );
}
