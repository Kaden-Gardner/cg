import webpush from "web-push";
import nodemailer from "nodemailer";
import { prisma } from "./prisma";
import { money } from "./format";
import { channelLabel } from "./channels";
import type { LineSnapshot } from "./types";

function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST);
}

export async function sendEmail(to: string, subject: string, text: string) {
  const from = process.env.EMAIL_FROM || process.env.SMTP_FROM;
  if (!from) return false;
  if (process.env.RESEND_API_KEY) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to, subject, text }),
    });
    return response.ok;
  }
  if (process.env.SMTP_HOST) {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_PORT === "465",
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    });
    await transport.sendMail({ from, to, subject, text });
    return true;
  }
  return false;
}

function pushReady() {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT);
}

export async function notifyNewOrder(order: {
  ticketNumber: number;
  customerName: string;
  totalCents: number;
  channel: string;
  items: unknown;
}) {
  const lines = Array.isArray(order.items) ? (order.items as LineSnapshot[]) : [];
  const summary = lines.map((line) => `${line.quantity}× ${line.name}`).join(", ");
  const ticket = `CG-${order.ticketNumber}`;
  const text = [
    `${ticket} for ${order.customerName}`,
    channelLabel(order.channel),
    summary,
    `Total ${money(order.totalCents)}`,
    process.env.AUTH_URL ? `${process.env.AUTH_URL}/staff` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const crew = await prisma.employee.findMany({
    where: { active: true, OR: [{ notifyEmail: true }, { notifyPush: true }] },
    include: { pushes: true },
  });
  if (emailConfigured()) {
    for (const person of crew.filter((person) => person.notifyEmail)) {
      await sendEmail(person.email, `New Captain G's order ${ticket}`, text).catch(() => undefined);
    }
  }
  if (pushReady()) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT!, process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
    const payload = JSON.stringify({
      title: `New order ${ticket}`,
      body: `${order.customerName} · ${money(order.totalCents)}`,
      url: "/staff",
    });
    for (const person of crew.filter((person) => person.notifyPush)) {
      for (const sub of person.pushes) {
        await webpush
          .sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload)
          .catch(async (error: { statusCode?: number }) => {
            if (error.statusCode === 404 || error.statusCode === 410) {
              await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => undefined);
            }
          });
      }
    }
  }
}
