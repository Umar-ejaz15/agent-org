import type { Metadata } from "next";
import { ModelsScreen } from "@/features/models/models-screen";
import { isOperatorSession } from "@/server/auth/operator";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await isOperatorSession()) ? "Models and keys" : "Not found" };
}

export default function Page() {
  return <ModelsScreen />;
}
