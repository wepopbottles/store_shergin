const db = require("./db");
const bcrypt = require("bcrypt");
const session = require("express-session");

const express = require("express");
const cors = require("cors");

const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
  throw new Error("Set SESSION_SECRET before starting the server");
}

const app = express();
const PORT = 3000;

// Папка для фотографий
const uploadDirectory = path.join(__dirname, "uploads");

fs.mkdirSync(uploadDirectory, { recursive: true });

// Настройки сохранения фотографий
const storage = multer.diskStorage({
  destination: (req, file, callback) => {
    callback(null, uploadDirectory);
  },

  filename: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const filename = crypto.randomBytes(16).toString("hex") + extension;

    callback(null, filename);
  },
});

// Проверяем тип загружаемого файла
function imageFilter(req, file, callback) {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];

  if (allowedTypes.includes(file.mimetype)) {
    callback(null, true);
  } else {
    callback(new Error("Можно загружать только изображения"));
  }
}

const upload = multer({
  storage: storage,
  fileFilter: imageFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

function adminOnly(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({
      message: "Необходимо войти в аккаунт",
    });
  }

  if (!req.session.user.is_admin) {
    return res.status(403).json({
      message: "Доступ только для администратора",
    });
  }

  next();
}

app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  }),
);

app.use(
  session({
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000,
    },
  }),
);
app.use(express.json());

// Разрешаем сайту получать фотографии с сервера
app.use("/uploads", express.static(uploadDirectory));

// Проверка работы сервера
app.get("/", (req, res) => {
  res.send("Сервер интернет-магазина работает!");
});

// Проверка API
app.get("/api/test", (req, res) => {
  res.json({
    message: "Backend работает!",
  });
});

// Загрузка фотографий товаров
app.post(
  "/api/admin/upload-images",
  adminOnly,
  upload.array("images", 10),
  (req, res) => {
    try {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({
          message: "Выберите фотографии",
        });
      }

      const images = req.files.map((file) => `/uploads/${file.filename}`);

      res.json({
        message: "Фотографии успешно загружены",
        images: images,
      });
    } catch (error) {
      console.error(error);

      res.status(500).json({
        message: "Ошибка загрузки фотографий",
      });
    }
  },
);

app.get("/api/captcha", (req, res) => {
  const first = Math.floor(Math.random() * 10) + 1;
  const second = Math.floor(Math.random() * 10) + 1;

  req.session.captchaAnswer = first + second;

  res.json({
    question: `${first} + ${second}`,
  });
});

