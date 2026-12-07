import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { splashFor, splashSizes } from "@/lib/splash";

// Built once at deploy time, one PNG per iPhone screen size.
export const dynamic = "force-static";
export const generateStaticParams = () => splashSizes().map((size) => ({ size }));

export async function GET(_req: Request, { params }: RouteContext<"/splash/[size]">) {
  const screen = splashFor((await params).size);
  if (!screen) return new Response(null, { status: 404 });
  const u = screen.dpr; // 1 point in pixels
  // Only the letters of "clearday", cut from Space Grotesk Bold (SIL Open Font License).
  const font = await readFile(join(process.cwd(), "src/app/splash/space-grotesk-700-clearday.ttf"));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#0b0d12", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 * u, marginTop: -40 * u }}>
          <svg viewBox="0 0 256 256" width={112 * u} height={112 * u}>
            <path d="M60 150a68 68 0 0 1 136 0" fill="none" stroke="#c6ff3d" strokeWidth={26} />
            <rect x="16" y="166" width="224" height="24" rx="12" fill="#c6ff3d" />
          </svg>
          <span style={{ color: "#fff", fontSize: 30 * u, fontFamily: "Space Grotesk", letterSpacing: -0.6 * u }}>clearday</span>
        </div>
      </div>
    ),
    { width: screen.w * u, height: screen.h * u, fonts: [{ name: "Space Grotesk", data: font, weight: 700 }] },
  );
}
