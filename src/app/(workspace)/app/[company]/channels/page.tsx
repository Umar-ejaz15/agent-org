import { redirect } from "next/navigation";

/** Old address, kept so saved links still work. */
export default async function Page({ params }: { params: Promise<{ company: string }> }) {
  const { company } = await params;
  redirect(`/app/${company}/company?section=channels`);
}
