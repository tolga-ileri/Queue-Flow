import type {
  BranchStatus,
  BusinessRole,
  Prisma,
  QueueStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { notDeleted } from "@/lib/db/helpers";
import { slugify } from "@/lib/utils";
import type { ApiResult } from "@/types";

async function uniqueBusinessSlug(base: string): Promise<string> {
  let slug = slugify(base);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const existing = await prisma.business.findFirst({ where: { slug } });
    if (!existing) return slug;
    slug = `${slugify(base)}-${attempt + 1}`;
  }
  return `${slugify(base)}-${Date.now().toString(36)}`;
}

async function uniqueBranchSlug(businessId: string, base: string): Promise<string> {
  let slug = slugify(base);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const existing = await prisma.branch.findFirst({
      where: { businessId, slug, ...notDeleted() },
    });
    if (!existing) return slug;
    slug = `${slugify(base)}-${attempt + 1}`;
  }
  return `${slugify(base)}-${Date.now().toString(36)}`;
}

async function uniqueQueueSlug(branchId: string, base: string): Promise<string> {
  let slug = slugify(base);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const existing = await prisma.queue.findFirst({
      where: { branchId, slug, ...notDeleted() },
    });
    if (!existing) return slug;
    slug = `${slugify(base)}-${attempt + 1}`;
  }
  return `${slugify(base)}-${Date.now().toString(36)}`;
}

export type OnboardingInput = {
  userId: string;
  businessName: string;
  industry?: string;
  branchName: string;
  city?: string;
  addressLine1?: string;
  phone?: string;
  email?: string;
  queueName: string;
};

export async function completeOnboarding(
  input: OnboardingInput,
): Promise<ApiResult<{ businessId: string; branchId: string; queueId: string }>> {
  const existing = await prisma.businessMember.findFirst({
    where: { userId: input.userId, ...notDeleted() },
  });
  if (existing) {
    return { success: false, error: "You already belong to a workspace.", code: "ALREADY_EXISTS" };
  }

  const businessName = input.businessName.trim();
  const branchName = input.branchName.trim();
  const queueName = input.queueName.trim();

  if (businessName.length < 2) {
    return { success: false, error: "Business name is required.", code: "VALIDATION" };
  }
  if (branchName.length < 2) {
    return { success: false, error: "Branch name is required.", code: "VALIDATION" };
  }
  if (queueName.length < 2) {
    return { success: false, error: "Queue name is required.", code: "VALIDATION" };
  }

  const slug = await uniqueBusinessSlug(businessName);

  const result = await prisma.$transaction(async (tx) => {
    const business = await tx.business.create({
      data: {
        name: businessName,
        slug,
        industry: input.industry?.trim() || null,
        settings: {
          branding: { primaryColor: "#0ea5e9" },
          contact: {
            phone: input.phone?.trim() || null,
            email: input.email?.trim() || null,
          },
        },
      },
    });

    const branchSlug = await uniqueBranchSlug(business.id, branchName);
    const branch = await tx.branch.create({
      data: {
        businessId: business.id,
        name: branchName,
        slug: branchSlug,
        city: input.city?.trim() || null,
        addressLine1: input.addressLine1?.trim() || null,
        phone: input.phone?.trim() || null,
        email: input.email?.trim() || null,
        status: "ACTIVE",
      },
    });

    const queueSlug = await uniqueQueueSlug(branch.id, queueName);
    const queue = await tx.queue.create({
      data: {
        branchId: branch.id,
        name: queueName,
        slug: queueSlug,
        status: "OPEN",
        avgServiceMinutes: 10,
        allowQrJoin: true,
      },
    });

    await tx.queueSession.create({
      data: {
        queueId: queue.id,
        branchId: branch.id,
        status: "ACTIVE",
        startedById: input.userId,
      },
    });

    await tx.businessMember.create({
      data: {
        businessId: business.id,
        userId: input.userId,
        role: "OWNER",
      },
    });

    await tx.qrCode.create({
      data: {
        businessId: business.id,
        branchId: branch.id,
        queueId: queue.id,
        code: `${branchSlug}-${queueSlug}`,
        label: `${branchName} — ${queueName}`,
        isActive: true,
      },
    });

    return { businessId: business.id, branchId: branch.id, queueId: queue.id };
  });

  return { success: true, data: result };
}

export type CreateBranchInput = {
  businessId: string;
  name: string;
  city?: string;
  addressLine1?: string;
  phone?: string;
  email?: string;
  latitude?: number;
  longitude?: number;
  requireGeofence?: boolean;
  geofenceRadiusMeters?: number;
  status?: BranchStatus;
};

