"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { submitOnboardingAction } from "@/features/workspace/actions/workspace-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type OnboardingFormProps = {
  userName: string;
};

export function OnboardingForm({ userName }: OnboardingFormProps) {
  const router = useRouter();
  const { update } = useSession();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const data = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await submitOnboardingAction({
        businessName: String(data.get("businessName") ?? "").trim(),
        industry: String(data.get("industry") ?? "").trim() || undefined,
        branchName: String(data.get("branchName") ?? "").trim(),
        city: String(data.get("city") ?? "").trim() || undefined,
        addressLine1: String(data.get("addressLine1") ?? "").trim() || undefined,
        phone: String(data.get("phone") ?? "").trim() || undefined,
        email: String(data.get("email") ?? "").trim() || undefined,
        queueName: String(data.get("queueName") ?? "").trim(),
      });

      if (!result.success) {
        setError(result.error);
        toast.error(result.error);
        return;
      }

      await update();
      toast.success("Workspace ready — welcome to QueueFlow!");
      router.push("/dashboard");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Business details</CardTitle>
        <CardDescription>
          Hi {userName.split("@")[0]}, complete the form below to create your workspace.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {error ? (
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          ) : null}

          <fieldset className="space-y-4">
            <legend className="text-sm font-medium">Business</legend>
            <div className="space-y-2">
              <Label htmlFor="businessName">Business name</Label>
              <Input
                id="businessName"
                name="businessName"
                placeholder="Sunrise Family Clinic"
                required
                minLength={2}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="industry">Business type</Label>
              <Input
                id="industry"
                name="industry"
                placeholder="Healthcare, retail, government…"
              />
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-medium">First location</legend>
            <div className="space-y-2">
              <Label htmlFor="branchName">Branch name</Label>
              <Input
                id="branchName"
                name="branchName"
                placeholder="Main location"
                defaultValue="Main location"
                required
                minLength={2}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input id="city" name="city" placeholder="Istanbul" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" name="phone" type="tel" placeholder="+90 …" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="addressLine1">Address</Label>
              <Input id="addressLine1" name="addressLine1" placeholder="Street address" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Contact email</Label>
              <Input id="email" name="email" type="email" placeholder="contact@business.com" />
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-medium">First queue</legend>
            <div className="space-y-2">
              <Label htmlFor="queueName">Queue name</Label>
              <Input
                id="queueName"
                name="queueName"
                placeholder="General service"
                defaultValue="General service"
                required
                minLength={2}
              />
              <p className="text-muted-foreground text-xs">
                An active queue session will open automatically so customers can join immediately.
              </p>
            </div>
          </fieldset>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Creating workspace…
              </>
            ) : (
              "Complete setup"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
