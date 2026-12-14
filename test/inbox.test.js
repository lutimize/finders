import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";
import { receive } from "../server/inbox.js";

const env = { AGENTBOXD_API_KEY: "mr_test", AGENTBOXD_WEBHOOK_SECRET: "shh", AGENTBOXD_INBOX_ID: "box1" };
const NOW = Date.parse("2026-12-16T09:00:00Z");

/** A stand-in for Agentboxd and the store. */
function setup() {
  const mails = {}, sent = [];
  const w = { mails, sent, down: false, saved: null };
  const store = { save: async (b) => { w.saved = JSON.stringify(b); }, locked: async (work) => work(JSON.parse(w.saved)) };
  const fetch = async (url, { method, headers, body }) => {
    assert.equal(headers.Authorization, "Bearer mr_test");
    if (method === "GET") return Response.json(mails[url.split("/").pop()]);
    if (w.down) return new Response("", { status: 503 });
    if (!sent.some((s) => s.key === headers["Idempotency-Key"])) sent.push({ key: headers["Idempotency-Key"], answers: url.match(/messages\/(.+)\/reply$/)[1], text: JSON.parse(body).text });
    return Response.json({ status: "queued" }, { status: 202 });
  };
  w.deliver = (id, { time = NOW / 1000, secret = "shh", type = "message.received" } = {}) => {
    const raw = JSON.stringify({ id: "evt", type, data: { message_id: id } });
    const headers = new Headers({ "X-Mailroom-Timestamp": String(time), "X-Mailroom-Signature": createHmac("sha256", secret).update(`${time}.${raw}`).digest("hex") });
    return receive({ raw, headers, env, store, fetch, now: NOW });
  };
  w.mail = (id, from, text, extra = {}) => {
    mails[id] = { id, inbox_id: "box1", direction: "inbound", thread_id: "t-" + from.toLowerCase(), from, reply_to: null, subject: null, text, extracted_text: text, received_at: "2026-12-16T09:00:00Z", ...extra };
    return w.deliver(id);
  };
  return w;
}
const FOUND = "I found a black wallet in the library yesterday. It has a red fox sticker on the back.", LOST = "I lost my black wallet in the library on Monday.";

test("a whole case through the real mailbox, each answer in the thread of the person it is for", async () => {
  const w = setup();
  await w.mail("m1", "Sam <Sam@x.org>", FOUND);
  await w.mail("m2", "ola@y.org", LOST);
  await w.mail("m3", "ola@y.org", "a fox sticker");
  assert.deepEqual(w.sent.map((s) => s.answers), ["m1", "m2", "m2", "m3", "m1"]);
  await w.mail("m4", "ola@y.org", "yes");
  await w.mail("m5", "Sam <sam@x.org>", "yes");
  assert.ok(w.sent.some((s) => s.answers === "m4" && s.text.includes("sam@x.org")));
  assert.doesNotMatch(w.saved, /@|fox/, "nothing personal is stored after the introduction");
});

test("a wrong or old signature is refused before anything is read", async () => {
  const w = setup();
  w.mail("m1", "sam@x.org", FOUND);
  assert.equal(await w.deliver("m1", { secret: "guess" }), 401);
  assert.equal(await w.deliver("m1", { time: NOW / 1000 - 600 }), 401);
});

test("when sending fails the answer waits, and goes out once at the next delivery", async () => {
  const w = setup();
  w.down = true;
  await assert.rejects(w.mail("m1", "sam@x.org", FOUND));
  assert.equal(w.sent.length, 0);
  w.down = false;
  assert.equal(await w.deliver("m1"), 200);
  assert.equal(await w.deliver("m1"), 200);
  assert.equal(w.sent.length, 1);
});

test("held mail, auto-replies, other inboxes and other events are not answered", async () => {
  const w = setup();
  await w.mail("a", "sam@x.org", null, { withheld: { state: "held" } });
  await w.mail("b", "sam@x.org", "I lost my keys. I am out of office.", { auto_reply: true });
  await w.mail("c", "sam@x.org", LOST, { inbox_id: "other" });
  w.mails.d = { ...w.mails.c, inbox_id: "box1" };
  await w.deliver("d", { type: "message.sent" });
  assert.equal(w.sent.length, 0);
});

test("mail that is still being screened is answered once, when the screening is done", async () => {
  const w = setup();
  await w.mail("m1", "sam@x.org", null, { withheld: { state: "pending" } });
  assert.equal(w.sent.length, 0);
  Object.assign(w.mails.m1, { withheld: null, text: FOUND, extracted_text: FOUND });
  await w.deliver("m1", { type: "message.enriched" });
  await w.deliver("m1", { type: "message.enriched" });
  assert.deepEqual(w.sent.map((s) => s.answers), ["m1"]);
});

test("a new mailbox asks for every event that the code answers", async () => {
  const [connect, inbox] = await Promise.all(["../scripts/connect.js", "../server/inbox.js"].map((f) => readFile(new URL(f, import.meta.url), "utf8")));
  const events = (s) => [...new Set(s.match(/"message\.[a-z]+"/g))].sort();
  assert.deepEqual(events(connect), events(inbox));
});

test("replies go to Reply-To, so that address is the one that counts and is shared", async () => {
  const w = setup();
  await w.mail("m1", "sam@x.org", FOUND, { reply_to: "Sam <sam.private@x.org>" });
  assert.match(w.saved, /sam\.private@x\.org/);
  assert.doesNotMatch(w.saved, /"sam@x\.org"/);
});

test("an answer that could not be sent goes out with the next mail, even if it is someone else's", async () => {
  const w = setup();
  w.down = true;
  await assert.rejects(w.mail("m1", "sam@x.org", FOUND));
  w.down = false;
  await w.mail("m2", "ola@y.org", "I lost my umbrella on the bus.");
  assert.deepEqual(w.sent.map((s) => s.answers), ["m1", "m2"]);
});