export async function createBranch(input: CreateBranchInput) {
  const name = input.name.trim();
  if (name.length < 2) {
    return { success: false as const, error: "Branch name is required.", code: "VALIDATION" as const };
  }

  const slug = await uniqueBranchSlug(input.businessId, name);
  const branch = await prisma.branch.create({
    data: {
      businessId: input.businessId,
      name,
      slug,
      city: input.city?.trim() || null,
      addressLine1: input.addressLine1?.trim() || null,
      phone: input.phone?.trim() || null,
      email: input.email?.trim() || null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      requireGeofence: input.requireGeofence ?? false,
      geofenceRadiusMeters: input.geofenceRadiusMeters ?? 100,
      status: input.status ?? "ACTIVE",
    },
  });

  return { success: true as const, data: branch };
}

export type UpdateBranchInput = {
  branchId: string;
  businessId: string;
  name?: string;
  city?: string;
  addressLine1?: string;
  phone?: string;
  email?: string;
  latitude?: number | null;
  longitude?: number | null;
  requireGeofence?: boolean;
  geofenceRadiusMeters?: number;
  status?: BranchStatus;
};

export async function updateBranch(input: UpdateBranchInput) {
  const branch = await prisma.branch.findFirst({
    where: { id: input.branchId, businessId: input.businessId, ...notDeleted() },
  });
  if (!branch) {
    return { success: false as const, error: "Branch not found.", code: "NOT_FOUND" as const };
  }

  const updated = await prisma.branch.update({
    where: { id: branch.id },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.city !== undefined ? { city: input.city?.trim() || null } : {}),
      ...(input.addressLine1 !== undefined ? { addressLine1: input.addressLine1?.trim() || null } : {}),
      ...(input.phone !== undefined ? { phone: input.phone?.trim() || null } : {}),
      ...(input.email !== undefined ? { email: input.email?.trim() || null } : {}),
      ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
      ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
      ...(input.requireGeofence !== undefined ? { requireGeofence: input.requireGeofence } : {}),
      ...(input.geofenceRadiusMeters !== undefined
        ? { geofenceRadiusMeters: input.geofenceRadiusMeters }
        : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
  });

  return { success: true as const, data: updated };
}

export async function archiveBranch(branchId: string, businessId: string) {
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, businessId, ...notDeleted() },
  });
  if (!branch) {
    return { success: false as const, error: "Branch not found.", code: "NOT_FOUND" as const };
  }

  await prisma.$transaction([
    prisma.branch.update({
      where: { id: branchId },
      data: { deletedAt: new Date(), status: "CLOSED" },
    }),
    prisma.queue.updateMany({
      where: { branchId, ...notDeleted() },
      data: { deletedAt: new Date(), status: "CLOSED" },
    }),
  ]);

  return { success: true as const, data: undefined };
}

export type CreateQueueInput = {
  branchId: string;
  businessId: string;
  name: string;
  description?: string;
  avgServiceMinutes?: number;
  maxCapacity?: number | null;
  status?: QueueStatus;
  allowQrJoin?: boolean;
};

export async function createQueue(input: CreateQueueInput) {
  const branch = await prisma.branch.findFirst({
    where: { id: input.branchId, businessId: input.businessId, ...notDeleted() },
  });
  if (!branch) {
    return { success: false as const, error: "Branch not found.", code: "NOT_FOUND" as const };
  }

  const name = input.name.trim();
  if (name.length < 2) {
    return { success: false as const, error: "Queue name is required.", code: "VALIDATION" as const };
  }

  const slug = await uniqueQueueSlug(input.branchId, name);
  const queue = await prisma.queue.create({
    data: {
      branchId: input.branchId,
      name,
      slug,
      description: input.description?.trim() || null,
      status: input.status ?? "OPEN",
      avgServiceMinutes: input.avgServiceMinutes ?? 10,
      maxCapacity: input.maxCapacity ?? null,
      allowQrJoin: input.allowQrJoin ?? true,
    },
  });

  await prisma.qrCode.create({
    data: {
      businessId: input.businessId,
      branchId: input.branchId,
      queueId: queue.id,
      code: `${branch.slug}-${slug}`,
      label: `${branch.name} — ${name}`,
      isActive: true,
    },
  });

  return { success: true as const, data: queue };
}

export type UpdateQueueInput = {
  queueId: string;
  branchId: string;
  businessId: string;
  name?: string;
  description?: string | null;
  avgServiceMinutes?: number;
  maxCapacity?: number | null;
  status?: QueueStatus;
  allowQrJoin?: boolean;
};

