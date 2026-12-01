export interface AttributedOrderInput {
  orderId: string;
  orderName: string;
  orderedAt: string;
  totalPrice: string;
  currency: string;
  referrer: string | null;
  landingPage: string | null;
  firstReferrer: string | null;
}

export interface AttributionSourceTotal {
  source: string;
  orders: number;
  revenue: number;
  currency: string;
}

export interface AttributedOrder {
  orderId: string;
  orderName: string;
  source: string;
  totalPrice: number;
  currency: string;
  orderedAt: string;
}

export interface AttributionSummary {
  orders: number;
  sources: AttributionSourceTotal[];
  recent: AttributedOrder[];
}
