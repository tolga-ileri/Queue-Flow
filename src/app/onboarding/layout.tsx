import Link from "next/link";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { siteConfig } from "@/config/routes";

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-muted/30 flex min-h-dvh flex-col">
      <header className="border-border bg-background/80 flex h-14 items-center justify-between border-b px-4 backdrop-blur md:px-6">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          {siteConfig.name}
        </Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-8 md:py-12">
        {children}
      </main>
    </div>
  );
}
