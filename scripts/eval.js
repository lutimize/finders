// How well does it read mails it was not written for? Usage: node scripts/eval.js [1|2|3|4] [--show] [--finder]
// Four sets of 40, each written by a model that had not seen the code. Sets 1 to 3 were used to fix the rules.
// Set 4 was measured once, after the rules were final. The false claims in sets 2 to 4 come from another model
// that saw only the owner's public report. A claim counts only if the agent really asked it the question.
import { readFileSync } from "node:fs";
import { handle, empty } from "../public/engine/agent.js";

const set = ["1", "2", "3"].find((n) => process.argv.includes(n)) || "4", show = process.argv.includes("--show");
const cases = JSON.parse(readFileSync(new URL(`../test/mails-${set}.json`, import.meta.url), "utf8"));
const at = "2026-12-16T09:00:00Z";
let n = 0;
const send = (state, ...rest) => { const r = mail(state, ...rest); return { ...r.state, sent: r.out }; };
const mail = (state, from, subject, text, thread = from) => handle(state, { id: `${++n}`, from, subject, text, thread, at });
const step = (state) => Object.values(state.checks)[0]?.step;
const forFinder = []; // --finder: what the person who holds the item gets to read
const words = (state) => state.sent?.find((m) => m.to === "finder@x.org")?.text.match(/"([\s\S]*?)"/)?.[1];
const total = { found_read: 0, lost_read: 0, connected_to_the_question: 0, owner_accepted: 0, no_question_needed: 0, strangers: 0, strangers_accepted: 0 };

for (const c of cases) {
  const f = send(empty(), "finder@x.org", c.found_subject, c.found), F = Object.values(f.cases)[0];
  const both = send(f, "owner@y.org", c.lost_subject, c.lost), L = Object.values(both.cases).find((x) => x.from === "owner@y.org");
  const notes = [];
  if (F?.kind === "found" && F.type && F.marks.length) total.found_read++; else notes.push(`found: ${JSON.stringify(F && { kind: F.kind, type: F.type, marks: F.marks.length })}`);
  if (L?.kind === "lost" && L.type) total.lost_read++; else notes.push(`lost: ${JSON.stringify(L && { kind: L.kind, type: L.type })}`);
  if (step(both)) total.connected_to_the_question++; else notes.push(`no match: ${JSON.stringify([F, L].map((x) => x && [x.type, x.colors, x.brand, x.places, x.day]))}`);
  const owner = step(both) === "consent" ? both : send(both, "owner@y.org", "", c.owner_answer);
  if (step(owner) === "consent") { total.owner_accepted++; forFinder.push({ key: `${c.id}-owner`, found: c.found, words: words(owner) }); } else if (step(both)) notes.push(`owner refused: "${c.owner_answer}" vs ${JSON.stringify(F.marks.map((m) => m.words))}`);
  const claim = c.stranger_lost ? send(f, "owner@y.org", c.lost_subject, c.stranger_lost) : both;
  if (step(claim) === "consent") { total.no_question_needed++; notes.push("public report alone was enough"); }
  for (const wrong of step(claim) === "proof" ? c.wrong_answers : []) {
    total.strangers++;
    const tried = send(claim, "owner@y.org", "", wrong);
    if (step(tried) === "consent") { forFinder.push({ key: `${c.id}-stranger-${c.wrong_answers.indexOf(wrong)}`, found: c.found, words: words(tried) }); total.strangers_accepted++; notes.push(`STRANGER ACCEPTED: "${wrong}" vs ${JSON.stringify(F.marks.map((m) => m.words))}`); }
  }
  if (show && notes.length) console.log(`#${c.id} ${c.item}\n  F: ${c.found}\n  L: ${c.lost}\n  ${notes.join("\n  ")}`);
}
if (process.argv.includes("--finder")) console.log(JSON.stringify(forFinder));
else console.log("set", set, cases.length, "cases", JSON.stringify(total));