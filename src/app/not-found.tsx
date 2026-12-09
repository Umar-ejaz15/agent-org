import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 text-center">
      <Logo />
      <div>
        <h1 className="text-[22px] font-medium">This page does not exist</h1>
        <p className="mt-2 text-ink-2">The address may be wrong, or the company was removed.</p>
      </div>
      <Link href="/app" className="btn btn-primary">
        Go to your workspace
      </Link>
    </main>
  );
}
