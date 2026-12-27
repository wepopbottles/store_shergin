type OrderItem = {
  name: string;
  quantity: number;
  price: string;
};

export type AdminOrderResponse = {
  id: number;
  order_number: number;
  name: string;
  email: string;
  phone: string | null;
  total: string;
  discount: string;
  order_date: string;
  delivery_date: string;
  status: string;
  items: OrderItem[];
};

type Customer = Pick<AdminOrderResponse, "name" | "email" | "phone">;

export type AdminOrder = Omit<AdminOrderResponse, keyof Customer> & {
  customer: Customer;
};

export function toAdminOrder(
  { name, email, phone, ...order }: AdminOrderResponse,
): AdminOrder {
  return { ...order, customer: { name, email, phone } };
}
