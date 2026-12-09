import type { Metadata } from "next";
import { Suspense } from "react";
import { CompanyScreen } from "@/features/company/company-screen";

export const metadata: Metadata = { title: "Company" };

export default function Page() {
  return (
    <Suspense>
      <CompanyScreen />
    </Suspense>
  );
}
