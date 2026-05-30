import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth/session";
import { userHasBusiness } from "@/lib/services/workspace-service";
import { OnboardingForm } from "@/features/onboarding/components/onboarding-form";

export default async function OnboardingPage() {
  const session = await requireAuth();
  const hasBusiness = await userHasBusiness(session.user.id);

  if (hasBusiness) {
    redirect("/dashboard");
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Set up your workspace
        </h1>
        <p className="text-muted-foreground text-sm md:text-base">
          Tell us about your business. We&apos;ll create your first branch and queue so you can
          start serving customers right away.
        </p>
      </div>
      <OnboardingForm userName={session.user.name ?? session.user.email ?? ""} />
    </div>
  );
}
