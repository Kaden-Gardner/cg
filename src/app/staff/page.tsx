import { CrewApp } from "@/components/CrewApp";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  if (process.env.DATABASE_URL) {
    await ensureSeed().catch(() => undefined);
  }
  return <CrewApp />;
}
