/** Formats business.settings.branding JSON for display in settings UI. */
export function formatBrandingDisplay(settings: unknown): string | null {
  if (!settings || typeof settings !== "object") return null;

  const branding = (settings as Record<string, unknown>).branding;
  if (!branding || typeof branding !== "object") return null;

  const record = branding as Record<string, unknown>;
  const parts: string[] = [];

  if (typeof record.primaryColor === "string") {
    parts.push(`Primary color: ${record.primaryColor}`);
  }
  if (typeof record.logoUrl === "string" && record.logoUrl.trim()) {
    parts.push("Custom logo configured");
  }
  if (typeof record.accentColor === "string") {
    parts.push(`Accent: ${record.accentColor}`);
  }

  return parts.length > 0 ? parts.join(" · ") : null;
}
