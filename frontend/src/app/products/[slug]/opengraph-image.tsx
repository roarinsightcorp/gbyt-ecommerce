import { ImageResponse } from "next/og";

import {
  fetchProduct,
  productImageUrl,
} from "@/lib/api/server";

import { SITE_NAME } from "@/lib/site";

export const alt = `${SITE_NAME} — Product`;

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

function formatPrice(price: string) {
  const amount = Number(price);

  if (Number.isNaN(amount)) {
    return price;
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await fetchProduct(slug);

  const imageUrl = product ? productImageUrl(product) : null;

  const defaultVariant =
    product?.variants?.find((variant) => variant.is_default) ??
    product?.variants?.[0];

  const title = product?.name ?? SITE_NAME;

  const description =
    product?.short_description ??
    product?.description ??
    "Stationery, books and digital publications from GBYT Global Links.";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background:
            "linear-gradient(135deg, #ffffff 0%, #f3ecfb 55%, #e4d5f7 100%)",
          color: "#241a36",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: 520,
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 48,
            background: "#efe5fa",
          }}
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={title}
              width={420}
              height={420}
              style={{
                objectFit: "contain",
                borderRadius: 28,
                background: "#ffffff",
              }}
            />
          ) : (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 240,
                height: 240,
                borderRadius: 48,
                background: "#8e6bc8",
                color: "#ffffff",
                fontSize: 120,
                fontWeight: 900,
              }}
            >
              G
            </div>
          )}
        </div>

        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 60px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 52,
                height: 52,
                borderRadius: 14,
                background: "#8e6bc8",
                color: "#ffffff",
                fontSize: 28,
                fontWeight: 900,
              }}
            >
              G
            </div>
            <div style={{ fontSize: 24, fontWeight: 800 }}>
              {SITE_NAME}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            {product?.category?.name && (
              <div
                style={{
                  fontSize: 18,
                  fontWeight: 700,
                  letterSpacing: 3,
                  textTransform: "uppercase",
                  color: "#8e6bc8",
                }}
              >
                {product.category.name}
              </div>
            )}

            <div
              style={{
                marginTop: 12,
                fontSize: 52,
                fontWeight: 900,
                lineHeight: 1.1,
                letterSpacing: -1.5,
              }}
            >
              {title}
            </div>

            <div
              style={{
                marginTop: 20,
                fontSize: 24,
                lineHeight: 1.4,
                color: "#5b4d75",
                maxHeight: 135,
                overflow: "hidden",
              }}
            >
              {description.slice(0, 180)}
            </div>

            {defaultVariant?.price && (
              <div
                style={{
                  marginTop: 24,
                  fontSize: 34,
                  fontWeight: 900,
                  color: "#8e6bc8",
                }}
              >
                {formatPrice(defaultVariant.price)}
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: 20,
              fontWeight: 700,
              color: "#75658f",
            }}
          >
            Shop at gbytglobalink.com
          </div>
        </div>
      </div>
    ),
    size
  );
}
