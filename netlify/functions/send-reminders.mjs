import { configureWebPush, store, webpush } from "./lib/shared.mjs";

const WINDOW_MS = 20 * 60 * 1000;      // still send a reminder up to 20 min late (e.g. after an outage)
const KEEP_SENT_MS = 48 * 3600 * 1000;
const CONCURRENCY = 15;

// Runs every minute (see config below): finds reminders that are due and pushes them.
export default async () => {
  const s = store();
  await configureWebPush();
  const now = Date.now();
  const { blobs } = await s.list({ prefix: "sub/" });
  let sentCount = 0, removed = 0;

  async function handle(key) {
    const rec = await s.get(key, { type: "json" });
    if (!rec || !rec.sub) return;
    let dirty = false;
    rec.sent = rec.sent || {};

    // tidy: drop old reminders and old "already sent" markers
    const before = (rec.items || []).length;
    rec.items = (rec.items || []).filter((i) => i.t > now - 24 * 3600 * 1000);
    if (rec.items.length !== before) dirty = true;
    for (const k of Object.keys(rec.sent)) if (now - rec.sent[k] > KEEP_SENT_MS) { delete rec.sent[k]; dirty = true; }

    const due = rec.items.filter((i) => i.t <= now && i.t > now - WINDOW_MS && !rec.sent[`${i.id}@${i.t}`]);
    for (const it of due) {
      try {
        await webpush.sendNotification(
          rec.sub,
          JSON.stringify({ title: it.title, body: it.body, tag: it.tag || it.id, url: "./", ts: it.t }),
          { TTL: 1800, urgency: "high" }
        );
        rec.sent[`${it.id}@${it.t}`] = now;
        sentCount++; dirty = true;
      } catch (e) {
        const code = e && e.statusCode;
        if (code === 404 || code === 410 || code === 401 || code === 403) {
          await s.delete(key);                       // device unsubscribed / key changed: forget it
          removed++;
          return;
        }
        console.error("push failed", code, e && e.message);   // transient: retried next minute within the window
      }
    }
    if (dirty) await s.setJSON(key, rec);
  }

  const keys = blobs.map((b) => b.key);
  for (let i = 0; i < keys.length; i += CONCURRENCY) {
    await Promise.allSettled(keys.slice(i, i + CONCURRENCY).map(handle));
  }
  console.log(`send-reminders: ${keys.length} devices, ${sentCount} sent, ${removed} removed`);
};

export const config = { schedule: "* * * * *" };
