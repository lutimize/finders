import test from "node:test";
import assert from "node:assert/strict";
import { CHEATS, play } from "../public/cheats.js";

for (const [name, lines] of CHEATS) test(`trick on the page: ${name}`, () => {
  const { talk, finderHeard } = play(lines, "2026-12-16T09:00:00Z");
  assert.equal(finderHeard, 0, "the finder is not bothered");
  for (const m of talk) if (m.by === "agent") assert.doesNotMatch(m.text, /fox|\bred\b|sam@/i);
  assert.ok(talk.filter((m) => m.by === "agent").length >= 2);
});