import { err, ok } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/require-user";
import { ensureSectionOwnership } from "@/lib/sections";

function priorityFromScore(score: number): "LOW" | "MEDIUM" | "HIGH" {
  if (score >= 0.66) return "HIGH";
  if (score >= 0.33) return "MEDIUM";
  return "LOW";
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ sectionId: string }> },
) {
  try {
    const user = await requireUser();
    const { sectionId } = await ctx.params;
    await ensureSectionOwnership(user.userId, sectionId);

    const topics = await prisma.topicPriority.findMany({
      where: { sectionId },
      orderBy: [{ score: "desc" }, { frequency: "desc" }],
      select: {
        topic: true,
        score: true,
      },
    });

    return ok({
      topics: topics.map((t) => ({
        topic: t.topic,
        score: t.score,
        priority: priorityFromScore(t.score),
      })),
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return err("Section not found", 404);
    }
    return err("Unable to load practice topics", 500);
  }
}

