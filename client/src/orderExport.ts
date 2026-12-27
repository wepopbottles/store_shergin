import * as XLSX from "xlsx";

type OrderItem = {
  name: string;
  quantity: number;
  price: string;
};

export type Order = {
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

export function downloadOrdersExcel(orders: readonly Order[]) {
  // Первая вкладка — общая информация о заказах
  const orderRows = orders.map((order) => ({
    "Номер заказа": order.order_number,
    Покупатель: order.name,
    Email: order.email,
    Телефон: order.phone || "Не указан",
    "Дата заказа": new Date(order.order_date).toLocaleString("ru-RU"),
    "Дата доставки": new Date(order.delivery_date).toLocaleDateString(
      "ru-RU",
    ),
    "Сумма заказа": Number(order.total),
    Скидка: Number(order.discount),
    Статус: order.status,
  }));

  // Вторая вкладка — товары в каждом заказе
  const itemRows = orders.flatMap((order) =>
    order.items.map((item) => ({
      "Номер заказа": order.order_number,
      Покупатель: order.name,
      Товар: item.name,
      Количество: item.quantity,
      "Цена за единицу": Number(item.price),
      Стоимость: Number(item.price) * item.quantity,
    })),
  );

  const workbook = XLSX.utils.book_new();

  const ordersSheet = XLSX.utils.json_to_sheet(orderRows);
  const itemsSheet = XLSX.utils.json_to_sheet(itemRows);

  XLSX.utils.book_append_sheet(workbook, ordersSheet, "Заказы");
  XLSX.utils.book_append_sheet(workbook, itemsSheet, "Состав заказов");

  XLSX.writeFile(
    workbook,
    `NOVA_заказы_${new Date().toISOString().slice(0, 10)}.xlsx`,
  );
}
