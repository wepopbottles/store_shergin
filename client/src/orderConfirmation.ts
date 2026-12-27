import { formatRubles } from "./formatRubles";
import type { OrderReceipt } from "./ordersApi";

export function formatOrderConfirmation(data: OrderReceipt): string {
  let message =
    `Заказ №${data.order.id} оформлен. ` +
    `Сумма: ${formatRubles(data.total)}.`;

  if (Number(data.discount) > 0) {
    message += ` Скидка: ${formatRubles(data.discount)}.`;
  }

  if (data.becameRegular) {
    message +=
      " Вы стали постоянным покупателем! " +
      "В следующих заказах будет скидка 2%.";
  }

  return message;
}
