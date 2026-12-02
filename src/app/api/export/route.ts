import { requireUserId } from "@/auth";
import { exportData } from "@/lib/data";

/** "Download my data": the signed-in user's data as a JSON file. */
export async function GET() {
  const data = await exportData(await requireUserId());
  const day = data.exportedAt.slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="clearday-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
