import type { ArticleNode, ProductNode, ShopInfo, StoreIndex } from "../schemas/shopify";

export type ShopInfoData = typeof ShopInfo.Type;
export type ProductNodeData = typeof ProductNode.Type;
export type ArticleNodeData = typeof ArticleNode.Type;
export type StoreIndexData = typeof StoreIndex.Type;

export interface VerifiedWebhook {
  shop: string;
  topic: string;
}
