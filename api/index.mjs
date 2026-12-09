import { handle } from "hono/vercel";
import app from "../app.mjs";

export const runtime = "nodejs";
export default handle(app);
