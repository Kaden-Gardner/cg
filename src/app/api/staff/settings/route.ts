import { TRUCK_TIME_ZONE } from "@/lib/dates";
import { assertWriteOrigin, json, readJson } from "@/lib/http";
import { requireCrew, requireManager } from "@/lib/guard";
import { prisma, dec } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const crew = await requireCrew();
  if (!crew) return json({ error: "Crew sign-in required." }, 401);
  const [settings, fees] = await Promise.all([
    prisma.settings.findUnique({ where: { id: 1 } }),
    prisma.channelFee.findMany(),
  ]);
  return json({
    settings: {
      salesTaxPercent: dec(settings?.salesTaxPercent),
      salesTaxEnabled: Boolean(settings?.salesTaxEnabled),
      stockDeductOn: settings?.stockDeductOn ?? "COMPLETED",
      ratioBasis: settings?.ratioBasis ?? "NET",
      timeZone: settings?.timeZone ?? TRUCK_TIME_ZONE,
      doordashUrl: settings?.doordashUrl ?? "",
      uberEatsUrl: settings?.uberEatsUrl ?? "",
      grubhubUrl: settings?.grubhubUrl ?? "",
      otherDeliveryName: settings?.otherDeliveryName ?? "",
      otherDeliveryUrl: settings?.otherDeliveryUrl ?? "",
      pointsPromoEnabled: Boolean(settings?.pointsPromoEnabled),
      pointsPromo: settings?.pointsPromo ?? 50,
    },
    fees: fees.map((fee) => ({
      channel: fee.channel,
      label: fee.label,
      commissionPercent: dec(fee.commissionPercent),
      flatFeeCents: fee.flatFeeCents,
      processingPercent: dec(fee.processingPercent),
      processingFlatCents: fee.processingFlatCents,
    })),
    manager: crew.role === "MANAGER",
  });
}

export async function PUT(req: Request) {
  const blocked = assertWriteOrigin(req);
  if (blocked) return blocked;
  const manager = await requireManager();
  if (!manager) return json({ error: "A manager changes settings." }, 403);
  const body = await readJson(req, 12000);
  if (!body.ok) return body.response;
  const input = body.value as {
    settings?: Record<string, unknown>;
    fees?: {
      channel: "TRUCK" | "DOORDASH" | "UBER_EATS" | "GRUBHUB" | "OTHER";
      commissionPercent?: number;
      flatFeeCents?: number;
      processingPercent?: number;
      processingFlatCents?: number;
    }[];
  };
  if (input.settings) {
    const settings = input.settings;
    await prisma.settings.update({
      where: { id: 1 },
      data: {
        salesTaxPercent: Number(settings.salesTaxPercent ?? 0),
        salesTaxEnabled: settings.salesTaxEnabled === true || settings.salesTaxEnabled === "true",
        stockDeductOn: settings.stockDeductOn === "PREPARING" ? "PREPARING" : "COMPLETED",
        ratioBasis: settings.ratioBasis === "GROSS" ? "GROSS" : "NET",
        timeZone: TRUCK_TIME_ZONE,
        doordashUrl: String(settings.doordashUrl ?? "").slice(0, 300),
        uberEatsUrl: String(settings.uberEatsUrl ?? "").slice(0, 300),
        grubhubUrl: String(settings.grubhubUrl ?? "").slice(0, 300),
        otherDeliveryName: String(settings.otherDeliveryName ?? "").slice(0, 40),
        otherDeliveryUrl: String(settings.otherDeliveryUrl ?? "").slice(0, 300),
        pointsPromoEnabled: settings.pointsPromoEnabled === true || settings.pointsPromoEnabled === "true",
        pointsPromo: Math.min(500, Math.max(1, Math.round(Number(settings.pointsPromo ?? 50)) || 50)),
      },
    });
  }
  if (Array.isArray(input.fees)) {
    for (const fee of input.fees) {
      await prisma.channelFee.update({
        where: { channel: fee.channel },
        data: {
          commissionPercent: Number(fee.commissionPercent ?? 0),
          flatFeeCents: Math.round(Number(fee.flatFeeCents ?? 0)),
          processingPercent: Number(fee.processingPercent ?? 0),
          processingFlatCents: Math.round(Number(fee.processingFlatCents ?? 0)),
        },
      });
    }
  }
  return json({ ok: true });
}
