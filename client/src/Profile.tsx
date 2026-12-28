import { formatDate } from "./dateFormatting";
import { formatRubles } from "./formatRubles";
import { API_URL } from "./apiConfig";
import { useEffect, useState } from "react";
import "./App.css";

type User = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  is_admin: boolean;
  is_regular: boolean;
  regularDiscountPercent?: number;
};

type OrderItem = {
  name: string;
  quantity: number;
  price: number | string;
};

type Order = {
  id: number;
  order_number: number;
  total: number | string;
  discount: number | string;
  order_date: string;
  delivery_date: string;
  status: string;
  items: OrderItem[];
};

function Profile() {
  const [user, setUser] = useState<User | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadProfile() {
      try {
        const userResponse = await fetch(`${API_URL}/api/auth/me`, {
          credentials: "include",
        });

        const userData = await userResponse.json();

        if (!userData.user) {
          setUser(null);
          return;
        }

        setUser(userData.user);

        const ordersResponse = await fetch(
          `${API_URL}/api/my-orders`,
          { credentials: "include" },
        );

        if (!ordersResponse.ok) {
          throw new Error("Не удалось загрузить историю заказов");
        }

        const ordersData = await ordersResponse.json();
        setOrders(ordersData);
      } catch {
        setError("Не удалось загрузить данные профиля");
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, []);

  async function logout() {
    await fetch(`${API_URL}/api/logout`, {
      method: "POST",
      credentials: "include",
    });

    window.location.href = "/";
  }

  if (loading) {
    return <div className="profile-page">Загружаем профиль...</div>;
  }

  if (!user) {
    return (
      <div className="profile-page">
        <h1>Личный кабинет</h1>
        <p>Для просмотра профиля необходимо войти в аккаунт.</p>
        <a href="/">Вернуться на главную</a>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <div className="profile-top">
        <div>
          <span className="section-label">NOVA / ACCOUNT</span>
          <h1>Личный кабинет</h1>
          <p>Информация о вашем аккаунте и покупках</p>
        </div>

        <a href="/" className="profile-back">
          ← На главную
        </a>
      </div>

      {error && <div className="error">{error}</div>}

      <section className="profile-card">
        <div className="profile-card-heading">
          <div className="profile-avatar">
            {user.name.charAt(0).toUpperCase()}
          </div>

          <div>
            <h2>{user.name}</h2>
            <span>{user.is_admin ? "Администратор" : "Покупатель"}</span>
          </div>
        </div>

        <div className="profile-details">
          <div className="profile-detail">
            <span>ID пользователя</span>
            <strong>#{user.id}</strong>
          </div>

          <div className="profile-detail">
            <span>Имя</span>
            <strong>{user.name}</strong>
          </div>

          <div className="profile-detail">
            <span>Email</span>
            <strong>{user.email}</strong>
          </div>

          <div className="profile-detail">
            <span>Телефон</span>
            <strong>{user.phone || "Не указан"}</strong>
          </div>

          <div className="profile-detail">
            <span>Роль</span>
            <strong>{user.is_admin ? "Администратор" : "Покупатель"}</strong>
          </div>

          <div className="profile-detail">
            <span>Статус покупателя</span>
            <strong>
              {user.is_regular ? "Постоянный покупатель" : "Обычный покупатель"}
            </strong>
          </div>
        </div>

        {user.is_regular && (
          <div className="profile-benefit">
            <strong>Ваша привилегия</strong>
            <span>
              {user.regularDiscountPercent == null
                ? "Вы получаете скидку на заказы."
                : `Вы получаете скидку ${user.regularDiscountPercent}% на заказы.`}
            </span>
          </div>
        )}

        <button className="profile-logout" onClick={logout}>
          Выйти из аккаунта
        </button>
      </section>

      <section className="profile-orders">
        <div className="profile-orders-heading">
          <div>
            <span className="section-label">ПОКУПКИ</span>
            <h2>История заказов</h2>
          </div>

          <span>{orders.length} заказов</span>
        </div>

        {orders.length === 0 ? (
          <div className="profile-empty">
            <h3>У вас пока нет заказов</h3>
            <p>Ваши покупки будут отображаться здесь.</p>
            <a href="/">Перейти в каталог</a>
          </div>
        ) : (
          <div className="profile-orders-list">
            {orders.map((order) => (
              <article className="profile-order" key={order.id}>
                <div className="profile-order-heading">
                  <div>
                    <span>ЗАКАЗ №{order.order_number}</span>
                    <p>Оформлен: {formatDate(order.order_date)}</p>
                  </div>

                  <strong>
                    {formatRubles(order.total)}
                  </strong>
                </div>

                <div className="profile-order-items">
                  {order.items.map((item, index) => (
                    <div className="profile-order-item" key={index}>
                      <span>{item.name}</span>
                      <span>
                        {item.quantity} шт. ×{" "}
                        {formatRubles(item.price)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="profile-order-footer">
                  <span>
                    Скидка: {formatRubles(order.discount)}
                  </span>

                  <span>Доставка: {formatDate(order.delivery_date)}</span>

                  <strong>Статус: {order.status || "В обработке"}</strong>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default Profile;
