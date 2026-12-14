import { handle, empty } from "./engine/agent.js";
import { score, ENOUGH } from "./engine/match.js";
import { FOUND, LOST, CHEATS, play } from "./cheats.js";

const $ = (q, in_ = document) => in_.querySelector(q);
const el = (tag, cls, text) => Object.assign(document.createElement(tag), cls && { className: cls }, text != null && { textContent: text });
const WHO = { finder: { name: "Sam", mail: "sam@example.org" }, loser: { name: "Ola", mail: "ola@example.org" } };

// ---- the demo: two mailboxes and the engine between them ----
const STORIES = {
  owner: [["finder", FOUND], ["loser", LOST], ["loser", "There is a fox sticker on the back."], ["finder", "Yes"], ["loser", "Yes please"]],
  guess: [["finder", FOUND], ["loser", LOST], ["loser", "It has my bank card inside."], ["loser", "A sticker of a blue star?"]],
  free: [],
};
let story, step, state, box, count, opened;

function start(name) {
  story = name; step = 0; state = empty(); count = 0; opened = false;
  box = { finder: [], loser: [] };
  for (const b of document.querySelectorAll("[data-story]")) b.setAttribute("aria-pressed", b.dataset.story === name);
  $("#say").textContent = name === "free" ? "Start with either person. The agent reads English." : "";
  for (const t of document.querySelectorAll(".box textarea")) t.value = "";
  next(); draw();
}

/** Puts the next mail of the story into the right window. After the last one, both people can write freely. */
function next() {
  const line = STORIES[story][step];
  if (line) { $(`#${line[0]} textarea`).value = line[1]; show(line[0]); }
  for (const who of ["finder", "loser"]) {
    const off = Boolean(line) && line[0] !== who;
    $(`#${who} textarea`).disabled = $(`#${who} .button`).disabled = off;
    $(`#${who} textarea`).placeholder = off ? `${WHO[line[0]].name} writes first` : "";
  }
}

function show(who) {
  $(".desk").dataset.show = who;
  for (const t of document.querySelectorAll("[data-tab]")) {
    t.setAttribute("aria-pressed", t.dataset.tab === who);
    if (t.dataset.tab === who) t.classList.remove("unread");
  }
}

function send(who, text) {
  box[who].push({ by: WHO[who].name, text, fresh: true });
  const r = handle(state, { id: `d${++count}`, from: WHO[who].mail, thread: who, subject: "", text, at: new Date().toISOString() });
  state = r.state;
  for (const m of r.out) {
    const to = m.to === WHO.finder.mail ? "finder" : "loser";
    box[to].push({ by: "Finders", agent: true, text: m.text, fresh: true });
    if (to !== who) $(`[data-tab="${to}"]`).classList.add("unread");
    if (m.kind === "introduction" || m.kind === "drop") $("#say").textContent = "Done. Open \u201cEverything it stores\u201d: the addresses and the detail are gone.";
  }
  if (Object.values(state.checks).some((k) => k.step === "consent")) opened = true;
  $("[data-tab=agent]").classList.add("unread");
  $(`#${who} textarea`).value = "";
  if (STORIES[story][step]) step++;
  if (story === "guess" && step === STORIES.guess.length) $("#say").textContent = "Sam never heard about this. The wallet is still open for its real owner.";
  next(); draw();
}

function mail(m) {
  const d = el("div", `mail${m.agent ? " agent" : ""}${m.fresh ? " new" : ""}`);
  d.append(el("b", "", m.by), m.text);
  return d;
}

function draw() {
  for (const who of ["finder", "loser"]) {
    const list = $(`#${who} .mails`);
    const fresh = box[who].findIndex((m) => m.fresh);
    list.replaceChildren(...(box[who].length ? box[who].map(mail) : [el("p", "none", "No mails yet.")]));
    box[who].forEach((m) => { m.fresh = false; });
    if (fresh >= 0) list.scrollTop = list.children[fresh].offsetTop - list.offsetTop; // start reading at the newest mail
  }
  inside();
  $("#stored").textContent = JSON.stringify(state, null, 1);
}

const DAYS = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "no day given");

function tag(c) {
  const t = el("div", `tag${c.status === "closed" ? " closed" : ""}`);
  t.append(el("b", "", `${c.kind === "found" ? "F" : "L"}-${c.id}`));
  if (c.status === "closed") { t.append(`${c.type || "item"}, closed`); return t; }
  t.append([...c.colors, c.brand, c.type || "what is it?"].filter(Boolean).join(" "), el("small", "", c.places.join(", ") || "no place yet"), el("small", "", DAYS(c.day)));
  if (c.marks.length) t.append(el("em", "", c.kind === "found" ? `Keeps to itself: ${c.marks[0].words.join(" ")}` : `Told: ${c.marks[0].words.join(" ")}`));
  return t;
}

