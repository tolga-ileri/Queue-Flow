import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bell,
  LayoutDashboard,
  MapPin,
  QrCode,
  Radio,
  Shield,
  Smartphone,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/config/routes";
import { QueueLiveMockup } from "@/features/marketing/components/queue-live-mockup";

const features = [
  {
    icon: QrCode,
    title: "QR join in seconds",
    description:
      "Customers scan a branch QR code and join instantly — no app download, no account required.",
  },
  {
    icon: Radio,
    title: "Real-time queue board",
    description:
      "Staff call, serve, and complete tickets while guests see live position updates on their phone.",
  },
  {
    icon: BarChart3,
    title: "Analytics that matter",
    description:
      "Track wait times, peak hours, completion rates, and branch performance from queue records.",
  },
  {
    icon: Users,
    title: "Multi-branch workspaces",
    description:
      "Run every location from one dashboard with role-based access for owners, managers, and staff.",
  },
  {
    icon: MapPin,
    title: "Geofence controls",
    description:
      "Optionally require customers to be on-site before joining — configurable per branch.",
  },
  {
    icon: Bell,
    title: "Push & PWA ready",
    description:
      "Progressive web app with optional web push when a ticket is called or you're almost up.",
  },
] as const;

const steps = [
  { step: "1", title: "Print your QR poster", body: "Download a poster-ready QR for each branch and queue." },
  { step: "2", title: "Customers scan & join", body: "Guests land on a mobile-first join page and get a ticket." },
  { step: "3", title: "Staff runs the queue", body: "Call next, mark complete, and keep everyone moving." },
] as const;

export function LandingPageContent() {
  return (
    <>
      <section className="relative overflow-hidden border-b">
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-40"
          aria-hidden
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 50% -20%, oklch(0.75 0.12 230), transparent)",
          }}
        />
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 md:py-24 lg:grid-cols-2 lg:items-center lg:gap-16">
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <p className="rounded-full border bg-background/80 px-4 py-1.5 text-xs font-medium tracking-wide text-sky-700 backdrop-blur dark:text-sky-300">
              Real-time queue management for service businesses
            </p>
            <div className="mt-6 max-w-xl space-y-5">
              <h1 className="text-4xl font-bold tracking-tight md:text-5xl md:leading-[1.08] lg:text-6xl">
                Turn walk-ins into a{" "}
                <span className="bg-gradient-to-r from-sky-600 to-cyan-500 bg-clip-text text-transparent">
                  smooth queue flow
                </span>
              </h1>
              <p className="text-muted-foreground text-lg leading-relaxed">
                {siteConfig.name} helps clinics, salons, barbershops, and service desks manage
                customer queues with QR join, live updates, and analytics — built for teams that
                care about wait-time experience.
              </p>
            </div>
            <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Button size="lg" asChild className="bg-sky-600 hover:bg-sky-700">
                <Link href="/login">
                  Business login
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/dashboard">
                  <LayoutDashboard className="size-4" />
                  View dashboard
                </Link>
              </Button>
            </div>
            <p className="text-muted-foreground mt-4 text-sm">
              <Link href="#how-it-works" className="hover:text-foreground underline-offset-4 hover:underline">
                Learn how it works
              </Link>
            </p>
          </div>
          <div className="lg:justify-self-end">
            <QueueLiveMockup />
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-4 py-20">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold tracking-tight">Everything you need to run queues</h2>
          <p className="text-muted-foreground mt-3 text-lg">
            From the lobby QR poster to the operator dashboard — one platform, zero chaos.
          </p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <article
              key={feature.title}
              className="bg-card hover:border-sky-500/30 rounded-xl border p-6 shadow-sm transition-colors"
            >
              <div className="mb-4 flex size-10 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <feature.icon className="size-5" />
              </div>
              <h3 className="text-lg font-semibold">{feature.title}</h3>
              <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                {feature.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="border-y bg-muted/30">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">How it works</h2>
              <p className="text-muted-foreground mt-3 text-lg">
                Launch in minutes with QR posters and a mobile-first guest experience.
              </p>
              <ol className="mt-8 space-y-6">
                {steps.map((item) => (
                  <li key={item.step} className="flex gap-4">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sky-600 text-sm font-bold text-white">
                      {item.step}
                    </span>
                    <div>
                      <h3 className="font-semibold">{item.title}</h3>
                      <p className="text-muted-foreground mt-1 text-sm">{item.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="bg-card rounded-2xl border p-8 shadow-sm">
              <div className="flex items-center gap-3">
                <Smartphone className="text-sky-600 size-8" />
                <div>
                  <p className="font-semibold">Guest experience</p>
                  <p className="text-muted-foreground text-sm">Mobile-first · No login required</p>
                </div>
              </div>
              <ul className="text-muted-foreground mt-6 space-y-3 text-sm">
                <li className="flex items-start gap-2">
                  <Shield className="text-foreground mt-0.5 size-4 shrink-0" />
                  Secure workspace isolation for each business
                </li>
                <li className="flex items-start gap-2">
                  <QrCode className="text-foreground mt-0.5 size-4 shrink-0" />
                  Branch QR codes link directly to the join page
                </li>
                <li className="flex items-start gap-2">
                  <Radio className="text-foreground mt-0.5 size-4 shrink-0" />
                  Live ticket updates without refreshing the page
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 text-center">
        <h2 className="text-3xl font-bold tracking-tight">Ready to run your queue?</h2>
        <p className="text-muted-foreground mx-auto mt-3 max-w-xl text-lg">
          Sign in to manage branches, generate QR posters, and serve customers from a live queue
          board.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button size="lg" asChild className="bg-sky-600 hover:bg-sky-700">
            <Link href="/login">Business login</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/dashboard">View dashboard</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