export async function updateQueue(input: UpdateQueueInput) {
  const queue = await prisma.queue.findFirst({
    where: {
      id: input.queueId,
      branchId: input.branchId,
      branch: { businessId: input.businessId, ...notDeleted() },
      ...notDeleted(),
    },
  });
  if (!queue) {
    return { success: false as const, error: "Queue not found.", code: "NOT_FOUND" as const };
  }

  const updated = await prisma.queue.update({
    where: { id: queue.id },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
      ...(input.avgServiceMinutes !== undefined ? { avgServiceMinutes: input.avgServiceMinutes } : {}),
      ...(input.maxCapacity !== undefined ? { maxCapacity: input.maxCapacity } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.allowQrJoin !== undefined ? { allowQrJoin: input.allowQrJoin } : {}),
    },
  });

  return { success: true as const, data: updated };
}

export async function archiveQueue(queueId: string, branchId: string, businessId: string) {
  const queue = await prisma.queue.findFirst({
    where: {
      id: queueId,
      branchId,
      branch: { businessId, ...notDeleted() },
      ...notDeleted(),
    },
  });
  if (!queue) {
    return { success: false as const, error: "Queue not found.", code: "NOT_FOUND" as const };
  }

  await prisma.queue.update({
    where: { id: queueId },
    data: { deletedAt: new Date(), status: "CLOSED" },
  });

  return { success: true as const, data: undefined };
}

export async function closeQueueSessionById(
  sessionId: string,
  actorId: string,
): Promise<ApiResult<void>> {
  const session = await prisma.queueSession.findFirst({
    where: { id: sessionId, status: { in: ["ACTIVE", "PAUSED"] }, ...notDeleted() },
    include: { queue: { include: { branch: { select: { businessId: true } } } } },
  });

  if (!session) {
    return { success: false, error: "Active session not found.", code: "NOT_FOUND" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.queueSession.update({
      where: { id: sessionId },
      data: { status: "CLOSED", endedAt: new Date() },
    });

    await tx.analyticsEvent.create({
      data: {
        businessId: session.queue.branch.businessId,
        branchId: session.branchId,
        queueId: session.queueId,
        sessionId,
        actorId,
        eventType: "SESSION_CLOSED",
      },
    });
  });

  return { success: true, data: undefined };
}

export type UpdateBusinessInput = {
  businessId: string;
  name?: string;
  industry?: string | null;
  primaryColor?: string;
  contactPhone?: string | null;
  contactEmail?: string | null;
};

export async function updateBusinessProfile(input: UpdateBusinessInput) {
  const business = await prisma.business.findFirst({
    where: { id: input.businessId, ...notDeleted() },
  });
  if (!business) {
    return { success: false as const, error: "Business not found.", code: "NOT_FOUND" as const };
  }

  const currentSettings =
    business.settings && typeof business.settings === "object"
      ? (business.settings as Record<string, unknown>)
      : {};

  const branding =
    currentSettings.branding && typeof currentSettings.branding === "object"
      ? (currentSettings.branding as Record<string, unknown>)
      : {};

  const contact =
    currentSettings.contact && typeof currentSettings.contact === "object"
      ? (currentSettings.contact as Record<string, unknown>)
      : {};

  if (input.primaryColor) branding.primaryColor = input.primaryColor;
  if (input.contactPhone !== undefined) contact.phone = input.contactPhone;
  if (input.contactEmail !== undefined) contact.email = input.contactEmail;

  const updated = await prisma.business.update({
    where: { id: business.id },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.industry !== undefined ? { industry: input.industry?.trim() || null } : {}),
      settings: {
        ...currentSettings,
        branding,
        contact,
      } as Prisma.InputJsonValue,
    },
  });

  return { success: true as const, data: updated };
}

export async function userHasBusiness(userId: string): Promise<boolean> {
  const count = await prisma.businessMember.count({
    where: { userId, ...notDeleted() },
  });
  return count > 0;
}

export async function userCanManageBusiness(userId: string, businessId: string): Promise<boolean> {
  const member = await prisma.businessMember.findFirst({
    where: {
      userId,
      businessId,
      role: { in: ["OWNER", "ADMIN", "MANAGER"] satisfies BusinessRole[] },
      ...notDeleted(),
    },
  });
  return Boolean(member);
}

export async function listBranchQueues(branchId: string, businessId: string) {
  return prisma.queue.findMany({
    where: {
      branchId,
      branch: { businessId, ...notDeleted() },
      ...notDeleted(),
    },
    orderBy: { name: "asc" },
    include: {
      sessions: {
        where: { status: { in: ["ACTIVE", "PAUSED"] }, ...notDeleted() },
        take: 1,
        orderBy: { startedAt: "desc" },
      },
    },
  });
}
