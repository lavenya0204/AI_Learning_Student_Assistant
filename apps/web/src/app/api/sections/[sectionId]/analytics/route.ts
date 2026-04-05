import { err, ok } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/require-user";
import { ensureSectionOwnership } from "@/lib/sections";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ sectionId: string }> },
) {
  try {
    const user = await requireUser();
    const { sectionId } = await ctx.params;
    await ensureSectionOwnership(user.userId, sectionId);

    const attempts = await prisma.practiceAttempt.findMany({
      where: {
        sectionId,
        userId: user.userId,
      },
      orderBy: { createdAt: "asc" },
      select: {
        topic: true,
        isCorrect: true,
        scoreDelta: true,
        createdAt: true,
      },
    });

    let running = 0;
    const scoreOverTime = attempts.map((a) => {
      running += a.scoreDelta;
      return {
        date: a.createdAt.toISOString().slice(0, 10),
        score: running,
      };
    });

    const topicMap = new Map<string, { total: number; correct: number }>();
    for (const a of attempts) {
      const bucket = topicMap.get(a.topic) ?? { total: 0, correct: 0 };
      bucket.total += 1;
      bucket.correct += a.isCorrect ? 1 : 0;
      topicMap.set(a.topic, bucket);
    }

    const topicAccuracy = Array.from(topicMap.entries())
      .map(([topic, x]) => ({
        topic,
        attempts: x.total,
        accuracy: x.total ? Number(((x.correct / x.total) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.accuracy - a.accuracy);

    const weakAreas = topicAccuracy.filter((x) => x.attempts >= 2 && x.accuracy < 60);
    const strongAreas = topicAccuracy.filter((x) => x.attempts >= 2 && x.accuracy >= 80);

    return ok({
      scoreOverTime,
      topicAccuracy,
      weakAreas,
      strongAreas,
      totalAttempts: attempts.length,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return err("Section not found", 404);
    }
    return err("Unable to load analytics", 500);
  }
}

