import { PrismaClient } from "@prisma/client";

async function main() {
  const prisma = new PrismaClient();

  const queue = await prisma.queue.findFirst({
    where: {
      slug: "notary",
      branch: { slug: "downtown", business: { slug: "city-notary" } },
    },
    include: {
      sessions: {
        where: { deletedAt: null },
        orderBy: { startedAt: "desc" },
        take: 1,
      },
    },
  });

  if (!queue) {
    console.error("Notary queue not found");
    process.exit(1);
  }

  const session = queue.sessions[0];
  console.log("Before:", {
    queueStatus: queue.status,
    allowQrJoin: queue.allowQrJoin,
    sessionStatus: session?.status ?? "NONE",
  });

  if (session && session.status !== "ACTIVE") {
    await prisma.queueSession.update({
      where: { id: session.id },
      data: { status: "ACTIVE" },
    });
    console.log("Updated session to ACTIVE");
  } else if (!session) {
    console.log("No session exists — run npm run db:seed to create demo sessions");
  } else {
    console.log("Session already ACTIVE — no change needed");
  }

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
