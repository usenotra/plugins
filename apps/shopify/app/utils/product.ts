import type { ProductNodeData } from "../types/shopify";

// Shopify returns no onlineStoreUrl while the storefront is password protected, even for published products.
export const isPublishedOnline = (product: ProductNodeData) => Boolean(product.onlineStoreUrl ?? product.publishedAt);

export const isAgentCatalogProduct = (product: ProductNodeData) =>
  product.status === "ACTIVE" && !product.isGiftCard && isPublishedOnline(product);

export const productPageUrl = (product: ProductNodeData, storeUrl: string) =>
  product.onlineStoreUrl ?? `${storeUrl}/products/${product.handle}`;
