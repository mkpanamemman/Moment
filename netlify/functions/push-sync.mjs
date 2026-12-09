import { cleanItems, json, store, subKey, validSubscription } from "./lib/shared.mjs";

// POST   /api/push-sync  { subscription, items, oldEndpoint? }  -> saves this device's reminder times
// DELETE /api/push-sync  { endpoint }                           -> forgets this device
export default async (req) => {
  let body;
  try {
    const text = await req.text();
    if (text.length > 300_000) return json({ error: "too large" }, 413);
    body = JSON.parse(text || "{}");
  } catch {
    return json({ error: "bad json" }, 400);
  }
  const s = store();

  if (req.method === "DELETE") {
    if (typeof body.endpoint !== "string") return json({ error: "bad request" }, 400);
    await s.delete(subKey(body.endpoint));
    return json({ ok: true });
  }
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const sub = body.subscription;
  if (!validSubscription(sub)) return json({ error: "invalid subscription" }, 400);

  const key = subKey(sub.endpoint);
  const prev = (await s.get(key, { type: "json" })) || null;
  let items = cleanItems(body.items);
  let sent = prev?.sent || {};

  // The browser rotated its push endpoint: carry the reminders over from the old one.
  if (typeof body.oldEndpoint === "string" && body.oldEndpoint !== sub.endpoint) {
    const oldKey = subKey(body.oldEndpoint);
    const old = await s.get(oldKey, { type: "json" });
    if (old) {
      if (!items.length) items = old.items || [];
      sent = { ...(old.sent || {}), ...sent };
      await s.delete(oldKey);
    }
  }

  await s.setJSON(key, {
    sub: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
    items,
    sent,
    updated: Date.now(),
    lastTest: prev?.lastTest || 0,
  });
  return json({ ok: true, count: items.length });
};

export const config = { path: "/api/push-sync" };
