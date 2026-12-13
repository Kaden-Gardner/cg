import { json } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || "";
  if (!publicKey || !process.env.VAPID_PRIVATE_KEY) return json({ publicKey: null });
  return json({ publicKey });
}
