import { ImageResponse } from "next/og";

// Imagem OG por defeito (1200x630) gerada na rota /og-image.jpg,
// referenciada nos metadados de todo o site.
export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 110, fontWeight: 900 }}>
          <span style={{ color: "#0F172A" }}>Hello</span>
          <span style={{ color: "#F59E0B" }}>Camp</span>
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 24,
            fontSize: 42,
            color: "#334155",
          }}
        >
          Campos de férias em Portugal e no estrangeiro
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 36,
            fontSize: 34,
            fontWeight: 700,
            color: "#2563EB",
          }}
        >
          Verão · Natal · Páscoa · Carnaval
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 28,
            fontSize: 30,
            color: "#64748B",
          }}
        >
          www.hellocamp.pt
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
