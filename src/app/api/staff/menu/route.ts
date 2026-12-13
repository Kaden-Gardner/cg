import { json } from "@/lib/http";
import { requireCrew } from "@/lib/guard";
import { liveOptions, toMenuItem } from "@/lib/menu-record";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const items = await prisma.menuItem.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  return json({
    items: items.map((item) => {
      const menu = toMenuItem(item);
      return { ...menu, photoUrl: item.photoUrl, options: liveOptions(menu) };
    }),
  });
}
