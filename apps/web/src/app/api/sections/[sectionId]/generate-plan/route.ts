import { PlanStatus } from "@prisma/client";
import { err, ok } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/require-user";
import { ensureSectionOwnership } from "@/lib/sections";
import { generateStudyPlan } from "@/lib/ml";

export async function POST(
  _req: Request,
  ctx: { params: Promise<{ sectionId: string }> },
) {
  try {
    const user = await requireUser();
    const { sectionId } = await ctx.params;
    await ensureSectionOwnership(user.userId, sectionId);

    const section = await prisma.examSection.findUnique({
      where: { id: sectionId },
      include: {
        documents: true,
        topicPriority: { orderBy: { score: "desc" } },
      },
    });

    if (!section) return err("Section not found", 404);
    if (!section.examDate || !section.subjectName || !section.dailyHours) {
      return err("Please fill exam date, subject name and daily hours first");
    }
    if (section.documents.length < 3) {
      return err("Please upload all required documents first");
    }
    if (section.topicPriority.length === 0) {
      return err("Topic ranking not found. Please upload documents again.");
    }

    const generated = await generateStudyPlan({
      exam_date: section.examDate.toISOString().slice(0, 10),
      subject_name: section.subjectName,
      hours_per_day: section.dailyHours,
      topic_rankings: section.topicPriority.map((t) => ({
        topic: t.topic,
        frequency: t.frequency,
        score: t.score,
      })),
    });

    await prisma.$transaction(async (tx) => {
      await tx.studyPlanItem.deleteMany({ where: { sectionId } });
      if (generated.plan_items.length > 0) {
        await tx.studyPlanItem.createMany({
          data: generated.plan_items.map((item) => ({
            sectionId,
            date: new Date(item.date),
            topic: item.topic,
            hours: item.hours,
            status: PlanStatus.PENDING,
          })),
        });
      }
    });

    return ok({
      success: true,
      count: generated.plan_items.length,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return err("Section not found", 404);
    }
    return err(
      error instanceof Error ? error.message : "Unable to generate study plan",
      500,
    );
  }
}

