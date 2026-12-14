import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// The page has no build step, so a name that is no longer exported would only fail in the browser.
test("everything the page and the server import exists", async () => {
  let seen = 0;
  for (const dir of ["public/", "public/engine/", "server/", "api/", "scripts/"]) for (const file of readdirSync(new URL(`../${dir}`, import.meta.url)).filter((f) => f.endsWith(".js"))) {
    const at = new URL(`../${dir}${file}`, import.meta.url);
    for (const [, names, from] of readFileSync(at, "utf8").matchAll(/^import \{([^}]+)\} from "(\.[^"]+)"/gm)) {
      const there = await import(new URL(from, at));
      for (const name of names.split(",").map((n) => n.trim().split(" as ")[0])) { assert.ok(name in there, `${dir}${file}: ${name} from ${from}`); seen++; }
    }
  }
  assert.ok(seen > 10);
});
