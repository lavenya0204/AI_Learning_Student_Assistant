import { err, ok } from "@/lib/http";
import { generateDueNotificationsForUser } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/require-user";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const includeCheck = url.searchParams.get("includeCheck") === "1";
    const unreadOnly = url.searchParams.get("unreadOnly") === "1";
    if (includeCheck) {
      await generateDueNotificationsForUser(user.userId);
    }

    const notifications = await prisma.appNotification.findMany({
      where: {
        userId: user.userId,
        ...(unreadOnly ? { readAt: null } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        type: true,
        title: true,
        message: true,
        createdAt: true,
        readAt: true,
      },
    });

    const unreadCount = await prisma.appNotification.count({
      where: { userId: user.userId, readAt: null },
    });
    return ok({ notifications, unreadCount });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    return err("Unable to load notifications", 500);
  }
}

