"use client";

import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { Logo } from "@/components/brand/logo";

/** Private sign in for whoever runs Nizaam.ai. Not linked anywhere in the client app. */
export default function OperatorPage() {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/operator", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      window.location.href = "/app";
      return;
    }
    setError(data.error || "Sign in failed.");
    setBusy(false);
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="card enter w-full max-w-[380px] p-6">
        <Logo />
        <h1 className="mt-8 text-[20px] font-medium">Operator sign in</h1>
        <p className="mt-1.5 text-[14px] text-ink-2">
          Manages API keys, model routing and costs for every company. Clients never see this.
        </p>
        <label className="mt-6 block">
          <span className="label">Operator key</span>
          <input
            type="password"
            autoComplete="current-password"
            autoFocus
            required
            className="field font-mono"
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
        </label>
        {error && <p className="mt-3 rounded-lg bg-danger-wash px-3 py-2 text-[13px] text-danger">{error}</p>}
        <button type="submit" disabled={busy || !key} className="btn btn-primary mt-5 w-full">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          Sign in
        </button>
        <a href="/app" className="mt-4 block text-center text-[13px] text-ink-3 hover:text-ink">
          Back to the app
        </a>
      </form>
    </main>
  );
}
