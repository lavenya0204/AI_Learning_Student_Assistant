import { prisma } from "@/lib/prisma";
import { err, ok } from "@/lib/http";
import { requireUser } from "@/lib/require-user";

export async function GET() {
  try {
    const user = await requireUser();
    const sections = await prisma.examSection.findMany({
      where: { userId: user.userId },
      orderBy: { createdAt: "asc" },
      select: { id: true, title: true, examDate: true, subjectName: true, dailyHours: true },
    });
    return ok({ sections });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    return err("Unable to fetch sections", 500);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => null);
    const title = String(body?.title ?? "").trim();
    if (!title) return err("Section title is required");

    const section = await prisma.examSection.create({
      data: {
        userId: user.userId,
        title,
      },
      select: { id: true, title: true },
    });
    return ok({ section }, 201);
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    return err("Unable to create section", 500);
  }
}

