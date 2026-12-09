// Shared helpers for the push-reminder functions.
import { getStore } from "@netlify/blobs";
import webpush from "web-push";
import { createHash } from "node:crypto";

export const store = () => getStore({ name: "moment-push", consistency: "strong" });

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

// Only talk to the real browser push services (stops anyone abusing this as a request relay).
const PUSH_HOSTS = [
  /(^|\.)fcm\.googleapis\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /(^|\.)push\.apple\.com$/,
  /(^|\.)notify\.windows\.com$/,
];

export function validSubscription(sub) {
  try {
    if (!sub || typeof sub.endpoint !== "string" || sub.endpoint.length > 1000) return false;
    const u = new URL(sub.endpoint);
    if (u.protocol !== "https:" || !PUSH_HOSTS.some((re) => re.test(u.hostname))) return false;
    const k = sub.keys || {};
    return typeof k.p256dh === "string" && typeof k.auth === "string" && k.p256dh.length < 200 && k.auth.length < 100;
  } catch {
    return false;
  }
}

export const subKey = (endpoint) => "sub/" + createHash("sha256").update(endpoint).digest("hex").slice(0, 40);

const clip = (v, n) => String(v ?? "").slice(0, n);

export function cleanItems(items) {
  if (!Array.isArray(items)) return [];
  const out = [];
  for (const it of items.slice(0, 400)) {
    const t = Number(it && it.t);
    if (!it || !Number.isFinite(t) || t < 1e12 || t > 4e12) continue;
    out.push({
      id: clip(it.id, 90),
      t: Math.round(t),
      title: clip(it.title, 140) || "Moment",
      body: clip(it.body, 200),
      tag: clip(it.tag || it.id, 90),
    });
  }
  return out;
}

// VAPID keys are created once on first use and kept in the same private store.
// (You can instead set VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY environment variables.)
export async function vapid() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  }
  const s = store();
  let keys = await s.get("vapid", { type: "json" });
  if (!keys) {
    const fresh = webpush.generateVAPIDKeys();
    try { await s.setJSON("vapid", fresh, { onlyIfNew: true }); } catch { /* another request won the race */ }
    keys = (await s.get("vapid", { type: "json" })) || fresh;
  }
  return keys;
}

export async function configureWebPush() {
  const keys = await vapid();
  const subject = process.env.VAPID_SUBJECT || process.env.URL || "mailto:reminders@example.com";
  webpush.setVapidDetails(subject, keys.publicKey, keys.privateKey);
  return keys;
}

export { webpush };
