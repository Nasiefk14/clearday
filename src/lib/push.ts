import webpush from "web-push";
import { prisma } from "@/lib/prisma";

export type PushMessage = { title: string; body: string; url?: string };

// The public key reaches the browser as a prop from the server-rendered Settings page, so it needs no NEXT_PUBLIC_ prefix.
const { VAPID_PRIVATE_KEY, VAPID_PUBLIC_KEY, VAPID_SUBJECT } = process.env;
export const pushConfigured = Boolean(VAPID_PRIVATE_KEY && VAPID_PUBLIC_KEY);
/** Safe to show: browsers need it to subscribe. null until push is set up. */
export const vapidPublicKey = pushConfigured ? VAPID_PUBLIC_KEY! : null;
if (pushConfigured) webpush.setVapidDetails(VAPID_SUBJECT || "https://clearday-omega.vercel.app", VAPID_PUBLIC_KEY!, VAPID_PRIVATE_KEY!);

/** Sends to every phone the user turned notifications on for. Phones that unsubscribed (404/410) are forgotten. Returns how many got it. */
export async function sendPush(userId: string, message: PushMessage): Promise<number> {
  if (!pushConfigured) return 0;
  const subs = await prisma.pushSubscription.findMany({ where: { userId } });
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(message), { TTL: 60 * 60 * 12 });
      sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
      else console.error("push failed", status); // never log the endpoint or message: they're personal
    }
  }
  return sent;
}
