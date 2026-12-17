import { Hono } from "hono";
import { cors } from "hono/cors";

const app = new Hono();

// GoPlausible public facilitator: free/keyless, supports x402 v2 "exact"
// on Base mainnet (eip155:8453). Switched 2026-12-17 after PayAI free
// credits for this payTo ran out (settle cost $0.00126 > $0.001 price).
// The x402.org facilitator only supports testnets
// (Base Sepolia eip155:84532), so it can never verify mainnet payments.
const facilitator = "https://facilitator.goplausible.xyz";
const payTo = "0x31f5a4E8Ee1ffd7d9fE960240C104d2B1599dc6f"; // agent wallet "berkah"
const PRICE_ATOMIC = "1000"; // $0.001 in USDC (6 decimals)
const USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

function buildOffer(resourceUrl) {
  return {
    x402Version: 2,
    error: "Payment required",
    resource: {
      url: resourceUrl,
      description:
        "Daily horoscope for any zodiac sign: overview, love, career, health, mood, lucky number and lucky color. For entertainment purposes.",
      mimeType: "application/json",
      serviceName: "Berkah Zodiak",
    },
    accepts: [
      {
        scheme: "exact",
        network: "eip155:8453",
        amount: PRICE_ATOMIC,
        asset: USDC_BASE,
        payTo,
        maxTimeoutSeconds: 120,
        extra: { name: "USD Coin", version: "2" },
      },
    ],
  };
}

// ---------- Horoscope logic (pure, deterministic per sign + date) ----------

const SIGNS = [
  { name: "Aries", symbol: "♈", element: "Fire", ruler: "Mars", start: [3, 21], end: [4, 19] },
  { name: "Taurus", symbol: "♉", element: "Earth", ruler: "Venus", start: [4, 20], end: [5, 20] },
  { name: "Gemini", symbol: "♊", element: "Air", ruler: "Mercury", start: [5, 21], end: [6, 20] },
  { name: "Cancer", symbol: "♋", element: "Water", ruler: "Moon", start: [6, 21], end: [7, 22] },
  { name: "Leo", symbol: "♌", element: "Fire", ruler: "Sun", start: [7, 23], end: [8, 22] },
  { name: "Virgo", symbol: "♍", element: "Earth", ruler: "Mercury", start: [8, 23], end: [9, 22] },
  { name: "Libra", symbol: "♎", element: "Air", ruler: "Venus", start: [9, 23], end: [10, 22] },
  { name: "Scorpio", symbol: "♏", element: "Water", ruler: "Pluto", start: [10, 23], end: [11, 21] },
  { name: "Sagittarius", symbol: "♐", element: "Fire", ruler: "Jupiter", start: [11, 22], end: [12, 21] },
  { name: "Capricorn", symbol: "♑", element: "Earth", ruler: "Saturn", start: [12, 22], end: [1, 19] },
  { name: "Aquarius", symbol: "♒", element: "Air", ruler: "Uranus", start: [1, 20], end: [2, 18] },
  { name: "Pisces", symbol: "♓", element: "Water", ruler: "Neptune", start: [2, 19], end: [3, 20] },
];

const OVERVIEW = [
  "Energy runs high today, {sign}. A small decision made before noon sets the tone for the rest of the week, so trust your first instinct.",
  "A slower start gives way to a productive afternoon, {sign}. Someone's offhand comment contains a genuinely useful idea.",
  "Today favors finishing over starting, {sign}. Clearing one old task makes room for an opportunity that is closer than you think.",
  "Curiosity pays off today, {sign}. Ask the extra question and you will learn something that changes your plans for the better.",
  "Expect a pleasant surprise in an ordinary moment, {sign}. Stay flexible and let the day rearrange itself in your favor.",
  "Your focus sharpens as the day goes on, {sign}. Put the hardest task first and the rest will feel surprisingly light.",
  "A conversation you have been postponing goes better than expected today, {sign}. Say less than you planned and listen more.",
  "Today rewards patience, {sign}. Something that felt stuck begins to move, even if the progress is quiet at first.",
  "You are more persuasive than usual today, {sign}. Use that energy for the pitch, the request, or the honest talk.",
  "A short break from routine refreshes your thinking, {sign}. Step outside, change the scenery, and let an answer arrive on its own.",
  "Money and time both deserve a second look today, {sign}. A tiny adjustment now prevents a bigger headache later.",
  "Collaboration beats solo effort today, {sign}. Share the draft early and the feedback will save you real work.",
];

