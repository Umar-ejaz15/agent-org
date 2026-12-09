import { Logo } from "@/components/brand/logo";

/** Frame for the Clerk sign-in and sign-up pages. */
export function AuthShell({ children, note }: { children: React.ReactNode; note: string }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10">
      <Logo />
      {children}
      <p className="max-w-[380px] text-center text-[13px] text-ink-3">{note}</p>
    </main>
  );
}
