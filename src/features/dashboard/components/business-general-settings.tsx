"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateBusinessProfileAction } from "@/features/workspace/actions/workspace-actions";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type BusinessGeneralSettingsProps = {
  name: string;
  slug: string;
  industry?: string | null;
  subscriptionTier: string;
  brandingLabel: string | null;
  primaryColor?: string;
  contactPhone?: string | null;
  contactEmail?: string | null;
  roleLabel: string;
  canEdit: boolean;
};

export function BusinessGeneralSettings({
  name,
  slug,
  industry,
  subscriptionTier,
  brandingLabel,
  primaryColor,
  contactPhone,
  contactEmail,
  roleLabel,
  canEdit,
}: BusinessGeneralSettingsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await updateBusinessProfileAction({
        name: String(data.get("name") ?? "").trim(),
        industry: String(data.get("industry") ?? "").trim() || null,
        primaryColor: String(data.get("primaryColor") ?? "").trim() || undefined,
        contactPhone: String(data.get("contactPhone") ?? "").trim() || null,
        contactEmail: String(data.get("contactEmail") ?? "").trim() || null,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Business profile updated");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4 text-sm">
      {canEdit ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="business-name">Display name</Label>
            <Input
              id="business-name"
              name="name"
              defaultValue={name}
              minLength={2}
              maxLength={100}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="industry">Business type</Label>
            <Input id="industry" name="industry" defaultValue={industry ?? ""} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="contactPhone">Contact phone</Label>
              <Input
                id="contactPhone"
                name="contactPhone"
                type="tel"
                defaultValue={contactPhone ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contactEmail">Contact email</Label>
              <Input
                id="contactEmail"
                name="contactEmail"
                type="email"
                defaultValue={contactEmail ?? ""}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="primaryColor">Brand color</Label>
            <Input
              id="primaryColor"
              name="primaryColor"
              type="color"
              defaultValue={primaryColor ?? "#0ea5e9"}
              className="h-10 w-full max-w-[120px] cursor-pointer p-1"
            />
          </div>
          <Button type="submit" size="sm" disabled={isPending}>
            {isPending ? "Saving…" : "Save profile"}
          </Button>
        </form>
      ) : (
        <>
          <Row label="Business" value={name} />
          {industry ? <Row label="Type" value={industry} /> : null}
        </>
      )}

      <Row label="Slug" value={slug} />
      <Row label="Plan" value={subscriptionTier} />
      {brandingLabel ? <Row label="Branding" value={brandingLabel} /> : null}
      {!canEdit && contactPhone ? <Row label="Phone" value={contactPhone} /> : null}
      {!canEdit && contactEmail ? <Row label="Email" value={contactEmail} /> : null}
      <Row label="Your role" value={roleLabel} />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}
