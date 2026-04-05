import { err, ok } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/require-user";
import { ensureSectionOwnership } from "@/lib/sections";
import { Prisma } from "@prisma/client";

export async function GET(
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
      },
    });
    return ok({ section });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return err("Section not found", 404);
    }
    return err("Unable to fetch section", 500);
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
    const title = String(body?.title ?? "").trim();
    if (!title) return err("Section title is required");

    const updated = await prisma.examSection.update({
      where: { id: sectionId },
      data: { title },
      select: { id: true, title: true },
    });

    return ok({ section: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return err("Section not found", 404);
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return err("A section with this title already exists", 409);
    }
    return err("Unable to update section", 500);
  }
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ sectionId: string }> },
) {
  try {
    const user = await requireUser();
    const { sectionId } = await ctx.params;
    await ensureSectionOwnership(user.userId, sectionId);

    await prisma.examSection.delete({
      where: { id: sectionId },
    });

    return ok({ success: true });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return err("Section not found", 404);
    }
    return err("Unable to delete section", 500);
  }
}
