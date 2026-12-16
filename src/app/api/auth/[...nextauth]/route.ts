import { NextRequest } from "next/server";
import { handlers } from "@/auth";
import { rewriteAuthSetCookies } from "@/lib/crew-visit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function withoutPersistentSession(response: Response): Response {
  const setCookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  if (setCookies.length === 0) return response;
  const headers = new Headers(response.headers);
  headers.delete("set-cookie");
  for (const cookie of rewriteAuthSetCookies(setCookies)) headers.append("set-cookie", cookie);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function handle(request: NextRequest, method: "GET" | "POST") {
  const response = await handlers[method](request);
  return withoutPersistentSession(response);
}

export function GET(request: NextRequest) {
  return handle(request, "GET");
}

export function POST(request: NextRequest) {
  return handle(request, "POST");
}
