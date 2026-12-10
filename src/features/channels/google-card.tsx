"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FileSpreadsheet, Mail } from "lucide-react";
import { Notice } from "@/components/ui/notice";
import { api, errorText } from "@/lib/api-client";
import type { Company } from "@/types/domain";

interface Status {
  configured: boolean;
  connected: boolean;
  email: string | null;
  redirectUri?: string;
}

const RESULT: Record<string, { tone: "ok" | "err"; text: string }> = {
  connected: { tone: "ok", text: "Google is connected. Gmail drafts, sending and Sheets exports are ready in your inbox." },
  declined: { tone: "err", text: "Google was not connected because access was not allowed." },
  expired: { tone: "err", text: "That sign in took too long or came from another tab. Press Connect Google again." },
  failed: { tone: "err", text: "Google did not finish connecting. Try again in a minute." },
  not_set_up: { tone: "err", text: "Google is not set up for this workspace yet." },
};

/** Gmail and Google Sheets for one company. */
export function GoogleCard({ company }: { company: Company }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const params = useSearchParams();
  const result = RESULT[params.get("google") ?? ""];

  useEffect(() => {
    let alive = true;
    (api(`/api/google/status?companyId=${company.id}`, "GET") as Promise<Status>)
      .then((s) => alive && setStatus(s))
      .catch((e) => alive && setError(errorText(e)));
    return () => {
      alive = false;
    };
  }, [company.id]);

  async function disconnect() {
    setBusy(true);
    try {
      await api(`/api/google/status?companyId=${company.id}`, "DELETE");
      setStatus((s) => (s ? { ...s, connected: false, email: null } : s));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card p-5">
      {result && (
        <div className="mb-4">
          <Notice tone={result.tone}>{result.text}</Notice>
        </div>
      )}
      <div className="flex flex-wrap items-start gap-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-page text-ink-2">
          <Mail className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-medium">Google: Gmail and Sheets</h2>
          <p className="mt-1 max-w-[60ch] text-[13px] text-ink-2">
            Save approved emails to Gmail drafts or send them, and export hiring plans, analytics and documents to Google Sheets.
            Nizaam.ai can only write drafts and send, and can only open the sheets it creates. It cannot read your mail.
          </p>
          {status?.connected && (
            <p className="mt-2 flex items-center gap-2 text-[14px] font-medium">
              <span className="dot" data-tone="ok" />
              Connected as {status.email}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {status?.connected ? (
            <button className="btn btn-secondary btn-sm" onClick={() => void disconnect()} disabled={busy}>
              Disconnect
            </button>
          ) : status?.configured ? (
            <a className="btn btn-primary btn-sm" href={`/api/google/connect?companyId=${company.id}`}>
              <FileSpreadsheet className="h-4 w-4" />
              Connect Google
            </a>
          ) : null}
        </div>
      </div>
      {status && !status.configured && (
        <div className="mt-4 rounded-xl border border-line bg-page p-4 text-[13px] text-ink-2">
          {status.redirectUri ? (
            <>
              <p className="font-medium text-ink">To turn this on (operator only)</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                <li>In Google Cloud Console, create a project and enable the Gmail API and the Google Sheets API.</li>
                <li>Set up the OAuth consent screen as External, add your own Google address as a test user.</li>
                <li>Create an OAuth client of type Web application, with this redirect address: <code className="break-all rounded bg-card px-1">{status.redirectUri}</code></li>
                <li>Put GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the .env file and restart.</li>
              </ol>
            </>
          ) : (
            <p>Google is not set up for this workspace yet. Ask whoever runs Nizaam.ai to turn it on.</p>
          )}
        </div>
      )}
      {error && <p className="mt-2 text-[13px] text-danger">{error}</p>}
    </section>
  );
}
