import { hash } from "bcryptjs";
import {
  AnalyticsEventType,
  BranchStatus,
  BusinessRole,
  JoinMethod,
  NotificationRecipientType,
  NotificationStatus,
  NotificationType,
  PrismaClient,
  QueueSessionStatus,
  QueueStatus,
  TicketStatus,
} from "@prisma/client";
import {
  estimateWaitMinutes,
  formatDisplayCode,
  isWithinGeofence,
} from "../src/lib/db/helpers";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding QueueFlow demo data…");

  await prisma.analyticsEvent.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.ticketHistory.deleteMany();
  await prisma.queueTicket.deleteMany();
  await prisma.qrCode.deleteMany();
  await prisma.queueSession.deleteMany();
  await prisma.queue.deleteMany();
  await prisma.branchStaff.deleteMany();
  await prisma.branch.deleteMany();
  await prisma.businessMember.deleteMany();
  await prisma.business.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.verificationToken.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await hash("QueueFlow2025!", 12);

  const [owner, clinicManager, barberStaff, notaryAdmin] = await Promise.all([
    prisma.user.create({
      data: {
        name: "Sarah Chen",
        email: "owner@queueflow.demo",
        emailVerified: new Date(),
        passwordHash,
      },
    }),
    prisma.user.create({
      data: {
        name: "Dr. James Okonkwo",
        email: "manager@sunrise-clinic.demo",
        emailVerified: new Date(),
        passwordHash,
      },
    }),
    prisma.user.create({
      data: {
        name: "Marco Rivera",
        email: "staff@classic-cuts.demo",
        emailVerified: new Date(),
        passwordHash,
      },
    }),
    prisma.user.create({
      data: {
        name: "Elena Vasquez",
        email: "admin@city-notary.demo",
        emailVerified: new Date(),
        passwordHash,
      },
    }),
  ]);

  const [sunriseClinic, classicCuts, cityNotary] = await Promise.all([
    prisma.business.create({
      data: {
        name: "Sunrise Family Clinic",
        slug: "sunrise-clinic",
        description: "Multi-specialty outpatient clinic with walk-in and appointment queues.",
        industry: "Healthcare",
        subscriptionTier: "PRO",
        settings: { branding: { primaryColor: "#0ea5e9" }, locale: "en-US" },
      },
    }),
    prisma.business.create({
      data: {
        name: "Classic Cuts Barbershop",
        slug: "classic-cuts",
        description: "Neighborhood barbershop with express and full-service queues.",
        industry: "Personal Care",
        subscriptionTier: "FREE",
      },
    }),
    prisma.business.create({
      data: {
        name: "City Notary Office",
        slug: "city-notary",
        description: "Document notarization and apostille services.",
        industry: "Legal Services",
        subscriptionTier: "PRO",
      },
    }),
  ]);

  const [
    ownerClinicMember,
    managerClinicMember,
    staffBarberMember,
    adminNotaryMember,
    _ownerNotaryMember,
  ] = await Promise.all([
    prisma.businessMember.create({
      data: {
        businessId: sunriseClinic.id,
        userId: owner.id,
        role: BusinessRole.OWNER,
      },
    }),
    prisma.businessMember.create({
      data: {
        businessId: sunriseClinic.id,
        userId: clinicManager.id,
        role: BusinessRole.MANAGER,
        invitedBy: owner.id,
      },
    }),
    prisma.businessMember.create({
      data: {
        businessId: classicCuts.id,
        userId: barberStaff.id,
        role: BusinessRole.STAFF,
      },
    }),
    prisma.businessMember.create({
      data: {
        businessId: cityNotary.id,
        userId: notaryAdmin.id,
        role: BusinessRole.ADMIN,
      },
    }),
    prisma.businessMember.create({
      data: {
        businessId: cityNotary.id,
        userId: owner.id,
        role: BusinessRole.VIEWER,
        invitedBy: notaryAdmin.id,
      },
    }),
  ]);

  const [clinicMain, clinicUrgent, barberDowntown, _barberUptown, notaryMain] =
    await Promise.all([
      prisma.branch.create({
        data: {
          businessId: sunriseClinic.id,
          name: "Main Campus",
          slug: "main",
          status: BranchStatus.ACTIVE,
          addressLine1: "1200 Health Park Dr",
          city: "Austin",
          state: "TX",
          postalCode: "78701",
          timezone: "America/Chicago",
          phone: "+1-512-555-0100",
          latitude: 30.2672,
          longitude: -97.7431,
          geofenceRadiusMeters: 150,
          requireGeofence: true,
        },
      }),
      prisma.branch.create({
        data: {
          businessId: sunriseClinic.id,
          name: "Urgent Care Wing",
          slug: "urgent-care",
          status: BranchStatus.ACTIVE,
          addressLine1: "1200 Health Park Dr, Building B",
          city: "Austin",
          state: "TX",
          postalCode: "78701",
          timezone: "America/Chicago",
          latitude: 30.2675,
          longitude: -97.7428,
          geofenceRadiusMeters: 100,
          requireGeofence: true,
        },
      }),
      prisma.branch.create({
        data: {
          businessId: classicCuts.id,
          name: "Downtown",
          slug: "downtown",
          status: BranchStatus.ACTIVE,
          addressLine1: "88 Congress Ave",
          city: "Austin",
          state: "TX",
          postalCode: "78701",
          timezone: "America/Chicago",
          phone: "+1-512-555-0200",
          latitude: 30.2648,
          longitude: -97.7424,
          geofenceRadiusMeters: 75,
          requireGeofence: false,
        },
      }),
      prisma.branch.create({
        data: {
          businessId: classicCuts.id,
          name: "Uptown",
          slug: "uptown",
          status: BranchStatus.MAINTENANCE,
          addressLine1: "4500 N Lamar Blvd",
          city: "Austin",
          state: "TX",
          postalCode: "78756",
          timezone: "America/Chicago",
        },
      }),
      prisma.branch.create({
        data: {
          businessId: cityNotary.id,
          name: "Downtown Office",
          slug: "downtown",
          status: BranchStatus.ACTIVE,
          addressLine1: "300 Colorado St",
          city: "Austin",
          state: "TX",
          postalCode: "78701",
          timezone: "America/Chicago",
          phone: "+1-512-555-0300",
          latitude: 30.2656,
          longitude: -97.7452,
          geofenceRadiusMeters: 200,
          requireGeofence: true,
        },
      }),
    ]);

  await prisma.branchStaff.createMany({
    data: [
      { branchId: clinicMain.id, memberId: ownerClinicMember.id, isPrimary: true },
      { branchId: clinicMain.id, memberId: managerClinicMember.id },
      { branchId: clinicUrgent.id, memberId: managerClinicMember.id, isPrimary: true },
      { branchId: barberDowntown.id, memberId: staffBarberMember.id, isPrimary: true },
      { branchId: notaryMain.id, memberId: adminNotaryMember.id, isPrimary: true },
    ],
  });

  const [generalQueue, urgentQueue, expressCutQueue, notaryQueue] = await Promise.all([
    prisma.queue.create({
      data: {
        branchId: clinicMain.id,
        name: "General Consultation",
        slug: "general",
        ticketPrefix: "G",
        status: QueueStatus.OPEN,
        avgServiceMinutes: 15,
        maxCapacity: 40,
        allowQrJoin: true,
        requireGeofence: true,
      },
    }),
    prisma.queue.create({
      data: {
        branchId: clinicUrgent.id,
        name: "Urgent Care",
        slug: "urgent",
        ticketPrefix: "U",
        status: QueueStatus.OPEN,
        avgServiceMinutes: 8,
        maxCapacity: 25,
        requireGeofence: true,
      },
    }),
    prisma.queue.create({
      data: {
        branchId: barberDowntown.id,
        name: "Express Cut",
        slug: "express",
        ticketPrefix: "E",
        status: QueueStatus.OPEN,
        avgServiceMinutes: 20,
        allowQrJoin: true,
      },
    }),
    prisma.queue.create({
      data: {
        branchId: notaryMain.id,
        name: "Document Notarization",
        slug: "notary",
        ticketPrefix: "N",
        status: QueueStatus.OPEN,
        avgServiceMinutes: 12,
        requireGeofence: true,
      },
    }),
  ]);

  const [generalSession, urgentSession, barberSession, _notarySession] =
    await Promise.all([
      prisma.queueSession.create({
        data: {
          queueId: generalQueue.id,
          branchId: clinicMain.id,
          status: QueueSessionStatus.ACTIVE,
          startedById: managerClinicMember.userId,
          lastTicketNumber: 6,
        },
      }),
      prisma.queueSession.create({
        data: {
          queueId: urgentQueue.id,
          branchId: clinicUrgent.id,
          status: QueueSessionStatus.ACTIVE,
          startedById: managerClinicMember.userId,
          lastTicketNumber: 3,
        },
      }),
      prisma.queueSession.create({
        data: {
          queueId: expressCutQueue.id,
          branchId: barberDowntown.id,
          status: QueueSessionStatus.ACTIVE,
          startedById: barberStaff.id,
          lastTicketNumber: 4,
        },
      }),
      prisma.queueSession.create({
        data: {
          queueId: notaryQueue.id,
          branchId: notaryMain.id,
          status: QueueSessionStatus.ACTIVE,
          startedById: notaryAdmin.id,
          lastTicketNumber: 2,
        },
      }),
    ]);

  const clinicJoinLat = 30.2673;
  const clinicJoinLng = -97.743;
  const withinClinicGeofence = isWithinGeofence({
    branchLat: 30.2672,
    branchLng: -97.7431,
    radiusMeters: 150,
    joinLat: clinicJoinLat,
    joinLng: clinicJoinLng,
  });

  const generalTickets = await Promise.all([
    createTicket(prisma, {
      session: generalSession,
      queue: generalQueue,
      branch: clinicMain,
      business: sunriseClinic,
      ticketNumber: 1,
      position: 1,
      status: TicketStatus.COMPLETED,
      customerName: "Alice Nguyen",
      joinMethod: JoinMethod.QR,
      joinLat: clinicJoinLat,
      joinLng: clinicJoinLng,
      withinGeofence: withinClinicGeofence,
      completedAt: new Date(Date.now() - 45 * 60_000),
      servedById: managerClinicMember.userId,
    }),
    createTicket(prisma, {
      session: generalSession,
      queue: generalQueue,
      branch: clinicMain,
      business: sunriseClinic,
      ticketNumber: 2,
      position: 1,
      status: TicketStatus.SERVING,
      customerName: "Robert Kim",
      joinMethod: JoinMethod.QR,
      joinLat: clinicJoinLat,
      joinLng: clinicJoinLng,
      withinGeofence: withinClinicGeofence,
      calledAt: new Date(Date.now() - 5 * 60_000),
      servingAt: new Date(Date.now() - 2 * 60_000),
      calledById: managerClinicMember.userId,
      servedById: managerClinicMember.userId,
    }),
    createTicket(prisma, {
      session: generalSession,
      queue: generalQueue,
      branch: clinicMain,
      business: sunriseClinic,
      ticketNumber: 3,
      position: 2,
      status: TicketStatus.WAITING,
      customerName: "Maria Lopez",
      customerPhone: "+1-512-555-1001",
      joinMethod: JoinMethod.LINK,
      estimatedWaitMinutes: estimateWaitMinutes(2, 15),
    }),
    createTicket(prisma, {
      session: generalSession,
      queue: generalQueue,
      branch: clinicMain,
      business: sunriseClinic,
      ticketNumber: 4,
      position: 3,
      status: TicketStatus.WAITING,
      customerName: "David Park",
      joinMethod: JoinMethod.WALK_IN,
      estimatedWaitMinutes: estimateWaitMinutes(3, 15),
    }),
    createTicket(prisma, {
      session: generalSession,
      queue: generalQueue,
      branch: clinicMain,
      business: sunriseClinic,
      ticketNumber: 5,
      position: 4,
      status: TicketStatus.CALLED,
      customerName: "Jennifer Wu",
      joinMethod: JoinMethod.QR,
      calledAt: new Date(),
      calledById: managerClinicMember.userId,
      estimatedWaitMinutes: estimateWaitMinutes(4, 15),
    }),
    createTicket(prisma, {
      session: generalSession,
      queue: generalQueue,
      branch: clinicMain,
      business: sunriseClinic,
      ticketNumber: 6,
      position: 5,
      status: TicketStatus.NO_SHOW,
      customerName: "Tom Bradley",
      joinMethod: JoinMethod.QR,
    }),
  ]);

  await createTicket(prisma, {
    session: urgentSession,
    queue: urgentQueue,
    branch: clinicUrgent,
    business: sunriseClinic,
    ticketNumber: 1,
    position: 1,
    status: TicketStatus.SERVING,
    customerName: "Emergency Walk-in",
    joinMethod: JoinMethod.WALK_IN,
    servingAt: new Date(),
    servedById: managerClinicMember.userId,
  });

  await createTicket(prisma, {
    session: barberSession,
    queue: expressCutQueue,
    branch: barberDowntown,
    business: classicCuts,
    ticketNumber: 1,
    position: 1,
    status: TicketStatus.WAITING,
    customerName: "Chris Adams",
    joinMethod: JoinMethod.QR,
    estimatedWaitMinutes: estimateWaitMinutes(1, 20),
  });

  const [generalQr, barberQr] = await Promise.all([
    prisma.qrCode.create({
      data: {
        businessId: sunriseClinic.id,
        branchId: clinicMain.id,
        queueId: generalQueue.id,
        code: "sunrise-main-general",
        label: "Main lobby — General consultation",
        scanCount: 128,
        lastScannedAt: new Date(),
      },
    }),
    prisma.qrCode.create({
      data: {
        businessId: classicCuts.id,
        branchId: barberDowntown.id,
        queueId: expressCutQueue.id,
        code: "classic-downtown-express",
        label: "Shop window QR",
        scanCount: 56,
      },
    }),
  ]);

  await prisma.notification.createMany({
    data: [
      {
        businessId: sunriseClinic.id,
        branchId: clinicMain.id,
        ticketId: generalTickets[4]!.id,
        recipientType: NotificationRecipientType.CUSTOMER,
        recipientPhone: "+1-512-555-1002",
        type: NotificationType.SMS,
        status: NotificationStatus.SENT,
        subject: "You're next",
        body: "Your ticket G-005 is being called. Please proceed to Room 3.",
        sentAt: new Date(),
        deliveredAt: new Date(),
      },
      {
        businessId: sunriseClinic.id,
        branchId: clinicMain.id,
        ticketId: generalTickets[2]!.id,
        recipientType: NotificationRecipientType.CUSTOMER,
        recipientPhone: "+1-512-555-1001",
        type: NotificationType.SMS,
        status: NotificationStatus.PENDING,
        body: "You are #2 in line. Estimated wait: 15 minutes.",
      },
      {
        businessId: classicCuts.id,
        branchId: barberDowntown.id,
        recipientType: NotificationRecipientType.STAFF,
        recipientEmail: "staff@classic-cuts.demo",
        type: NotificationType.IN_APP,
        status: NotificationStatus.READ,
        body: "New customer joined the Express Cut queue.",
        sentAt: new Date(Date.now() - 10 * 60_000),
        readAt: new Date(Date.now() - 9 * 60_000),
      },
    ],
  });

  await prisma.analyticsEvent.createMany({
    data: [
      {
        businessId: sunriseClinic.id,
        branchId: clinicMain.id,
        queueId: generalQueue.id,
        sessionId: generalSession.id,
        eventType: AnalyticsEventType.SESSION_STARTED,
        actorId: managerClinicMember.userId,
      },
      {
        businessId: sunriseClinic.id,
        branchId: clinicMain.id,
        queueId: generalQueue.id,
        ticketId: generalTickets[0]!.id,
        eventType: AnalyticsEventType.TICKET_COMPLETED,
        payload: { waitMinutes: 14 },
      },
      {
        businessId: classicCuts.id,
        branchId: barberDowntown.id,
        queueId: expressCutQueue.id,
        eventType: AnalyticsEventType.QR_SCANNED,
        payload: { qrCodeId: barberQr.id },
      },
    ],
  });

  console.log("Seed complete.");
  console.log("");
  console.log("Demo logins (password: QueueFlow2025!):");
  console.log("  owner@queueflow.demo       — Owner (Sunrise Clinic + Notary viewer)");
  console.log("  manager@sunrise-clinic.demo — Clinic manager");
  console.log("  staff@classic-cuts.demo    — Barber staff");
  console.log("  admin@city-notary.demo       — Notary admin");
  console.log("");
  console.log("QR join codes:");
  console.log(`  /join/${generalQr.code}`);
  console.log(`  /join/${barberQr.code}`);
}

