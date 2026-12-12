import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { segmentMarkup } from "@/components/segment";

// Social card for X / LinkedIn posts. Shows the reference case as an illustration
// of what MatchKaro catches, not as the result of a live check.
export const alt = "MatchKaro: 55P7L and 55P6L are one digit apart, so a Rs 37,000 gap is not a price match.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const fontDir = join(process.cwd(), "app/(desk)/fonts/og");

export default async function Image() {
  const [bold, medium] = await Promise.all([
    readFile(join(fontDir, "bricolage-grotesque-latin-700-normal.woff")),
    readFile(join(fontDir, "bricolage-grotesque-latin-500-normal.woff")),
  ]);
  const a = segmentMarkup("55P7L", "55P6L", [3]);
  const b = segmentMarkup("55P6L", "55P7L", [3]);
  const src = (svg: string) => "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
  const w = 430;
  const h = Math.round((w * a.height) / a.width);

  const panel = (label: string, seller: string, svg: string) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, color: "#8fa39a" }}>
        <span style={{ color: "#dfe7e2" }}>{label}</span>
        <span>{seller}</span>
      </div>
      <div
        style={{
          display: "flex",
          padding: "26px 30px",
          borderRadius: 24,
          background: "linear-gradient(165deg, #1c2b25, #0a120f 70%)",
          border: "1px solid rgba(255,255,255,0.07)",
        }}
      >
        <img src={src(svg)} width={w} height={h} alt="" />
      </div>
    </div>
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "#0e1714",
          color: "#dfe7e2",
          fontFamily: "Bricolage",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 34, fontWeight: 700, letterSpacing: -1 }}>
            <div style={{ width: 26, height: 34, borderRadius: 7, background: "#ffb020", display: "flex" }} />
            MatchKaro
          </div>
          <div style={{ fontSize: 22, color: "#8fa39a" }}>Built by Pipore Ninjas with Olostep</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
          {panel("Our listing", "Lahore Centre", a.svg)}
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              background: "#ff3d6e",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginTop: 34,
            }}
          >
            <svg width="30" height="30" viewBox="0 0 30 30">
              <path d="M5 11h20M5 19h20M20 4 10 26" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" />
            </svg>
          </div>
          {panel("Customer's link", "Urban Electronics", b.svg)}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 56, fontWeight: 700, letterSpacing: -2, lineHeight: 1 }}>
            Would you match a Rs 37,000 difference?
          </div>
          <div style={{ fontSize: 28, fontWeight: 500, color: "#8fa39a" }}>
            Look at the fourth character. Different TV, so it is not a price match.
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Bricolage", data: bold, weight: 700, style: "normal" },
        { name: "Bricolage", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
