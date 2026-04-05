import { PlanStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

function pad(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

function dateKey(now: Date) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function parseHm(hm: string) {
  const [h, m] = hm.split(":").map((x) => Number(x));
  return { h: Number.isFinite(h) ? h : 0, m: Number.isFinite(m) ? m : 0 };
}

function atToday(now: Date, hm: string) {
  const t = new Date(now);
  const { h, m } = parseHm(hm);
  t.setHours(h, m, 0, 0);
  return t;
}

function minusMinutes(d: Date, minutes: number) {
  return new Date(d.getTime() - minutes * 60 * 1000);
}

function sameMinute(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate() &&
    a.getHours() === b.getHours() &&
    a.getMinutes() === b.getMinutes()
  );
}

async function createNotificationSafe(data: {
  userId: string;
  sectionId?: string;
  type: string;
  title: string;
  message: string;
  dedupeKey: string;
  scheduledFor: Date;
}) {
  try {
    await prisma.appNotification.create({
      data: {
        userId: data.userId,
        sectionId: data.sectionId,
        type: data.type,
        title: data.title,
        message: data.message,
        dedupeKey: data.dedupeKey,
        scheduledFor: data.scheduledFor,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return;
    }
    throw error;
  }
}

function dayBounds(now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

export async function generateDueNotificationsForUser(userId: string, now = new Date()) {
  const sections = await prisma.examSection.findMany({
    where: { userId },
    include: {
      notificationSetting: true,
    },
  });

  const dKey = dateKey(now);
  const { start, end } = dayBounds(now);

  for (const section of sections) {
    const setting = section.notificationSetting ?? {
      studyReminderEnabled: true,
      sessionStartTime: "07:30",
      sessionEndTime: "09:30",
      pendingAlertEnabled: true,
      pendingAlertTime: "20:00",
      weakTopicWarningEnabled: true,
    };

    if (setting.studyReminderEnabled) {
      const sessionStart = atToday(now, setting.sessionStartTime);
      const reminderAt = minusMinutes(sessionStart, 15);
      if (sameMinute(now, reminderAt)) {
        await createNotificationSafe({
          userId,
          sectionId: section.id,
          type: "STUDY_REMINDER",
          title: "Study session reminder",
          message: `${section.title}: session starts at ${setting.sessionStartTime}.`,
          dedupeKey: `study:${userId}:${section.id}:${dKey}:${setting.sessionStartTime}`,
          scheduledFor: reminderAt,
        });
      }
    }

    if (setting.pendingAlertEnabled) {
      const pendingAt = atToday(now, setting.pendingAlertTime);
      if (sameMinute(now, pendingAt)) {
        const pendingCount = await prisma.studyPlanItem.count({
          where: {
            sectionId: section.id,
            status: PlanStatus.PENDING,
            date: { gte: start, lte: end },
          },
        });
        if (pendingCount > 0) {
          await createNotificationSafe({
            userId,
            sectionId: section.id,
            type: "PENDING_ALERT",
            title: "Today's pending tasks",
            message: `${section.title}: you still have ${pendingCount} pending task(s) for today.`,
            dedupeKey: `pending:${userId}:${section.id}:${dKey}`,
            scheduledFor: pendingAt,
          });
        }
      }
    }

    if (setting.weakTopicWarningEnabled) {
      const weakAt = atToday(now, setting.pendingAlertTime);
      if (sameMinute(now, weakAt)) {
        const attempts = await prisma.practiceAttempt.findMany({
          where: { userId, sectionId: section.id },
          select: { topic: true, isCorrect: true },
        });
        const topicMap = new Map<string, { total: number; correct: number }>();
        for (const a of attempts) {
          const b = topicMap.get(a.topic) ?? { total: 0, correct: 0 };
          b.total += 1;
          b.correct += a.isCorrect ? 1 : 0;
          topicMap.set(a.topic, b);
        }
        const weak = Array.from(topicMap.entries())
          .map(([topic, x]) => ({
            topic,
            accuracy: x.total ? (x.correct / x.total) * 100 : 0,
            attempts: x.total,
          }))
          .filter((x) => x.attempts >= 3 && x.accuracy < 60)
          .sort((a, b) => a.accuracy - b.accuracy)
          .slice(0, 3);

        if (weak.length > 0) {
          await createNotificationSafe({
            userId,
            sectionId: section.id,
            type: "WEAK_TOPIC",
            title: "Weak topic warning",
            message: `${section.title}: Focus more on ${weak.map((x) => x.topic).join(", ")}.`,
            dedupeKey: `weak:${userId}:${section.id}:${dKey}`,
            scheduledFor: weakAt,
          });
        }
      }
    }
  }
}

export async function generateDueNotificationsForAllUsers(now = new Date()) {
  const users = await prisma.user.findMany({ select: { id: true } });
  for (const user of users) {
    await generateDueNotificationsForUser(user.id, now);
  }
}

