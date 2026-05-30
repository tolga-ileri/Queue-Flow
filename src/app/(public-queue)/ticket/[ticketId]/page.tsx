import type { Metadata } from "next";
import { GuestTicketPageClient } from "@/features/guest/components/guest-ticket-view";

type TicketPageProps = {
  params: Promise<{ ticketId: string }>;
  searchParams: Promise<{ branch?: string }>;
};

export const metadata: Metadata = {
  title: "Your ticket",
  description: "Live queue status — no refresh needed.",
};

export default async function TicketPage({ params, searchParams }: TicketPageProps) {
  const { ticketId } = await params;
  const { branch: branchId } = await searchParams;

  return (
    <div className="from-background to-muted/30 min-h-[calc(100dvh-3rem)] bg-gradient-to-b">
      <GuestTicketPageClient ticketId={ticketId} branchId={branchId} />
    </div>
  );
}
