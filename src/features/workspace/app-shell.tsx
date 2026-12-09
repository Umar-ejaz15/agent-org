"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { UserButton } from "@clerk/nextjs";
import { Check, ChevronsUpDown, LogOut, Menu, PenLine, Plus, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Notice } from "@/components/ui/notice";
import { cx, money } from "@/lib/utils";
import { companyHref, navGroupsFor, tabFromPath } from "@/features/workspace/navigation";
import { useWorkspace } from "@/features/workspace/workspace-provider";

// The dialog is only needed when someone creates a company, so it loads on demand.
const CreateCompanyDialog = dynamic(
  () => import("@/features/companies/create-company-dialog").then((m) => m.CreateCompanyDialog),
  { ssr: false }
);

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    data,
    operator,
    refresh,
    refreshError,
    clearRefreshError,
    forceSandbox,
    setForceSandbox,
    missionRuns,
    createCompanyOpen: createOpen,
    setCreateCompanyOpen: setCreateOpen,
  } = useWorkspace();
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams<{ company?: string }>();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const switcher = useRef<HTMLDivElement>(null);

  const company = data.companies.find((c) => c.slug === params.company) ?? data.companies[0];
  const groups = navGroupsFor(operator);
  const items = groups.flatMap((g) => g.items);
  const activeTab = tabFromPath(pathname);
  const current = items.find((i) => i.id === activeTab) ?? items[0];
  const pendingCount = data.approvals.filter((a) => a.companyId === company?.id && a.status === "pending").length;
  const running = !!company && !!missionRuns[company.id]?.running;

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (!switcherOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!switcher.current?.contains(e.target as Node)) setSwitcherOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [switcherOpen]);

  // Presenter shortcuts: number keys jump between views when not typing.
  useEffect(() => {
    if (!company) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSwitcherOpen(false);
        setMenuOpen(false);
      }
      const el = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || el.closest("input,textarea,select,[role=dialog]")) return;
      const item = items[Number(e.key) - 1];
      if (item) {
        (document.activeElement as HTMLElement | null)?.blur();
        router.push(companyHref(company.slug, item.id));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [company, items, router]);

  if (!company) return <>{children}</>;

  async function signOutOperator() {
    await fetch("/api/operator", { method: "DELETE" });
    setForceSandbox(false);
    await refresh();
    if (activeTab === "models" || activeTab === "evaluation") router.push(companyHref(company!.slug));
  }

  const h = data.health;
  const status = [
    {
      label: "DeepSeek",
      on: !forceSandbox && !!h.deepseekConfigured,
      value: !h.deepseekConfigured ? "No key" : h.deepseekBalance ? `${money(h.deepseekBalance.total)} left` : "Key set",
    },
    { label: "OpenRouter", on: !forceSandbox && h.openRouterConfigured, value: h.openRouterConfigured ? "Free models" : "No key" },
    { label: "Database", on: h.databaseMode === "neon_postgres", value: h.databaseMode === "neon_postgres" ? "Neon" : "Local file" },
  ];

  const sidebar = (
    <div className="flex h-full flex-col px-3 pb-4 pt-4">
      <div className="flex h-9 items-center px-2">
        <Logo />
      </div>

      <div ref={switcher} className="relative mt-4">
        <button
          onClick={() => setSwitcherOpen((o) => !o)}
          aria-expanded={switcherOpen}
          aria-haspopup="listbox"
          className="flex w-full items-center gap-3 rounded-2xl border border-line bg-page px-2.5 py-2 text-left transition-colors hover:bg-raised"
        >
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-[12px] font-bold text-white"
            style={{ background: `color-mix(in oklab, ${company.brandColor} 80%, #000)` }}
          >
            {company.name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-medium text-ink">{company.name}</span>
            <span className="block truncate text-[12px] text-ink-3">{company.industry}</span>
          </span>
          <ChevronsUpDown className="h-4 w-4 text-ink-3" />
        </button>
        {switcherOpen && (
          <div
            role="listbox"
            aria-label="Companies"
            className="enter absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-xl border border-line bg-card p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.08)]"
          >
            {data.companies.map((c) => {
              const waiting = data.approvals.filter((a) => a.companyId === c.id && a.status === "pending").length;
              return (
                <Link
                  key={c.id}
                  href={companyHref(c.slug, activeTab)}
                  role="option"
                  aria-selected={c.id === company.id}
                  onClick={() => setSwitcherOpen(false)}
                  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[14px] hover:bg-raised"
                >
                  <span className="h-3 w-3 shrink-0 rounded-[3px]" style={{ background: c.brandColor }} />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  {waiting > 0 && <span className="t-meta text-waiting">{waiting} waiting</span>}
                  <Check className={cx("h-4 w-4", c.id === company.id ? "text-ink" : "invisible")} />
                </Link>
              );
            })}
            <div className="my-1 h-px bg-line" />
            <button
              onClick={() => {
                setSwitcherOpen(false);
                setCreateOpen(true);
              }}
              className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[14px] text-ink-2 hover:bg-raised hover:text-ink"
            >
              <Plus className="h-4 w-4" />
              New company
            </button>
          </div>
        )}
      </div>

      <nav aria-label="Primary" className="mt-2">
        {groups.map((group) => (
          <div key={group.label} className="mt-5">
            <p className="mb-1.5 px-3 text-[12px] font-medium text-ink-3">{group.label}</p>
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <Link
                    key={item.id}
                    href={companyHref(company.slug, item.id)}
                    aria-current={active ? "page" : undefined}
                    title={`${item.label}, press ${items.indexOf(item) + 1}`}
                    className={cx(
                      "flex h-10 items-center gap-3 rounded-full px-3.5 text-[14.5px] transition-colors",
                      active ? "bg-ink font-medium text-white" : "text-ink-2 hover:bg-raised hover:text-ink"
                    )}
                  >
                    <Icon className={cx("h-[18px] w-[18px]", active ? "text-white" : "text-ink-3")} />
                    <span className="flex-1">{item.label}</span>
                    {item.id === "inbox" && pendingCount > 0 && (
                      <span className="rounded-full bg-orange px-2 text-[12px] font-semibold leading-5 text-white tnum">
                        {pendingCount}
                      </span>
                    )}
                    {item.id === "home" && running && (
                      <span className={cx("flex items-center gap-1.5 text-[12px]", active ? "text-white/75" : "text-orange")}>
                        <span className="dot !bg-marigold" />
                        Working
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {operator && (
        <div className="mt-auto pt-6">
          <div className="rounded-2xl border border-line bg-page p-3">
            <p className="mb-2.5 flex items-center justify-between text-[12px] font-medium text-ink-3">
              Operator view
              <button onClick={signOutOperator} className="flex items-center gap-1 text-ink-2 hover:text-ink">
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </p>
            <ul className="space-y-2">
              {status.map((s) => (
                <li key={s.label} className="flex items-center gap-2 text-[13px]">
                  <span className="dot" data-tone={s.on ? "ok" : "off"} />
                  <span className="flex-1 text-ink-2">{s.label}</span>
                  <span className="t-meta">{s.value}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3 text-[13px] text-ink-2">
              Force sandbox
              <button
                type="button"
                role="switch"
                aria-checked={forceSandbox}
                aria-label="Force sandbox"
                onClick={() => setForceSandbox(!forceSandbox)}
                className={cx("relative h-5 w-9 rounded-full transition-colors", forceSandbox ? "bg-ink" : "bg-sunk")}
              >
                <span
                  className={cx(
                    "absolute left-0 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
                    forceSandbox ? "translate-x-[18px]" : "translate-x-0.5"
                  )}
                />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="tenant flex min-h-screen" style={{ "--co": company.brandColor } as React.CSSProperties}>
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 overflow-y-auto border-r border-line bg-card lg:block">
        {sidebar}
      </aside>

      {menuOpen && (
        <div className="fade fixed inset-0 z-50 bg-[rgb(17_17_19/0.32)] lg:hidden" onClick={() => setMenuOpen(false)}>
          <div
            className="sheet-in relative h-full w-[280px] overflow-y-auto bg-card"
            onClick={(e) => e.stopPropagation()}
          >
            <button onClick={() => setMenuOpen(false)} aria-label="Close menu" className="btn btn-icon btn-ghost absolute right-3 top-4">
              <X className="h-4 w-4" />
            </button>
            {sidebar}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-[rgb(247_247_248/0.85)] px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <button onClick={() => setMenuOpen(true)} aria-label="Open menu" className="btn btn-ghost btn-icon lg:hidden">
            <Menu className="h-4 w-4" />
          </button>
          <p className="flex min-w-0 items-center gap-2 text-[14px]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: company.brandColor }} />
            <span className="truncate text-ink-2">{company.name}</span>
            <span className="text-ink-3">/</span>
            <span className="truncate font-medium">{current.label}</span>
          </p>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {running && activeTab !== "home" && (
              <Link href={companyHref(company.slug, "home")} className="btn btn-ghost hidden sm:inline-flex">
                <span className="dot !bg-co-ink" />
                Your team is working
              </Link>
            )}
            {activeTab !== "home" && (
              <Link href={companyHref(company.slug, "home")} className="btn btn-primary" aria-label="Ask your team">
                <PenLine className="h-4 w-4" />
                <span className="hidden sm:inline">Ask your team</span>
              </Link>
            )}
            <span className="ml-1 flex h-8 w-8 items-center justify-center">
              <UserButton appearance={{ elements: { avatarBox: { width: 30, height: 30 } } }} />
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {refreshError && (
            <div className="mb-6">
              <Notice tone="err" onDismiss={clearRefreshError}>
                {refreshError} Showing the last data that loaded.
              </Notice>
            </div>
          )}
          {children}
        </main>
      </div>

      {createOpen && (
        <CreateCompanyDialog
          open
          onClose={() => setCreateOpen(false)}
          onCreated={async (created) => {
            await refresh();
            router.push(companyHref(created.slug));
          }}
        />
      )}
    </div>
  );
}
