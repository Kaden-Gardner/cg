import { money } from "./format";

export type ReceiptTicket = {
  ticket: string;
  customerName: string;
  status: string;
  totalCents: number;
  createdAt: string;
  items: { name: string; quantity: number; lineCents: number; details: string[] }[];
};

function family(className: string): string {
  const probe = document.createElement("span");
  probe.className = className;
  probe.style.position = "absolute";
  probe.style.left = "-9999px";
  document.body.appendChild(probe);
  const value = getComputedStyle(probe).fontFamily || "Georgia, serif";
  probe.remove();
  return value;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function renderReceipt(ticket: ReceiptTicket): Promise<Blob> {
  await document.fonts.ready;
  const serif = family("font-serif-warm");
  const sans = family("font-sans");
  const hand = family("font-handwritten");
  const logo = await loadImage("/logo.png");
  const width = 390;
  const pad = 28;
  const inner = width - pad * 2;
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) throw new Error("Couldn't draw the receipt.");
  measure.font = `500 13px ${sans}`;
  let yEnd = 258;
  for (const item of ticket.items) {
    yEnd += 30;
    if (item.details.length) yEnd += wrap(measure, item.details.join(" · "), inner).length * 18;
  }
  const height = yEnd + 124;
  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't draw the receipt.");
  ctx.scale(scale, scale);
  ctx.fillStyle = "#faf7f0";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "rgba(15,37,68,0.06)";
  ctx.lineWidth = 1.5;
  for (let y = 16; y < height; y += 28) {
    ctx.beginPath();
    for (let x = 0; x <= width; x += 8) {
      const wave = y + Math.sin(x / 18) * 4;
      if (x === 0) ctx.moveTo(x, wave);
      else ctx.lineTo(x, wave);
    }
    ctx.stroke();
  }
  roundRect(ctx, 16, 16, width - 32, height - 32, 28);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "rgba(201,150,54,0.45)";
  ctx.stroke();

  const logoSize = 72;
  ctx.drawImage(logo, (width - logoSize) / 2, 36, logoSize, logoSize);
  ctx.fillStyle = "#e46f3a";
  ctx.font = `700 22px ${hand}`;
  ctx.textAlign = "center";
  ctx.fillText("Your pickup receipt", width / 2, 132);
  ctx.fillStyle = "#0f2544";
  ctx.font = `700 42px ${serif}`;
  ctx.fillText(ticket.ticket, width / 2, 178);
  ctx.fillStyle = "#1e4b8f";
  ctx.font = `700 16px ${sans}`;
  ctx.fillText(ticket.customerName || "Pickup", width / 2, 206);
  const when = new Date(ticket.createdAt);
  ctx.fillStyle = "#5a6b80";
  ctx.font = `500 13px ${sans}`;
  ctx.fillText(Number.isNaN(when.getTime()) ? ticket.createdAt : when.toLocaleString(), width / 2, 228);

  let y = 258;
  ctx.textAlign = "left";
  for (const item of ticket.items) {
    ctx.fillStyle = "#0f2544";
    ctx.font = `700 15px ${sans}`;
    const label = `${item.quantity}× ${item.name}`;
    ctx.fillText(label, pad, y);
    ctx.textAlign = "right";
    ctx.fillText(money(item.lineCents), width - pad, y);
    ctx.textAlign = "left";
    y += 20;
    if (item.details.length) {
      ctx.fillStyle = "#5a6b80";
      ctx.font = `500 13px ${sans}`;
      for (const line of wrap(ctx, item.details.join(" · "), inner)) {
        ctx.fillText(line, pad, y);
        y += 18;
      }
    }
    y += 10;
  }
  ctx.strokeStyle = "rgba(201,150,54,0.5)";
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();
  y += 32;
  ctx.fillStyle = "#0f2544";
  ctx.font = `700 18px ${serif}`;
  ctx.fillText("Pay at the truck", pad, y);
  ctx.textAlign = "right";
  ctx.fillText(money(ticket.totalCents), width - pad, y);
  ctx.textAlign = "center";
  y += 36;
  ctx.fillStyle = "#1e4b8f";
  ctx.font = `600 13px ${sans}`;
  ctx.fillText("Show this at the SS Retirement window.", width / 2, y);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Couldn't save the receipt.");
  return blob;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Couldn't load the logo."));
    image.src = src;
  });
}

export async function downloadReceipt(ticket: ReceiptTicket): Promise<"shared" | "saved"> {
  const blob = await renderReceipt(ticket);
  const file = new File([blob], `captains-g-ticket-${ticket.ticket}.png`, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: ticket.ticket });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "shared";
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return "saved";
}
