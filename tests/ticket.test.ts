import assert from "node:assert/strict";
import test from "node:test";
import { formatTicket, formatTicketNumber, parseTicketQuery, stepTicketCounter } from "../src/lib/ticket.ts";
import { pointsEffect } from "../src/lib/loyalty.ts";

test("ticket numbers are 4-digit hex and wrap after FFFF", () => {
  assert.equal(formatTicketNumber(0), "0000");
  assert.equal(formatTicketNumber(10), "000A");
  assert.equal(formatTicketNumber(15), "000F");
  assert.equal(formatTicketNumber(16), "0010");
  assert.equal(formatTicketNumber(65535), "FFFF");
  assert.equal(formatTicket(10), "CG-000A");

  assert.deepEqual(stepTicketCounter(0), { issued: 0, next: 1 });
  assert.deepEqual(stepTicketCounter(9), { issued: 9, next: 10 });
  assert.deepEqual(stepTicketCounter(65535), { issued: 65535, next: 0 });
  assert.deepEqual(stepTicketCounter(65536), { issued: 0, next: 1 });
});

test("ticket search reads the hex on the ticket", () => {
  assert.equal(parseTicketQuery("000A"), 10);
  assert.equal(parseTicketQuery("cg-000a"), 10);
  assert.equal(parseTicketQuery("#FFFF"), 65535);
  assert.equal(parseTicketQuery("Ada"), null);
  assert.equal(parseTicketQuery("10"), null);
});

test("deleting an order undoes its points as if it never happened", () => {
  const nets = pointsEffect([
    { customerId: "a", kind: "AWARD", points: 10 },
    { customerId: "a", kind: "AWARD_REVERSAL", points: 10 },
    { customerId: "b", kind: "REDEEM", points: 170 },
  ]);
  assert.equal(nets.get("a"), 0);
  assert.equal(nets.get("b"), -170);
});
