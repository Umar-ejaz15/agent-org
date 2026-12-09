import "server-only";

/**
 * Shared SSRF protection for outbound user-supplied URLs (website import, webhooks, lead enrichment).
 * Rejects loopback, private RFC1918 ranges, link-local cloud metadata (169.254.169.254), and local domains.
 */
export function isSafePublicHttpUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    const h = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (!h) return false;
    if (
      h === "localhost" ||
      h === "0.0.0.0" ||
      h === "::1" ||
      h === "::" ||
      h.endsWith(".local") ||
      h.endsWith(".localhost") ||
      h.endsWith(".internal") ||
      h.endsWith(".home.arpa")
    ) {
      return false;
    }
    // IPv4 private / loopback / link-local / CGNAT ranges
    if (
      /^127\./.test(h) ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^169\.254\./.test(h) ||
      /^0\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
      /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(h)
    ) {
      return false;
    }
    // IPv6 private / link-local / mapped IPv4
    if (/^(fc|fd|fe80|::ffff:)/i.test(h)) return false;
    return true;
  } catch {
    return false;
  }
}

export function assertSafePublicHttpUrl(raw: string, label = "URL"): URL {
  const trimmed = raw.trim();
  if (!isSafePublicHttpUrl(trimmed)) {
    throw new Error(`Invalid or restricted ${label}. Only public http/https addresses are allowed.`);
  }
  return new URL(trimmed);
}
