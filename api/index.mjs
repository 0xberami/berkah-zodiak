import { getRequestListener } from "@hono/node-server";
import app from "../app.mjs";

export default getRequestListener(app.fetch);
