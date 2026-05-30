import webpush from "web-push";

export type VapidConfig = {
  publicKey: string;
  privateKey: string;
  subject: string;
};

let configured = false;

export function isPushConfigured(): boolean {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

export function getVapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY ?? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null;
}

export function getVapidConfig(): VapidConfig | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT ?? "mailto:support@queueflow.app";

  if (!publicKey || !privateKey) return null;

  return { publicKey, privateKey, subject };
}

export function ensureWebPushConfigured(): boolean {
  const config = getVapidConfig();
  if (!config) return false;

  if (!configured) {
    webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
    configured = true;
  }

  return true;
}