/** One sentence on what it decided, one on why. Read from the state, not from the story. */
function verdict(cases) {
  const check = Object.values(state.checks).at(-1), found = cases.find((c) => c.kind === "found"), lost = cases.find((c) => c.kind === "lost");
  if (!cases.length) return ["Nothing reported yet.", "It waits for the first mail."];
  if (cases.every((c) => c.status === "closed")) return ["Closed. Both reports are deleted.", "Only the number, the kind of item and the date are left."];
  if (check) {
    const [f, l] = [state.cases[check.found], state.cases[check.lost]];
    const why = `The two reports fit: ${score(f, l)} points, ${ENOUGH} needed.`;
    if (check.step === "failed") return ["Not proved, or not wanted. No introduction.", "This address gets no second claim on this item."];
    if (check.step === "consent") return ["The detail is right. It asks both people for a yes.", `${Object.keys(check.yes).length} of 2 have agreed so far.`];
    return [check.tries ? "Wrong answer. It asks once more." : "It asks Ola for a detail, and does not say which one.", why];
  }
  if (found && lost) return ["Two reports, but it does not connect them.", found.marks.length ? `They get ${score(found, lost)} points. ${ENOUGH} are needed.` : "Without a detail from the finder it has no question to ask."];
  return ["One report. It keeps looking.", found?.marks.length ? "It told Sam that the detail stays a secret." : "It compares every new mail with this one."];
}

function inside() {
  const cases = Object.values(state.cases), parts = [];
  if (story !== "free") {
    const pic = $("#hero-item").cloneNode(true);
    pic.removeAttribute("id");
    $(".cover span", pic).textContent = "Waiting for the owner";
    if (opened) pic.classList.add("open");
    $("img", pic).alt = opened ? "The black wallet. The tag is gone and shows a red fox sticker." : "The black wallet. A tag covers one part of it.";
    const old = $("#inside .item");
    parts.push(old && old.classList.contains("open") === opened ? old : pic);
  }
  const v = el("p", "verdict"), [what, why] = verdict(cases);
  v.append(what, el("span", "", why));
  parts.push(v);
  if (cases.length) { const p = el("div", "pair"); p.append(...cases.slice(-4).map(tag)); parts.push(p); }
  $("#inside").replaceChildren(...parts);
}

for (const who of ["finder", "loser"]) {
  const form = $(`#${who} form`), area = $("textarea", form);
  form.addEventListener("submit", (e) => { e.preventDefault(); if (area.value.trim()) send(who, area.value.trim()); else area.focus(); });
  area.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) form.requestSubmit(); });
}
for (const b of document.querySelectorAll("[data-story]")) b.addEventListener("click", () => start(b.dataset.story));
for (const b of document.querySelectorAll("[data-tab]")) b.addEventListener("click", () => show(b.dataset.tab));
$("#restart").addEventListener("click", () => start(story));
start("owner");

// ---- the tricks ----
const talk = $(".talk");
CHEATS.forEach(([name, lines], i) => {
  const b = el("button", "", name);
  b.type = "button";
  b.addEventListener("click", () => {
    for (const o of $(".list").children) o.setAttribute("aria-pressed", o === b);
    const r = play(lines);
    talk.replaceChildren(...r.talk.map((m) => mail({ by: m.by === "agent" ? "Finders" : "Kit", agent: m.by === "agent", text: m.text })),
      el("p", "result", r.finderHeard ? `Sam got ${r.finderHeard} mails.` : "Sam heard nothing. All Kit knows is that something may have come in."));
  });
  $(".list").append(b);
  if (!i) b.click();
});

// ---- the real mailbox, if this copy has one ----
fetch("/api/board").then((r) => (r.ok ? r.json() : null)).then((live) => {
  if (!live?.address) return;
  Object.assign($(".address a"), { href: `mailto:${live.address}`, textContent: live.address });
  $(".board").replaceChildren(...live.reports.slice(0, 10).map((r) => {
    const t = el("li", `tag${r.status === "closed" ? " closed" : ""}`);
    t.append(el("b", "", r.code), r.item, el("small", "", `${DAYS(r.day)}, ${r.status}`));
    return t;
  }));
  $("#live").hidden = false;
}).catch(() => {});