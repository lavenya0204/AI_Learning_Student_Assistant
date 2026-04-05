import { checkAnswer, type PracticeQuestionPayload } from "@/lib/huggingface";
import { err, ok } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/require-user";
import { ensureSectionOwnership } from "@/lib/sections";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ sectionId: string }> },
) {
  try {
    const user = await requireUser();
    const { sectionId } = await ctx.params;
    await ensureSectionOwnership(user.userId, sectionId);

    const body = await req.json().catch(() => null);
    const questionId = String(body?.questionId ?? "");
    const selectedAnswer = String(body?.selectedAnswer ?? "").trim();
    if (!questionId || !selectedAnswer) return err("questionId and selectedAnswer are required");

    const question = await prisma.practiceQuestion.findFirst({
      where: {
        id: questionId,
        sectionId,
        userId: user.userId,
      },
      select: {
        id: true,
        topic: true,
        questionType: true,
        questionText: true,
        optionsJson: true,
        correctAnswer: true,
        explanation: true,
      },
    });
    if (!question) return err("Question not found", 404);

    const payload: PracticeQuestionPayload =
      question.questionType === "MCQ"
        ? {
            type: "MCQ",
            question: question.questionText,
            options: Array.isArray(question.optionsJson)
              ? question.optionsJson.map((x) => String(x))
              : [],
            correctAnswer: question.correctAnswer,
            explanation: question.explanation,
          }
        : {
            type: "SHORT",
            question: question.questionText,
            correctAnswer: question.correctAnswer,
            explanation: question.explanation,
          };

    const evaluated = checkAnswer(payload, selectedAnswer);
    const scoreDelta = evaluated.isCorrect ? 10 : 0;

    await prisma.practiceAttempt.create({
      data: {
        userId: user.userId,
        sectionId,
        questionId,
        topic: question.topic,
        selectedAnswer,
        isCorrect: evaluated.isCorrect,
        scoreDelta,
      },
    });

    const totalScore = await prisma.practiceAttempt.aggregate({
      where: { sectionId, userId: user.userId },
      _sum: { scoreDelta: true },
    });

    return ok({
      isCorrect: evaluated.isCorrect,
      correctAnswer: question.correctAnswer,
      explanation: question.explanation,
      totalScore: totalScore._sum.scoreDelta ?? 0,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return err("Section not found", 404);
    }
    return err("Unable to submit answer", 500);
  }
}

