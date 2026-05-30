import Link from "next/link";
import { siteConfig } from "@/config/routes";
import { PwaRegister } from "@/components/pwa/pwa-register";
import { ThemeToggle } from "@/components/shared/theme-toggle";

export default function PublicQueueLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PwaRegister />
      <header className="border-border/60 flex h-12 shrink-0 items-center justify-between border-b px-4">
        <Link href="/" className="text-sm font-semibold tracking-tight">
          {siteConfig.name}
        </Link>
        <ThemeToggle />
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
