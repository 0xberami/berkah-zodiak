# Berkah Zodiak

Daily horoscope API paid per call with x402 (USDC on Base).

- Endpoint: `GET /horoscope?sign=aries` or `?birthdate=YYYY-MM-DD` (optional `&date=YYYY-MM-DD`)
- Price: $0.001 per call
- Payout (payTo): agent wallet `berkah` — `0x31f5a4E8Ee1ffd7d9fE960240C104d2B1599dc6f`
- OpenAPI: `GET /openapi.json`
- Content is generated locally from templates (deterministic per sign + date). For entertainment purposes only.

## Run locally

```bash
npm install
npm start          # http://localhost:4242
```

Check the payment offer without paying:

```bash
vapi check "http://localhost:4242/horoscope?sign=aries" --method GET
```

## Deploy

Import this repository in Vercel (free tier). `vercel.json` routes all traffic to
the serverless function in `api/index.mjs`; `app.mjs` holds the whole app.
