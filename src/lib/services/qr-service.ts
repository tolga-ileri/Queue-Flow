import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";
import { buildBranchJoinUrl, buildBranchJoinPath } from "@/lib/qr/join-url";
import { getLiveSession } from "@/lib/services/queue-service";

export type BranchQueueQr = {
  queueId: string;
  queueName: string;
  queueSlug: string;
  allowQrJoin: boolean;
  joinUrl: string;
  joinPath: string;
  sessionStatus: "ACTIVE" | "PAUSED" | "NONE";
  qrCodeRecord: { code: string; label: string | null; scanCount: number } | null;
};

export type BranchQrData = {
  business: { id: string; name: string; slug: string };
  branch: {
    id: string;
    name: string;
    slug: string;
    city: string | null;
    addressLine1: string | null;
  };
  queues: BranchQueueQr[];
  defaultQueueId: string | null;
};

export type PublicDemoJoin = {
  href: string;
  path: string;
  branchName: string;
  queueName: string;
  businessName: string;
};

export async function getBranchQrData(
  branchId: string,
  businessId: string,
): Promise<BranchQrData | null> {
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, businessId, ...notDeleted() },
    include: {
      business: { select: { id: true, name: true, slug: true } },
      queues: {
        where: { ...notDeleted() },
        orderBy: { name: "asc" },
        include: {
          qrCodes: {
            where: { isActive: true, ...notDeleted() },
            take: 1,
            orderBy: { createdAt: "desc" },
            select: { code: true, label: true, scanCount: true },
          },
        },
      },
    },
  });

  if (!branch) return null;

  const queues: BranchQueueQr[] = await Promise.all(
    branch.queues.map(async (queue) => {
      const live = await getLiveSession(queue.id);
      const sessionStatus = !live ? "NONE" : live.status === "PAUSED" ? "PAUSED" : "ACTIVE";

      const joinUrl = buildBranchJoinUrl({
        businessSlug: branch.business.slug,
        branchSlug: branch.slug,
        queueSlug: queue.slug,
      });

      return {
        queueId: queue.id,
        queueName: queue.name,
        queueSlug: queue.slug,
        allowQrJoin: queue.allowQrJoin,
        joinUrl,
        joinPath: buildBranchJoinPath({
          businessSlug: branch.business.slug,
          branchSlug: branch.slug,
          queueSlug: queue.slug,
        }),
        sessionStatus,
        qrCodeRecord: queue.qrCodes[0] ?? null,
      };
    }),
  );

  const defaultQueue =
    queues.find((q) => q.allowQrJoin) ?? queues[0] ?? null;

  return {
    business: branch.business,
    branch: {
      id: branch.id,
      name: branch.name,
      slug: branch.slug,
      city: branch.city,
      addressLine1: branch.addressLine1,
    },
    queues,
    defaultQueueId: defaultQueue?.queueId ?? null,
  };
}

export async function getBusinessBranchesQrList(businessId: string) {
  const branches = await prisma.branch.findMany({
    where: { businessId, ...notDeleted() },
    orderBy: { name: "asc" },
    include: {
      business: { select: { slug: true } },
      queues: {
        where: { allowQrJoin: true, ...notDeleted() },
        orderBy: { name: "asc" },
        take: 1,
        select: { slug: true, name: true },
      },
    },
  });

  return branches.map((branch) => {
    const queue = branch.queues[0];
    const joinUrl =
      queue != null
        ? buildBranchJoinUrl({
            businessSlug: branch.business.slug,
            branchSlug: branch.slug,
            queueSlug: queue.slug,
          })
        : null;

    return {
      branchId: branch.id,
      branchName: branch.name,
      branchSlug: branch.slug,
      queueName: queue?.name ?? null,
      joinUrl,
    };
  });
}

/** First QR-joinable queue — legacy helper for marketing integrations. */
export async function getPublicDemoJoin(): Promise<PublicDemoJoin | null> {
  const queue = await prisma.queue.findFirst({
    where: {
      allowQrJoin: true,
      status: "OPEN",
      ...notDeleted(),
      branch: {
        ...notDeleted(),
        business: { ...notDeleted() },
      },
    },
    include: {
      branch: {
        select: {
          name: true,
          slug: true,
          business: { select: { name: true, slug: true } },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  if (!queue) return null;

  const href = buildBranchJoinUrl({
    businessSlug: queue.branch.business.slug,
    branchSlug: queue.branch.slug,
    queueSlug: queue.slug,
  });

  return {
    href,
    path: buildBranchJoinPath({
      businessSlug: queue.branch.business.slug,
      branchSlug: queue.branch.slug,
      queueSlug: queue.slug,
    }),
    branchName: queue.branch.name,
    queueName: queue.name,
    businessName: queue.branch.business.name,
  };
}
