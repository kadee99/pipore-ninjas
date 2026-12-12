import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "@/styles/desk.css";
import { Motion } from "@/components/motion";

// Bricolage Grotesque, self-hosted (SIL OFL, see ./fonts/OFL.txt). Falls back to system fonts.
const sans = localFont({
  src: "./fonts/bricolage-grotesque-latin.woff2",
  variable: "--font-sans",
  weight: "200 800",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
});

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;

export const metadata: Metadata = {
  metadataBase: new URL(site ? "https://" + site : "http://127.0.0.1:3000"),
  title: "MatchKaro | Check the digit before you match the price",
  description:
    "A price-match desk for electronics showrooms. MatchKaro reads both listings with Olostep, checks the exact model and lays out honest ways to keep the sale.",
  openGraph: {
    title: "MatchKaro | Check the digit before you match the price",
    description: "55P7L and 55P6L are one digit apart. MatchKaro checks the model with Olostep before anyone promises a price.",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#e8ebe5" };

export default function DeskLayout({ children }: { children: ReactNode }) {
  return (
    <div className={sans.variable + " desk"}>
      {children}
      <Motion />
    </div>
  );
}
