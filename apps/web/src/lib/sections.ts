import { prisma } from "@/lib/prisma";

export async function ensureSectionOwnership(userId: string, sectionId: string) {
  const section = await prisma.examSection.findFirst({
    where: { id: sectionId, userId },
  });
  if (!section) {
    throw new Error("NOT_FOUND");
  }
  return section;
}