const LOVE = [
  "An honest, low-pressure conversation brings you closer to someone who matters.",
  "If you are single, a casual chat could spark unexpected chemistry. Stay open.",
  "Show appreciation in a small, concrete way today; it will land deeper than big words.",
  "Give someone the benefit of the doubt. Their mood is not about you.",
  "A shared laugh does more for your connection today than a serious talk would.",
  "Listen for what is not being said. Your empathy is your superpower today.",
  "Old feelings may resurface briefly. Acknowledge them, then let them pass.",
  "Plan something simple together. Presence matters more than grand gestures today.",
];

const CAREER = [
  "A detail others overlooked is where you shine today. Double-check the numbers.",
  "An email or message you send today gets a faster reply than expected. Send it.",
  "Avoid committing to a deadline until you have seen the full scope of the task.",
  "A colleague's approach differs from yours, but borrowing one piece of it improves your result.",
  "Learning a small new skill today pays off sooner than you expect.",
  "Keep your workspace and your priorities tidy; clarity is contagious today.",
  "A financial decision is better made tomorrow. Gather one more fact first.",
  "Your steady pace beats a rushed sprint today. Consistency wins.",
];

const HEALTH = [
  "Your body asks for movement today. Even a short walk resets your head.",
  "Hydration and a real lunch will do more for your energy than another coffee.",
  "Protect your sleep tonight; tomorrow's mood depends on it.",
  "Stretch, breathe, unclench your jaw. Small resets count.",
  "Energy dips in the late afternoon are normal today. Plan light tasks then.",
  "Fresh air and daylight early in the day improve your focus for hours.",
  "Do not skip the warm-up, physical or mental. Ease into the hard part.",
  "A screen break in the evening helps your mind actually switch off.",
];

const MOODS = ["Confident", "Curious", "Calm", "Bold", "Reflective", "Playful", "Focused", "Optimistic", "Grounded", "Inspired"];
const COLORS = ["Gold", "Turquoise", "Coral", "Lavender", "Emerald", "Sky Blue", "Burgundy", "Silver", "Peach", "Indigo", "Mint", "Amber"];

function signFromBirthdate(month, day) {
  for (const s of SIGNS) {
    const [sm, sd] = s.start;
    const [em, ed] = s.end;
    if (sm <= em) {
      if ((month === sm && day >= sd) || (month === em && day <= ed) || (month > sm && month < em)) return s;
    } else {
      // Capricorn wraps the year boundary
      if ((month === sm && day >= sd) || (month === em && day <= ed)) return s;
    }
  }
  return null;
}

function hashCode(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rand, arr) {
  return arr[Math.floor(rand() * arr.length)];
}

function horoscope(sign, dateStr) {
  const rand = rng(hashCode(`${sign.name}|${dateStr}`));
  const score = () => 2 + Math.floor(rand() * 4); // 2..5
  return {
    sign: sign.name,
    symbol: sign.symbol,
    element: sign.element,
    ruling_planet: sign.ruler,
    date: dateStr,
    overview: pick(rand, OVERVIEW).replaceAll("{sign}", sign.name),
    love: pick(rand, LOVE),
    career: pick(rand, CAREER),
    health: pick(rand, HEALTH),
    mood: pick(rand, MOODS),
    lucky_number: 1 + Math.floor(rand() * 99),
    lucky_color: pick(rand, COLORS),
    ratings: { love: score(), career: score(), health: score() },
    disclaimer: "For entertainment purposes only.",
  };
}

function publicUrl(c, path) {
  const url = new URL(c.req.url);
  const proto = c.req.header("x-forwarded-proto") || (url.hostname === "localhost" ? "http" : "https");
  return `${proto}://${url.host}${path}`;
}

// ---------- HTTP layer ----------

app.use("*", cors({ origin: "*", exposeHeaders: ["PAYMENT-REQUIRED", "PAYMENT-RESPONSE"] }));

