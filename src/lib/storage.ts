import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function saveImage(bytes: Buffer, contentType: string): Promise<string> {
  const ext = TYPES[contentType];
  if (!ext) throw new Error("Use a JPEG, PNG, or WebP photo.");
  if (bytes.length > 5_000_000) throw new Error("That photo is larger than 5 MB.");
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`photos/${Date.now()}-${randomBytes(4).toString("hex")}.${ext}`, bytes, {
      access: "public",
      contentType,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    return blob.url;
  }
  const name = `${Date.now()}-${randomBytes(6).toString("hex")}.${ext}`;
  const dir = path.join(process.cwd(), "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), bytes);
  return `/api/media/${name}`;
}

export async function readLocalImage(name: string) {
  if (!/^[0-9]+-[a-f0-9]+\.(jpg|png|webp)$/.test(name)) return null;
  const file = path.join(process.cwd(), "uploads", name);
  const bytes = await readFile(file);
  const type = name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg";
  return { bytes, type };
}
