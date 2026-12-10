import "server-only";
import ExcelJS from "exceljs";
import type { Company, HiringPlan, LeadPack } from "@/types/domain";

const HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF111113" },
};

const ALT_ROW_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFF7F7F8" },
};

const BORDER_THIN: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFE4E4E7" } },
  bottom: { style: "thin", color: { argb: "FFE4E4E7" } },
  left: { style: "thin", color: { argb: "FFE4E4E7" } },
  right: { style: "thin", color: { argb: "FFE4E4E7" } },
};

function styleHeaderRow(row: ExcelJS.Row) {
  row.height = 28;
  row.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cell.border = BORDER_THIN;
  });
}

/** Builds a polished 3-sheet .xlsx Excel workbook for verified generated leads. */
export async function buildLeadsWorkbookBuffer(pack: LeadPack, company: Company): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = `${company.name} via Nizaam.ai`;
  wb.created = new Date();

  // Sheet 1: Verified Leads (Primary sheet so opening in Excel shows leads right away!)
  const leadsSheet = wb.addWorksheet("Verified Leads", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  leadsSheet.columns = [
    { header: "Company Name", key: "companyName", width: 28 },
    { header: "Contact / Decision Maker", key: "contactName", width: 22 },
    { header: "Role", key: "roleTitle", width: 22 },
    { header: "Industry", key: "industry", width: 20 },
    { header: "Location", key: "location", width: 22 },
    { header: "Website", key: "website", width: 28 },
    { header: "Email", key: "email", width: 28 },
    { header: "Phone", key: "phone", width: 18 },
    { header: "LinkedIn / Social", key: "linkedinUrl", width: 30 },
    { header: "Fit Score", key: "fitScore", width: 11 },
    { header: "Priority", key: "priority", width: 12 },
    { header: "Buying Signal", key: "buyingSignal", width: 36 },
    { header: "Tailored Outreach Angle", key: "outreachAngle", width: 42 },
    { header: "Source", key: "source", width: 18 },
    { header: "Source URL", key: "sourceUrl", width: 34 },
  ];
  styleHeaderRow(leadsSheet.getRow(1));
  leadsSheet.autoFilter = { from: "A1", to: "O1" };

  pack.leads.forEach((lead, idx) => {
    const row = leadsSheet.addRow({
      companyName: lead.companyName,
      contactName: lead.contactName || "Not listed",
      roleTitle: lead.roleTitle || "Decision Maker",
      industry: lead.industry,
      location: lead.location,
      website: lead.website || "",
      email: lead.email || "",
      phone: lead.phone || "",
      linkedinUrl: lead.linkedinUrl || lead.socialUrls[0] || "",
      fitScore: lead.fitScore,
      priority: lead.priority,
      buyingSignal: lead.buyingSignal,
      outreachAngle: lead.outreachAngle,
      source: lead.source,
      sourceUrl: lead.sourceUrl,
    });
    row.height = 24;
    row.eachCell((cell, colNumber) => {
      cell.font = { name: "Calibri", size: 10.5, color: { argb: "FF18181B" } };
      cell.alignment = { vertical: "middle", horizontal: colNumber === 10 ? "center" : "left", wrapText: true };
      cell.border = BORDER_THIN;
      if (idx % 2 === 1) cell.fill = ALT_ROW_FILL;
    });
    if (lead.website && /^https?:\/\//i.test(lead.website)) {
      const cell = row.getCell("website");
      cell.value = { text: lead.website, hyperlink: lead.website };
      cell.font = { name: "Calibri", size: 10.5, color: { argb: "FF1D4ED8" }, underline: true };
    }
    if (lead.sourceUrl && /^https?:\/\//i.test(lead.sourceUrl)) {
      const cell = row.getCell("sourceUrl");
      cell.value = { text: lead.sourceUrl, hyperlink: lead.sourceUrl };
      cell.font = { name: "Calibri", size: 10.5, color: { argb: "FF1D4ED8" }, underline: true };
    }
    const prioCell = row.getCell("priority");
    if (lead.priority === "Hot") {
      prioCell.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: "FF15803D" } };
    } else if (lead.priority === "Warm") {
      prioCell.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: "FFB45309" } };
    }
  });

  // Sheet 2: Summary
  const summarySheet = wb.addWorksheet("Summary");
  summarySheet.columns = [
    { header: "Metric", key: "metric", width: 28 },
    { header: "Value", key: "value", width: 64 },
  ];
  styleHeaderRow(summarySheet.getRow(1));
  const summaryRows = [
    ["Company", company.name],
    ["ICP Summary", pack.icpSummary],
    ["Target Query", pack.targetQuery],
    ["Target Location", pack.location],
    ["Total Verified Leads", String(pack.leads.length)],
    ["Hot Priority Leads", String(pack.leads.filter((l) => l.priority === "Hot").length)],
    ["Verified Emails Extracted", String(pack.leads.filter((l) => Boolean(l.email)).length)],
    ["Live Websites Enriched", String(pack.leads.filter((l) => Boolean(l.website)).length)],
    ["Sources Used", pack.sourcesUsed.join(", ") || "Live Public Directories"],
    ["Generated At", new Date().toISOString().slice(0, 19).replace("T", " ") + " UTC"],
  ];
  summaryRows.forEach(([metric, value], idx) => {
    const r = summarySheet.addRow({ metric, value });
    r.height = 22;
    r.eachCell((cell, col) => {
      cell.font = { name: "Calibri", size: 10.5, bold: col === 1, color: { argb: "FF18181B" } };
      cell.alignment = { vertical: "middle", wrapText: true };
      cell.border = BORDER_THIN;
      if (idx % 2 === 1) cell.fill = ALT_ROW_FILL;
    });
  });

  // Sheet 3: Outreach Playbook
  const outreachSheet = wb.addWorksheet("Outreach Playbook");
  outreachSheet.columns = [
    { header: "Channel", key: "channel", width: 20 },
    { header: "Subject Line", key: "subject", width: 34 },
    { header: "Template", key: "body", width: 72 },
  ];
  styleHeaderRow(outreachSheet.getRow(1));
  pack.outreachPlaybook.forEach((tpl, idx) => {
    const r = outreachSheet.addRow({
      channel: tpl.channel,
      subject: tpl.subject || "",
      body: tpl.body,
    });
    r.height = 72;
    r.eachCell((cell) => {
      cell.font = { name: "Calibri", size: 10.5, color: { argb: "FF18181B" } };
      cell.alignment = { vertical: "top", wrapText: true };
      cell.border = BORDER_THIN;
      if (idx % 2 === 1) cell.fill = ALT_ROW_FILL;
    });
  });

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

