/**
 * Nizaam.ai mark: an "A" drawn as an org chart. The apex is the founder, the two base nodes are the
 * departments, the crossbar is the hand off between them, and the amber node is the founder's sign-off.
 */
export function LogoMark({ size = 28, className, inverse = false }: { size?: number; className?: string; inverse?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} role="img" aria-label="Nizaam.ai">
      <rect width="32" height="32" rx="8" fill={inverse ? "#ffffff" : "#111113"} />
      <path
        d="M16 9.5 9.5 22.5M16 9.5l6.5 13M12.2 17.5h7.6"
        stroke={inverse ? "#111113" : "#ffffff"}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="16" cy="9" r="3" fill={inverse ? "#111113" : "#ffffff"} />
      <circle cx="9.5" cy="23" r="2.5" fill={inverse ? "#111113" : "#ffffff"} />
      <circle cx="22.5" cy="23" r="2.5" fill="#ff6a13" />
    </svg>
  );
}

export function Logo({ size = 28, inverse = false }: { size?: number; inverse?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={size} inverse={inverse} />
      <span className={`font-[family-name:var(--font-display)] text-[17px] font-semibold tracking-[-0.02em] ${inverse ? "text-white" : "text-ink"}`}>
        Nizaam.ai
      </span>
    </span>
  );
}