type TicketSeedInput = {
  session: { id: string };
  queue: { id: string; ticketPrefix: string; avgServiceMinutes: number };
  branch: { id: string };
  business: { id: string };
  ticketNumber: number;
  position: number;
  status: TicketStatus;
  customerName: string;
  customerPhone?: string;
  joinMethod: JoinMethod;
  joinLat?: number;
  joinLng?: number;
  withinGeofence?: boolean;
  estimatedWaitMinutes?: number;
  calledAt?: Date;
  servingAt?: Date;
  completedAt?: Date;
  calledById?: string;
  servedById?: string;
};

async function createTicket(
  db: PrismaClient,
  input: TicketSeedInput,
) {
  const displayCode = formatDisplayCode(input.queue.ticketPrefix, input.ticketNumber);
  const estimatedWaitMinutes =
    input.estimatedWaitMinutes ??
    estimateWaitMinutes(input.position, input.queue.avgServiceMinutes);

  const ticket = await db.queueTicket.create({
    data: {
      sessionId: input.session.id,
      queueId: input.queue.id,
      branchId: input.branch.id,
      businessId: input.business.id,
      ticketNumber: input.ticketNumber,
      displayCode,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      status: input.status,
      position: input.position,
      estimatedWaitMinutes,
      joinMethod: input.joinMethod,
      joinLatitude: input.joinLat,
      joinLongitude: input.joinLng,
      withinGeofence: input.withinGeofence,
      calledAt: input.calledAt,
      servingAt: input.servingAt,
      completedAt: input.completedAt,
      calledById: input.calledById,
      servedById: input.servedById,
    },
  });

  await db.ticketHistory.create({
    data: {
      ticketId: ticket.id,
      fromStatus: null,
      toStatus: TicketStatus.WAITING,
      reason: "Customer joined queue",
    },
  });

  if (input.status !== TicketStatus.WAITING) {
    const transitions: Array<{ from: TicketStatus; to: TicketStatus }> = [];
    const postCalled: TicketStatus[] = [
      TicketStatus.CALLED,
      TicketStatus.SERVING,
      TicketStatus.COMPLETED,
      TicketStatus.NO_SHOW,
    ];
    const postServing: TicketStatus[] = [TicketStatus.SERVING, TicketStatus.COMPLETED];

    if (postCalled.includes(input.status)) {
      transitions.push({ from: TicketStatus.WAITING, to: TicketStatus.CALLED });
    }
    if (postServing.includes(input.status)) {
      transitions.push({ from: TicketStatus.CALLED, to: TicketStatus.SERVING });
    }
    if (input.status === TicketStatus.COMPLETED) {
      transitions.push({ from: TicketStatus.SERVING, to: TicketStatus.COMPLETED });
    }
    if (input.status === TicketStatus.NO_SHOW) {
      transitions.push({ from: TicketStatus.CALLED, to: TicketStatus.NO_SHOW });
    }

    for (const step of transitions) {
      await db.ticketHistory.create({
        data: {
          ticketId: ticket.id,
          fromStatus: step.from,
          toStatus: step.to,
          actorId: input.calledById ?? input.servedById,
        },
      });
    }
  }

  return ticket;
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
