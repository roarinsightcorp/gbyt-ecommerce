import { API_URL } from "@/lib/site";
import type { Product } from "@/types/product";

export async function fetchProduct(
  slug: string
): Promise<Product | null> {
  try {
    const response = await fetch(
      `${API_URL}/products/${encodeURIComponent(slug)}/`,
      { next: { revalidate: 300 } }
    );

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as Product;
  } catch {
    return null;
  }
}

export function productImageUrl(product: Product): string | null {
  const primary = product.primary_image;

  if (typeof primary === "string") {
    return primary || null;
  }

  if (primary?.url) {
    return primary.url;
  }

  return (
    product.media?.find((media) => media.is_active && media.url)?.url ??
    null
  );
}
