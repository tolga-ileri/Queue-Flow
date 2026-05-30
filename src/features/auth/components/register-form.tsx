"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { AlertCircle, Loader2 } from "lucide-react";
import { registerAction } from "@/features/auth/actions/register-action";
import type { AuthActionState } from "@/features/auth/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { formatRole } from "@/lib/auth/roles";
import type { BusinessRole } from "@prisma/client";

const initialState: AuthActionState = {};

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" />
          Creating account…
        </>
      ) : (
        label
      )}
    </Button>
  );
}

type RegisterFormProps = {
  inviteToken?: string;
  inviteEmail?: string;
  businessName?: string;
  inviteRole?: BusinessRole;
};

export function RegisterForm({
  inviteToken,
  inviteEmail,
  businessName,
  inviteRole,
}: RegisterFormProps) {
  const isInvite = Boolean(inviteToken);
  const [state, formAction] = useActionState(registerAction, initialState);

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <CardTitle>{isInvite ? "Join your team" : "Create your account"}</CardTitle>
        <CardDescription>
          {isInvite ? (
            <>
              You&apos;ve been invited to join <strong>{businessName}</strong> as{" "}
              {inviteRole ? formatRole(inviteRole) : "staff"}.
            </>
          ) : (
            "Create your account — you'll set up your business in the next step."
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          {inviteToken ? <input type="hidden" name="inviteToken" value={inviteToken} /> : null}

          {state.error ? (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input id="name" name="name" autoComplete="name" required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={inviteEmail}
              readOnly={Boolean(inviteEmail)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm password</Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
            />
          </div>

          <SubmitButton label={isInvite ? "Accept invitation" : "Create account"} />
        </form>

        <p className="text-muted-foreground mt-6 text-center text-sm">
          Already have an account?{" "}
          <Link href="/login" className="text-primary font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
