import { configureWebPush, json, store, subKey, webpush } from "./lib/shared.mjs";

// POST /api/push-test { endpoint } -> sends one test notification to that device right now
export default async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  if (typeof body.endpoint !== "string") return json({ error: "bad request" }, 400);

  const s = store();
  const key = subKey(body.endpoint);
  const rec = await s.get(key, { type: "json" });
  if (!rec) return json({ error: "not subscribed" }, 404);
  if (Date.now() - (rec.lastTest || 0) < 8000) return json({ error: "slow down" }, 429);

  await configureWebPush();
  try {
    await webpush.sendNotification(
      rec.sub,
      JSON.stringify({
        title: "Moment reminders are on",
        body: "You'll get alerts here even when the app is closed.",
        tag: "moment-test",
        url: "./",
      }),
      { TTL: 120, urgency: "high" }
    );
    rec.lastTest = Date.now();
    await s.setJSON(key, rec);
    return json({ ok: true });
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) await s.delete(key);
    return json({ error: "push failed", status: e.statusCode || 0 }, 502);
  }
};

export const config = { path: "/api/push-test" };
