import type { Metadata, Viewport } from "next";
import { Nunito, Space_Grotesk } from "next/font/google";
import { splashStartupImages } from "@/lib/splash";
import "./globals.css";

const grotesk = Space_Grotesk({ variable: "--font-grotesk", subsets: ["latin"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["600", "700", "800", "900"] });

export const metadata: Metadata = {
  title: "Clearday",
  description: "Know exactly when you'll be debt-free. Free, private and simple.",
  // iPhone: open full screen from the home screen, with a dark status bar and a splash screen while it starts.
  appleWebApp: { capable: true, title: "Clearday", statusBarStyle: "black", startupImage: splashStartupImages() },
  // Next only writes the newer "mobile-web-app-capable"; iPhone ignores splash images without the apple- one.
  other: { "apple-mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f5f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0d12" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${grotesk.variable} ${nunito.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
