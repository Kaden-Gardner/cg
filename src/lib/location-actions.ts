"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireCrew } from "./guard";
import { directionsField, ORIGINAL_LOCATION, readDirections, type TruckLocation } from "./location";
import { prisma } from "./prisma";

const formSchema = z.object({
  currentPlace: z.string().trim().min(1, "Add the current location.").max(80, "Keep the current location under 80 characters."),
  nextPlace: z.string().trim().max(80, "Keep the next stop under 80 characters."),
  hours: z.string().trim().min(1, "Add the operating hours.").max(80, "Keep the hours under 80 characters."),
  directions: z.string().trim().min(1, "Add an address or a Google Maps link.").max(300, "Keep the directions under 300 characters."),
});

function view(row: {
  currentPlace: string;
  nextPlace: string;
  hours: string;
  directionsAddress: string;
  directionsUrl: string;
  open: boolean;
  updatedBy: string;
  updatedAt: Date;
}): TruckLocation {
  return {
    currentPlace: row.currentPlace,
    nextPlace: row.nextPlace,
    hours: row.hours,
    directionsAddress: row.directionsAddress,
    directionsUrl: row.directionsUrl,
    open: row.open,
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getTruckLocation(): Promise<TruckLocation> {
  const row = await prisma.siteLocation.findUnique({ where: { id: 1 } });
  if (!row) return ORIGINAL_LOCATION;
  return view(row);
}

async function editorName(employeeDbId: string, employeeId: string): Promise<string> {
  const employee = await prisma.employee.findUnique({ where: { id: employeeDbId }, select: { name: true } });
  return employee?.name || employeeId;
}

export async function saveTruckLocation(input: unknown): Promise<{ ok: true; location: TruckLocation } | { ok: false; error: string }> {
  const crew = await requireCrew();
  if (!crew) return { ok: false, error: "Sign in to the crew deck." };
  const parsed = formSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the location fields." };
  const current = await prisma.siteLocation.findUnique({ where: { id: 1 } });
  const directions = readDirections(parsed.data.directions, current?.directionsAddress || parsed.data.currentPlace);
  if ("error" in directions) return { ok: false, error: directions.error };
  const updatedBy = await editorName(crew.employeeDbId, crew.employeeId);
  const row = await prisma.siteLocation.upsert({
    where: { id: 1 },
    update: {
      currentPlace: parsed.data.currentPlace,
      nextPlace: parsed.data.nextPlace,
      hours: parsed.data.hours,
      directionsAddress: directions.directionsAddress,
      directionsUrl: directions.directionsUrl,
      updatedBy,
    },
    create: {
      id: 1,
      currentPlace: parsed.data.currentPlace,
      nextPlace: parsed.data.nextPlace,
      hours: parsed.data.hours,
      directionsAddress: directions.directionsAddress,
      directionsUrl: directions.directionsUrl,
      open: true,
      updatedBy,
    },
  });
  revalidatePath("/");
  return { ok: true, location: view(row) };
}

export async function setTruckOpen(open: boolean): Promise<{ ok: true; location: TruckLocation } | { ok: false; error: string }> {
  const crew = await requireCrew();
  if (!crew) return { ok: false, error: "Sign in to the crew deck." };
  if (typeof open !== "boolean") return { ok: false, error: "Choose open or closed." };
  const updatedBy = await editorName(crew.employeeDbId, crew.employeeId);
  const row = await prisma.siteLocation.upsert({
    where: { id: 1 },
    update: { open, updatedBy },
    create: {
      id: 1,
      currentPlace: ORIGINAL_LOCATION.currentPlace,
      nextPlace: ORIGINAL_LOCATION.nextPlace,
      hours: ORIGINAL_LOCATION.hours,
      directionsAddress: ORIGINAL_LOCATION.directionsAddress,
      directionsUrl: ORIGINAL_LOCATION.directionsUrl,
      open,
      updatedBy,
    },
  });
  revalidatePath("/");
  return { ok: true, location: view(row) };
}
