import { receive } from "../server/inbox.js";
import { redisStore } from "../server/store.js";

export async function POST(request) {
  const env = process.env;
  if (!env.AGENTBOXD_API_KEY || !env.AGENTBOXD_WEBHOOK_SECRET || !env.KV_REST_API_URL) return new Response("mailbox not connected", { status: 503 });
  try {
    return new Response(null, { status: await receive({ raw: await request.text(), headers: request.headers, env, store: redisStore(env) }) });
  } catch (e) {
    console.error("inbound:", e.message); // messages are built without addresses or mail text
    return new Response(null, { status: 500 });
  }
}