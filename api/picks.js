import { createHandler, upstash } from "../lib/store.js";

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? upstash(url, token) : null;

export default createHandler(() => redis);
