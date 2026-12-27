import { useEffect, useState } from "react";
import MyOrders from "./MyOrders";
import Admin from "./Admin";
import Auth from "./Auth";
import ProductPage from "./ProductPage";
import AdminOrders from "./AdminOrders";
import "./App.css";
import Profile from "./Profile";

type Product = {
  id: number;
  name: string;
  category: string;
  description: string;
  price: string;
  unit: string;
  image: string;
  average_rating: number | string;
  review_count: number;
};

type CartItem = {
  product: Product;
  quantity: number;
};

const categories = [
  "Все товары",
  "Смартфоны",
  "Ноутбуки",
  "Наушники",
  "Клавиатуры",
  "Мыши",
  "Мониторы",
  "Умные часы",
  "Телевизоры",
  "Фотоаппараты",
  "Портативные колонки",
  "Бытовая техника",
  "Другое",
];

function getCategory(product: Product) {
  const name = product.name.toLowerCase();

  if (name.includes("науш")) return "Наушники";
  if (name.includes("клав")) return "Клавиатуры";
  if (name.includes("мыш")) return "Мыши";
  if (name.includes("монитор")) return "Мониторы";

  return "Другое";
}

type AppUser = {
  id: number;
  name: string;
  email: string;
  is_admin: boolean;
  is_regular: boolean;
};

