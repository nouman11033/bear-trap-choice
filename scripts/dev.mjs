// Local preview: serves index.html and /api/picks against an in-memory Redis stand-in.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createHandler } from "../lib/store.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const PORT = Number(process.env.PORT) || 5178;

const hashes = new Map(), lists = new Map(), strings = new Map();
async function memRedis(cmds) {
  return cmds.map(([cmd, key, ...a]) => {
    switch (cmd) {
      case "HGETALL": return [...(hashes.get(key) || new Map())].flat();
      case "HSET": { const h = hashes.get(key) || new Map(); h.set(a[0], a[1]); hashes.set(key, h); return 1; }
      case "HDEL": return hashes.get(key)?.delete(a[0]) ? 1 : 0;
      case "LPUSH": { const l = lists.get(key) || []; l.unshift(...a); lists.set(key, l); return l.length; }
      case "LTRIM": { const l = lists.get(key) || []; lists.set(key, l.slice(+a[0], +a[1] + 1)); return "OK"; }
      case "SET": { if (strings.has(key)) return null; strings.set(key, a[0]); setTimeout(() => strings.delete(key), 60000).unref(); return "OK"; }
      case "INCR": { const v = Number(strings.get(key) || 0) + 1; strings.set(key, String(v)); return v; }
      default: throw new Error("unsupported " + cmd);
    }
  });
}

const api = createHandler(() => memRedis);
http.createServer(async (req, res) => {
  if (req.url.startsWith("/api/picks")) return api(req, res);
  if (req.url === "/" || req.url.startsWith("/?")) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.end(await readFile(root + "index.html"));
  }
  res.statusCode = 404; res.end("not found");
}).listen(PORT, () => console.log(`bear trap dev on http://localhost:${PORT}`));
