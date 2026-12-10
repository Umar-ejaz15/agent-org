import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, Check, Gauge, Inbox, Layers, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { BrandIcon } from "@/components/ui/brand-icon";
import { DeliverablesExplorer } from "@/features/marketing/deliverables-explorer";

const TEAM: Array<{ group: string; note: string; people: Array<[string, string]> }> = [
  {
    group: "Research & Strategy",
    note: "Grounds every project in real facts before execution",
    people: [
      ["Chief of Staff", "Structured multi-stage pipeline orchestration"],
      ["Research", "Live web intelligence, competitors, ICP & visual refs"],
      ["Copywriting", "Zero-slop conversion website & campaign messaging"],
    ],
  },
  {
    group: "Creative, Build & QA",
    note: "Studio execution with strict engineering guardrails",
    people: [
      ["Design", "Flat zero-gradient posters & graphics -> Send to Social"],
      ["Web Engineering", "Responsive websites with verified real photography"],
      ["QA Engineering", "Zero-gradient, image & anti-hallucination verification"],
    ],
  },
  {
    group: "Growth, Leads & Talent",
    note: "Real people, verified leads, and direct publishing",
    people: [
      ["Lead Generation", "Live discovery, site email scraping & Excel (.xlsx)"],
      ["Social Media", "LinkedIn, Instagram, Facebook, X & WhatsApp publishing"],
      ["HR & Talent Sourcing", "Live fetched candidate profiles shown directly in-app"],
    ],
  },
];

const PLANS = [
  { name: "Free", price: "$0", note: "To try it on one company", items: ["1 company", "25 requests a month", "Websites and designs", "Ad supported"] },
  { name: "Starter", price: "$9", note: "For a single brand", items: ["1 company", "300 requests a month", "CV screening", "No ads"] },
  { name: "Growth", price: "$29", note: "For founders with several brands", items: ["3 companies", "1,000 requests a month", "Publish to Vercel", "Custom domain"], featured: true },
  { name: "Agency", price: "$99", note: "For people who run client brands", items: ["10 client companies", "White label", "Team seats", "Priority support"] },
];

const FAQ = [
  ["Do I need any keys or technical setup?", "No. We run everything behind the scenes. You never see a key or a setting, only the work."],
  ["Will every team work on every request?", "No. The Chief of Staff reads the request first and sends it only to the teams that are needed. A quick question gets a direct answer and nobody else starts."],
  ["Can anything go public without me?", "No. Websites, posts and plans wait in your inbox. Nothing is published until you approve it."],
  ["Can I ask one team directly?", "Yes. Pick a team on the Team page, or choose it in the Send to menu, and only that team works on it."],
  ["What can I attach?", "Reference images for websites and designs, and PDF or Word files such as CVs, briefs and price lists."],
  ["Who can see my company's data?", "Only people you sign in. Each workspace is private, and files are kept in private storage."],
];

const WHY = [
  { icon: Sparkles, title: "It reads you right", body: "Typos fixed and dates understood before any team starts. 14 August means Independence Day, not a coffee sale." },
  { icon: Layers, title: "Only the teams it needs", body: "The Chief of Staff routes each request to the fewest teams that can do it. Everyone else stays idle." },
  { icon: ShieldCheck, title: "Every fact checked", body: "A Quality Check step reads all the work and removes any price, number or review that has no source." },
  { icon: BadgeCheck, title: "Nothing goes out alone", body: "Websites, posts and plans wait in your inbox. Publish, ask for changes in words, or reject." },
  { icon: Gauge, title: "Spending stays in bounds", body: "Each company can have a monthly budget. When it is reached, work pauses by itself." },
  { icon: Inbox, title: "Every brand, one login", body: "A coffee brand, a studio and a product each get their own team, brand brain and inbox." },
];

