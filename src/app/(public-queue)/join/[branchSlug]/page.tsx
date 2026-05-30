import type { Metadata } from "next";
import { fetchJoinContext } from "@/features/guest/actions/guest-actions";
import {
  JoinPageNotFound,
  JoinQueueForm,
} from "@/features/guest/components/join-queue-form";

type JoinPageProps = {
  params: Promise<{ branchSlug: string }>;
  searchParams: Promise<{ b?: string; queue?: string; code?: string }>;
};

export async function generateMetadata({ params, searchParams }: JoinPageProps): Promise<Metadata> {
  const { branchSlug } = await params;
  const { b, queue, code } = await searchParams;
  const context = await fetchJoinContext({
    branchSlug,
    businessSlug: b,
    queueSlug: queue,
    qrCode: code,
  });

  if (!context) {
    return { title: "Join queue" };
  }

  return {
    title: `Join ${context.queue.name}`,
    description: `Join the queue at ${context.branch.name} — no app download required.`,
  };
}

export default async function JoinPage({ params, searchParams }: JoinPageProps) {
  const { branchSlug } = await params;
  const { b, queue, code } = await searchParams;

  const context = await fetchJoinContext({
    branchSlug,
    businessSlug: b,
    queueSlug: queue,
    qrCode: code,
  });

  if (!context) {
    return <JoinPageNotFound />;
  }

  return (
    <div className="from-background to-muted/30 min-h-[calc(100dvh-3rem)] bg-gradient-to-b px-4 py-8">
      <JoinQueueForm context={context} branchSlug={branchSlug} />
    </div>
  );
}
