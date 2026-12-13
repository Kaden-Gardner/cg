import { auth } from "@/auth";

export type CrewSession = {
  employeeDbId: string;
  employeeId: string;
  role: string;
  name?: string | null;
  email?: string | null;
};

export async function requireCrew(): Promise<CrewSession | null> {
  const session = await auth();
  if (!session?.user?.employeeDbId) return null;
  return session.user;
}

export async function requireManager(): Promise<CrewSession | null> {
  const crew = await requireCrew();
  if (!crew || crew.role !== "MANAGER") return null;
  return crew;
}
