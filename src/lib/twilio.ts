export type TwilioConfig = {
  accountSid: string;
  authToken: string;
  serviceSid: string;
  active: boolean;
};

export function twilioConfig(): TwilioConfig {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim() ?? "";
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim() ?? "";
  const serviceSid = process.env.TWILIO_VERIFY_SERVICE_SID?.trim() ?? "";
  return {
    accountSid,
    authToken,
    serviceSid,
    active: Boolean(accountSid && authToken && serviceSid),
  };
}

export function twilioConfigured(): boolean {
  return twilioConfig().active;
}

async function verifyRequest(path: string, fields: Record<string, string>): Promise<{ ok: boolean; status: string }> {
  const config = twilioConfig();
  if (!config.active) return { ok: false, status: "unconfigured" };
  const auth = Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64");
  let response: Response;
  try {
    response = await fetch(`https://verify.twilio.com/v2/Services/${config.serviceSid}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams(fields),
    });
  } catch {
    return { ok: false, status: "network" };
  }
  const body = (await response.json().catch(() => null)) as { status?: string } | null;
  if (!response.ok) return { ok: false, status: body?.status || "error" };
  return { ok: true, status: body?.status || "pending" };
}

export async function sendVerifyCode(to: string): Promise<{ ok: boolean }> {
  const result = await verifyRequest("/Verifications", { To: to, Channel: "sms" });
  return { ok: result.ok };
}

export async function checkVerifyCode(to: string, code: string): Promise<{ ok: boolean }> {
  const result = await verifyRequest("/VerificationCheck", { To: to, Code: code });
  return { ok: result.ok && result.status === "approved" };
}
