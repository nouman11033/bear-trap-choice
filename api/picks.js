import { createHandler, upstash } from "../lib/store.js";

// Upstash's Vercel integration names its variables <PREFIX>_REST_API_URL / _TOKEN
// (KV_ by default); older setups use UPSTASH_REDIS_REST_URL / _TOKEN. Accept any prefix.
function findEnv(...suffixes) {
  for (const s of suffixes) {
    if (process.env[s]) return process.env[s];
    const key = Object.keys(process.env).find(k => k.endsWith("_" + s) && process.env[k]);
    if (key) return process.env[key];
  }
  return null;
}

const url = findEnv("KV_REST_API_URL", "REST_API_URL", "UPSTASH_REDIS_REST_URL", "REDIS_REST_URL");
const token = findEnv("KV_REST_API_TOKEN", "REST_API_TOKEN", "UPSTASH_REDIS_REST_TOKEN", "REDIS_REST_TOKEN");
const redis = url && token ? upstash(url, token) : null;

export default createHandler(() => redis);
