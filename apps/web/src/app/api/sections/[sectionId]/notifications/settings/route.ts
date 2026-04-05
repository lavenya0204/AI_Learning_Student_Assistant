import { err, ok } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/require-user";
import { ensureSectionOwnership } from "@/lib/sections";

function normalizeHm(value: string, fallback: string) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return m ? value : fallback;
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ sectionId: string }> },
) {
  try {
    const user = await requireUser();
    const { sectionId } = await ctx.params;
    await ensureSectionOwnership(user.userId, sectionId);

    const setting =
      (await prisma.notificationSetting.findUnique({
        where: { sectionId },
      })) ??
      (await prisma.notificationSetting.create({
        data: { sectionId },
      }));

    return ok({ setting });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return err("Section not found", 404);
    }
    return err("Unable to load notification settings", 500);
  }
}

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ sectionId: string }> },
) {
  try {
    const user = await requireUser();
    const { sectionId } = await ctx.params;
    await ensureSectionOwnership(user.userId, sectionId);
    const body = await req.json().catch(() => null);

    const updated = await prisma.notificationSetting.upsert({
      where: { sectionId },
      update: {
        studyReminderEnabled: Boolean(body?.studyReminderEnabled),
        sessionStartTime: normalizeHm(String(body?.sessionStartTime ?? "07:30"), "07:30"),
        sessionEndTime: normalizeHm(String(body?.sessionEndTime ?? "09:30"), "09:30"),
        pendingAlertEnabled: Boolean(body?.pendingAlertEnabled),
        pendingAlertTime: normalizeHm(String(body?.pendingAlertTime ?? "20:00"), "20:00"),
        weakTopicWarningEnabled: Boolean(body?.weakTopicWarningEnabled),
      },
      create: {
        sectionId,
        studyReminderEnabled: Boolean(body?.studyReminderEnabled),
        sessionStartTime: normalizeHm(String(body?.sessionStartTime ?? "07:30"), "07:30"),
        sessionEndTime: normalizeHm(String(body?.sessionEndTime ?? "09:30"), "09:30"),
        pendingAlertEnabled: Boolean(body?.pendingAlertEnabled),
        pendingAlertTime: normalizeHm(String(body?.pendingAlertTime ?? "20:00"), "20:00"),
        weakTopicWarningEnabled: Boolean(body?.weakTopicWarningEnabled),
      },
    });
    return ok({ setting: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return err("Section not found", 404);
    }
    return err("Unable to update notification settings", 500);
  }
}

