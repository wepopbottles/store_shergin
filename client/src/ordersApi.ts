import { API_URL } from "./apiConfig";
type OrderItem = {
  productId: number;
  quantity: number;
};

export type OrderReceipt = {
  orderId: number;
  total: number | string;
  discount: number | string;
  becameRegular: boolean;
  regularDiscountPercent?: number;
};

type OrderResult =
  | { ok: true; receipt: OrderReceipt }
  | { ok: false; message?: string };

export async function submitOrder(items: OrderItem[]): Promise<OrderResult> {
  const response = await fetch(`${API_URL}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ items }),
  });
  const data = await response.json();

  if (!response.ok) {
    return { ok: false, message: data.message };
  }

  const { order, total, discount, becameRegular, regularDiscountPercent } = data;
  return {
    ok: true,
    receipt: { orderId: order.id, total, discount, becameRegular, regularDiscountPercent },
  };
}
