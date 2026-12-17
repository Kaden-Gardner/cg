import assert from "node:assert/strict";
import test from "node:test";
import { dockLabel, mapsEmbedUrl, mapsOpenUrl, readDirections, safeMapsUrl } from "../src/lib/location.ts";

test("directions accept an address or a Google Maps link, and nothing else", () => {
  const address = readDirections("Town Square Harbor Park", "fallback");
  assert.deepEqual(address, { directionsAddress: "Town Square Harbor Park", directionsUrl: "" });

  const share = readDirections("https://maps.app.goo.gl/abc123", "Town Square Harbor Park");
  assert.equal("error" in share, false);
  if (!("error" in share)) {
    assert.equal(share.directionsUrl, "https://maps.app.goo.gl/abc123");
    assert.equal(share.directionsAddress, "Town Square Harbor Park");
  }

  const query = readDirections("https://www.google.com/maps?q=Harbor+Park", "fallback");
  assert.equal("error" in query, false);
  if (!("error" in query)) assert.equal(query.directionsAddress, "Harbor Park");

  assert.equal(safeMapsUrl("https://evil.example/maps"), null);
  assert.equal(safeMapsUrl("http://maps.google.com/?q=park"), null);
  assert.equal("error" in readDirections("https://example.com", "fallback"), true);
});

test("the map embed follows the address, and the button prefers a share link", () => {
  assert.equal(mapsEmbedUrl("Town Square Harbor Park"), "https://www.google.com/maps?q=Town%20Square%20Harbor%20Park&output=embed");
  assert.equal(mapsOpenUrl("Town Square Harbor Park", ""), "https://www.google.com/maps?q=Town%20Square%20Harbor%20Park");
  assert.equal(mapsOpenUrl("Town Square Harbor Park", "https://maps.app.goo.gl/abc123"), "https://maps.app.goo.gl/abc123");
  assert.equal(mapsOpenUrl("Town Square Harbor Park", "https://evil.example"), "https://www.google.com/maps?q=Town%20Square%20Harbor%20Park");
});

test("the harbor light is Docked and Serving or Out to Sea", () => {
  assert.equal(dockLabel(true), "Docked & Serving");
  assert.equal(dockLabel(false), "Out to Sea");
});
