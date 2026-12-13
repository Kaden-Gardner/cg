import { liveOptions, toMenuItem } from "./menu-record";
import { prisma, dec } from "./prisma";

export async function getPublicSite() {
  const [items, photos, settings] = await Promise.all([
    prisma.menuItem.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.photo.findMany(),
    prisma.settings.findUnique({ where: { id: 1 } }),
  ]);
  const photoMap: Record<string, string> = {};
  for (const photo of photos) photoMap[photo.key] = photo.url;
  return {
    items: items.map((item) => {
      const menu = toMenuItem(item);
      return { ...menu, photoUrl: item.photoUrl, options: liveOptions(menu) };
    }),
    photos: photoMap,
    settings: {
      salesTaxPercent: dec(settings?.salesTaxPercent),
      doordashUrl: settings?.doordashUrl ?? "",
      uberEatsUrl: settings?.uberEatsUrl ?? "",
      grubhubUrl: settings?.grubhubUrl ?? "",
      otherDeliveryName: settings?.otherDeliveryName ?? "",
      otherDeliveryUrl: settings?.otherDeliveryUrl ?? "",
    },
  };
}

export type PublicSiteData = Awaited<ReturnType<typeof getPublicSite>>;
