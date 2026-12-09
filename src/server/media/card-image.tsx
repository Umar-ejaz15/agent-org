import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { ApprovalItem, Company } from "@/types/domain";

/** Shapes per platform: Instagram is square, the feed platforms use the 1.91:1 link card. */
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

/** Renders the design team's card as a PNG, matching the preview in the inbox. */
export function renderCard(approval: ApprovalItem, company: Company) {
  const card = approval.visualCardData!;
  const { width, height } = cardSize(approval.platform);
  const u = width / 100;
  const pad = 6 * u;
  const strip = (t: string) => t.replace(/[–—]/g, ",");
  return new ImageResponse(
    (
      <div style={{ width, height, display: "flex", position: "relative", background: card.bgFrom, color: "#fff", fontFamily: "Plex" }}>
        <div
          style={{
            position: "absolute",
            left: width - width * 0.44,
            top: -height * 0.3,
            width: width * 0.62,
            height: width * 0.62,
            borderRadius: 9999,
            background: card.bgTo,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width,
            height,
            backgroundImage: "linear-gradient(to top, rgba(0,0,0,0.62), rgba(0,0,0,0.25) 55%, rgba(0,0,0,0))",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: pad,
            top: pad,
            width: width - pad * 2,
            height: height - pad * 2,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex" }}>
            <div
              style={{
                display: "flex",
                background: "#fff",
                color: "#1a1a17",
                padding: `${0.8 * u}px ${2.2 * u}px`,
                fontSize: 2.6 * u,
                fontWeight: 600,
              }}
            >
              {strip(card.badge)}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", width: width - pad * 2 }}>
            <div style={{ fontSize: 7.2 * u, fontWeight: 600, lineHeight: 1.06, letterSpacing: -0.02 * 7.2 * u }}>
              {strip(card.headline)}
            </div>
            <div style={{ marginTop: 2 * u, fontSize: 3.2 * u, lineHeight: 1.3, opacity: 0.92 }}>
              {strip(card.subheadline)}
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 3 * u,
                paddingTop: 2 * u,
                borderTop: "2px solid rgba(255,255,255,0.5)",
                fontSize: 2.6 * u,
                fontWeight: 600,
              }}
            >
              {company.name}
            </div>
          </div>
        </div>
      </div>
    ),
    { width, height, fonts: loadFonts() }
  );
}