app.post("/api/register", async (req, res) => {
  const { name, email, phone, password, captchaAnswer } = req.body;

  if (Number(captchaAnswer) !== req.session.captchaAnswer) {
    return res.status(400).json({
      message: "Неверный ответ CAPTCHA",
    });
  }

  delete req.session.captchaAnswer;

  if (!name || !email || !password) {
    return res.status(400).json({
      message: "Заполните имя, email и пароль",
    });
  }

  try {
    const existingUser = await db.query(
      "SELECT id FROM users WHERE email = $1",
      [email],
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({
        message: "Пользователь с таким email уже существует",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await db.query(
      `INSERT INTO users (name, email, phone, password)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, phone, is_admin, is_regular`,
      [name, email.toLowerCase(), phone || null, hashedPassword],
    );

    req.session.user = result.rows[0];

    res.json({
      message: "Регистрация прошла успешно",
      user: result.rows[0],
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Ошибка регистрации" });
  }
});

app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const result = await db.query("SELECT * FROM users WHERE email = $1", [
      email.toLowerCase(),
    ]);

    if (result.rows.length === 0) {
      return res.status(400).json({
        message: "Неверный email или пароль",
      });
    }

    const user = result.rows[0];

    const passwordIsCorrect = await bcrypt.compare(password, user.password);

    if (!passwordIsCorrect) {
      return res.status(400).json({
        message: "Неверный email или пароль",
      });
    }

    delete user.password;

    req.session.user = user;

    res.json({
      message: "Вход выполнен",
      user,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Ошибка входа" });
  }
});

app.get("/api/auth/me", (req, res) => {
  if (!req.session.user) {
    return res.json({ user: null });
  }

  res.json({ user: req.session.user });
});

app.post("/api/logout", (req, res) => {
  req.session.destroy((error) => {
    if (error) {
      return res.status(500).json({
        message: "Не удалось выйти из аккаунта",
      });
    }

    res.clearCookie("connect.sid");
    res.json({ message: "Вы вышли из аккаунта" });
  });
});

app.post("/api/orders", async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({
      message: "Сначала войдите в аккаунт",
    });
  }

  const { items } = req.body;

  if (!items || items.length === 0) {
    return res.status(400).json({
      message: "Корзина пустая",
    });
  }

  const client = await db.connect();

  try {
    await client.query("BEGIN");

    const userId = req.session.user.id;

    const userResult = await client.query(
      "SELECT is_regular FROM users WHERE id = $1",
      [userId],
    );

    const isRegular = userResult.rows[0].is_regular;

    let subtotal = 0;
    const orderItems = [];

    for (const item of items) {
      const productResult = await client.query(
        "SELECT id, price FROM products WHERE id = $1",
        [item.productId],
      );

      if (productResult.rows.length === 0) {
        throw new Error("Товар не найден");
      }

      const quantity = Number(item.quantity);

      if (!Number.isInteger(quantity) || quantity < 1) {
        throw new Error("Некорректное количество товара");
      }

      const price = Number(productResult.rows[0].price);

      subtotal += price * quantity;

      orderItems.push({
        productId: item.productId,
        quantity,
        price,
      });
    }

    let discount = 0;

    if (isRegular) {
      discount = subtotal * 0.02;
    }

    const total = subtotal - discount;

    const orderResult = await client.query(
      `INSERT INTO orders
       (user_id, total, discount, delivery_date)
       VALUES ($1, $2, $3, CURRENT_DATE + 7)
       RETURNING id, total, discount, order_date, delivery_date`,
      [userId, total, discount],
    );

    const orderId = orderResult.rows[0].id;

    for (const item of orderItems) {
      await client.query(
        `INSERT INTO order_items
         (order_id, product_id, quantity, price)
         VALUES ($1, $2, $3, $4)`,
        [orderId, item.productId, item.quantity, item.price],
      );
    }

    // Получаем общую сумму покупок пользователя
    const purchasesResult = await client.query(
      `SELECT COALESCE(SUM(total + discount), 0) AS purchases_sum
       FROM orders
       WHERE user_id = $1`,
      [userId],
    );

    const purchasesSum = Number(purchasesResult.rows[0].purchases_sum);

    let becameRegular = false;

    // Если общая сумма покупок больше 5000,
    // покупатель становится постоянным
    if (!isRegular && purchasesSum > 5000) {
      await client.query("UPDATE users SET is_regular = TRUE WHERE id = $1", [
        userId,
      ]);

      becameRegular = true;
    }

    await client.query("COMMIT");

    req.session.user.is_regular = isRegular || becameRegular;

    res.json({
      message: "Заказ успешно оформлен",
      order: orderResult.rows[0],
      subtotal,
      discount,
      total,
      becameRegular,
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error(error);

    res.status(500).json({
      message: error.message || "Ошибка оформления заказа",
    });
  } finally {
    client.release();
  }
});

app.post("/api/products", adminOnly, async (req, res) => {
  const {
    name,
    description,
    price,
    unit,
    image,
    images,
    specifications,
    category,
  } = req.body;

  try {
    const result = await db.query(
      `INSERT INTO products
   (name, description, price, unit, image, images, specifications, category)
   VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
   RETURNING *`,
      [
        name,
        description,
        price,
        unit || "шт.",
        image || null,
        Array.isArray(images) ? images : [],
        specifications || {},
        category || "Другое",
      ],
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Ошибка добавления товара",
    });
  }
});

app.put("/api/products/:id", adminOnly, async (req, res) => {
  const {
    name,
    description,
    price,
    unit,
    image,
    images,
    specifications,
    category,
  } = req.body;

  try {
    const result = await db.query(
      `UPDATE products
   SET name = $1,
       description = $2,
       price = $3,
       unit = $4,
       image = $5,
       images = $6,
       specifications = $7,
       category = $8
   WHERE id = $9
   RETURNING *`,
      [
        name,
        description,
        price,
        unit || "шт.",
        image || null,
        Array.isArray(images) ? images : [],
        specifications || {},
        category || "Другое",
        req.params.id,
      ],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Товар не найден",
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Ошибка изменения товара",
    });
  }
});

app.delete("/api/products/:id", adminOnly, async (req, res) => {
  try {
    const result = await db.query(
      "DELETE FROM products WHERE id = $1 RETURNING id",
      [req.params.id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Товар не найден" });
    }

    res.json({ message: "Товар удалён" });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Не удалось удалить товар. Возможно, он уже есть в заказах.",
    });
  }
});

app.get("/api/admin/orders", adminOnly, async (req, res) => {
  try {
    const result = await db.query(`
  WITH numbered_orders AS (
    SELECT
      id,
      ROW_NUMBER() OVER (
        PARTITION BY user_id
        ORDER BY order_date, id
      ) AS order_number
    FROM orders
  )
  SELECT
    orders.id,
    numbered_orders.order_number,
    users.name,
    users.email,
    users.phone,
    orders.total,
    orders.discount,
    orders.order_date,
    orders.delivery_date,
    orders.status,
    COALESCE(
      json_agg(
        json_build_object(
          'name', products.name,
          'quantity', order_items.quantity,
          'price', order_items.price
        )
      ) FILTER (WHERE order_items.id IS NOT NULL),
      '[]'
    ) AS items
  FROM orders
  JOIN numbered_orders ON numbered_orders.id = orders.id
  JOIN users ON users.id = orders.user_id
  LEFT JOIN order_items ON order_items.order_id = orders.id
  LEFT JOIN products ON products.id = order_items.product_id
  GROUP BY orders.id, users.id, numbered_orders.order_number
  ORDER BY orders.order_date DESC
`);

    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Ошибка загрузки заказов" });
  }
});

app.get("/api/products/:id/reviews", async (req, res) => {
  try {
    const result = await db.query(
      `SELECT
         reviews.id,
         reviews.rating,
         reviews.comment,
         reviews.created_at,
         users.name
       FROM reviews
       JOIN users ON users.id = reviews.user_id
       WHERE reviews.product_id = $1
       ORDER BY reviews.created_at DESC`,
      [req.params.id],
    );

    res.json(result.rows);
  } catch (error) {
    console.error("Ошибка загрузки отзывов:", error);

    res.status(500).json({
      message: "Не удалось загрузить отзывы",
    });
  }
});

app.post("/api/products/:id/reviews", async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({
      message: "Чтобы оставить отзыв, войдите в аккаунт",
    });
  }

  const { rating, comment } = req.body;
  const numericRating = Number(rating);

  if (
    !Number.isInteger(numericRating) ||
    numericRating < 1 ||
    numericRating > 5
  ) {
    return res.status(400).json({
      message: "Оценка должна быть целым числом от 1 до 5",
    });
  }

  if (!comment || !comment.trim()) {
    return res.status(400).json({
      message: "Введите текст отзыва",
    });
  }

  try {
    const purchaseResult = await db.query(
      `SELECT 1
       FROM orders
       JOIN order_items ON order_items.order_id = orders.id
       WHERE orders.user_id = $1
         AND order_items.product_id = $2
       LIMIT 1`,
      [req.session.user.id, req.params.id],
    );

    if (purchaseResult.rows.length === 0) {
      return res.status(403).json({
        message: "Оставить отзыв могут только покупатели этого товара",
      });
    }

    const result = await db.query(
      `INSERT INTO reviews (product_id, user_id, rating, comment)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [req.params.id, req.session.user.id, numericRating, comment.trim()],
    );

    res.status(201).json({
      message: "Отзыв добавлен",
      review: result.rows[0],
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Не удалось добавить отзыв",
    });
  }
});

app.get("/api/my-orders", async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({
      message: "Необходимо войти в аккаунт",
    });
  }

  try {
    const result = await db.query(
      `WITH numbered_orders AS (
     SELECT
       id,
       ROW_NUMBER() OVER (
         PARTITION BY user_id
         ORDER BY order_date, id
       ) AS order_number
     FROM orders
   )
   SELECT
     orders.id,
     numbered_orders.order_number,
     orders.total,
     orders.discount,
     orders.order_date,
     orders.delivery_date,
     orders.status,
     COALESCE(
       json_agg(
         json_build_object(
           'name', products.name,
           'quantity', order_items.quantity,
           'price', order_items.price
         )
       ) FILTER (WHERE order_items.id IS NOT NULL),
       '[]'
     ) AS items
   FROM orders
   JOIN numbered_orders ON numbered_orders.id = orders.id
   LEFT JOIN order_items ON order_items.order_id = orders.id
   LEFT JOIN products ON products.id = order_items.product_id
   WHERE orders.user_id = $1
   GROUP BY orders.id, numbered_orders.order_number
   ORDER BY orders.order_date DESC`,
      [req.session.user.id],
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Ошибка загрузки заказов",
    });
  }
});

app.get("/api/products", async (req, res) => {
  try {
    const result = await db.query(`
      SELECT
        products.*,
        COALESCE(ROUND(AVG(reviews.rating)::numeric, 1), 0) AS average_rating,
        COUNT(reviews.id)::integer AS review_count
      FROM products
      LEFT JOIN reviews ON reviews.product_id = products.id
      GROUP BY products.id
      ORDER BY products.id
    `);

    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Ошибка загрузки товаров",
    });
  }
});

app.get("/api/products/:id", async (req, res) => {
  try {
    const result = await db.query(
      `SELECT
         products.*,
         COALESCE(ROUND(AVG(reviews.rating)::numeric, 1), 0) AS average_rating,
         COUNT(reviews.id)::integer AS review_count
       FROM products
       LEFT JOIN reviews ON reviews.product_id = products.id
       WHERE products.id = $1
       GROUP BY products.id`,
      [req.params.id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Товар не найден",
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Ошибка загрузки товара",
    });
  }
});

app.get("/api/products/:id/can-review", async (req, res) => {
  try {
    if (!req.session.user) {
      return res.json({ canReview: false });
    }

    const result = await db.query(
      `SELECT 1
       FROM orders
       JOIN order_items ON order_items.order_id = orders.id
       WHERE orders.user_id = $1
         AND order_items.product_id = $2
       LIMIT 1`,
      [req.session.user.id, req.params.id],
    );

    res.json({
      canReview: result.rows.length > 0,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Ошибка проверки покупки",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
});
