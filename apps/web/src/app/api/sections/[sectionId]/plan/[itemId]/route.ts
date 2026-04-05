import { PlanStatus } from "@prisma/client";
import { err, ok } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/require-user";
import { ensureSectionOwnership } from "@/lib/sections";

function toISODate(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ sectionId: string; itemId: string }> },
) {
  try {
    const user = await requireUser();
    const { sectionId, itemId } = await ctx.params;
    const section = await ensureSectionOwnership(user.userId, sectionId);
    const body = await req.json().catch(() => null);
    const nextStatus = String(body?.status ?? "") as PlanStatus;
    if (![PlanStatus.DONE, PlanStatus.PENDING].includes(nextStatus)) {
      return err("Invalid status");
    }

    const updated = await prisma.studyPlanItem.updateMany({
      where: { id: itemId, sectionId },
      data: { status: nextStatus },
    });
    if (updated.count === 0) return err("Plan item not found", 404);

    const all = await prisma.studyPlanItem.findMany({
      where: { sectionId },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    });

    const pending = all.filter((x) => x.status === PlanStatus.PENDING);
    if (pending.length > 0) {
      const today = toISODate(new Date());
      let dayCursor = new Date(today);
      let usedHours = 0;
      const maxDaily = section.dailyHours ?? 4;
      const updates: Promise<unknown>[] = [];

      for (const task of pending) {
        if (usedHours + task.hours > maxDaily) {
          dayCursor = new Date(dayCursor.getTime() + 24 * 60 * 60 * 1000);
          usedHours = 0;
        }
        updates.push(
          prisma.studyPlanItem.update({
            where: { id: task.id },
            data: { date: dayCursor },
          }),
        );
        usedHours += task.hours;
      }
      await Promise.all(updates);
    }

    const items = await prisma.studyPlanItem.findMany({
      where: { sectionId },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      select: { id: true, date: true, topic: true, hours: true, status: true },
    });

    return ok({ items });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return err("Section not found", 404);
    }
    return err("Unable to update plan item", 500);
  }
}
