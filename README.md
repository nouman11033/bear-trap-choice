# TFU × VaL Bear Trap

Live bear trap roster for the merged TFU and VaL alliances. Each player picks the 18:30 UTC or 01:00 UTC trap, and both lists update for everyone within a few seconds.

- `index.html`: the page (roster of 99 players, prime ranks)
- `api/picks.js`: GET returns all picks, POST `{rank, bt}` sets one (`bt` is `"1830"`, `"0100"` or `null` to clear)
- `lib/store.js`: Redis storage, validation and per-device rate limit

## Storage

Connect an Upstash Redis database to the Vercel project (Storage → Upstash for Redis). It sets `KV_REST_API_URL` and `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`), which the API reads. Without them the page shows the roster but picking is off.

Picks live in the hash `bt:picks`; the last 500 changes are in the list `bt:log`.

## Local preview

```bash
npm run dev
```

Serves the page on http://localhost:5178 with an in-memory store.
