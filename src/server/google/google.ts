import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { isNeonConfigured } from "@/server/db/client";

/**
 * Google for each company: Gmail drafts and sending, and Google Sheets exports.
 * Scopes are the narrowest Google offers: gmail.compose (write drafts and send, cannot read mail)
 * and drive.file (only files this app creates). The refresh token is stored encrypted.
 */

export const GOOGLE_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/gmail.compose", "https://www.googleapis.com/auth/drive.file"];

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

export function redirectUri(origin: string) {
  return process.env.GOOGLE_REDIRECT_URI?.trim() || `${origin}/api/google/callback`;
}

function key() {
  return crypto.createHash("sha256").update(`agentorg-google:${process.env.GOOGLE_CLIENT_SECRET ?? ""}:${process.env.OPERATOR_KEY ?? ""}`).digest();
}
function seal(text: string) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64")).join(".");
}
function open(sealed: string) {
  const [iv, tag, body] = sealed.split(".").map((p) => Buffer.from(p, "base64"));
  const d = crypto.createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]).toString("utf8");
}

let ready: Promise<void> | null = null;
const db = () => neon(process.env.DATABASE_URL!.trim());
function ensure() {
  ready ??= db()`CREATE TABLE IF NOT EXISTS google_connections (
      company_id text PRIMARY KEY,
      email text NOT NULL,
      refresh_token text NOT NULL,
      connected_at timestamptz NOT NULL DEFAULT now()
    )`.then(() => undefined).catch((e) => {
      ready = null;
      throw e;
    });
  return ready;
}

export function consentUrl(origin: string, state: string) {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

async function tokenRequest(body: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!.trim(), client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(), ...body }),
    signal: AbortSignal.timeout(15000),
  });
  const data = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; id_token?: string; error_description?: string; error?: string };
  if (!res.ok || !data.access_token) throw new Error(data.error_description || data.error || "Google did not accept the sign in.");
  return data;
}

/** Finishes the sign in: swaps the code for tokens and stores the refresh token for this company. */
export async function completeConnection(companyId: string, code: string, origin: string): Promise<string> {
  const t = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri(origin) });
  if (!t.refresh_token) throw new Error("Google did not return offline access. Remove Nizaam.ai from your Google account's third party access and connect again.");
  const info = (await (await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${t.access_token}` } })).json()) as { email?: string };
  const email = info.email ?? "Google account";
  if (!isNeonConfigured()) throw new Error("A database is needed to keep the Google connection.");
  await ensure();
  await db()`INSERT INTO google_connections (company_id, email, refresh_token) VALUES (${companyId}, ${email}, ${seal(t.refresh_token)})
    ON CONFLICT (company_id) DO UPDATE SET email = EXCLUDED.email, refresh_token = EXCLUDED.refresh_token, connected_at = now()`;
  return email;
}

export async function connectionFor(companyId: string): Promise<{ email: string; connectedAt: string } | null> {
  if (!isNeonConfigured()) return null;
  await ensure();
  const [row] = await db()`SELECT email, connected_at FROM google_connections WHERE company_id = ${companyId}`;
  return row ? { email: String(row.email), connectedAt: new Date(row.connected_at as string).toISOString() } : null;
}

export async function disconnect(companyId: string) {
  if (!isNeonConfigured()) return;
  await ensure();
  const [row] = await db()`SELECT refresh_token FROM google_connections WHERE company_id = ${companyId}`;
  if (row) {
    try {
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(open(String(row.refresh_token)))}`, { method: "POST" });
    } catch {
      /* Google may already have dropped it; the local record goes either way. */
    }
  }
  await db()`DELETE FROM google_connections WHERE company_id = ${companyId}`;
}

async function accessToken(companyId: string): Promise<string> {
  await ensure();
  const [row] = await db()`SELECT refresh_token FROM google_connections WHERE company_id = ${companyId}`;
  if (!row) throw new Error("Connect Google for this company first, on the Company page under Channels.");
  const t = await tokenRequest({ refresh_token: open(String(row.refresh_token)), grant_type: "refresh_token" });
  return t.access_token!;
}

async function google<T>(companyId: string, url: string, body: unknown): Promise<T> {
  const token = await accessToken(companyId);
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok) throw new Error(data.error?.message || `Google returned ${res.status}.`);
  return data;
}

/** A plain email message in Gmail's raw format. */
export function buildMime(params: { to: string; subject: string; text: string }) {
  const subject = `=?UTF-8?B?${Buffer.from(params.subject).toString("base64")}?=`;
  const mime = [
    `To: ${params.to}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(params.text).toString("base64").replace(/.{76}/g, "$&\r\n"),
  ].join("\r\n");
  return Buffer.from(mime).toString("base64url");
}

/** Markdown to plain email text: no headings marks, bold marks or table pipes. */
export function markdownToEmail(md: string): { subject: string | null; body: string } {
  let subject: string | null = null;
  const lines = md.split("\n").filter((line) => {
    const m = line.match(/^\s*\**\s*subject\s*:?\s*\**\s*:?\s*(.+)$/i);
    if (m && !subject) {
      subject = m[1].replace(/\*+/g, "").trim();
      return false;
    }
    return true;
  });
  const body = lines
    .join("\n")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/(^|\s)\*(.+?)\*(?=\s|$)/g, "$1$2")
    .replace(/^\s*[-*]\s+/gm, "- ")
    .replace(/^\|?\s*-{3,}.*$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { subject, body };
}

export async function saveGmailDraft(companyId: string, msg: { to: string; subject: string; text: string }) {
  const r = await google<{ id: string; message?: { id: string } }>(companyId, "https://gmail.googleapis.com/gmail/v1/users/me/drafts", { message: { raw: buildMime(msg) } });
  return { id: r.id, url: "https://mail.google.com/mail/u/0/#drafts" };
}

export async function sendGmail(companyId: string, msg: { to: string; subject: string; text: string }) {
  const r = await google<{ id: string }>(companyId, "https://gmail.googleapis.com/gmail/v1/users/me/messages/send", { raw: buildMime(msg) });
  return { id: r.id, url: `https://mail.google.com/mail/u/0/#sent/${r.id}` };
}

/** A new Google Sheet with one tab per table. */
export async function createSheet(companyId: string, title: string, tabs: Array<{ title: string; rows: Array<Array<string | number>> }>) {
  const used = new Set<string>();
  const sheets = tabs.slice(0, 20).map((t, i) => {
    let name = t.title.replace(/[[\]:*?/\\]/g, " ").slice(0, 90) || `Sheet ${i + 1}`;
    while (used.has(name)) name = `${name} ${i + 1}`;
    used.add(name);
    return {
      properties: { title: name, gridProperties: { frozenRowCount: 1 } },
      data: [
        {
          rowData: t.rows.slice(0, 5000).map((r, ri) => ({
            values: r.map((v) => ({
              userEnteredValue: typeof v === "number" ? { numberValue: v } : { stringValue: String(v ?? "") },
              ...(ri === 0 ? { userEnteredFormat: { textFormat: { bold: true } } } : {}),
            })),
          })),
        },
      ],
    };
  });
  const r = await google<{ spreadsheetId: string; spreadsheetUrl: string }>(companyId, "https://sheets.googleapis.com/v4/spreadsheets", {
    properties: { title },
    sheets,
  });
  return { id: r.spreadsheetId, url: r.spreadsheetUrl };
}
