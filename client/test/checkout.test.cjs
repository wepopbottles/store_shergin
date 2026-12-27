const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const ts = require("typescript");

const src = resolve(__dirname, "../src");
const cart = [
  { product: { id: 7, name: "Мышь", price: "200" }, quantity: 2 },
  { product: { id: 8, name: "Кабель", price: "100" }, quantity: 1 },
];
const receipt = { order: { id: 15 }, total: 500, discount: 0, becameRegular: false };

function checkout(respond) {
  const states = new Map([[1, cart], [2, false], [8, true]]);
  const requests = [];
  let stateIndex;
  const jsx = (type, props) => ({ type, props });
  const fetch = (url, options) => {
    requests.push({ url, options });
    return respond();
  };
  const react = {
    useState(initial) {
      const index = stateIndex++;
      if (!states.has(index)) states.set(index, initial);
      return [states.get(index), (value) => states.set(index, value)];
    },
    useEffect() {},
  };
  function load(filename) {
    const { outputText } = ts.transpileModule(readFileSync(resolve(src, filename), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    });
    const exports = {};
    new Function("require", "exports", "fetch", "window", outputText)((id) => {
      if (id === "react") return react;
      if (id === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (id === "./ordersApi" || id === "./orderConfirmation") return load(id + ".ts");
      if (["./MyOrders", "./Admin", "./Auth", "./ProductPage", "./AdminOrders", "./Profile", "./App.css"].includes(id)) return {};
      throw new Error(`Unexpected import: ${id}`);
    }, exports, fetch, { location: { pathname: "/" } });
    return exports;
  }
  const { default: App } = load("App.tsx");

  function find(predicate, node) {
    if (Array.isArray(node)) {
      for (const child of node) {
        const match = find(predicate, child);
        if (match) return match;
      }
      return undefined;
    }
    if (!node?.props) return undefined;
    return predicate(node) ? node : find(predicate, node.props.children);
  }

  function render() {
    stateIndex = 0;
    return App();
  }

  function byClass(name) {
    return find((node) => node.props.className === name, render());
  }

  return {
    requests,
    submit: () => byClass("checkout-button").props.onClick(),
    pending: () => byClass("checkout-button").props.disabled,
    isEmpty: () => Boolean(byClass("cart-empty")),
    message: () => byClass("order-message")?.props.children,
  };
}

function response(body = receipt, ok = true) {
  return { ok, json: async () => body };
}

test("sends exactly one authenticated POST with product identifiers and quantities", async () => {
  const screen = checkout(async () => response());
  await screen.submit();
  assert.equal(screen.requests.length, 1);
  const [{ url, options }] = screen.requests;
  assert.equal(url, "http://localhost:3000/api/orders");
  assert.equal(options.method, "POST");
  assert.equal(options.credentials, "include");
  assert.equal(options.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(options.body), {
    items: [{ productId: 7, quantity: 2 }, { productId: 8, quantity: 1 }],
  });
});

test("keeps the cart while the request is pending", async () => {
  let finish;
  const screen = checkout(() => new Promise((resolve) => { finish = resolve; }));
  const pending = screen.submit();
  assert.equal(screen.pending(), true);
  assert.equal(screen.isEmpty(), false);
  finish(response());
  await pending;
  assert.equal(screen.isEmpty(), true);
});

test("shows the order number and amount and clears the cart on success", async () => {
  const screen = checkout(async () => response());
  await screen.submit();
  assert.equal(screen.message(), "Заказ №15 оформлен. Сумма: 500 ₽.");
  assert.equal(screen.isEmpty(), true);
});

test("includes the discount from the response", async () => {
  const screen = checkout(async () => response({ ...receipt, total: 490, discount: "10" }));
  await screen.submit();
  assert.equal(screen.message(), "Заказ №15 оформлен. Сумма: 490 ₽. Скидка: 10 ₽.");
});

test("explains that the new loyalty status applies to future orders", async () => {
  const screen = checkout(async () => response({ ...receipt, becameRegular: true }));
  await screen.submit();
  assert.match(screen.message(), /В следующих заказах будет скидка 2%\./);
});

test("displays the server error and preserves the cart", async () => {
  const screen = checkout(async () => response({ message: "Товар не найден" }, false));
  await screen.submit();
  assert.equal(screen.message(), "Товар не найден");
  assert.equal(screen.isEmpty(), false);
  assert.equal(screen.pending(), false);
});

test("shows the fallback when the server provides no error message", async () => {
  const screen = checkout(async () => response({}, false));
  await screen.submit();
  assert.equal(screen.message(), "Ошибка оформления заказа");
  assert.equal(screen.isEmpty(), false);
});

test("does not retry a network failure and restores the checkout button", async () => {
  const screen = checkout(async () => { throw new Error("Offline"); });
  await screen.submit();
  assert.equal(screen.requests.length, 1);
  assert.equal(screen.message(), "Не удалось подключиться к серверу");
  assert.equal(screen.isEmpty(), false);
  assert.equal(screen.pending(), false);
});
