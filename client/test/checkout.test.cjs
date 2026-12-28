const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createAppRenderer } = require("../test-support/app-harness.cjs");

const cart = [
  { productId: 7, name: "Мышь", price: "200", image: "", quantity: 2 },
  { productId: 8, name: "Кабель", price: "100", image: "", quantity: 1 },
];
const receipt = { order: { id: 15 }, total: 500, discount: 0, becameRegular: false };

function checkout(respond) {
  const states = new Map([[1, cart], [2, false], [8, true]]);
  const requests = [];
  const render = createAppRenderer(states, (url, options) => {
    requests.push({ url, options });
    return respond();
  });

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
  const screen = checkout(async () => response({ ...receipt, total: "120.50" }));
  await screen.submit();
  assert.equal(screen.message(), "Заказ №15 оформлен. Сумма: 120,5 ₽.");
  assert.equal(screen.requests.length, 1);
  assert.equal(screen.isEmpty(), true);
});

test("includes the discount from the response", async () => {
  const screen = checkout(async () => response({ ...receipt, total: 490, discount: "10" }));
  await screen.submit();
  assert.equal(screen.message(), "Заказ №15 оформлен. Сумма: 490 ₽. Скидка: 10 ₽.");
});

test("explains the new loyalty status with or without a specified rate", async () => {
  for (const [fields, expected] of [
    [{ regularDiscountPercent: 3 }, "В следующих заказах будет скидка 3%."],
    [{}, "В следующих заказах будет скидка."],
  ]) {
    const screen = checkout(async () => response({ ...receipt, becameRegular: true, ...fields }));
    await screen.submit();
    assert.equal(screen.message(),
      "Заказ №15 оформлен. Сумма: 500 ₽. Вы стали постоянным покупателем! " + expected);
    assert.equal(screen.requests.length, 1);
  }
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
