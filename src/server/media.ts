import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { mediaFiles } from "@/db/schema";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

function uploadDir() {
  return path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "uploads");
}

/** Detects the real image type from magic bytes (never trusts the client MIME type). */
function sniff(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length > 12 && buf[0] === 0x89 && buf.toString("ascii", 1, 4) === "PNG") return { mime: "image/png", ext: "png" };
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP")
    return { mime: "image/webp", ext: "webp" };
  if (buf.length > 6 && buf.toString("ascii", 0, 3) === "GIF") return { mime: "image/gif", ext: "gif" };
  return null;
}

export type UploadResult = { ok: true; id: number } | { ok: false; error: string };

export async function saveImage(file: File, userId: number): Promise<UploadResult> {
  if (file.size === 0) return { ok: false, error: "فایل انتخاب‌شده خالی است" };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "حجم تصویر نباید بیشتر از ۲ مگابایت باشد" };
  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniff(buf);
  if (!type) return { ok: false, error: "فقط تصاویر با قالب PNG، JPEG، WebP یا GIF مجاز است" };

  const storageName = `${randomBytes(16).toString("hex")}.${type.ext}`;
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(path.join(/*turbopackIgnore: true*/ uploadDir(), storageName), buf);
  const [row] = await db
    .insert(mediaFiles)
    .values({
      storageName,
      originalName: file.name.slice(0, 200),
      mimeType: type.mime,
      sizeBytes: buf.length,
      uploadedBy: userId,
    })
    .returning({ id: mediaFiles.id });
  return { ok: true, id: row.id };
}

export async function readImage(id: number) {
  const [m] = await db.select().from(mediaFiles).where(eq(mediaFiles.id, id));
  if (!m) return null;
  try {
    const data = await readFile(path.join(/*turbopackIgnore: true*/ uploadDir(), path.basename(m.storageName)));
    return { data, mime: m.mimeType };
  } catch {
    return null;
  }
}