export function LandingPage({ signedIn }: { signedIn: boolean }) {
  const primary = signedIn ? { href: "/app", label: "Open your workspace" } : { href: "/sign-up", label: "Start free" };

  return (
    <div className="min-h-screen bg-card text-ink">
      {/* Hero, flat solid architectural light ground — zero gradients */}
      <div className="relative overflow-hidden border-b border-line bg-[#f4f3ef]">
        <header className="sticky top-3 z-30 px-4 pt-3">
          <div className="mx-auto flex h-14 max-w-[1120px] items-center justify-between rounded-full border border-white/80 bg-white/85 pl-5 pr-2 backdrop-blur-md">
            <Link href="/" aria-label="Nizaam.ai home">
              <Logo size={26} />
            </Link>
            <nav className="hidden items-center gap-7 text-[14px] text-ink-2 md:flex" aria-label="Sections">
              <a href="#work" className="hover:text-ink">What it makes</a>
              <a href="#team" className="hover:text-ink">The team</a>
              <a href="#pricing" className="hover:text-ink">Pricing</a>
              <a href="#questions" className="hover:text-ink">Questions</a>
            </nav>
            <div className="flex items-center gap-1.5">
              {!signedIn && (
                <Link href="/sign-in" className="btn btn-ghost">
                  Sign in
                </Link>
              )}
              <Link href={primary.href} className="btn btn-primary">
                {primary.label}
              </Link>
            </div>
          </div>
        </header>

        <section className="mx-auto max-w-[1120px] px-6 pb-16 pt-16 text-center sm:pt-20">
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1.5 text-[13.5px] text-ink-2">
            <span className="rounded-full bg-orange px-1.5 text-[12px] font-semibold leading-5 text-white">9</span>
            focused specialist teams with installed skills
          </p>
          <h1 className="t-display mx-auto mt-7 max-w-[15ch] text-[46px] leading-[1.02] sm:text-[76px]">
            A full <span className="serif-i">company</span> team for <span className="serif-i">every brand</span> you run
          </h1>
          <p className="mx-auto mt-6 max-w-[36rem] text-[18px] leading-[1.6] text-ink-2">
            Ask for a website, a poster, a hire or a contract in plain words. The right teams do the work, check every fact,
            and wait for your approval.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link href={primary.href} className="btn btn-marigold btn-lg">
              {primary.label}
            </Link>
            <a href="#work" className="btn btn-secondary btn-lg !border-white !bg-white/70">
              See real output
            </a>
          </div>
        </section>

        {/* Product strip, like a row of screens */}
        <div className="relative mx-auto flex max-w-[1240px] items-center justify-center gap-4 px-4 pb-20" aria-hidden>
          <div className="hidden w-[150px] -rotate-[4deg] overflow-hidden rounded-2xl border border-white bg-white md:block">
            <Image src="/landing/design-1-v2.webp" alt="" width={1080} height={1920} className="h-auto w-full" />
          </div>
          <div className="w-[min(560px,92vw)] overflow-hidden rounded-[20px] border border-white bg-white">
            <Image src="/landing/website-v2.webp" alt="" width={2880} height={1800} className="h-auto w-full" priority />
          </div>
          <div className="hidden w-[230px] overflow-hidden rounded-[20px] border border-white bg-white lg:block">
            <Image src="/landing/design-3-v2.webp" alt="" width={1440} height={1800} className="h-auto w-full" />
          </div>
          <div className="hidden w-[170px] rotate-[3deg] overflow-hidden rounded-2xl border border-white bg-white md:block">
            <Image src="/landing/design-0-v2.webp" alt="" width={1800} height={1800} className="h-auto w-full" />
          </div>
        </div>
      </div>

      <main>
        {/* Channels */}
        <section className="border-b border-line">
          <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-center gap-x-12 gap-y-5 px-6 py-10 text-ink-3">
            <span className="text-[13px]">Publishes to</span>
            {["linkedin", "instagram", "facebook", "whatsapp", "website"].map((p) => (
              <span key={p} className="flex items-center gap-2 text-[15px] font-medium capitalize text-ink-2">
                <BrandIcon platform={p} className="h-5 w-5" />
                {p === "website" ? "Vercel" : p === "whatsapp" ? "WhatsApp" : p === "linkedin" ? "LinkedIn" : p}
              </span>
            ))}
          </div>
        </section>

        {/* About, with the figures */}
        <section className="mx-auto grid max-w-[1120px] gap-10 px-6 py-24 lg:grid-cols-[180px_minmax(0,1fr)]">
          <p className="eyebrow">About</p>
          <div>
            <p className="max-w-[34ch] text-[28px] font-medium leading-[1.25] tracking-[-0.03em] sm:text-[32px]">
              Nizaam.ai gives every company you run its own staff. You say what you need; a Chief of Staff routes it, the
              right teams make it, and you sign off.
            </p>
            <div className="mt-10 grid max-w-[720px] gap-8 text-[15px] leading-relaxed text-ink-2 sm:grid-cols-2">
              <p>Each team has one job, from Design and Engineering to Legal and Hiring. They hand work to each other like colleagues, so a landing page gets its copy before it gets built.</p>
              <p>Every result is checked before you see it. Specific claims need a source, files can never give the teams orders, and nothing is published without you.</p>
            </div>
            <dl className="mt-16 grid grid-cols-2 gap-8 border-t border-line pt-10 md:grid-cols-4">
              {[
                ["9", "specialist teams with skills"],
                ["0", "gradients in generated sites & art"],
                ["4", "studio design options per request"],
                ["100%", "QA verified before inbox"],
              ].map(([n, l]) => (
                <div key={l}>
                  <dt className="t-figure text-[56px] leading-none">{n}</dt>
                  <dd className="mt-3 max-w-[16ch] text-[13px] leading-snug text-ink-3">{l}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* What it makes */}
        <section id="work" className="bg-page">
          <div className="mx-auto max-w-[1120px] px-6 py-24">
            <p className="eyebrow">What your teams deliver</p>
            <h2 className="t-display mt-4 max-w-[18ch] text-[40px] leading-[1.05] sm:text-[48px]">
              One sentence in, <span className="serif-i">finished work</span> out
            </h2>
            <div className="mt-12">
              <DeliverablesExplorer />
            </div>
          </div>
        </section>

        {/* Why it works */}
        <section className="mx-auto max-w-[1120px] px-6 py-24 text-center">
          <p className="eyebrow">Why owners trust it</p>
          <h2 className="t-display mx-auto mt-4 max-w-[18ch] text-[40px] leading-[1.05] sm:text-[48px]">
            Built like a <span className="serif-i">good company</span>, not a chatbot
          </h2>
          <ul className="mt-14 grid gap-3 text-left sm:grid-cols-2 lg:grid-cols-3">
            {WHY.map((w) => {
              const Icon = w.icon;
              return (
                <li key={w.title} className="flex min-h-[190px] flex-col rounded-[18px] border border-line bg-card p-5">
                  <Icon className="h-5 w-5 text-orange" />
                  <h3 className="mt-auto pt-10 text-[16px] font-semibold tracking-[-0.02em]">{w.title}</h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-ink-2">{w.body}</p>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Team directory */}
        <section id="team" className="bg-page">
          <div className="mx-auto max-w-[1120px] px-6 py-24">
            <p className="eyebrow">The team</p>
            <h2 className="t-display mt-4 max-w-[20ch] text-[40px] leading-[1.05] sm:text-[48px]">
              Nine elite teams, <span className="serif-i">one structured</span> workflow
            </h2>
            <div className="mt-12 grid gap-3 lg:grid-cols-3">
              {TEAM.map((g) => (
                <div key={g.group} className="rounded-[18px] border border-line bg-card p-6">
                  <h3 className="text-[18px] font-semibold tracking-[-0.02em]">{g.group}</h3>
                  <p className="mt-1 text-[13.5px] text-ink-3">{g.note}</p>
                  <ul className="mt-5 divide-y divide-line border-t border-line">
                    {g.people.map(([name, job]) => (
                      <li key={name} className="py-3">
                        <span className="block text-[15px] font-medium">{name}</span>
                        <span className="block text-[13.5px] text-ink-2">{job}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-[1120px] px-6 py-24">
          <div className="text-center">
            <p className="eyebrow">Pricing</p>
            <h2 className="t-display mx-auto mt-4 max-w-[20ch] text-[40px] leading-[1.05] sm:text-[48px]">
              Less than <span className="serif-i">one freelancer</span>, every month
            </h2>
          </div>
          <div className="mt-12 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            {PLANS.map((p) => (
              <div
                key={p.name}
                className={`flex flex-col rounded-[18px] p-6 ${p.featured ? "bg-ink text-white" : "border border-line bg-card"}`}
              >
                <h3 className="text-[17px] font-semibold">{p.name}</h3>
                <p className={`mt-1 text-[13.5px] ${p.featured ? "text-white/65" : "text-ink-3"}`}>{p.note}</p>
                <p className="t-figure mt-6 text-[48px] leading-none">
                  {p.price}
                  <span className={`ml-1 text-[14px] tracking-normal ${p.featured ? "text-white/65" : "text-ink-3"}`}>a month</span>
                </p>
                <ul className="mt-6 flex-1 space-y-2.5 text-[14.5px]">
                  {p.items.map((it) => (
                    <li key={it} className="flex gap-2.5">
                      <Check className="mt-1 h-4 w-4 text-orange" />
                      {it}
                    </li>
                  ))}
                </ul>
                <Link href={primary.href} className={`btn mt-8 w-full ${p.featured ? "btn-marigold" : "btn-secondary"}`}>
                  {p.price === "$0" ? "Start free" : `Choose ${p.name}`}
                </Link>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-[13.5px] text-ink-3">Prices in US dollars. Extra requests and custom domains are sold separately.</p>
        </section>

        {/* FAQ */}
        <section id="questions" className="bg-page">
          <div className="mx-auto grid max-w-[1120px] gap-12 px-6 py-24 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div>
              <p className="eyebrow">Questions</p>
              <h2 className="t-display mt-4 max-w-[12ch] text-[40px] leading-[1.05]">
                What owners <span className="serif-i">ask us</span>
              </h2>
            </div>
            <div className="flex flex-col gap-2">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group rounded-2xl border border-line bg-card px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[16px] font-medium">
                    {q}
                    <span className="text-[22px] leading-none text-ink-3 transition-transform group-open:rotate-45" aria-hidden>
                      +
                    </span>
                  </summary>
                  <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-ink-2">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Closing, solid crisp dark band — zero gradients */}
        <section className="px-4 py-16">
          <div className="mx-auto max-w-[1120px] overflow-hidden rounded-[28px] bg-ink px-8 py-16 text-white md:px-14">
            <h2 className="max-w-[18ch] text-[40px] font-semibold leading-[1.05] tracking-[-0.04em] sm:text-[52px]">
              Stop being <span className="serif-i">every department</span>.
            </h2>
            <p className="mt-4 max-w-[44ch] text-[17px] text-white/90">
              Add your company, ask for the first thing on your list, and approve it from your inbox.
            </p>
            <Link href={primary.href} className="btn btn-marigold btn-lg mt-8">
              {primary.label}
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-4 px-6 py-8 text-[14px] text-ink-3">
          <Logo size={24} />
          <span>A full team for every company you run</span>
        </div>
      </footer>
    </div>
  );
}
