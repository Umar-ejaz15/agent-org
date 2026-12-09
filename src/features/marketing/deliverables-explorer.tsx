"use client";

import Image from "next/image";
import { useState } from "react";
import { FileText, Globe, Megaphone, Palette, Sparkles, Users } from "lucide-react";
import { cx } from "@/lib/utils";

const ITEMS = [
  {
    id: "website",
    icon: Globe,
    title: "Websites",
    team: "Marketing, then Engineering",
    body: "A complete one page site from one sentence. Preview it on desktop and phone, ask for changes in plain words, then publish.",
    points: ["Copy written first, then built", "Works on phones", "Publish to Vercel when you approve"],
    image: { src: "/landing/website.webp", w: 1440, h: 900, alt: "A landing page made by the Engineering team" },
  },
  {
    id: "design",
    icon: Palette,
    title: "Posters and social designs",
    team: "Design",
    body: "The Design team thinks about the brief, sketches five ideas, draws each one from scratch and keeps the best four.",
    points: ["Square, poster, story and banner", "Every design drawn for this request", "Download as PNG"],
    image: { src: "/landing/design-3.webp", w: 720, h: 900, alt: "A poster made by the Design team" },
  },
  {
    id: "hiring",
    icon: Users,
    title: "Hiring plans",
    team: "People and Hiring",
    body: "Which cities to hire in, salary bands, the job post, a scorecard, and a fair screen of the CVs you attach.",
    points: ["City by city comparison", "Links to search for people", "CVs ranked on evidence"],
    image: null,
  },
  {
    id: "posts",
    icon: Megaphone,
    title: "Social posts",
    team: "Social Media",
    body: "Posts written for each channel and previewed exactly as they will look. Nothing goes out until you sign.",
    points: ["LinkedIn, Instagram, Facebook, WhatsApp", "Schedule for later", "Every publish logged"],
    image: null,
  },
  {
    id: "docs",
    icon: FileText,
    title: "Documents",
    team: "The single best team",
    body: "Emails, policies, proposals, plans and checklists in the right form, from the team that knows the subject.",
    points: ["Legal, Finance, Sales, Support and more", "Assumptions stated, never invented", "Copy or download"],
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

      <div className="relative min-h-[360px] overflow-hidden rounded-[22px] bg-[linear-gradient(160deg,#ffd9bf_0%,#f6e6dc_40%,#dfe9f4_100%)] p-6 sm:p-8">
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
