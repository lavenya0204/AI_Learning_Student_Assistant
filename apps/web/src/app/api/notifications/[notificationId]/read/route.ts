import { err, ok } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/require-user";

export async function PATCH(
  _req: Request,
  ctx: { params: Promise<{ notificationId: string }> },
) {
  try {
    const user = await requireUser();
    const { notificationId } = await ctx.params;
    const updated = await prisma.appNotification.updateMany({
      where: {
        id: notificationId,
        userId: user.userId,
      },
      data: { readAt: new Date() },
    });
    if (updated.count === 0) return err("Notification not found", 404);
    return ok({ success: true });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    return err("Unable to mark notification as read", 500);
  }
}

