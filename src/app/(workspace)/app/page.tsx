import { redirect } from "next/navigation";
import { companyHref } from "@/features/workspace/navigation";
import { isOperatorSession } from "@/server/auth/operator";
import { loadWorkspace } from "@/server/workspace/load-workspace";

export default async function AppIndexPage() {
  const { companies } = await loadWorkspace(await isOperatorSession());
  redirect(companies[0] ? companyHref(companies[0].slug) : "/");
}