/** Builds a clean CSV string for leads as an instant lightweight alternative. */
export function buildLeadsCsv(pack: LeadPack): string {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const headers = [
    "Company Name",
    "Contact Name",
    "Role",
    "Industry",
    "Location",
    "Website",
    "Email",
    "Phone",
    "LinkedIn",
    "Fit Score",
    "Priority",
    "Buying Signal",
    "Outreach Angle",
    "Source",
    "Source URL",
  ];
  const rows = pack.leads.map((l) =>
    [
      l.companyName,
      l.contactName,
      l.roleTitle,
      l.industry,
      l.location,
      l.website,
      l.email,
      l.phone,
      l.linkedinUrl || l.socialUrls[0] || "",
      l.fitScore,
      l.priority,
      l.buyingSignal,
      l.outreachAngle,
      l.source,
      l.sourceUrl,
    ]
      .map(esc)
      .join(",")
  );
  return [headers.map(esc).join(","), ...rows].join("\n");
}

/** Builds an Excel (.xlsx) workbook of all fetched HR candidates + screened CVs. */
export async function buildCandidatesWorkbookBuffer(plan: HiringPlan, company: Company): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = `${company.name} HR via Nizaam.ai`;
  wb.created = new Date();

  const sheet = wb.addWorksheet("Fetched Candidates", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = [
    { header: "Full Name", key: "name", width: 24 },
    { header: "Headline / Role", key: "headline", width: 32 },
    { header: "Company", key: "company", width: 22 },
    { header: "Location", key: "location", width: 20 },
    { header: "Source", key: "source", width: 14 },
    { header: "Match Score", key: "matchScore", width: 12 },
    { header: "Verdict", key: "verdict", width: 15 },
    { header: "Email", key: "email", width: 26 },
    { header: "Website / Portfolio", key: "website", width: 28 },
    { header: "Profile URL", key: "profileUrl", width: 36 },
    { header: "Fit Summary", key: "fitSummary", width: 38 },
    { header: "Personalized Outreach", key: "outreachHook", width: 42 },
  ];
  styleHeaderRow(sheet.getRow(1));
  sheet.autoFilter = { from: "A1", to: "L1" };

  (plan.sourcedCandidates ?? []).forEach((c, idx) => {
    const r = sheet.addRow({
      name: c.name,
      headline: c.headline,
      company: c.company || "Not listed",
      location: c.location,
      source: c.source,
      matchScore: c.matchScore,
      verdict: c.verdict,
      email: c.email || "",
      website: c.website || "",
      profileUrl: c.profileUrl,
      fitSummary: c.fitSummary,
      outreachHook: c.outreachHook,
    });
    r.height = 24;
    r.eachCell((cell, col) => {
      cell.font = { name: "Calibri", size: 10.5, color: { argb: "FF18181B" } };
      cell.alignment = { vertical: "middle", horizontal: col === 6 ? "center" : "left", wrapText: true };
      cell.border = BORDER_THIN;
      if (idx % 2 === 1) cell.fill = ALT_ROW_FILL;
    });
    if (c.profileUrl && /^https?:\/\//i.test(c.profileUrl)) {
      const cell = r.getCell("profileUrl");
      cell.value = { text: c.profileUrl, hyperlink: c.profileUrl };
      cell.font = { name: "Calibri", size: 10.5, color: { argb: "FF1D4ED8" }, underline: true };
    }
  });

  if (plan.candidates.length > 0) {
    const cvSheet = wb.addWorksheet("Screened CVs", { views: [{ state: "frozen", ySplit: 1 }] });
    cvSheet.columns = [
      { header: "Candidate", key: "name", width: 24 },
      { header: "CV File", key: "fileName", width: 26 },
      { header: "Score", key: "score", width: 10 },
      { header: "Verdict", key: "verdict", width: 14 },
      { header: "Strengths", key: "strengths", width: 42 },
      { header: "Gaps", key: "gaps", width: 38 },
    ];
    styleHeaderRow(cvSheet.getRow(1));
    plan.candidates.forEach((c) => {
      cvSheet.addRow(c);
    });
  }

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
