import type { ReactNode } from "react";
import localFont from "next/font/local";
import "@/styles/desk.css";

// Bricolage Grotesque, self-hosted (SIL OFL, see ./fonts/OFL.txt). Falls back to system fonts.
const sans = localFont({
  src: "./fonts/bricolage-grotesque-latin.woff2",
  variable: "--font-sans",
  weight: "200 800",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
});

export default function DeskLayout({ children }: { children: ReactNode }) {
  return <div className={sans.variable + " desk"}>{children}</div>;
}
