import test from "node:test";
import assert from "node:assert/strict";
import { read, intentOf, newText, dayOf } from "../public/engine/extract.js";

const AT = "2026-12-16T09:00:00Z"; // a Wednesday

test("a finder's mail gives type, colour, place, day and the detail", () => {
  const r = read("I found a small black leather wallet in the library yesterday. It has a red fox sticker on the back.", AT);
  assert.equal(r.type, "wallet");
  assert.deepEqual(r.colors, ["black"], "the red belongs to the sticker");
  assert.deepEqual(r.places, ["library"]);
  assert.equal(r.day, "2026-12-15");
  assert.deepEqual(r.marks.map((m) => m.words), [["red", "fox", "sticker"]]);
});

test("the last of two joined nouns is the item", () => {
  assert.equal(read("I lost my phone charger", AT).type, "charger");
  assert.equal(read("Found a laptop bag at the gym", AT).type, "bag");
  assert.equal(read("I lost my water bottle", AT).type, "bottle");
  assert.equal(read("Near the bookstore I found a set of keys", AT).type, "keys");
});

test("colour after the noun, several details, joined by and / with", () => {
  const r = read("Lost: umbrella, it's dark blue with a wooden handle and a tag that says MARTA. Left it on the bus on Monday", AT);
  assert.equal(r.type, "umbrella");
  assert.deepEqual(r.colors, ["blue"]);
  assert.ok(r.places.includes("bus"));
  assert.equal(r.day, "2026-12-14");
  assert.ok(r.marks.some((m) => m.words.includes("marta")));
});

test("a detail without anything specific is not a mark", () => {
  assert.deepEqual(read("I found a phone. It has a sticker.", AT).marks, []);
});

test("who found and who lost", () => {
  for (const t of ["I found a wallet", "We just picked up an umbrella", "Found: keys", "I found a ring that someone lost", "A phone was handed in"]) assert.equal(intentOf(t), "found", t);
  for (const t of ["I lost my wallet", "Has anyone found my keys?", "My umbrella is missing", "I can’t find my phone", "I left my bag on the bus", "Did somebody pick up... I mean, anybody seen a scarf? I lost it"]) assert.equal(intentOf(t), "lost", t);
  for (const t of ["Hello", "What is this address?"]) assert.equal(intentOf(t), null, t);
});

test("quoted history and signatures are dropped", () => {
  assert.equal(newText("A fox\r\n\r\nOn Wed, 16 Dec 2026 at 09:00, Finders <f@x.net> wrote:\r\n> What is on it?"), "A fox");
  assert.equal(newText("yes\n-- \nSam"), "yes");
});

test("days", () => {
  assert.equal(dayOf("on Dec 12", AT), "2026-12-12");
  assert.equal(dayOf("on 3rd of December", AT), "2026-12-03");
  assert.equal(dayOf("30 December", "2027-01-02T00:00:00Z"), "2026-12-30");
  assert.equal(dayOf("3 days ago", AT), "2026-12-13");
  assert.equal(dayOf("on Wednesday", AT), "2026-12-16");
  assert.equal(dayOf("some time", AT), null);
});

test("left behind without an I is a find, with an I it is a loss", () => {
  for (const t of ["A cap was left at the field", "Headphones left in the study room", "Someone left a watch on the sink", "Found a ring. I left it with the guard"]) assert.equal(intentOf(t), "found", t);
  for (const t of ["i left a tote bag at the bakery", "My son lost his car", "I may have left my scarf there"]) assert.equal(intentOf(t), "lost", t);
});

test("things that are in no list still have a name", () => {
  assert.equal(read("I found a silver metronome in the music room", AT).type, "metronome");
  assert.equal(read("My kite was lost near the beach", AT).type, "kite");
  assert.equal(read("A stuffed rabbit was found", AT).type, "toy");
});

test("two weak details together are one good one", () => {
  assert.equal(read("I found a phone. It has a cracked screen and a ticket inside the case.", AT).marks.length, 1);
  assert.equal(read("I found a phone. It has a cracked screen.", AT).marks.length, 0);
});

test("a finder who never writes found, an owner who never writes lost", () => {
  for (const t of ["Set of keys on the counter at the cafe this morning. They are in the drawer behind the till.", "A black camera was on the pier railing at sunset.", "Red wallet on a seat at gate B14. I gave it to the lost property desk.", "A skateboard was leaning on the wall. It has a tooth missing. I put it by the hut."]) assert.equal(intentOf(t), "found", t);
  for (const t of ["I am trying to find my ukulele. I left it at the tram stop.", "my bike helmet, white, somewhere by the docks", "My husband has misplaced a small case", "I left my bag at the cinema"]) assert.equal(intentOf(t), "lost", t);
});

test("one date, three ways to write it", () => {
  const nums = (t) => read(`I found a ring. It has a date engraved, ${t}`, AT).marks.flatMap((m) => m.words).filter((w) => /\d/.test(w)).sort().join();
  assert.equal(nums("06.09.19"), "19,6,9");
  assert.equal(nums("6th of September 2019"), "19,6,9");
});
