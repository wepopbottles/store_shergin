import { formatDate, formatDateTime } from "./dateFormatting";
import type { AdminOrder } from "./adminOrder";

export function buildOrderExportRows(orders: readonly AdminOrder[]) {
  // Первая вкладка — общая информация о заказах
  const orderRows = orders.map((order) => ({
    "Номер заказа": order.order_number,
    Покупатель: order.customer.name,
    Email: order.customer.email,
    Телефон: order.customer.phone || "Не указан",
    "Дата заказа": formatDateTime(order.order_date),
    "Дата доставки": formatDate(order.delivery_date),
    "Сумма заказа": Number(order.total),
    Скидка: Number(order.discount),
    Статус: order.status,
  }));

  // Вторая вкладка — товары в каждом заказе
  const itemRows = orders.flatMap((order) =>
    order.items.map((item) => ({
      "Номер заказа": order.order_number,
      Покупатель: order.customer.name,
      Товар: item.name,
      Количество: item.quantity,
      "Цена за единицу": Number(item.price),
      Стоимость: Number(item.price) * item.quantity,
    })),
  );

  return { orderRows, itemRows };
}
