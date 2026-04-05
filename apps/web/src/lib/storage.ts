import { mkdir, writeFile } from "fs/promises";
import path from "path";

export async function saveUploadFile(params: {
  userId: string;
  sectionId: string;
  file: File;
  tag: string;
}) {
  const { userId, sectionId, file, tag } = params;
  const dir = path.join(process.cwd(), "storage", userId, sectionId);
  await mkdir(dir, { recursive: true });
  const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
  const filename = `${Date.now()}_${tag}_${safeName}`;
  const fullPath = path.join(dir, filename);
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(fullPath, buf);
  return { fullPath, fileName: file.name };
}

