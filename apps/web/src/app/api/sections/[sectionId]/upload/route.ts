import { DocumentType } from "@prisma/client";
import { err, ok } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/require-user";
import { ensureSectionOwnership } from "@/lib/sections";
import { ingestDocuments } from "@/lib/ml";
import { saveUploadFile } from "@/lib/storage";

function toNumber(value: FormDataEntryValue | null) {
  const num = Number(String(value ?? ""));
  return Number.isFinite(num) ? num : NaN;
}

function parseDate(dateStr: string) {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export const runtime = "nodejs";

function isAllowedDocument(file: File) {
  const name = file.name.toLowerCase();
  const type = file.type;
  const byExt = name.endsWith(".pdf") || name.endsWith(".doc") || name.endsWith(".docx");
  const byMime =
    type === "application/pdf" ||
    type === "application/msword" ||
    type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return byExt || byMime;
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ sectionId: string }> },
) {
  try {
    const user = await requireUser();
    const { sectionId } = await ctx.params;
    await ensureSectionOwnership(user.userId, sectionId);

    const form = await req.formData();
    const examDateRaw = String(form.get("examDate") ?? "");
    const subjectName = String(form.get("subjectName") ?? "").trim();
    const dailyHours = toNumber(form.get("dailyHours"));
    const examDate = parseDate(examDateRaw);

    const syllabus = form.get("syllabus");
    const pqs = form.getAll("previousQuestions");
    const teacher = form.getAll("teacherMaterial");

    if (!examDate || !subjectName || Number.isNaN(dailyHours) || dailyHours <= 0) {
      return err("Exam date, subject name and daily hours are required");
    }

    if (!(syllabus instanceof File)) {
      return err("Syllabus file is required");
    }

    const pqsFiles = pqs.filter((item): item is File => item instanceof File);
    const teacherFiles = teacher.filter((item): item is File => item instanceof File);
    if (pqsFiles.length === 0 || teacherFiles.length === 0) {
      return err("At least one PYQ file and one teacher material file are required");
    }

    for (const f of [syllabus, ...pqsFiles, ...teacherFiles]) {
      if (!isAllowedDocument(f)) {
        return err("Only PDF, DOC, or DOCX files are allowed");
      }
    }

    const savedSyllabus = await saveUploadFile({
      userId: user.userId,
      sectionId,
      file: syllabus,
      tag: "syllabus",
    });
    const savedPqs = await Promise.all(
      pqsFiles.map((file) =>
        saveUploadFile({ userId: user.userId, sectionId, file, tag: "pqs" }),
      ),
    );
    const savedTeacher = await Promise.all(
      teacherFiles.map((file) =>
        saveUploadFile({ userId: user.userId, sectionId, file, tag: "teacher" }),
      ),
    );

    const mlForm = new FormData();
    mlForm.set("subject_name", subjectName);
    mlForm.set("syllabus", syllabus);
    pqsFiles.forEach((file) => mlForm.append("previous_questions", file));
    teacherFiles.forEach((file) => mlForm.append("teacher_material", file));
    const analysis = await ingestDocuments(mlForm);

    await prisma.$transaction(async (tx) => {
      await tx.examSection.update({
        where: { id: sectionId },
        data: {
          examDate,
          subjectName,
          dailyHours,
        },
      });

      await tx.document.deleteMany({ where: { sectionId } });
      await tx.document.createMany({
        data: [
          {
            sectionId,
            type: DocumentType.SYLLABUS,
            fileName: savedSyllabus.fileName,
            storagePath: savedSyllabus.fullPath,
          },
          ...savedPqs.map((file) => ({
            sectionId,
            type: DocumentType.PREVIOUS_QUESTIONS,
            fileName: file.fileName,
            storagePath: file.fullPath,
          })),
          ...savedTeacher.map((file) => ({
            sectionId,
            type: DocumentType.TEACHER_MATERIAL,
            fileName: file.fileName,
            storagePath: file.fullPath,
          })),
        ],
      });

      await tx.topicPriority.deleteMany({ where: { sectionId } });
      if (analysis.topic_rankings.length > 0) {
        await tx.topicPriority.createMany({
          data: analysis.topic_rankings.map((item) => ({
            sectionId,
            topic: item.topic,
            frequency: item.frequency,
            score: item.score,
          })),
        });
      }
    });

    return ok({
      success: true,
      rankings: analysis.topic_rankings,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return err("Unauthorized", 401);
    }
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return err("Section not found", 404);
    }
    return err(
      error instanceof Error ? error.message : "Unable to upload and analyze documents",
      500,
    );
  }
}
