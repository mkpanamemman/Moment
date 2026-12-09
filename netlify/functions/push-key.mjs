import { json, vapid } from "./lib/shared.mjs";

// GET /api/push-key -> { publicKey }   (the app needs this to subscribe this device)
export default async () => {
  try {
    const { publicKey } = await vapid();
    return json({ publicKey });
  } catch (e) {
    console.error("push-key failed", e);
    return json({ error: "unavailable" }, 500);
  }
};

export const config = { path: "/api/push-key" };
