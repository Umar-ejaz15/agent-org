import { z } from "zod";
import { repo } from "@/server/db/repository";
import { createSheet, markdownToEmail, saveGmailDraft, sendGmail } from "@/server/google/google";
import type { ApprovalItem } from "@/types/domain";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("gmail_draft"), to: z.string().max(500).default(""), subject: z.string().max(200).optional() }),
  z.object({ action: z.literal("gmail_send"), to: z.string().min(3).max(500), subject: z.string().max(200).optional() }),
  z.object({ action: z.literal("sheet") }),
]);

const EMAILS = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+(\s*,\s*[^\s@,]+@[^\s@,]+\.[^\s@,]+)*$/;

/** Markdown tables become columns; every other line is one row. */
function documentRows(md: string): Array<Array<string>> {
  return md
    .split("\n")
    .filter((l) => l.trim() && !/^\|?\s*:?-{3,}/.test(l.trim()))
    .map((l) => (l.trim().startsWith("|") ? l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.replace(/\*\*/g, "").trim()) : [l.replace(/^#+\s*/, "").replace(/\*\*/g, "")]));
}

function sheetTabs(a: ApprovalItem) {
  const art = a.artifact;
  if (art?.kind === "analytics") return art.sheets;
  if (art?.kind === "leads") {
    const p = art.pack;
    return [
      {
        title: "Verified Leads",
        rows: [
          ["Company", "Contact", "Role", "Industry", "Location", "Website", "Email", "Phone", "LinkedIn", "Fit Score", "Priority", "Buying Signal", "Outreach Angle", "Source"],
          ...p.leads.map((l) => [l.companyName, l.contactName, l.roleTitle, l.industry, l.location, l.website, l.email, l.phone, l.linkedinUrl, l.fitScore, l.priority, l.buyingSignal, l.outreachAngle, l.sourceUrl]),
        ],
      },
    ];
  }
  if (art?.kind === "hiring") {
    const p = art.plan;
    return [
      ...(p.sourcedCandidates?.length
        ? [
            {
              title: "Fetched Candidates",
              rows: [
                ["Name", "Headline", "Company", "Location", "Source", "Match Score", "Verdict", "Email", "Profile URL", "Fit Summary", "Outreach Hook"],
                ...p.sourcedCandidates.map((c) => [c.name, c.headline, c.company, c.location, c.source, c.matchScore, c.verdict, c.email ?? "", c.profileUrl, c.fitSummary, c.outreachHook]),
              ],
            },
          ]
        : []),
      { title: "Cities", rows: [["City", "Talent depth", "Salary band", "Time to hire", "Where to source", "Note"], ...p.cities.map((c) => [c.city, c.talentDepth, c.salaryBand, c.timeToHire, c.whereToSource.join(", "), c.note])] },
      ...(p.candidates.length
        ? [{ title: "Screened CVs", rows: [["Name", "File", "Score", "Verdict", "Strengths", "Gaps"], ...p.candidates.map((c) => [c.name, c.fileName, c.score, c.verdict, c.strengths, c.gaps])] }]
        : []),
      { title: "Scorecard", rows: [["Skill", "Weight", "What good looks like"], ...p.scorecard.map((s) => [s.skill, s.weight, s.signal])] },
    ];
  }
  return [{ title: "Document", rows: documentRows(a.content) }];
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "Say what to do, and for sending, who it goes to." }, 400);
  const { id } = await context.params;
  const approval = await repo.getApproval(id);
  if (!approval) return json({ error: "That item no longer exists." }, 404);
  const body = parsed.data;
  try {
    if (body.action === "sheet") {
      const sheet = await createSheet(approval.companyId, approval.title.slice(0, 100), sheetTabs(approval));
      return json({ ok: true, url: sheet.url, message: "Saved to a new Google Sheet." });
    }
    if (approval.status === "rejected") return json({ error: "This item was rejected. Ask for changes first." }, 409);
    const to = body.to.trim();
    if (to && !EMAILS.test(to)) return json({ error: "Enter one or more email addresses, separated by commas." }, 400);
    const { subject, body: text } = markdownToEmail(approval.content);
    const msg = { to, subject: (body.subject?.trim() || subject || approval.title).slice(0, 200), text };
    if (body.action === "gmail_draft") {
      const r = await saveGmailDraft(approval.companyId, msg);
      return json({ ok: true, url: r.url, message: "Saved to your Gmail drafts. Review it there and press send." });
    }
    const r = await sendGmail(approval.companyId, msg);
    await repo.updateApproval(approval.id, { status: "published", publishResponse: `Sent with Gmail to ${to}.`, publishedAt: new Date().toISOString() });
    return json({ ok: true, url: r.url, message: `Sent to ${to}.` });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Google could not do that right now." }, 502);
  }
}
