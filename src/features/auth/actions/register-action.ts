"use server";

import { AuthError } from "next-auth";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";
import { signIn } from "@/lib/auth";
import { hashPassword, validatePasswordStrength } from "@/lib/auth/password";
import { getValidInvitation } from "@/lib/auth/invitations";
import type { AuthActionState } from "@/features/auth/types";

const registerSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters."),
    email: z.string().email("Enter a valid email address."),
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string(),
    businessName: z.string().optional(),
    inviteToken: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const raw = {
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    businessName: formData.get("businessName") || undefined,
    inviteToken: formData.get("inviteToken") || undefined,
  };

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors;
    return {
      error:
        errors.name?.[0] ??
        errors.email?.[0] ??
        errors.password?.[0] ??
        errors.confirmPassword?.[0] ??
        errors.businessName?.[0] ??
        "Invalid input.",
    };
  }

  const passwordError = validatePasswordStrength(parsed.data.password);
  if (passwordError) {
    return { error: passwordError };
  }

  const email = parsed.data.email.toLowerCase().trim();
  const inviteToken = parsed.data.inviteToken?.trim() || undefined;
  const isStaffInvite = Boolean(inviteToken);

  let invitation: Awaited<ReturnType<typeof getValidInvitation>> = null;
  if (isStaffInvite && inviteToken) {
    invitation = await getValidInvitation(inviteToken);
    if (!invitation) {
      return { error: "Invitation is invalid or has expired." };
    }
    if (invitation.email !== email) {
      return { error: "Use the email address the invitation was sent to." };
    }
  }

  const existingUser = await prisma.user.findFirst({
    where: { email, ...notDeleted() },
  });

  if (existingUser) {
    return { error: "An account with this email already exists." };
  }

  const passwordHash = await hashPassword(parsed.data.password);

  try {
    await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          name: parsed.data.name.trim(),
          email,
          passwordHash,
          emailVerified: new Date(),
        },
      });

      if (isStaffInvite && invitation) {
        await tx.businessMember.create({
          data: {
            businessId: invitation.businessId,
            userId: createdUser.id,
            role: invitation.role,
          },
        });

        await tx.staffInvitation.update({
          where: { id: invitation.id },
          data: { acceptedAt: new Date() },
        });
      }
    });

    const redirectTo = isStaffInvite ? "/dashboard" : "/onboarding";

    await signIn("credentials", {
      email,
      password: parsed.data.password,
      redirectTo,
    });
  } catch (error) {
    if (isRedirectError(error)) throw error;
    if (error instanceof AuthError) {
      return { error: "Account created but sign-in failed. Please log in." };
    }
    return { error: "Unable to create account. Please try again." };
  }

  return {};
}
