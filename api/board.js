import { board } from "../public/engine/agent.js";
import { redisStore } from "../server/store.js";

/** What the page shows of the real mailbox: its address, and the board without anything private. */
export async function GET() {
  const env = process.env;
  const live = Boolean(env.AGENTBOXD_API_KEY && env.AGENTBOXD_ADDRESS && env.KV_REST_API_URL);
  try {
    const box = live && (await redisStore(env).load());
    return Response.json({ address: live ? env.AGENTBOXD_ADDRESS : null, reports: box ? board(box.state).slice(0, 30) : [] }, { headers: { "Cache-Control": "public, s-maxage=10" } });
  } catch (e) {
    console.error("board:", e.message);
    return Response.json({ address: null, reports: [] }, { status: 502 });
  }
}