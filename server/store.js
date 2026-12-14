// One JSON value in Redis (Upstash REST), changed only while holding a lock.
import { randomUUID } from "node:crypto";

const KEY = "finders:box", LOCK = "finders:lock";

export function redisStore(env, fetch = globalThis.fetch) {
  const run = async (...command) => {
    const r = await fetch(env.KV_REST_API_URL, { method: "POST", headers: { Authorization: `Bearer ${env.KV_REST_API_TOKEN}` }, body: JSON.stringify(command) });
    const body = await r.json();
    if (!r.ok || body.error) throw new Error(`store ${command[0]} ${r.status}`);
    return body.result;
  };
  const load = async () => JSON.parse((await run("GET", KEY)) || "null");
  return {
    load,
    save: (box) => run("SET", KEY, JSON.stringify(box)),
    async locked(work) {
      const me = randomUUID();
      for (let i = 0; !(await run("SET", LOCK, me, "NX", "PX", 30000)); i++) {
        if (i > 20) throw new Error("store busy");
        await new Promise((ok) => setTimeout(ok, 250));
      }
      try { return await work(await load()); }
      finally { await run("EVAL", "if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('del',KEYS[1]) end", 1, LOCK, me); }
    },
  };
}