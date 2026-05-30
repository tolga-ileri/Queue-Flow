import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = {
  title: "Sign in",
};

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  CredentialsSignin: "Invalid email or password.",
  Configuration: "Authentication is not configured correctly.",
  AccessDenied: "Access denied.",
  Default: "Unable to sign in. Please try again.",
};

type LoginPageProps = {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const authError = params.error
    ? (AUTH_ERROR_MESSAGES[params.error] ?? AUTH_ERROR_MESSAGES.Default)
    : undefined;

  return (
    <LoginForm callbackUrl={params.callbackUrl ?? "/dashboard"} authError={authError} />
  );
}
