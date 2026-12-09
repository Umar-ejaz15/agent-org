/**
 * The Analytics team's calculator. Every number in an analytics report comes from here, computed
 * from the owner's file or the company's own records, so the model only explains, never invents.
 */

export interface Table {
  name: string;
  headers: string[];
  rows: string[][];
}

/** CSV or TSV text into rows. Handles quoted fields, commas inside quotes and doubled quotes. */
export function parseTable(name: string, text: string): Table | null {
  const firstLine = text.split("\n", 1)[0] ?? "";
  const sep = (firstLine.match(/\t/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? "\t" : (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") cell += ch;
  }
  row.push(cell.trim());
  if (row.some((c) => c !== "")) rows.push(row);
  if (rows.length < 2 || rows[0].length < 1) return null;
  const headers = rows[0].map((h, i) => h || `Column ${i + 1}`);
  return { name, headers, rows: rows.slice(1).map((r) => headers.map((_, i) => r[i] ?? "")) };
}

const toNumber = (s: string): number | null => {
  const t = s.replace(/[\s,]/g, "").replace(/^[^\d\-.]+/, "").replace(/%$/, "");
  if (!t || !/^-?\d*\.?\d+(e-?\d+)?$/i.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};
const toDate = (s: string): Date | null => {
  if (!/\d{4}-\d{1,2}(-\d{1,2})?|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|[A-Za-z]{3,9}\s+\d{4}/.test(s)) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
};
const fmt = (n: number) =>
  Math.abs(n) >= 1000 ? n.toLocaleString("en-US", { maximumFractionDigits: 0 }) : n.toLocaleString("en-US", { maximumFractionDigits: 2 });

type Kind = "number" | "date" | "category" | "text";

function columnKind(values: string[]): Kind {
  const filled = values.filter(Boolean);
  if (!filled.length) return "text";
  const nums = filled.filter((v) => toNumber(v) !== null).length;
  if (nums / filled.length > 0.9) return "number";
  const dates = filled.filter((v) => toDate(v) !== null).length;
  if (dates / filled.length > 0.9) return "date";
  const distinct = new Set(filled).size;
  return distinct <= Math.max(25, filled.length * 0.5) ? "category" : "text";
}

export interface Profile {
  markdown: string;
  /** Tables ready to export to a spreadsheet. */
  sheets: Array<{ title: string; rows: Array<Array<string | number>> }>;
}

/** Facts about one table, written as markdown the teams can quote exactly. */
export function profileTable(t: Table): Profile {
  const cols = t.headers.map((h, i) => ({ h, i, values: t.rows.map((r) => r[i]) }));
  const kinds = cols.map((c) => ({ ...c, kind: columnKind(c.values) }));
  const out: string[] = [`#### ${t.name}: ${t.rows.length.toLocaleString("en-US")} rows, ${t.headers.length} columns`];
  const sheets: Profile["sheets"] = [];

  const numeric = kinds.filter((c) => c.kind === "number");
  if (numeric.length) {
    out.push(`| Column | Count | Total | Average | Median | Lowest | Highest |`, `|---|---|---|---|---|---|---|`);
    const rows: Array<Array<string | number>> = [["Column", "Count", "Total", "Average", "Median", "Lowest", "Highest"]];
    for (const c of numeric) {
      const ns = c.values.map(toNumber).filter((n): n is number => n !== null).sort((a, b) => a - b);
      const sum = ns.reduce((a, b) => a + b, 0);
      const mid = ns.length % 2 ? ns[(ns.length - 1) / 2] : (ns[ns.length / 2 - 1] + ns[ns.length / 2]) / 2;
      const r = [c.h, ns.length, sum, sum / ns.length, mid, ns[0], ns[ns.length - 1]];
      rows.push(r.map((v) => (typeof v === "number" ? Number(v.toFixed(2)) : v)));
      out.push(`| ${c.h} | ${fmt(ns.length)} | ${fmt(sum)} | ${fmt(sum / ns.length)} | ${fmt(mid)} | ${fmt(ns[0])} | ${fmt(ns[ns.length - 1])} |`);
    }
    sheets.push({ title: "Summary", rows });
  }

  const measure = numeric[0];
  for (const c of kinds.filter((k) => k.kind === "category").slice(0, 3)) {
    const groups = new Map<string, { n: number; sum: number }>();
    c.values.forEach((v, r) => {
      const key = v || "(blank)";
      const g = groups.get(key) ?? { n: 0, sum: 0 };
      g.n += 1;
      if (measure) g.sum += toNumber(t.rows[r][measure.i]) ?? 0;
      groups.set(key, g);
    });
    const total = measure ? [...groups.values()].reduce((a, g) => a + g.sum, 0) : t.rows.length;
    const ranked = [...groups.entries()].sort((a, b) => (measure ? b[1].sum - a[1].sum : b[1].n - a[1].n)).slice(0, 8);
    out.push(
      ``,
      measure ? `By ${c.h} (${measure.h} total, share of all):` : `By ${c.h} (rows, share of all):`,
      ...ranked.map(([k, g]) => `- ${k}: ${measure ? fmt(g.sum) : fmt(g.n)} (${(((measure ? g.sum : g.n) / (total || 1)) * 100).toFixed(1)}%), ${fmt(g.n)} rows`)
    );
    sheets.push({
      title: `By ${c.h}`.slice(0, 90),
      rows: [[c.h, measure ? `${measure.h} total` : "Rows", "Share %", "Rows"], ...ranked.map(([k, g]) => [k, Number((measure ? g.sum : g.n).toFixed(2)), Number((((measure ? g.sum : g.n) / (total || 1)) * 100).toFixed(1)), g.n])],
    });
  }

  const dateCol = kinds.find((k) => k.kind === "date");
  if (dateCol) {
    const months = new Map<string, number>();
    dateCol.values.forEach((v, r) => {
      const d = toDate(v);
      if (!d) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      months.set(key, (months.get(key) ?? 0) + (measure ? toNumber(t.rows[r][measure.i]) ?? 0 : 1));
    });
    const series = [...months.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    if (series.length > 1) {
      const first = series[0][1];
      const last = series[series.length - 1][1];
      out.push(
        ``,
        `${measure ? `${measure.h} per month` : "Rows per month"} (${dateCol.h}), from ${series[0][0]} to ${series[series.length - 1][0]}:`,
        ...series.slice(-12).map(([m, v]) => `- ${m}: ${fmt(v)}`),
        first ? `Change from first to last month: ${(((last - first) / Math.abs(first)) * 100).toFixed(1)}%` : ""
      );
      sheets.push({ title: "By month", rows: [["Month", measure ? measure.h : "Rows"], ...series.map(([m, v]) => [m, Number(v.toFixed(2))])] });
    }
  }
  return { markdown: out.filter((l) => l !== undefined).join("\n"), sheets };
}

/** The company's own activity, for analytics requests without a file. */
export function profileActivity(input: {
  companyName: string;
  missions: Array<{ createdAt: string; departments: string[]; status: string; totalDurationMs: number }>;
  approvals: Array<{ createdAt: string; status: string; platform: string }>;
  teamName: (dept: string) => string;
}): Profile {
  const since = Date.now() - 30 * 24 * 3600 * 1000;
  const recent = input.missions.filter((m) => new Date(m.createdAt).getTime() >= since);
  const byTeam = new Map<string, number>();
  for (const m of recent) for (const d of new Set(m.departments)) if (d !== "executive") byTeam.set(d, (byTeam.get(d) ?? 0) + 1);
  const ap = input.approvals.filter((a) => new Date(a.createdAt).getTime() >= since);
  const status = new Map<string, number>();
  for (const a of ap) status.set(a.status, (status.get(a.status) ?? 0) + 1);
  const kinds = new Map<string, number>();
  for (const a of ap) kinds.set(a.platform, (kinds.get(a.platform) ?? 0) + 1);
  const done = recent.filter((m) => m.totalDurationMs > 0);
  const avg = done.length ? done.reduce((a, m) => a + m.totalDurationMs, 0) / done.length / 1000 : 0;
  const decided = (status.get("approved") ?? 0) + (status.get("published") ?? 0) + (status.get("rejected") ?? 0);
  const approvedShare = decided ? (((status.get("approved") ?? 0) + (status.get("published") ?? 0)) / decided) * 100 : 0;
  const teamRows = [...byTeam.entries()].sort((a, b) => b[1] - a[1]);
  const md = [
    `#### ${input.companyName}: activity in the last 30 days`,
    `- Requests: ${recent.length}`,
    `- Average time per request: ${avg.toFixed(1)} seconds`,
    `- Work items made: ${ap.length}`,
    ...[...status.entries()].map(([s, n]) => `- Items ${s}: ${n}`),
    decided ? `- Approval rate of decided items: ${approvedShare.toFixed(1)}%` : `- No items approved or rejected yet`,
    ``,
    `Requests per team (one request can involve several teams, so these add up to ${teamRows.reduce((t, [, n]) => t + n, 0)} team jobs, not ${recent.length} requests; never add a total row that says otherwise):`,
    ...teamRows.map(([d, n]) => `- ${input.teamName(d)}: ${n}`),
    ``,
    `Work items by kind:`,
    ...[...kinds.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `- ${k}: ${n}`),
  ].join("\n");
  return {
    markdown: md,
    sheets: [
      { title: "Requests per team", rows: [["Team", "Requests"], ...teamRows.map(([d, n]) => [input.teamName(d), n])] },
      { title: "Items by status", rows: [["Status", "Items"], ...[...status.entries()]] },
    ],
  };
}
