// Bear trap picks, stored in one Redis hash: field "r<rank>" -> "1830" | "0100".
// Works with any Upstash-style REST client (Vercel's Upstash integration sets the env vars).

export const MAX_RANK = 99;
export const TRAPS = ["1830", "0100"];
const PICKS = "bt:picks";
const LOG = "bt:log";
const RATE_PER_MIN = 40;

// Upstash REST pipeline: POST [[cmd, ...args], ...] -> [{result}|{error}, ...]
export function upstash(url, token) {
  return async function redis(cmds) {
    const r = await fetch(url.replace(/\/$/, "") + "/pipeline", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(cmds),
    });
    if (!r.ok) throw new Error(`redis http ${r.status}`);
    const out = await r.json();
    const bad = out.find(x => x && x.error);
    if (bad) throw new Error(`redis ${bad.error}`);
    return out.map(x => x.result);
  };
}

function toPicks(flat) {
  const picks = {};
  for (let i = 0; i + 1 < (flat || []).length; i += 2) {
    if (TRAPS.includes(flat[i + 1])) picks[flat[i]] = flat[i + 1];
  }
  return picks;
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  return (Array.isArray(fwd) ? fwd[0] : fwd || "").split(",")[0].trim() || req.socket?.remoteAddress || "unknown";
}

async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  let raw = "";
  for await (const chunk of req) raw += chunk;
  return JSON.parse(raw || "{}");
}

export function createHandler(getRedis) {
  return async function handler(req, res) {
    const redis = getRedis();
    if (!redis) return send(res, 503, { error: "not_configured" });

    try {
      if (req.method === "GET") {
        const [flat] = await redis([["HGETALL", PICKS]]);
        return send(res, 200, { picks: toPicks(flat), at: Date.now() });
      }

      if (req.method === "POST") {
        let body;
        try { body = await readBody(req); } catch { return send(res, 400, { error: "bad_json" }); }
        const rank = Number(body.rank);
        const bt = body.bt ?? null;
        if (!Number.isInteger(rank) || rank < 1 || rank > MAX_RANK) return send(res, 400, { error: "bad_rank" });
        if (bt !== null && !TRAPS.includes(bt)) return send(res, 400, { error: "bad_trap" });

        const rl = "bt:rl:" + clientIp(req);
        const [, count] = await redis([["SET", rl, "0", "EX", "60", "NX"], ["INCR", rl]]);
        if (Number(count) > RATE_PER_MIN) return send(res, 429, { error: "rate_limited" });

        const field = "r" + rank;
        const entry = JSON.stringify({ rank, bt, at: Date.now() });
        const write = bt ? ["HSET", PICKS, field, bt] : ["HDEL", PICKS, field];
        const [, , , flat] = await redis([write, ["LPUSH", LOG, entry], ["LTRIM", LOG, "0", "499"], ["HGETALL", PICKS]]);
        return send(res, 200, { picks: toPicks(flat), at: Date.now() });
      }

      res.setHeader("Allow", "GET, POST");
      return send(res, 405, { error: "method_not_allowed" });
    } catch (e) {
      console.error(e);
      return send(res, 502, { error: "store_unavailable" });
    }
  };
}
