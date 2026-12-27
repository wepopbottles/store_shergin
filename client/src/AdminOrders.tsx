import { useEffect, useState } from "react";
import * as XLSX from "xlsx";

type OrderItem = {
  name: string;
  quantity: number;
  price: string;
};

type Order = {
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

function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedOrder, setExpandedOrder] = useState<number | null>(null);

  useEffect(() => {
    fetchOrders();
  }, []);

  async function fetchOrders() {
    try {
      const response = await fetch("http://localhost:3000/api/admin/orders", {
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Не удалось загрузить заказы");
        return;
      }

      setOrders(data);
    } catch {
      setError("Не удалось подключиться к серверу");
    } finally {
      setLoading(false);
    }
  }

  function downloadExcel() {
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

  if (loading) {
    return <div className="admin-orders-page">Загружаем заказы...</div>;
  }

  return (
    <main className="admin-orders-page">
      <div className="admin-orders-heading">
        <div>
          <span className="section-label">NOVA / АДМИНИСТРИРОВАНИЕ</span>
          <h1>Заказы покупателей</h1>
          <p>Просмотр и выгрузка заказов интернет-магазина.</p>
        </div>

        <div className="admin-orders-actions">
          <button
            className="orders-back-button"
            onClick={() => (window.location.href = "/admin")}
          >
            ← В панель
          </button>

          <button
            className="orders-excel-button"
            onClick={downloadExcel}
            disabled={orders.length === 0}
          >
            ↓ Скачать Excel
          </button>
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="orders-summary">
        <div className="orders-summary-card">
          <span>Всего заказов</span>
          <strong>{orders.length}</strong>
        </div>

        <div className="orders-summary-card">
          <span>Общая сумма заказов</span>
          <strong>
            {orders
              .reduce((sum, order) => sum + Number(order.total), 0)
              .toLocaleString("ru-RU")}{" "}
            ₽
          </strong>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="orders-empty">
          <h3>Заказов пока нет</h3>
          <p>Когда покупатели оформят заказы, они появятся здесь.</p>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order) => (
            <section className="orders-card" key={order.id}>
              <div className="orders-card-top">
                <div>
                  <span className="orders-number">
                    ЗАКАЗ №{order.order_number} — {order.name}
                  </span>
                  <h3>{order.name}</h3>
                  <p>{order.email}</p>
                  <p>{order.phone || "Телефон не указан"}</p>
                </div>

                <div className="orders-card-total">
                  <strong>
                    {Number(order.total).toLocaleString("ru-RU")} ₽
                  </strong>
                  <span>{order.status}</span>
                </div>
              </div>

              <div className="orders-card-info">
                <span>
                  Дата заказа:{" "}
                  {new Date(order.order_date).toLocaleString("ru-RU")}
                </span>
                <span>
                  Доставка:{" "}
                  {new Date(order.delivery_date).toLocaleDateString("ru-RU")}
                </span>
                <span>
                  Скидка: {Number(order.discount).toLocaleString("ru-RU")} ₽
                </span>
              </div>

              <button
                className="orders-details-button"
                onClick={() =>
                  setExpandedOrder(expandedOrder === order.id ? null : order.id)
                }
              >
                {expandedOrder === order.id
                  ? "Скрыть товары ↑"
                  : `Состав заказа (${order.items.length}) ↓`}
              </button>

              {expandedOrder === order.id && (
                <div className="orders-items">
                  {order.items.map((item, index) => (
                    <div className="orders-item" key={index}>
                      <span>{item.name}</span>
                      <span>{item.quantity} шт.</span>
                      <strong>
                        {(Number(item.price) * item.quantity).toLocaleString(
                          "ru-RU",
                        )}{" "}
                        ₽
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </main>
  );
}

export default AdminOrders;
