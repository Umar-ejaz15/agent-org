"use client";

import Image from "next/image";
import { useState } from "react";
import { FileText, Globe, Megaphone, Palette, Sparkles, Users } from "lucide-react";
import { cx } from "@/lib/utils";

const ITEMS = [
  {
    id: "website",
    icon: Globe,
    title: "Websites with Real Photos",
    team: "Research -> Copywriting -> Engineering -> QA",
    body: "Structured multi-stage build: market research, conversion copywriting, HTTP-verified real photography, flat zero-gradient design system, and automated QA verification.",
    points: ["Verified real photography embedded", "Strict zero-gradient architectural styling", "Publish to Vercel in 1 click"],
    image: { src: "/landing/website.webp", w: 1440, h: 900, alt: "A landing page made by Web Engineering" },
  },
  {
    id: "design",
    icon: Palette,
    title: "Studio Designs -> Social Post",
    team: "Research -> Design -> QA -> Social Media",
    body: "Four studio-grade flat editorial PNGs per request. When a design is done, click Send to Social Media to generate captions and post directly via Connectors.",
    points: ["Square, poster, story, and banner PNGs", "Strict zero-gradient flat studio style", "1-click Send to Social Media Agent"],
    image: { src: "/landing/design-3.webp", w: 720, h: 900, alt: "A poster made by the Design team" },
  },
  {
    id: "leads",
    icon: Sparkles,
    title: "Verified Leads & Excel (.xlsx)",
    team: "Research -> Lead Generation -> QA",
    body: "Discovers real companies live, enriches websites for verified emails, phones, and social links, displays them in-app, and exports a formatted 3-sheet Excel workbook.",
    points: ["Live website contact enrichment", "Interactive searchable Leads Table in-app", "1-click Excel (.xlsx) & CSV export"],
    image: null,
  },
  {
    id: "hiring",
    icon: Users,
    title: "HR Live Candidate Fetching",
    team: "HR & Talent Sourcing -> QA",
    body: "Fetches real public candidates live and displays every profile directly inside the app with Match Scores, outreach notes, CV screening, and Excel export.",
    points: ["Real people displayed right inside the site", "Zero fabricated profiles (QA provenance check)", "Download candidate Excel (.xlsx)"],
    image: null,
  },
  {
    id: "posts",
    icon: Megaphone,
    title: "Multi-Channel Social Publishing",
    team: "Research -> Social Media -> QA",
    body: "Platform-native posts for LinkedIn, Instagram, Facebook, X, and WhatsApp — paired directly with your finished Design graphics and published through Connectors.",
    points: ["LinkedIn, Instagram, Facebook, X, WhatsApp", "Attaches your actual Design PNG", "Schedule or publish directly"],
    image: null,
  },
];

/** The "what your teams deliver" list: pick one on the left, see it on the right. */
export function DeliverablesExplorer() {
  const [open, setOpen] = useState(ITEMS[0].id);
  const current = ITEMS.find((i) => i.id === open) ?? ITEMS[0];
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
      <ul className="flex flex-col gap-2">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.id === open;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setOpen(item.id)}
                aria-expanded={active}
                className={cx(
                  "w-full rounded-2xl border px-4 py-3.5 text-left transition-colors",
                  active ? "border-line bg-card" : "border-transparent bg-raised hover:bg-sunk"
                )}
              >
                <span className="flex items-center gap-2.5 text-[15px] font-medium">
                  <Icon className={cx("h-4 w-4", active ? "text-orange" : "text-ink-3")} />
                  {item.title}
                  <span className="ml-auto text-[12.5px] font-normal text-ink-3">{item.team}</span>
                </span>
                {active && (
                  <span className="mt-2 block pl-[26px]">
                    <span className="block text-[14px] leading-relaxed text-ink-2">{item.body}</span>
                    <span className="mt-3 flex flex-col gap-1.5">
                      {item.points.map((p) => (
                        <span key={p} className="flex items-center gap-2 text-[13.5px] text-ink">
                          <span className="h-1.5 w-1.5 rounded-full bg-ink" />
                          {p}
                        </span>
                      ))}
                    </span>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="relative min-h-[360px] overflow-hidden rounded-[22px] border border-line bg-[#f2efe9] p-6 sm:p-8">
        {current.image ? (
          <div className="flex h-full items-center justify-center">
            <Image
              key={current.id}
              src={current.image.src}
              alt={current.image.alt}
              width={current.image.w}
              height={current.image.h}
              className={cx("enter h-auto rounded-xl border border-white/70 bg-white", current.id === "design" ? "w-[58%]" : "w-full")}
            />
          </div>
        ) : (
          <div key={current.id} className="enter flex h-full items-center justify-center">
            <div className="w-full max-w-[420px] rounded-2xl border border-white/70 bg-white p-5">
              <p className="flex items-center gap-2 text-[13px] text-ink-3">
                <Sparkles className="h-4 w-4 text-orange" />
                {current.team}
              </p>
              <p className="mt-3 text-[20px] font-semibold tracking-[-0.03em]">{current.title}</p>
              <ul className="mt-4 divide-y divide-line border-y border-line text-[14px]">
                {current.points.map((p) => (
                  <li key={p} className="py-2.5">{p}</li>
                ))}
              </ul>
              <p className="mt-4 text-[13px] text-ink-3">Waits in your inbox until you approve it.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
