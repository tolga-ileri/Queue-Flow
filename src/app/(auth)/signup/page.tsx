import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/features/auth/components/register-form";
import { getValidInvitation } from "@/lib/auth/invitations";

export const metadata: Metadata = {
  title: "Create account",
};

type SignupPageProps = {
  searchParams: Promise<{ invite?: string }>;
};

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  const inviteToken = params.invite?.trim();

  if (!inviteToken) {
    return <RegisterForm />;
  }

  const invitation = await getValidInvitation(inviteToken);
  if (!invitation) {
    redirect("/signup?error=invalid-invite");
  }

  return (
    <RegisterForm
      inviteToken={inviteToken}
      inviteEmail={invitation.email}
      businessName={invitation.businessName}
      inviteRole={invitation.role}
    />
  );
}