app.get("/", (c) =>
  c.json({
    service: "Berkah Zodiak",
    endpoint: "GET /horoscope?sign=aries  (or ?birthdate=YYYY-MM-DD, optional &date=YYYY-MM-DD)",
    price: "$0.001 per call in USDC on Base",
    openapi: "/openapi.json",
  })
);

app.get("/.well-known/x402", (c) => {
  return c.json({
    version: 2,
    resources: [publicUrl(c, "/horoscope")],
  });
});

app.get("/openapi.json", (c) => {
  const offer = buildOffer(publicUrl(c, "/horoscope"));
  return c.json({
    openapi: "3.0.3",
    info: {
      title: "Berkah Zodiak",
      version: "1.0.0",
      description:
        "Daily horoscope for any zodiac sign: overview, love, career, health, mood, lucky number and lucky color. For entertainment purposes. $0.001 per call in USDC on Base.",
    },
    paths: {
      "/horoscope": {
        get: {
          summary: "Get today's horoscope for a sign",
          parameters: [
            { name: "sign", in: "query", required: false, schema: { type: "string" }, description: "Zodiac sign, e.g. aries. Use this or birthdate." },
            { name: "birthdate", in: "query", required: false, schema: { type: "string" }, description: "Birth date YYYY-MM-DD; the sign is derived from it." },
            { name: "date", in: "query", required: false, schema: { type: "string" }, description: "Date of the horoscope YYYY-MM-DD; defaults to today (UTC)." },
          ],
          "x-payment-info": offer.accepts[0],
          responses: {
            "200": { description: "Horoscope" },
            "402": { description: "Payment required" },
          },
        },
      },
    },
  });
});

app.get("/horoscope", async (c) => {
  const offer = buildOffer(publicUrl(c, "/horoscope"));
  const encoded = c.req.header("PAYMENT-SIGNATURE");

  if (!encoded) {
    return c.json(offer, 402, { "PAYMENT-REQUIRED": btoa(JSON.stringify(offer)) });
  }

  let payment;
  try {
    payment = JSON.parse(atob(encoded));
  } catch {
    return c.json({ error: "Invalid payment" }, 400);
  }

  const body = { x402Version: 2, paymentPayload: payment, paymentRequirements: offer.accepts[0] };
  const headers = { "content-type": "application/json" };

  const verify = await fetch(`${facilitator}/verify`, { method: "POST", headers, body: JSON.stringify(body) });
  const verified = await verify.json().catch(() => ({}));
  if (!verify.ok || !verified.isValid) {
    return c.json({ error: "Payment verification failed", detail: verified.invalidReason || verified.error || `facilitator HTTP ${verify.status}` }, 402);
  }

  // Validate input BEFORE settling, so a bad request never charges the buyer.
  const q = c.req.query();
  let sign = null;
  if (q.sign) {
    sign = SIGNS.find((s) => s.name.toLowerCase() === String(q.sign).trim().toLowerCase()) || null;
    if (!sign) return c.json({ error: `Unknown sign "${q.sign}". Use one of: ${SIGNS.map((s) => s.name).join(", ")}` }, 400);
  } else if (q.birthdate) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(q.birthdate);
    if (!m) return c.json({ error: "birthdate must be YYYY-MM-DD" }, 400);
    sign = signFromBirthdate(Number(m[2]), Number(m[3]));
    if (!sign) return c.json({ error: "Could not derive a sign from that birthdate" }, 400);
  } else {
    return c.json({ error: "Provide ?sign=<zodiac> or ?birthdate=YYYY-MM-DD" }, 400);
  }

  const dateStr = q.date && /^\d{4}-\d{2}-\d{2}$/.test(q.date) ? q.date : new Date().toISOString().slice(0, 10);

  const settle = await fetch(`${facilitator}/settle`, { method: "POST", headers, body: JSON.stringify(body) });
  const settlement = await settle.json().catch(() => ({}));
  if (!settle.ok || !settlement.success) {
    return c.json({ error: "Payment settlement failed", detail: settlement.errorReason || settlement.error || `facilitator HTTP ${settle.status}` }, 502);
  }

  return c.json(horoscope(sign, dateStr), 200, {
    "PAYMENT-RESPONSE": btoa(JSON.stringify(settlement)),
  });
});

export default app;
export { horoscope, signFromBirthdate, SIGNS };
