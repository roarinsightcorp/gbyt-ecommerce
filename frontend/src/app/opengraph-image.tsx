import { ImageResponse } from "next/og";

import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

export const alt = `${SITE_NAME} — Stationery, books and digital publications`;

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "linear-gradient(135deg, #ffffff 0%, #f3ecfb 55%, #e4d5f7 100%)",
          color: "#241a36",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 72,
              height: 72,
              borderRadius: 20,
              background: "#8e6bc8",
              color: "#ffffff",
              fontSize: 40,
              fontWeight: 900,
            }}
          >
            G
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 30, fontWeight: 800 }}>
              {SITE_NAME}
            </div>
            <div
              style={{
                fontSize: 16,
                letterSpacing: 4,
                color: "#75658f",
              }}
            >
              STATIONERY · BOOKS · DIGITAL
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              fontSize: 84,
              fontWeight: 900,
              lineHeight: 1,
              letterSpacing: -3,
            }}
          >
            Things worth
          </div>
          <div
            style={{
              fontSize: 84,
              fontWeight: 900,
              lineHeight: 1,
              letterSpacing: -3,
              color: "#8e6bc8",
            }}
          >
            having.
          </div>
          <div
            style={{
              marginTop: 28,
              maxWidth: 900,
              fontSize: 26,
              lineHeight: 1.4,
              color: "#5b4d75",
            }}
          >
            {SITE_DESCRIPTION}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontSize: 22,
            fontWeight: 700,
            color: "#8e6bc8",
          }}
        >
          Shop the store at gbytglobalink.com
        </div>
      </div>
    ),
    size
  );
}
