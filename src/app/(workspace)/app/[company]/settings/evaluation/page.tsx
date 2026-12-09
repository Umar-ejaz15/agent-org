import type { Metadata } from "next";
import { EvaluationScreen } from "@/features/evaluation/evaluation-screen";
import { isOperatorSession } from "@/server/auth/operator";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await isOperatorSession()) ? "Evaluation" : "Not found" };
}

export default function Page() {
  return <EvaluationScreen />;
}
