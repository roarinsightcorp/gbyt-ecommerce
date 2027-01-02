import type { Metadata } from "next";

import ProductDetail from "./product-detail";
import {
  fetchProduct,
  productImageUrl,
} from "@/lib/api/server";

import { SITE_NAME, SITE_URL } from "@/lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await fetchProduct(slug);

  if (!product) {
    return {
      title: "Product unavailable",
    };
  }

  const title = product.seo_title || product.name;

  const description =
    product.seo_description ||
    product.short_description ||
    product.description ||
    `Buy ${product.name} from ${SITE_NAME}.`;

  const url = `${SITE_URL}/products/${product.slug}`;
  const image = productImageUrl(product);

  return {
    title,
    description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url,
      images: image
        ? [
            {
              url: image,
              alt: product.name,
            },
          ]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default function ProductDetailPage() {
  return <ProductDetail />;
}
