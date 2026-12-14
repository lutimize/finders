// The agent. One pure function: (state, mail) -> (state, mails to send). The browser demo and the real inbox run this same file.
// Every sentence it can send is written here. Nothing from one person's mail is copied into another person's mail,
// with three exceptions: the addresses after both said YES, a drop-off place, and the owner's description,
// which the finder sees at the end. The rules decide who gets that far. The person who holds the item decides if it is true.
import { read, intentOf, newText, ITEM_TYPES } from "./extract.js";
import { score, proves } from "./match.js";

export const empty = () => ({ next: 1, cases: {}, checks: {}, seen: [] });
const MAX_OPEN = 5; // open reports per address
const TRIES = 2; // answers per claim
const WARY = 3; // after this many failed claims, only a report that names the detail unasked goes on
const NAME = { phone: "phone", wallet: "wallet", keys: "keys", earbuds: "earphones", glasses: "glasses", card: "card", usb: "USB stick", toy: "soft toy", jewelry: "piece of jewellery" };
const name = (type) => NAME[type] || type || "item";
const YES = /^\W*(yes|yep|yeah|sure|ok|okay|y|of course|please do|go ahead)\b/i, NO = /^\W*(no|nope|don'?t|do not|rather not)\b/i;
const DROP = /^\W*(?:i(?:'ll| will)? )?drop(?:ped)?(?:[ -]?off)?\b[\s:,-]*(?:it )?([\s\S]*)/i;
const CLOSE = /\b(close (this|it|my|the)|never ?mind|cancel|got it back|found it already|already found it|have it back|delete my)\b/i;

const DAY = 86400000, WAIT = { proof: 2 * DAY, consent: 7 * DAY }, KEEP = 60 * DAY; // an unanswered question must not block the item

const isOpen = (c) => c.status === "open";
const active = (state, c) => Object.values(state.checks).find((k) => (k.found === c.id || k.lost === c.id) && k.step !== "failed");

export function handle(before, mail) {
  const state = structuredClone(before), out = [];
  if (state.seen.includes(mail.id)) return { state, out };
  state.seen = [...state.seen.slice(-999), mail.id];
  const from = mail.from.toLowerCase();
  const text = newText(mail.text);
  const say = (c, body, kind = "reply") => out.push({ to: c.from, thread: c.thread, answers: c.last, case: c.id, kind, text: body.join("\n\n") });
  tidy(state, mail, say);

  let c = Object.values(state.cases).find((x) => x.thread === mail.thread && x.from === from);
  const both = `${mail.subject || ""}. ${text}`;
  if (!c) {
    const kind = intentOf(text) || intentOf(mail.subject || "");
    const reply = (body) => out.push({ to: from, thread: mail.thread, answers: mail.id, case: null, kind: "help", text: body });
    if (!kind) reply("I am a lost-and-found mailbox. Write to me in one or two sentences:\n\nI found a black wallet in the library today. It has ...\nI lost my blue umbrella on the bus on Monday.\n\nI compare the mails and introduce two people only when both agree.");
    else if (Object.values(state.cases).filter((x) => x.from === from && x.status !== "closed").length >= MAX_OPEN) reply(`You already have ${MAX_OPEN} open reports. Reply "close this" in one of them first.`);
    if (out.length) return { state, out };
    c = { id: state.next++, kind, from, thread: mail.thread, last: mail.id, at: mail.at, status: "open", refused: [], asked: false, ...read(/^(re|fwd?):/i.test(mail.subject || "") ? text : both, mail.at) };
    state.cases[c.id] = c;
    opened(c, say);
  } else {
    c.last = mail.id; // the mail that the next reply answers
    const check = active(state, c);
    if (c.status === "closed") { say(c, ["This report is closed. Please start a new mail for something else."]); return { state, out }; }
    if (CLOSE.test(text)) { close(state, c, say); return guard(state, out, before); }
    if (check?.step === "proof" && c.id === check.lost) answer(state, check, c, text, say, mail.at);
    else if (check?.step === "consent") consent(state, check, c, text, say);
    else if (check) say(c, ["Thank you. I am checking something with someone and will write as soon as I know."]);
    else more(c, read(text, mail.at), text, say);
  }
  if (c.status === "open") search(state, c, say, mail.at);
  return guard(state, out, before);
}

function opened(c, say) {
  if (c.kind === "found") {
    say(c, [`Thank you for picking it up. Your report is F-${c.id}.`, ask(c) || "I will not tell anyone what you told me about it, not even that it has a special detail. Whoever claims it has to tell me first.", "Please do not post a photo of it. I write to you when I have someone who can describe it."]);
  } else say(c, [`I am sorry you lost it. Your report is L-${c.id}.`, ask(c) || `I am looking for ${c.type === "keys" || c.type === "glasses" || c.type === "earbuds" ? "them" : "it"} among everything that was handed in, and in everything that comes in from now on.`]);
}

/** Runs before every mail: ends questions nobody answered, and reports that are too old. */
function tidy(state, mail, say) {
  const age = (x) => Date.parse(mail.at) - Date.parse(x.at);
  for (const check of Object.values(state.checks)) {
    const people = [state.cases[check.found], state.cases[check.lost]];
    if (check.step === "failed" || age(check) < WAIT[check.step] || people.some((c) => c.thread === mail.thread)) continue;
    const heard = check.step === "proof" ? [people[1]] : people; // the finder knows nothing before the proof
    delete state.checks[check.id];
    for (const c of people) c.status = "open";
    // Not refused: a late answer still counts. But this person has been asked, so the question now goes to others.
    for (const c of heard) say(c, ["I did not hear from everybody in time, so I stopped here. Your report stays open."]);
    search(state, people[0], say, mail.at);
  }
  for (const c of Object.values(state.cases)) if (isOpen(c) && age(c) > KEEP) {
    say(c, ["60 days have passed. I have closed your report and deleted what you told me."]);
    forget(state, c);
  }
}

/** The one question that helps most. Null when nothing important is missing. */
function ask(c) {
  if (!c.type) return "What kind of thing is it? For example: wallet, umbrella, keys.";
  if (!c.places.length) return c.kind === "found" ? "Where did you find it?" : "Where do you think you lost it? Two places are fine.";
  if (c.kind === "found" && !c.marks.length) return "One more thing: tell me one detail that only its owner would know. A sticker, an engraving, what is inside. I keep it to myself and use it as the question.";
  return null;
}

function more(c, extra, said, say) {
  c.type ||= extra.type; c.brand ||= extra.brand; c.day ||= extra.day;
  for (const k of ["colors", "places"]) c[k] = [...new Set([...c[k], ...extra[k]])];
  c.words = [...new Set([...c.words, ...extra.words])];
  if (c.kind === "lost") c.marks.push({ text: said, words: [] });
  c.marks = [...c.marks, ...extra.marks.filter((m) => !c.marks.some((o) => o.text === m.text))];
  say(c, ["Thank you, I added that.", ask(c) || "That is all I need for now."]);
}

function search(state, c, say, now) {
  const other = Object.values(state.cases).filter((o) => o.kind !== c.kind && isOpen(o) && o.from !== c.from);
  const pairs = other.map((o) => (c.kind === "found" ? [c, o] : [o, c]))
    .filter(([f, l]) => f.marks.length && !f.refused.includes(l.from)) // no detail, no question, no introduction
    .map(([f, l]) => ({ f, l, s: score(f, l), told: l.marks.find((x) => f.marks.some((m) => proves(x.text, m)))?.text }))
    .filter((p) => p.s && (p.told || (p.f.refused.length < WARY && !p.l.asked))).sort((a, b) => b.s - a.s || a.f.id - b.f.id);
  if (!pairs.length) return;
  const { f, l, told } = pairs[0];
  const check = state.checks[`${f.id}-${l.id}`] = { at: now, id: `${f.id}-${l.id}`, found: f.id, lost: l.id, step: "proof", tries: 0, yes: {} };
  f.status = l.status = "checking";
  l.asked = true;
  if (told) return passed(state, check, say, now, told, true);
  // Both questions are the same for every item, so neither of them is a hint.
  say(l, [`Something may have come in that fits your ${name(l.type)}. I have to be sure it is yours before I say more.`, "Tell me one detail you have not told me yet: something stuck on it, attached to it, written on it, inside it, or damaged. If it fits, I show your words to the person who has it."], "question");
}

function answer(state, check, lost, text, say, now) {
  const found = state.cases[check.found];
  text = plain(text); // judged on exactly the words that the finder will see
  if (found.marks.some((m) => proves(text, m, lost.words))) return passed(state, check, say, now, text);
  check.tries++;
  lost.marks.push({ text, words: [] }); // it is also compared with everything else that is there or comes in
  if (check.tries < TRIES) return say(lost, ["That is not enough for me to be sure.", "One more try. Imagine ten others like it: which detail shows that this one is yours?"], "question");
  drop(state, check);
  say(lost, ["I cannot confirm that this one is yours, so I will not connect you. Your report stays open, and I keep looking."]);
  search(state, found, say, now); // someone else may be waiting for it
}

function passed(state, check, say, now, words, unasked) {
  const [found, lost] = [state.cases[check.found], state.cases[check.lost]];
  check.step = "consent";
  check.at = now;
  say(lost, [unasked ? "Something has come in that fits, down to a detail you told me." : "That is the detail I was waiting for.", "May I give your email address to the person who has it? Reply YES or NO. I give you theirs only if they say yes too."], "question");
  say(found, [`Someone has described the ${name(found.type)} you found, with a detail I had told nobody. These are their words:`, `"${plain(words)}"`, "Please compare that with what you have. Reply NO if it is wrong.\nReply YES if it is right and I may give them your email address.\nReply DROP and a place, for example \"DROP front desk of the library\", if you prefer to leave it somewhere and stay unknown."], "question");
}

function consent(state, check, c, text, say) {
  const [found, lost] = [state.cases[check.found], state.cases[check.lost]];
  const left = c === found && text.match(DROP);
  if (left) {
    const place = plain(left[1]);
    if (place.length < 3) return say(c, ["Where will it be? Reply DROP and the place."]);
    say(found, ["Thank you. I tell the owner where it is. They will not learn who you are."]);
    say(lost, [`Good news. The finder left it here for you: ${place}`, "They prefer to stay unknown. I have now deleted both reports."], "drop");
    return done(state, check);
  }
  if (NO.test(text)) {
    drop(state, check);
    say(c, ["All right, I will not share your address."]);
    const other = c === found ? lost : found;
    return say(other, [c === found ? "The finder said no to this one. Your report stays open, and I keep looking." : "The other person decided not to go on. Your report stays open."]);
  }
  if (!YES.test(text)) return say(c, ["Please start your answer with YES or NO."]);
  check.yes[c.id] = true;
  if (!check.yes[found.id] || !check.yes[lost.id]) return say(c, ["Thank you. I am waiting for the other person's answer."]);
  say(lost, [`You both said yes. The finder is ${found.from}. Write to them and agree on a public place to meet.`, "I have now deleted both reports."], "introduction");
  say(found, [`You both said yes. The owner is ${lost.from}. They will write to you. Please meet in a public place.`, "I have now deleted both reports. Thank you for doing this."], "introduction");
  done(state, check);
}

/** This pair is over. The same address does not get a second claim on this item. */
function drop(state, check) {
  const [found, lost] = [state.cases[check.found], state.cases[check.lost]];
  check.step = "failed";
  found.status = lost.status = "open";
  found.refused.push(lost.from);
}

function close(state, c, say) {
  const check = active(state, c);
  if (check) {
    const other = state.cases[check.found === c.id ? check.lost : check.found];
    other.status = "open";
    if (check.step === "consent" || other.kind === "lost") say(other, ["The other report was withdrawn. Yours stays open, and I keep looking."]);
  }
  say(c, ["Done. Your report is closed and I have deleted what you told me."]);
  forget(state, c);
}

const done = (state, check) => [check.found, check.lost].forEach((id) => forget(state, state.cases[id]));
/** A finished case keeps only what the public board shows. */
function forget(state, c) {
  state.cases[c.id] = { id: c.id, kind: c.kind, type: c.type, at: c.at, status: "closed", from: "", thread: "", last: "", colors: [], places: [], marks: [], words: [], refused: [], asked: false, day: null, brand: null };
  for (const [k, v] of Object.entries(state.checks)) if (v.found === c.id || v.lost === c.id) delete state.checks[k];
}

/** Text from one person that is shown to another: one line, no links, no addresses, no phone numbers. */
const plain = (s) => s.replace(/\s+/g, " ").replace(/\S*(?:@|:\/\/|www\.)\S*|\b[\w-]+(?:\.[a-z]{2,})+\S*|\+?\d[\d\s().-]{6,}\d/gi, "").replace(/\s+/g, " ").trim().slice(0, 300);

/** Last check before anything is sent. No sentence above carries a stranger's address; if an edit ever makes one do it, the mail stops here. */
function guard(state, out, before) {
  const people = [...Object.values(before.cases), ...Object.values(state.cases)].filter((c) => c.from);
  for (const m of out) {
    if (m.kind !== "introduction" && people.some((c) => c.from !== m.to && m.text.toLowerCase().includes(c.from))) throw new Error("leak: address");
  }
  return { state, out };
}

/** All that the public page may show. */
export const board = (state) => Object.values(state.cases).sort((a, b) => b.id - a.id)
  .map((c) => ({ code: `${c.kind === "found" ? "F" : "L"}-${c.id}`, kind: c.kind, item: ITEM_TYPES.includes(c.type) ? name(c.type) : "item", day: c.at.slice(0, 10), status: c.status }));