import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { ApprovalItem, Company } from "@/types/domain";

/** Shapes per platform: Instagram is square, feed platforms use 1.91:1. */
export function cardSize(platform: string) {
  return platform === "instagram" ? { width: 1080, height: 1080 } : { width: 1200, height: 628 };
}

let fonts: Array<{ name: string; data: Buffer; weight: 400 | 600; style: "normal" }> | null = null;
export function loadFonts() {
  if (fonts) return fonts;
  const dir = path.join(process.cwd(), "src/app/fonts");
  fonts = [
    { name: "Plex", data: fs.readFileSync(path.join(dir, "ibm-plex-sans-latin-400-normal.woff")), weight: 400, style: "normal" },
    { name: "Plex", data: fs.readFileSync(path.join(dir, "ibm-plex-sans-latin-600-normal.woff")), weight: 600, style: "normal" },
  ];
  return fonts;
}

/**
 * Renders a crisp, flat architectural editorial card as PNG (STRICTLY ZERO GRADIENTS).
 */
export function renderCard(approval: ApprovalItem, company: Company) {
  const card = approval.visualCardData!;
  const { width, height } = cardSize(approval.platform);
  const u = width / 100;
  const pad = 6.5 * u;
  const strip = (t: string) => t.replace(/[–—]/g, ",");
  const accent = card.bgTo || company.brandColor || "#ff6a13";

  return new ImageResponse(
    (
      <div
        style={{
          width,
          height,
          display: "flex",
          position: "relative",
          background: "#f6f5f0",
          color: "#111113",
          fontFamily: "Plex",
        }}
      >
        {/* Crisp solid architectural accent bar on the left edge — zero gradients */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 2.2 * u,
            height,
            background: accent,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: pad + 1.2 * u,
            top: pad,
            width: width - pad * 2 - 1.2 * u,
            height: height - pad * 2,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderBottom: "2px solid #111113",
              paddingBottom: 1.8 * u,
            }}
          >
            <div style={{ display: "flex", fontSize: 2.6 * u, fontWeight: 600, color: "#111113" }}>
              {company.name}
            </div>
            <div
              style={{
                display: "flex",
                background: accent,
                color: "#ffffff",
                padding: `${0.7 * u}px ${2 * u}px`,
                fontSize: 2.2 * u,
                fontWeight: 600,
              }}
            >
              {strip(card.badge)}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", width: width - pad * 2 - 1.2 * u }}>
            <div
              style={{
                fontSize: 6.8 * u,
                fontWeight: 600,
                lineHeight: 1.08,
                letterSpacing: -0.025 * 6.8 * u,
                color: "#111113",
              }}
            >
              {strip(card.headline)}
            </div>
            <div style={{ marginTop: 2.4 * u, fontSize: 3.1 * u, lineHeight: 1.35, color: "#46464e" }}>
              {strip(card.subheadline)}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderTop: "1.5px solid #d4d4d0",
              paddingTop: 1.8 * u,
              fontSize: 2.3 * u,
              color: "#52525b",
            }}
          >
            <span>{company.tagline}</span>
            <span style={{ fontWeight: 600, color: accent }}>{company.websiteUrl ? company.websiteUrl.replace(/^https?:\/\//, "") : company.industry}</span>
          </div>
        </div>
      </div>
    ),
    { width, height, fonts: loadFonts() }
  );
}
