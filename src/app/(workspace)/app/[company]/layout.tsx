import { notFound } from "next/navigation";
import { isOperatorSession } from "@/server/auth/operator";
import { loadWorkspace } from "@/server/workspace/load-workspace";

export async function generateMetadata({ params }: { params: Promise<{ company: string }> }) {
  const { company: slug } = await params;
  const { companies } = await loadWorkspace(await isOperatorSession());
  const company = companies.find((c) => c.slug === slug);
  return { title: { template: `%s · ${company?.name ?? "Nizaam.ai"}`, default: company?.name ?? "Nizaam.ai" } };
}

export default async function CompanyLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ company: string }>;
}) {
  const { company: slug } = await params;
  const { companies } = await loadWorkspace(await isOperatorSession());
  if (!companies.some((c) => c.slug === slug)) notFound();
  return children;
}
