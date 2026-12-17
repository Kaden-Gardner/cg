import assert from "node:assert/strict";
import test from "node:test";
import { allocateCustomerCode } from "../src/lib/customer-code.ts";
import { TRAILER_CODE } from "../src/lib/trailer.ts";
import { channelCounts, forecastTomorrow, holidayOn, parseOpenClose, rushTimeline, visitBuckets, type TicketFact } from "../src/lib/analytics.ts";

function ticket(partial: Partial<TicketFact>): TicketFact {
  return {
    businessDate: "2026-12-13",
    createdAt: "2026-12-13T18:00:00.000Z",
    channel: "TRUCK",
    guest: false,
    customerKey: null,
    customerCode: null,
    orderCount: 1,
    ...partial,
  };
}

test("the trailer code is never handed to a new customer", async () => {
  const codes = ["FFFFFFFF", "FFFFFFFF", "AB12CD34"];
  let index = 0;
  const code = await allocateCustomerCode(async () => false, () => codes[index++] ?? "AB12CD34");
  assert.equal(code, "AB12CD34");
  assert.notEqual(code, TRAILER_CODE);
});

test("completed tickets split into delivery, guests, registered customers, and the trailer", () => {
  const counts = channelCounts([
    ticket({ channel: "DOORDASH", orderCount: 4 }),
    ticket({ channel: "GRUBHUB", orderCount: 2 }),
    ticket({ channel: "UBER_EATS", orderCount: 1 }),
    ticket({ guest: true }),
    ticket({ customerKey: "c1", customerCode: "AAAA1111" }),
    ticket({ customerCode: "FFFFFFFF" }),
    ticket({}),
  ]);
  assert.equal(counts.doordash, 4);
  assert.equal(counts.grubhub, 2);
  assert.equal(counts.otherDelivery, 1);
  assert.equal(counts.delivery, 7);
  assert.equal(counts.guests, 1);
  assert.equal(counts.registered, 1);
  assert.equal(counts.trailer, 1);
  assert.equal(counts.untagged, 1);
});

test("registered customers land in once, twice, or the 3-visit goal", () => {
  const facts = [
    ticket({ customerKey: "a", createdAt: "2026-12-01T18:00:00.000Z", businessDate: "2026-12-01" }),
    ticket({ customerKey: "b", createdAt: "2026-12-02T18:00:00.000Z", businessDate: "2026-12-02" }),
    ticket({ customerKey: "b", createdAt: "2026-12-03T18:00:00.000Z", businessDate: "2026-12-03" }),
    ticket({ customerKey: "c", createdAt: "2026-12-04T18:00:00.000Z", businessDate: "2026-12-04" }),
    ticket({ customerKey: "c", createdAt: "2026-12-05T18:00:00.000Z", businessDate: "2026-12-05" }),
    ticket({ customerKey: "c", createdAt: "2026-12-06T18:00:00.000Z", businessDate: "2026-12-06" }),
    ticket({ customerCode: "FFFFFFFF", createdAt: "2026-12-07T18:00:00.000Z" }),
  ];
  const buckets = visitBuckets(facts);
  assert.equal(buckets.once, 1);
  assert.equal(buckets.twice, 1);
  assert.equal(buckets.regular, 1);
});

test("Pioneer Day, Christmas Eve, and a plain Sunday are named correctly", () => {
  assert.equal(holidayOn("2026-07-24").name, "Pioneer Day");
  assert.equal(holidayOn("2026-07-24").kind, "holiday");
  assert.equal(holidayOn("2026-12-24").kind, "eve");
  assert.equal(holidayOn("2026-12-13").kind, null);
});

test("tomorrow waits when there is no completed history, and otherwise uses that weekday", () => {
  const empty = forecastTomorrow("2026-12-20", []);
  assert.equal(empty.ready, false);
  assert.match(empty.note, /Waiting/);

  const sunday = forecastTomorrow("2026-12-20", [
    ticket({ businessDate: "2026-12-13", createdAt: "2026-12-13T18:00:00.000Z", customerKey: "a" }),
    ticket({ businessDate: "2026-12-06", createdAt: "2026-12-06T18:00:00.000Z", customerKey: "a" }),
  ]);
  assert.equal(sunday.ready, true);
  assert.equal(sunday.weekday, "Sunday");
  assert.equal(sunday.total, 1);
  assert.match(sunday.note, /2 prior Sundays/);
});

test("open hours fall back to 7 AM–2 PM, and the rush chart scales to the forecast", () => {
  assert.deepEqual(parseOpenClose("sometime"), { open: 420, close: 840 });
  assert.deepEqual(parseOpenClose("Today • 8:00 AM – 3:00 PM"), { open: 480, close: 900 });
  const timeline = rushTimeline({
    hoursText: "Today • 7:00 AM – 2:00 PM",
    predictedTotal: 10,
    weekday: "Sunday",
    nowMinutes: 11 * 60,
    facts: [
      ticket({ businessDate: "2026-12-13", createdAt: "2026-12-13T16:00:00.000Z" }),
      ticket({ businessDate: "2026-12-13", createdAt: "2026-12-13T16:30:00.000Z" }),
      ticket({ businessDate: "2026-12-13", createdAt: "2026-12-13T19:00:00.000Z" }),
    ],
  });
  assert.equal(timeline.ready, true);
  assert.equal(timeline.nowHour, 11);
  assert.ok(timeline.hours.some((hour) => hour.rush));
  const sum = timeline.hours.reduce((total, hour) => total + hour.count, 0);
  assert.ok(Math.abs(sum - 10) < 1.5);
});
