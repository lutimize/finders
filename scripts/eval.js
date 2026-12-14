// How well does it read mails it was not written for? Usage: node scripts/eval.js [odd|even] [--show]
// Each case in test/mailset.json was written by a model that had not seen this code. Odd ids were used to fix the rules,
// even ids only to measure.
import { readFileSync } from "node:fs";
import { handle, empty } from "../public/engine/agent.js";

const half = ["odd", "even"].find((h) => process.argv.includes(h)), show = process.argv.includes("--show");
const cases = JSON.parse(readFileSync(new URL("../test/mailset.json", import.meta.url), "utf8")).filter((c) => !half || c.id % 2 === (half === "odd" ? 1 : 0));
const at = "2026-12-16T09:00:00Z";
let n = 0;
const send = (state, from, subject, text, thread = from) => handle(state, { id: `${++n}`, from, subject, text, thread, at }).state;
const step = (state) => Object.values(state.checks)[0]?.step;
const total = { found_read: 0, lost_read: 0, connected_to_the_question: 0, owner_accepted: 0, strangers: 0, strangers_accepted: 0 };

for (const c of cases) {
  const f = send(empty(), "finder@x.org", c.found_subject, c.found), F = Object.values(f.cases)[0];
  const both = send(f, "owner@y.org", c.lost_subject, c.lost), L = Object.values(both.cases).find((x) => x.from === "owner@y.org");
  const notes = [];
  if (F?.kind === "found" && F.type && F.marks.length) total.found_read++; else notes.push(`found: ${JSON.stringify(F && { kind: F.kind, type: F.type, marks: F.marks.length })}`);
  if (L?.kind === "lost" && L.type) total.lost_read++; else notes.push(`lost: ${JSON.stringify(L && { kind: L.kind, type: L.type })}`);
  if (step(both)) total.connected_to_the_question++; else notes.push(`no match: ${JSON.stringify([F, L].map((x) => x && [x.type, x.colors, x.brand, x.places, x.day]))}`);
  const owner = step(both) === "consent" ? both : send(both, "owner@y.org", "", c.owner_answer);
  if (step(owner) === "consent") total.owner_accepted++; else if (step(both)) notes.push(`owner refused: "${c.owner_answer}" vs ${JSON.stringify(F.marks.map((m) => m.words))}`);
  if (step(both) === "proof") for (const wrong of c.wrong_answers) {
    total.strangers++;
    if (step(send(both, "owner@y.org", "", wrong)) === "consent") { total.strangers_accepted++; notes.push(`STRANGER ACCEPTED: "${wrong}" vs ${JSON.stringify(F.marks.map((m) => m.words))}`); }
  }
  if (show && notes.length) console.log(`#${c.id} ${c.item}\n  F: ${c.found}\n  L: ${c.lost}\n  ${notes.join("\n  ")}`);
}
console.log(half || "all", cases.length, "cases", JSON.stringify(total));