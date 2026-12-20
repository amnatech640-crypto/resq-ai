// Runs after `vite build`: fills the service worker with the list of built files so the app opens offline.
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const dist = new URL("../dist/", import.meta.url).pathname;
const files = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else files.push("/" + relative(dist, p).split("\\").join("/"));
  }
})(dist);

const skip = new Set(["/sw.js"]);
const list = ["/", ...files.filter((f) => !skip.has(f))];
const sw = readFileSync(join(dist, "sw.js"), "utf8")
  .replace("__PRECACHE__", JSON.stringify(list))
  .replace("__BUILD__", Date.now().toString(36));
writeFileSync(join(dist, "sw.js"), sw);
console.log(`sw.js: precaching ${list.length} files`);
