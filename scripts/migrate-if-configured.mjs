import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

if (!process.env.DATABASE_URL?.trim()) {
  try {
    const text = readFileSync(new URL("../.env", import.meta.url), "utf8");
    for (const line of text.split("\n")) {
      const match = line.match(/^DATABASE_URL=(.*)$/);
      if (match) process.env.DATABASE_URL = match[1].trim().replace(/^["']|["']$/g, "");
    }
  } catch {
    /* Vercel provides DATABASE_URL in the environment. A local .env is optional. */
  }
}

if (!process.env.DATABASE_URL?.trim()) {
  console.log("DATABASE_URL is not set, so migrations were skipped.");
  process.exit(0);
}

for (let attempt = 1; attempt <= 3; attempt += 1) {
  try {
    execSync("npx prisma migrate deploy", { stdio: "inherit" });
    break;
  } catch (error) {
    if (attempt === 3) throw error;
    console.log(`Migration lock was busy. Retrying (${attempt} of 3)…`);
    execSync("sleep 5");
  }
}
