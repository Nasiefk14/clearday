import { timingSafeEqual } from "node:crypto";
import { runReminders } from "@/lib/reminders-job";
import { pushConfigured, sendPush } from "@/lib/push";

export const dynamic = "force-dynamic";

/** Called hourly by .github/workflows/notify.yml with "Authorization: Bearer <CRON_SECRET>". */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!pushConfigured) return Response.json({ skipped: "push keys not set" });
  return Response.json(await runReminders(new Date(), sendPush));
}
