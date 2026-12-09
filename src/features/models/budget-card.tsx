"use client";

import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/api-client";
import { money } from "@/lib/utils";
import type { Company } from "@/types/domain";

interface BudgetStatus {
  monthlyUsd: number | null;
  spentUsd: number;
  paused: boolean;
}

/** Operator only. A monthly AI budget per company; work pauses by itself when it is reached. */
export function BudgetCard({ company }: { company: Company }) {
  const [status, setStatus] = useState<BudgetStatus | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (api(`/api/companies/${company.id}/budget`, "GET") as Promise<BudgetStatus>)
      .then((s) => {
        if (!alive) return;
        setStatus(s);
        setValue(s.monthlyUsd === null ? "" : String(s.monthlyUsd));
      })
      .catch((e) => alive && setError(errorText(e)));
    return () => {
      alive = false;
    };
  }, [company.id]);

  async function save(monthlyUsd: number | null) {
    setBusy(true);
    setError(null);
    try {
      const s = (await api(`/api/companies/${company.id}/budget`, "PUT", { monthlyUsd })) as BudgetStatus;
      setStatus(s);
      setValue(s.monthlyUsd === null ? "" : String(s.monthlyUsd));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const pct = status?.monthlyUsd ? Math.min(100, (status.spentUsd / status.monthlyUsd) * 100) : 0;

  return (
    <section className="card p-5">
      <h2 className="t-section">Monthly budget</h2>
      <p className="mt-1 text-[13px] text-ink-3">When this month&apos;s AI spend reaches the budget, new requests for {company.name} pause by themselves.</p>
      <p className="t-figure mt-4 text-[28px] leading-none">
        {status ? money(status.spentUsd) : "..."}
        <span className="ml-1.5 text-[14px] font-normal text-ink-3">
          {status?.monthlyUsd != null ? `of ${money(status.monthlyUsd)} this month` : "spent this month, no budget set"}
        </span>
      </p>
      {status?.monthlyUsd != null && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunk" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
          <div className={status.paused ? "h-full bg-danger" : "h-full bg-ink"} style={{ width: `${pct}%` }} />
        </div>
      )}
      {status?.paused && <p className="mt-2 text-[13px] font-medium text-danger">Paused. Raise or remove the budget to resume.</p>}
      <form
        className="mt-4 flex items-center gap-2 border-t border-line pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          const n = Number(value);
          if (value.trim() === "" || Number.isNaN(n) || n < 0) return setError("Enter an amount in US dollars, like 5.");
          void save(n);
        }}
      >
        <label className="sr-only" htmlFor="budget-usd">Monthly budget in US dollars</label>
        <span className="text-[14px] text-ink-3">$</span>
        <input id="budget-usd" className="field !h-9 !w-28" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="5" />
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Save</button>
        {status?.monthlyUsd != null && (
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void save(null)}>Remove</button>
        )}
      </form>
      {error && <p className="mt-2 text-[13px] text-danger">{error}</p>}
    </section>
  );
}
