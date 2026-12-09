import { serve } from "@hono/node-server";
import app from "./app.mjs";

const port = Number(process.env.PORT || 4242);
serve({ fetch: app.fetch, port });
console.log(`Berkah Zodiak listening on http://localhost:${port}`);
