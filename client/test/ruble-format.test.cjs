const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const ts = require("typescript");
const xlsx = require("xlsx");

const src = resolve(__dirname, "../src");
const mouse = {
  id: 7, name: "Мышь", category: "Мыши", description: "", price: "200",
  image: "", average_rating: 0, review_count: 0,
};
const order = {
  id: 1, order_number: 15, total: "120.50", discount: "2.50",
  customer: { name: "Анна", email: "anna@example.test", phone: null },
  order_date: "2026-01-02T12:00:00Z", delivery_date: "2026-01-09T12:00:00Z",
  status: "Новый", items: [],
};
const user = { name: "Анна", email: "anna@example.test", phone: null };

function load(name, states = new Map(), writeFile = () => assert.fail("Unexpected export")) {
  let index = 0;
  const jsx = (type, props) => ({ type, props });
  const react = {
    useState(initial) { return [states.get(index++) ?? initial, () => {}]; },
    useEffect() {},
  };
  function requireSource(filename) {
    const { outputText } = ts.transpileModule(readFileSync(resolve(src, filename), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    });
    const exports = {};
    new Function("require", "exports", "window", outputText)((id) => {
      if (id === "react") return react;
      if (id === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (id === "xlsx") return { ...xlsx, writeFile };
      if (id === "./apiConfig") return require("../src/apiConfig.ts");
      if (["./Admin", "./Auth", "./AdminOrders", "./Profile", "./ProductPage", "./Reviews", "./App.css"].includes(id)) return {};
      return requireSource(id + ".ts");
    }, exports, { location: { pathname: "/" } });
    return exports;
  }
  return requireSource(name);
}

function byClass(node, name) {
  if (Array.isArray(node)) {
    for (const child of node) {
      const match = byClass(child, name);
      if (match) return match;
    }
  }
  if (!node?.props) return undefined;
  return node.props.className === name ? node : byClass(node.props.children, name);
}

function text(node) {
  if (Array.isArray(node)) return node.map(text).join("");
  if (node?.props) return text(node.props.children);
  return typeof node === "string" || typeof node === "number" ? String(node) : "";
}

function catalogAndCart(quantity = 1) {
  return load("App.tsx", new Map([
    [0, [mouse]],
    [1, [{ productId: mouse.id, name: mouse.name, price: mouse.price, image: "", quantity }]],
    [2, false],
    [8, true],
  ])).default();
}

function profile() {
  return load("Profile.tsx", new Map([[0, user], [1, [order]], [2, false]])).default();
}

test("catalog shows an integer price with the ruble sign", () => {
  assert.match(text(byClass(catalogAndCart(), "product-card")), /200 ₽/);
});
test("product detail keeps the comma decimal separator", () => {
  const page = load("ProductPage.tsx", new Map([
    [0, { ...mouse, price: "120.50" }], [2, false],
  ])).default({ productId: 7 });
  assert.match(text(byClass(page, "product-detail-info")), /120,5 ₽/);
});
test("cart shows the same unit price as the catalog", () => {
  const page = catalogAndCart();
  assert.match(text(byClass(page, "product-card")), /200 ₽/);
  assert.match(text(byClass(page, "cart-item-info")), /200 ₽/);
});
test("cart groups thousands in the total", () => {
  assert.equal(text(byClass(catalogAndCart(6), "cart-total")), "Итого1\u00a0200 ₽");
});
test("profile shows the order total from the response", () => {
  assert.match(text(byClass(profile(), "profile-order-heading")), /120,5 ₽/);
});
test("profile preserves fractional discounts", () => {
  assert.match(text(byClass(profile(), "profile-order-footer")), /Скидка: 2,5 ₽/);
});
test("confirmation formats the total and discount alike", () => {
  const { formatOrderConfirmation } = load("orderConfirmation.ts");
  assert.equal(
    formatOrderConfirmation({ order: { id: 1 }, total: "120.50", discount: "2.50" }),
    "Заказ №1 оформлен. Сумма: 120,5 ₽. Скидка: 2,5 ₽.",
  );
});
test("Excel writes totals and discounts as real numeric cells", () => {
  let workbook;
  const { downloadOrdersExcel } = load("orderExport.ts", new Map(), (book) => { workbook = book; });
  downloadOrdersExcel([order]);
  const sheet = workbook.Sheets["Заказы"];
  assert.deepEqual([sheet.G2.t, sheet.G2.v], ["n", 120.5]);
  assert.deepEqual([sheet.H2.t, sheet.H2.v], ["n", 2.5]);
});
