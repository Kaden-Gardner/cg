import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("..", import.meta.url));
import { businessDate, TRUCK_TIME_ZONE } from "../src/lib/dates";
import { when } from "../src/lib/format";

function clockAs(hostZone: string, iso: string): string {
  return execFileSync(
    process.execPath,
    ["--import", "tsx", "--input-type=module", "-e", `import { when } from "./src/lib/format.ts"; process.stdout.write(when(${JSON.stringify(iso)}))`],
    { cwd: root, env: { ...process.env, TZ: hostZone }, encoding: "utf8" },
  );
}

const WINTER = "2026-12-17T06:36:18.000Z";
const SUMMER = "2026-07-17T05:36:18.000Z";

test("clocks use Davis County time and leave off the seconds", () => {
  assert.equal(TRUCK_TIME_ZONE, "America/Denver");
  assert.equal(when(WINTER), "Dec 16, 2026, 11:36 PM");
  assert.equal(when(SUMMER), "Jul 16, 2026, 11:36 PM");
  assert.equal(when(WINTER).includes(":18"), false);
  assert.equal(businessDate(TRUCK_TIME_ZONE, new Date(WINTER)), "2026-12-16");
  assert.equal(businessDate(TRUCK_TIME_ZONE, new Date(SUMMER)), "2026-07-16");
});

test("a UTC server and a browser in another zone print the same truck time", () => {
  const server = clockAs("UTC", WINTER);
  const browser = clockAs("Pacific/Auckland", WINTER);
  assert.equal(server, "Dec 16, 2026, 11:36 PM");
  assert.equal(browser, server);
});
