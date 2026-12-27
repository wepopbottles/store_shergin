const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createAppRenderer } = require("../test-support/app-harness.cjs");

const products = [
  { id: 7, name: "Мышь", price: "200", image: "/mouse.jpg", average_rating: 0, description: "" },
  { id: 8, name: "Кабель", price: "100", image: "", average_rating: 0, description: "" },
];

function find(node, predicate) {
  if (Array.isArray(node)) {
    for (const child of node) {
      const match = find(child, predicate);
      if (match) return match;
    }
    return undefined;
  }
  if (!node?.props) return undefined;
  return predicate(node) ? node : find(node.props.children, predicate);
}

function byClass(node, className) {
  return find(node, (element) => element.props.className === className);
}

function mountCart() {
  const calls = [];
  const render = createAppRenderer(new Map([[0, products], [2, false]]), async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ order: { id: 15 }, total: 500, discount: 0 }) };
  });

  function item(id, tree = render()) {
    return find(tree, (node) => node.props.className === "cart-item" && node.key === id);
  }

  function change(id, label) {
    const button = find(byClass(item(id), "quantity"),
      (node) => node.type === "button" && node.props.children === label);
    button.props.onClick();
  }

  return {
    calls,
    add(id) {
      const card = find(render(), (node) => node.props.className === "product-card" && node.key === id);
      byClass(card, "add-button").props.onClick({ stopPropagation() {} });
    },
    increment: (id) => change(id, "+"),
    decrement: (id) => change(id, "−"),
    remove: (id) => byClass(item(id), "remove-button").props.onClick(),
    line(id) {
      const row = item(id);
      if (!row) return undefined;
      const info = byClass(row, "cart-item-info");
      return {
        name: find(info, (node) => node.type === "strong").props.children,
        price: [find(info, (node) => node.type === "span").props.children].flat().join(""),
        image: find(row, (node) => node.type === "img")?.props.src,
        quantity: find(byClass(row, "quantity"), (node) => node.type === "span").props.children,
      };
    },
    total() {
      return [find(byClass(render(), "cart-total"), (node) => node.type === "strong").props.children].flat().join("");
    },
    checkout: () => byClass(render(), "checkout-button").props.onClick(),
  };
}

test("adding a product opens the cart with its name, price, photo and quantity one", () => {
  const cart = mountCart();
  cart.add(7);
  assert.deepEqual(cart.line(7), {
    name: "Мышь", price: "200 ₽", image: "/mouse.jpg", quantity: 1,
  });
});

test("adding the same product again increases its quantity", () => {
  const cart = mountCart();
  cart.add(7);
  cart.add(7);
  assert.equal(cart.line(7).quantity, 2);
  assert.equal(cart.total(), "400 ₽");
});

test("increment changes only the selected product", () => {
  const cart = mountCart();
  cart.add(7);
  cart.add(8);
  cart.increment(8);
  assert.equal(cart.line(7).quantity, 1);
  assert.equal(cart.line(8).quantity, 2);
});

test("decrement keeps a nonzero line and recalculates the total", () => {
  const cart = mountCart();
  cart.add(7);
  cart.add(7);
  cart.decrement(7);
  assert.equal(cart.line(7).quantity, 1);
  assert.equal(cart.total(), "200 ₽");
});

test("decrement to zero removes only the selected line", () => {
  const cart = mountCart();
  cart.add(7);
  cart.add(8);
  cart.decrement(7);
  assert.equal(cart.line(7), undefined);
  assert.equal(cart.line(8).quantity, 1);
});

test("the remove button deletes the selected product only", () => {
  const cart = mountCart();
  cart.add(7);
  cart.add(8);
  cart.remove(8);
  assert.equal(cart.line(8), undefined);
  assert.equal(cart.line(7).quantity, 1);
});

test("total is the sum of the line prices multiplied by their quantities", () => {
  const cart = mountCart();
  cart.add(7);
  cart.add(7);
  cart.add(8);
  assert.equal(cart.total(), "500 ₽");
});

test("checkout sends the same product ids and quantities in one request", async () => {
  const cart = mountCart();
  cart.add(7);
  cart.increment(7);
  cart.add(8);
  await cart.checkout();
  assert.equal(cart.calls.length, 1);
  assert.match(cart.calls[0].url, /\/api\/orders$/);
  assert.equal(cart.calls[0].options.method, "POST");
  assert.deepEqual(JSON.parse(cart.calls[0].options.body), {
    items: [{ productId: 7, quantity: 2 }, { productId: 8, quantity: 1 }],
  });
});
