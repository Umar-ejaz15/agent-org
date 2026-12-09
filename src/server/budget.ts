import { neon } from "@neondatabase/serverless";
import { isNeonConfigured } from "@/server/db/client";

/**
 * Automatic budget pause. The operator sets a monthly AI budget per company; once this month's
 * spend reaches it, new requests for that company are paused until next month or until the budget is raised.
 */

let ready: Promise<void> | null = null;
function db() {
  return neon(process.env.DATABASE_URL!.trim());
}
function ensure() {
  ready ??= db()`CREATE TABLE IF NOT EXISTS company_budgets (
      company_id text PRIMARY KEY,
      monthly_usd numeric NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`.then(() => undefined).catch((e) => {
      ready = null;
      throw e;
    });
  return ready;
}

export interface BudgetStatus {
  monthlyUsd: number | null;
  spentUsd: number;
  paused: boolean;
}

export async function getBudgetStatus(companyId: string): Promise<BudgetStatus> {
  if (!isNeonConfigured()) return { monthlyUsd: null, spentUsd: 0, paused: false };
  await ensure();
  const sql = db();
  const [b] = await sql`SELECT monthly_usd FROM company_budgets WHERE company_id = ${companyId}`;
  const [s] = await sql`SELECT COALESCE(SUM(total_cost_usd), 0) AS spent FROM missions
    WHERE company_id = ${companyId} AND created_at >= date_trunc('month', now())`;
  const monthlyUsd = b ? Number(b.monthly_usd) : null;
  const spentUsd = Number(s?.spent ?? 0);
  return { monthlyUsd, spentUsd, paused: monthlyUsd !== null && spentUsd >= monthlyUsd };
}

export async function setBudget(companyId: string, monthlyUsd: number | null): Promise<void> {
  if (!isNeonConfigured()) return;
  await ensure();
  const sql = db();
  if (monthlyUsd === null) {
    await sql`DELETE FROM company_budgets WHERE company_id = ${companyId}`;
  } else {
    await sql`INSERT INTO company_budgets (company_id, monthly_usd) VALUES (${companyId}, ${monthlyUsd})
      ON CONFLICT (company_id) DO UPDATE SET monthly_usd = EXCLUDED.monthly_usd, updated_at = now()`;
  }
}

/** The message a client sees when work is paused. No amounts: costs stay with the operator. */
export const PAUSED_MESSAGE =
  "Work for this company is paused because it reached this month's budget. It resumes next month, or sooner if the budget is raised.";
