// How well does it read mails it was not written for? Usage: node scripts/eval.js [build|measure] [--show]
// build:   40 cases used while fixing the rules. measure: 40 new cases, written later by a model that had not seen the code.
// The false claims in "measure" come from another model that saw only the owner's public report, not the answer.
import { readFileSync } from "node:fs";
import { handle, empty } from "../public/engine/agent.js";

const set = process.argv.includes("build") ? "build" : "measure", show = process.argv.includes("--show");
const cases = JSON.parse(readFileSync(new URL(`../test/mails-used-to-${set}.json`, import.meta.url), "utf8"));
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
  const claim = c.stranger_lost ? send(f, "owner@y.org", c.lost_subject, c.stranger_lost) : both;
  for (const wrong of step(claim) === "consent" ? [] : c.wrong_answers) {
    total.strangers++;
    if (step(send(claim, "owner@y.org", "", wrong)) === "consent") { total.strangers_accepted++; notes.push(`STRANGER ACCEPTED: "${wrong}" vs ${JSON.stringify(F.marks.map((m) => m.words))}`); }
  }
  if (show && notes.length) console.log(`#${c.id} ${c.item}\n  F: ${c.found}\n  L: ${c.lost}\n  ${notes.join("\n  ")}`);
}
console.log(set, cases.length, "cases", JSON.stringify(total));