import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { AuthShell } from "@/components/layout/auth-shell";

export default function SignInPage() {
  return (
    <AuthShell note="One owner, several companies, a full team for each.">
      <Suspense>
        <SignIn />
      </Suspense>
    </AuthShell>
  );
}
