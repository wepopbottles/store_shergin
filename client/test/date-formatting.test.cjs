const assert = require("node:assert/strict");
const { test } = require("node:test");
const { load, byClass, text } = require("../test-support/render-client.cjs");

process.env.TZ = "UTC";

const order = {
  id: 10, order_number: 3, total: "120", discount: "0", status: "Новый",
  order_date: "2026-01-02T12:34:56Z", delivery_date: "2026-01-09T19:20:00Z",
  customer: { name: "Анна", email: "anna@example.test", phone: null },
  items: [],
};

function profile() {
  const user = { name: "Анна", email: "anna@example.test" };
  return load("Profile.tsx", new Map([[0, user], [1, [order]], [2, false]])).default();
}

function adminOrders() {
  return load("AdminOrders.tsx", new Map([[0, [order]], [1, false]])).default();
}

function exportOrders() {
  let result;
  const { downloadOrdersExcel } = load("orderExport.ts", new Map(), (book, filename) => {
    result = { book, filename };
  });
  downloadOrdersExcel([order]);
  return result;
}

test("profile shows the order date without the time", () => {
  const heading = text(byClass(profile(), "profile-order-heading"));
  assert.match(heading, /Оформлен: 02\.01\.2026/);
  assert.doesNotMatch(heading, /12:34/);
});

test("profile shows the delivery date in the footer", () => {
  const footer = text(byClass(profile(), "profile-order-footer"));
  assert.match(footer, /Доставка: 09\.01\.2026/);
  assert.doesNotMatch(footer, /02\.01\.2026|19:20/);
});

test("order history uses short dates for both fields", () => {
  const page = load("MyOrders.tsx", new Map([[0, [order]], [1, true]])).default();
  const row = text(byClass(page, "admin-product"));
  assert.match(row, /Дата заказа: 02\.01\.2026/);
  assert.match(row, /Доставка: 09\.01\.2026/);
  assert.doesNotMatch(row, /12:34|19:20/);
});

test("admin shows the order time as well as its date", () => {
  const info = text(byClass(adminOrders(), "orders-card-info"));
  assert.match(info, /Дата заказа: 02\.01\.2026, 12:34:56/);
});

test("admin uses a date without time for delivery", () => {
  const info = text(byClass(adminOrders(), "orders-card-info"));
  assert.match(info, /Доставка: 09\.01\.2026/);
  assert.doesNotMatch(info, /19:20/);
});

test("review shows its publication date without time", () => {
  const review = { id: 1, name: "Анна", rating: 5, created_at: "2026-02-10T07:08:09Z" };
  const screen = load("Reviews.tsx", new Map([[0, [review]]])).default({ productId: 1 });
  const rendered = text(byClass(screen, "review"));
  assert.match(rendered, /10\.02\.2026/);
  assert.doesNotMatch(rendered, /07:08/);
});

test("Excel keeps the order timestamp and the short delivery date", () => {
  const sheet = exportOrders().book.Sheets["Заказы"];
  assert.equal(sheet.E2.v, "02.01.2026, 12:34:56");
  assert.equal(sheet.F2.v, "09.01.2026");
});

test("Excel filename keeps a UTC ISO date", () => {
  const before = new Date().toISOString().slice(0, 10);
  const { filename } = exportOrders();
  const after = new Date().toISOString().slice(0, 10);
  assert.ok([before, after].some((date) => filename === `NOVA_заказы_${date}.xlsx`));
});