function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Все товары");

  const [cartOpen, setCartOpen] = useState(false);
  const [orderMessage, setOrderMessage] = useState("");
  const [ordering, setOrdering] = useState(false);

  useEffect(() => {
    fetch("http://localhost:3000/api/products")
      .then((response) => {
        if (!response.ok) {
          throw new Error("Ошибка загрузки");
        }

        return response.json();
      })
      .then((data) => {
        setProducts(data);
      })
      .catch(() => {
        setError("Не удалось загрузить товары");
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  function addToCart(product: Product) {
    setCart((currentCart) => {
      const existingItem = currentCart.find(
        (item) => item.product.id === product.id,
      );

      if (existingItem) {
        return currentCart.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }

      return [...currentCart, { product, quantity: 1 }];
    });

    setCartOpen(true);
  }

  function changeQuantity(productId: number, amount: number) {
    setCart((currentCart) =>
      currentCart
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + amount }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }

  function removeFromCart(productId: number) {
    setCart((currentCart) =>
      currentCart.filter((item) => item.product.id !== productId),
    );
  }

  const total = cart.reduce(
    (sum, item) => sum + Number(item.product.price) * item.quantity,
    0,
  );

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(search.toLowerCase()) ||
      product.description.toLowerCase().includes(search.toLowerCase());

    const matchesCategory =
      selectedCategory === "Все товары" ||
      product.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const suggestions = products
    .filter((product) =>
      product.name.toLowerCase().includes(search.trim().toLowerCase()),
    )
    .slice(0, 5);

  async function createOrder() {
    setOrderMessage("");

    try {
      setOrdering(true);

      const response = await fetch("http://localhost:3000/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          items: cart.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setOrderMessage(data.message || "Ошибка оформления заказа");
        return;
      }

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

      setOrderMessage(message);
      setCart([]);
    } catch {
      setOrderMessage("Не удалось подключиться к серверу");
    } finally {
      setOrdering(false);
    }
  }

  // Если открыли отдельную страницу админки
  if (window.location.pathname === "/admin/orders") {
    return <AdminOrders />;
  }

  if (window.location.pathname === "/admin") {
    return <Admin />;
  }

  if (window.location.pathname === "/profile") {
    return <Profile />;
  }

  if (window.location.pathname.startsWith("/product/")) {
    const productId = Number(window.location.pathname.split("/")[2]);

    return <ProductPage productId={productId} />;
  }

  return (
    <div className="app">
      <header className="header">
        <a href="/" className="logo">
          <span className="logo-icon">N</span>
          <span>NOVA</span>
        </a>

        <div className="search-container">
          <div className="header-search">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Найти товар..."
              value={search}
              onFocus={() => setSuggestionsOpen(true)}
              onChange={(event) => {
                setSearch(event.target.value);
                setSuggestionsOpen(true);
              }}
              onBlur={() => {
                setTimeout(() => setSuggestionsOpen(false), 150);
              }}
            />
          </div>

          {suggestionsOpen && search.trim() && (
            <div className="search-suggestions">
              {suggestions.length > 0 ? (
                suggestions.map((product) => (
                  <button
                    key={product.id}
                    className="suggestion-item"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      window.location.href = `/product/${product.id}`;
                    }}
                  >
                    {product.image ? (
                      <img src={product.image} alt={product.name} />
                    ) : (
                      <span className="suggestion-placeholder">✦</span>
                    )}

                    <span>{product.name}</span>
                  </button>
                ))
              ) : (
                <div className="suggestion-empty">Товары не найдены</div>
              )}
            </div>
          )}
        </div>

        <div className="header-right">
          <Auth onUserChange={setCurrentUser} />

          <button className="cart-button" onClick={() => setCartOpen(true)}>
            <span>♧</span>
            Корзина
            <span className="cart-count">{cartCount}</span>
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-content">
            <span className="hero-label">Магазин техники NOVA</span>

            <h1>
              Техника,
              <br />
              которая делает
              <br />
              <span>больше.</span>
            </h1>

            <p>
              Устройства для работы, учёбы и отдыха. Выбирай то, что подходит
              именно тебе.
            </p>

            <button
              className="hero-button"
              onClick={() =>
                document
                  .getElementById("catalog")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              Смотреть каталог →
            </button>
          </div>

          <div className="hero-decoration">
            <div className="hero-circle">
              <div className="hero-inner-circle">
                <span>N</span>
              </div>
            </div>
            <span className="hero-small-text">TECHNOLOGY / 2026</span>
          </div>
        </section>

        <section className="catalog" id="catalog">
          <div className="section-heading">
            <div>
              <span className="section-label">НАШ АССОРТИМЕНТ</span>
              <h2>Каталог товаров</h2>
            </div>

            <span className="products-count">
              {filteredProducts.length} товаров
            </span>
          </div>

          <div className="catalog-tools">
            <div className="categories">
              {categories.map((category) => (
                <button
                  key={category}
                  className={
                    selectedCategory === category
                      ? "category active"
                      : "category"
                  }
                  onClick={() => setSelectedCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>

            <div className="mobile-search">
              <input
                type="text"
                placeholder="Поиск товаров..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>

          {loading && <div className="empty-state">Загружаем товары...</div>}

          {error && <div className="error">{error}</div>}

          {!loading && !error && filteredProducts.length === 0 && (
            <div className="empty-state">
              <h3>Товары не найдены</h3>
              <p>Попробуй изменить поисковый запрос.</p>
            </div>
          )}

          {!loading && !error && (
            <div className="products">
              {filteredProducts.map((product) => (
                <div
                  className="product-card"
                  key={product.id}
                  onClick={() => {
                    window.location.href = `/product/${product.id}`;
                  }}
                >
                  <div className="product-image">
                    {product.image ? (
                      <img src={product.image} alt={product.name} />
                    ) : (
                      <div className="product-placeholder">
                        <span>✦</span>
                        <small>NOVA</small>
                      </div>
                    )}

                    <span className="product-category">
                      {product.category}
                    </span>
                  </div>

                  <div className="product-info">
                    <h3>{product.name}</h3>

                    <p className="product-description">{product.description}</p>

                    <div className="product-rating">
                      <span className="rating-stars">
                        {"★".repeat(Math.round(Number(product.average_rating)))}
                        {"☆".repeat(
                          5 - Math.round(Number(product.average_rating)),
                        )}
                      </span>

                      <span className="rating-count">
                        ({product.review_count})
                      </span>
                    </div>

                    <div className="product-bottom">
                      <div className="product-price">
                        <strong>
                          {Number(product.price).toLocaleString("ru-RU")} ₽
                        </strong>
                        <span>за {product.unit || "шт."}</span>
                      </div>

                      <button
                        className="add-button"
                        onClick={(event) => {
                          event.stopPropagation();
                          addToCart(product);
                        }}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="footer">
          <div className="logo">
            <span className="logo-icon">N</span>
            <span>NOVA</span>
          </div>

          <p>Техника для твоего мира</p>

          {currentUser?.is_admin && (
            <button
              className="admin-link"
              onClick={() => window.open("/admin", "_blank")}
            >
              Панель администратора
            </button>
          )}
        </footer>
      </main>

      {cartOpen && (
        <div className="cart-overlay" onClick={() => setCartOpen(false)}>
          <aside
            className="cart-drawer"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="cart-header">
              <div>
                <span className="section-label">ВАШИ ПОКУПКИ</span>
                <h2>Корзина</h2>
              </div>

              <button
                className="close-button"
                onClick={() => setCartOpen(false)}
              >
                ×
              </button>
            </div>

            {orderMessage && (
              <div className="order-message">{orderMessage}</div>
            )}

            {cart.length === 0 ? (
              <div className="cart-empty">
                <span>♧</span>
                <h3>Корзина пуста</h3>
                <p>Добавь товары из каталога.</p>

                <button onClick={() => setCartOpen(false)}>
                  Вернуться в каталог
                </button>
              </div>
            ) : (
              <>
                <div className="cart-items">
                  {cart.map((item) => (
                    <div className="cart-item" key={item.product.id}>
                      <div className="cart-item-image">
                        {item.product.image ? (
                          <img
                            src={item.product.image}
                            alt={item.product.name}
                          />
                        ) : (
                          <span>✦</span>
                        )}
                      </div>

                      <div className="cart-item-info">
                        <strong>{item.product.name}</strong>

                        <span>
                          {Number(item.product.price).toLocaleString("ru-RU")} ₽
                        </span>

                        <div className="quantity">
                          <button
                            onClick={() => changeQuantity(item.product.id, -1)}
                          >
                            −
                          </button>

                          <span>{item.quantity}</span>

                          <button
                            onClick={() => changeQuantity(item.product.id, 1)}
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <button
                        className="remove-button"
                        onClick={() => removeFromCart(item.product.id)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>

                <div className="cart-footer">
                  <div className="cart-total">
                    <span>Итого</span>
                    <strong>{total.toLocaleString("ru-RU")} ₽</strong>
                  </div>

                  <button
                    className="checkout-button"
                    onClick={createOrder}
                    disabled={ordering}
                  >
                    {ordering ? "Оформляем..." : "Оформить заказ"}
                  </button>

                  <p>Доставка рассчитывается при оформлении заказа.</p>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

export default App;
