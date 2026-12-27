import type { OrderReceipt } from "./ordersApi";

export function formatOrderConfirmation(data: OrderReceipt): string {
  let message =
    `Заказ №${data.order.id} оформлен. ` +
    `Сумма: ${Number(data.total).toLocaleString("ru-RU")} ₽.`;

  if (Number(data.discount) > 0) {
    message += ` Скидка: ${Number(data.discount).toLocaleString("ru-RU")} ₽.`;
  }

  if (data.becameRegular) {
    message +=
      " Вы стали постоянным покупателем! " +
      "В следующих заказах будет скидка 2%.";
  }

  return message;
}
