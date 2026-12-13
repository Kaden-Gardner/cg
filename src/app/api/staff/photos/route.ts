import { assertWriteOrigin, json } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { saveImage } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SLOTS = new Set([
  "heroPhoto",
  "homeGallery1",
  "homeGallery2",
  "homeGallery3",
  "homeGallery4",
  "truckPhoto",
  "aboutPhoto1",
  "aboutPhoto2",
  "aboutPhoto3",
]);

export async function POST(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const form = await req.formData();
  const key = String(form.get("key") ?? "");
  const file = form.get("file");
  if (!(file instanceof File)) return json({ error: "Choose a photo." }, 400);
  const url = await saveImage(Buffer.from(await file.arrayBuffer()), file.type);
  if (key.startsWith("menu:")) {
    const id = key.slice(5);
    await prisma.menuItem.update({ where: { id }, data: { photoUrl: url } });
  } else if (SLOTS.has(key)) {
    await prisma.photo.upsert({ where: { key }, update: { url }, create: { key, url } });
  } else {
    return json({ error: "That photo slot isn't on the site." }, 400);
  }
  return json({ url });
}

export async function DELETE(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (key.startsWith("menu:")) {
    await prisma.menuItem.update({ where: { id: key.slice(5) }, data: { photoUrl: null } });
  } else if (SLOTS.has(key)) {
    await prisma.photo.delete({ where: { key } }).catch(() => undefined);
  }
  return json({ ok: true });
}
