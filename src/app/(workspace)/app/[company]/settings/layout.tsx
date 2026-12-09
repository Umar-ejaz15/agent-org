import { notFound } from "next/navigation";
import { isOperatorSession } from "@/server/auth/operator";

/** Settings are operator only. Clients get a 404, not a hint that the pages exist. */
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  if (!(await isOperatorSession())) notFound();
  return children;
}
