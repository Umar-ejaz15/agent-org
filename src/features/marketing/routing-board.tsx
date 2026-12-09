"use client";

import { useEffect, useState } from "react";
import { cx } from "@/lib/utils";

type Person = { id: string; initials: string; name: string };

const CHIEF: Person = { id: "atlas", initials: "CS", name: "Chief of Staff" };
const ROWS: Array<{ label: string; people: Person[] }> = [
  {
    label: "Build",
    people: [
      { id: "theo", initials: "PR", name: "Product" },
      { id: "iris", initials: "DS", name: "Design" },
      { id: "kael", initials: "EN", name: "Engineering" },
    ],
  },
  {
    label: "Grow",
    people: [
      { id: "nova", initials: "RS", name: "Research" },
      { id: "lena", initials: "MK", name: "Marketing" },
      { id: "maya", initials: "SM", name: "Social" },
      { id: "omar", initials: "SL", name: "Sales" },
    ],
  },
  {
    label: "Run",
    people: [
      { id: "zara", initials: "SU", name: "Support" },
      { id: "sora", initials: "HR", name: "Hiring" },
      { id: "felix", initials: "FI", name: "Finance" },
      { id: "rhea", initials: "LG", name: "Legal" },
      { id: "bilal", initials: "OP", name: "Operations" },
    ],
  },
];

/** Three real requests and the routes the Chief of Staff picked for them in testing. */
const SCENES = [
  {
    ask: "Build a landing page for our winter coffee drop",
    team: ["lena", "kael"],
    result: "Website ready to preview",
    time: "23 s",
  },
  {
    ask: "I need a React developer. Compare Lahore and Karachi",
    team: ["sora"],
    result: "Hiring plan, two cities, salary bands",
    time: "9 s",
  },
  {
    ask: "Design a poster for our Black Friday offer",
    team: ["iris"],
    result: "Four design options",
    time: "4 s",
  },
  {
    ask: "What should I focus on this week?",
    team: [],
    result: "Answered directly, no team needed",
    time: "3 s",
  },
];

/**
 * The landing page's one moving part: a request comes in, the Chief of Staff wakes only the
 * people it needs, everyone else stays idle. Holds still for reduced motion.
 */
export function RoutingBoard() {
  const [scene, setScene] = useState(0);
  const [phase, setPhase] = useState<"typing" | "routing" | "done">("done");
  const [typed, setTyped] = useState(SCENES[0].ask.length);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const wait = (ms: number) => new Promise<void>((r) => timers.push(setTimeout(r, ms)));
    (async () => {
      let i = 0;
      await wait(2600);
      while (!cancelled) {
        i = (i + 1) % SCENES.length;
        setScene(i);
        setPhase("typing");
        for (let n = 0; n <= SCENES[i].ask.length && !cancelled; n++) {
          setTyped(n);
          await wait(26);
        }
        setPhase("routing");
        await wait(1300);
        setPhase("done");
        await wait(3200);
      }
    })();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, []);

  const s = SCENES[scene];
  const chosen = new Set(phase === "typing" ? [] : s.team);
  const chiefState = phase === "typing" ? "idle" : phase === "routing" ? "live" : "done";
  const personState = (id: string) => (!chosen.has(id) ? "idle" : phase === "routing" ? "live" : "done");
  const idleCount = 12 - s.team.length;

  return (
    <div className="relative rounded-[22px] border border-line bg-card p-5 shadow-[0_30px_60px_-30px_rgba(74,42,110,0.35)] sm:p-6">
      <div className="rounded-xl bg-page px-4 py-3.5">
        <p className="text-[12.5px] text-ink-3">You asked</p>
        <p className="mt-1 min-h-[48px] font-display text-[19px] font-semibold leading-snug tracking-[-0.015em] text-ink" aria-live="polite">
          {s.ask.slice(0, typed)}
          {phase === "typing" && <span className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] animate-pulse bg-plum" />}
        </p>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <Avatar p={CHIEF} state={chiefState} />
        <div className="min-w-0 text-[13.5px]">
          <p className="font-semibold text-ink">Chief of Staff</p>
          <p className="text-ink-2">
            {phase === "typing"
              ? "Reading the request"
              : s.team.length === 0
              ? "Answering directly"
              : `Sending it to ${s.team.length} of 13 teams`}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {ROWS.map((row) => (
          <div key={row.label} className="grid grid-cols-[44px_minmax(0,1fr)] items-start gap-2">
            <span className="pt-2 text-[12px] font-medium text-ink-3">{row.label}</span>
            <ul className="flex flex-wrap gap-1.5">
              {row.people.map((p) => {
                const st = personState(p.id);
                return (
                  <li
                    key={p.id}
                    className={cx(
                      "flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-2.5 text-[12.5px] transition-all duration-300",
                      st === "idle" && "border-line text-ink-3 opacity-60",
                      st === "live" && "border-marigold bg-marigold-wash text-ink",
                      st === "done" && "border-plum bg-plum text-white"
                    )}
                  >
                    <span
                      className={cx(
                        "flex h-6 w-6 items-center justify-center rounded-full font-display text-[10px] font-bold",
                        st === "idle" && "bg-raised text-ink-3",
                        st === "live" && "bg-marigold text-ink",
                        st === "done" && "bg-white/15 text-white"
                      )}
                    >
                      {p.initials}
                    </span>
                    <span className="font-medium">{p.name}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <div
        className={cx(
          "mt-5 flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-[13.5px] transition-colors duration-300",
          phase === "done" ? "bg-marigold-wash text-ink" : "bg-page text-ink-3"
        )}
      >
        <span className="font-medium">{phase === "done" ? s.result : "Working"}</span>
        <span className="shrink-0 tabular-nums">
          {phase === "done" ? `${s.time}, ${idleCount} idle` : ""}
        </span>
      </div>
    </div>
  );
}

function Avatar({ p, state }: { p: Person; state: "idle" | "live" | "done" }) {
  return (
    <span
      className={cx(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-[13px] font-bold transition-all duration-300",
        state === "idle" && "bg-raised text-ink-2",
        state === "live" && "bg-marigold text-ink shadow-[0_0_0_5px_var(--color-marigold-wash)]",
        state === "done" && "bg-ink text-white"
      )}
    >
      {p.initials}
    </span>
  );
}
