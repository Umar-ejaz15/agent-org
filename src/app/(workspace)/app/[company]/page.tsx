import type { Metadata } from "next";
import { Suspense } from "react";
import { HomeScreen } from "@/features/home/home-screen";

export const metadata: Metadata = { title: "Home" };

export default function Page() {
  return (
    <Suspense>
      <HomeScreen />
    </Suspense>
  );
}
