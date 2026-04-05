import { err, ok } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/require-user";
import { ensureSectionOwnership } from "@/lib/sections";
import { generatePracticeQuestion } from "@/lib/huggingface";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ sectionId: string }> },
) {
  try {
    const user = await requireUser();
    const { sectionId } = await ctx.params;
    await ensureSectionOwnership(user.userId, sectionId);

    const body = await req.json().catch(() => null);
    const topic = String(body?.topic ?? "").trim();
    if (!topic) return err("Topic is required");

    const section = await prisma.examSection.findUnique({
      where: { id: sectionId },
      select: { subjectName: true },
    });
    if (!section) return err("Section not found", 404);

    const contextTopics = await prisma.topicPriority.findMany({
      where: { sectionId },
      orderBy: [{ score: "desc" }, { frequency: "desc" }],
      take: 20,
      select: { topic: true, score: true, frequency: true },
    });
    const lightweightContext = contextTopics
      .map((t) => `${t.topic} (score=${t.score},freq=${t.frequency})`)
      .join("; ");

    const question = await generatePracticeQuestion({
      topic,
      subjectName: section.subjectName ?? "General Subject",
      studyContext: lightweightContext || topic,
    });

    const saved = await prisma.practiceQuestion.create({
      data: {
        userId: user.userId,
        sectionId,
        topic,
        questionType: question.type,
        questionText: question.question,
        optionsJson: question.type === "MCQ" ? question.options : null,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
      },
      select: {
        id: true,
      },
    });

    const totalScore = await prisma.practiceAttempt.aggregate({
      where: { sectionId, userId: user.userId },
      _sum: { scoreDelta: true },
    });

    return ok({
      question: {
        id: saved.id,
        type: question.type,
        question: question.question,
        options: question.type === "MCQ" ? question.options : [],
      },
      totalScore: totalScore._sum.scoreDelta ?? 0,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return err("Section not found", 404);
    }
    return err("Unable to generate practice question", 500);
  }
}
