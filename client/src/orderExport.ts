import { buildOrderExportRows } from "./orderExportRows";
import * as XLSX from "xlsx";

import type { AdminOrder } from "./adminOrder";

export function downloadOrdersExcel(orders: readonly AdminOrder[]) {
  const { orderRows, itemRows } = buildOrderExportRows(orders);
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
