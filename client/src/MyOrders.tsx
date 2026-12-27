import { API_URL } from "./apiConfig";
import { useEffect, useState } from "react";

type OrderItem = {
  name: string;
  quantity: number;
  price: string;
};

type Order = {
  id: number;
  total: string;
  discount: string;
  order_date: string;
  delivery_date: string;
  status: string;
  items: OrderItem[];
};

function MyOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch(`${API_URL}/api/auth/me`, {
      credentials: "include",
    })
      .then((response) => response.json())
      .then((data) => {
        if (!data.user) {
          return;
        }

        setIsLoggedIn(true);

        return fetch(`${API_URL}/api/my-orders`, {
          credentials: "include",
        });
      })
      .then((response) => {
        if (response && response.ok) {
          return response.json();
        }

        return null;
      })
      .then((data) => {
        if (data) {
          setOrders(data);
        }
      })
      .catch(() => setMessage("Не удалось загрузить заказы"));
  }, []);

  if (!isLoggedIn) {
    return null;
  }

  return (
    <section className="my-orders">
      <h2>Мои заказы</h2>

      {message && <p>{message}</p>}

      {orders.length === 0 && !message && <p>У вас пока нет заказов</p>}

      {orders.map((order) => (
        <div className="admin-product" key={order.id}>
          <strong>Заказ №{order.id}</strong>

          <p>
            Дата заказа:{" "}
            {new Date(order.order_date).toLocaleDateString("ru-RU")}
          </p>

          <p>
            Доставка:{" "}
            {new Date(order.delivery_date).toLocaleDateString("ru-RU")}
          </p>

          <p>Статус: {order.status}</p>

          <p>Товары:</p>

          <ul>
            {order.items.map((item, index) => (
              <li key={index}>
                {item.name} — {item.quantity} шт. ×{" "}
                {Number(item.price).toLocaleString("ru-RU")} ₽
              </li>
            ))}
          </ul>

          {Number(order.discount) > 0 && (
            <p>Скидка: {Number(order.discount).toLocaleString("ru-RU")} ₽</p>
          )}

          <strong>
            Итого: {Number(order.total).toLocaleString("ru-RU")} ₽
          </strong>
        </div>
      ))}
    </section>
  );
}

export default MyOrders;
