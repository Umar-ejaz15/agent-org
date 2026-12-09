import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import { AuthShell } from "@/components/layout/auth-shell";

export default function SignUpPage() {
  return (
    <AuthShell note="Create your account and add your first company.">
      <Suspense>
        <SignUp />
      </Suspense>
    </AuthShell>
  );
}
