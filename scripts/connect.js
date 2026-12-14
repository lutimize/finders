// Connects a deployed copy to its own mailbox. Run once: node --env-file=.env scripts/connect.js https://your-copy.example
// Needs AGENTBOXD_API_KEY and AGENTBOXD_WEBHOOK_SECRET (any long random text) in .env. Prints the two values to add to the deployment.
const [site] = process.argv.slice(2), { AGENTBOXD_API_KEY: key, AGENTBOXD_WEBHOOK_SECRET: secret } = process.env;
if (!site?.startsWith("https://") || !key || !secret) throw new Error("usage: node --env-file=.env scripts/connect.js https://your-copy.example");
const post = async (path, body) => {
  const r = await fetch("https://api.agentboxd.com/v1" + path, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${path} ${r.status} ${await r.text()}`);
  return r.json();
};
const inbox = await post("/inboxes", { display_name: "Finders", client_id: "finders" });
await post("/webhooks", { url: `${site}/api/inbound`, events: ["message.received", "message.enriched", "message.released"], inbox_ids: [inbox.id], payload: "envelope", secret });
console.log(`AGENTBOXD_INBOX_ID=${inbox.id}\nAGENTBOXD_ADDRESS=${inbox.address}`);