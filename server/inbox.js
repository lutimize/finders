// The real mailbox: an Agentboxd webhook comes in, the engine decides, the answers go out as replies in the same threads.
import { createHmac, timingSafeEqual } from "node:crypto";
import { handle, empty } from "../public/engine/agent.js";

const API = "https://api.agentboxd.com";

export function signed(raw, headers, secret, now = Date.now()) {
  const time = headers.get("x-mailroom-timestamp") || "", given = headers.get("x-mailroom-signature") || "";
  if (!secret || Math.abs(now / 1000 - Number(time)) > 300 || !/^[0-9a-f]{64}$/i.test(given)) return false;
  return timingSafeEqual(createHmac("sha256", secret).update(`${time}.${raw}`).digest(), Buffer.from(given, "hex"));
}

/** Returns an HTTP status. Anything that is not 2xx makes Agentboxd deliver the event again later. */
export async function receive({ raw, headers, env, store, fetch = globalThis.fetch, now = Date.now() }) {
  if (!signed(raw, headers, env.AGENTBOXD_WEBHOOK_SECRET, now)) return 401;
  const api = async (method, path, body, key) => {
    const r = await fetch(API + path, { method, body: body && JSON.stringify(body), headers: {
      Authorization: `Bearer ${env.AGENTBOXD_API_KEY}`, "Content-Type": "application/json", ...(key && { "Idempotency-Key": key }) } });
    if (!r.ok) throw new Error(`${method} ${path.replace(/[0-9a-f-]{20,}/g, ":id")} ${r.status}`);
    return r.json();
  };
  const event = JSON.parse(raw);
  // A new mail can arrive with its text withheld until it is screened. message.enriched says that the text is there. The engine answers each mail once.
  if (!["message.received", "message.enriched", "message.released"].includes(event.type)) return 200;
  const id = event.data?.message?.id || event.data?.message_id;
  if (!id) return 200;
  const m = await api("GET", `/v1/messages/${id}`);
  // Held mail comes back as message.released if a person lets it through. Two auto-responders must never talk to each other.
  const mine = m.inbox_id === env.AGENTBOXD_INBOX_ID && m.direction === "inbound" && !m.withheld && !m.auto_reply;

  return store.locked(async (box) => {
    box = box || { state: empty(), outbox: [] };
    if (mine) {
      const from = address(m.reply_to || m.from);
      const { state, out } = handle(box.state, { id: m.id, thread: m.thread_id, from, subject: m.subject || "", text: m.extracted_text ?? m.text ?? "", at: m.received_at || m.created_at });
      box = { state, outbox: [...box.outbox, ...out.map((o, i) => ({ key: `${m.id}-${i}`, answers: o.answers, text: o.text }))] };
      await store.save(box);
    }
    while (box.outbox.length) { // saved first, then sent: a crash in between sends the rest at the next delivery, never twice
      const { key, answers, text } = box.outbox[0];
      await api("POST", `/v1/inboxes/${env.AGENTBOXD_INBOX_ID}/messages/${answers}/reply`, { text }, key);
      box = { ...box, outbox: box.outbox.slice(1) };
      await store.save(box);
    }
    return 200;
  });
}

const address = (s) => (String(s).match(/<([^<>\s]+@[^<>\s]+)>/)?.[1] || String(s)).trim().toLowerCase();