const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const order = {
  order_number: 15, name: "Анна", email: "anna@example.test", phone: null,
  order_date: "2026-01-02T12:00:00Z", delivery_date: "2026-01-09T12:00:00Z",
  total: "120.50", discount: "2.50", status: "Новый",
  items: [{ name: "Мышь", quantity: 2, price: "12.50" }],
};

async function mountOrders(orders, ok = true) {
  const output = {};
  const jsx = (type, props) => ({ type, props });
  let stateIndex = 0;
  let loadEffect;
  const states = [];
  const requests = [];
  const fetch = async (url, options) => {
    requests.push({ url, options });
    return { ok, json: async () => orders };
  };
  const stubs = {
    react: {
      useState(initial) {
        const index = stateIndex++;
        if (!(index in states)) states[index] = initial;
        return [states[index], (value) => { states[index] = value; }];
      },
      useEffect(callback) {
        loadEffect ??= callback;
      },
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    xlsx: {
      utils: {
        book_new: () => [],
        json_to_sheet: (rows) => rows,
        book_append_sheet: (book, rows, name) => book.push({ name, rows }),
      },
      writeFile: (book, filename) => Object.assign(output, { book, filename }),
    },
  };
  function load(file) {
    const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    });
    const exports = {};
    new Function("require", "exports", "fetch", outputText)((id) => {
      if (id === "./apiConfig") return require("../src/apiConfig.ts");
      if (Object.hasOwn(stubs, id)) return stubs[id];
      return load(path.resolve(path.dirname(file), id + ".ts"));
    }, exports, fetch);
    return exports;
  }
  function findAll(node, predicate) {
    if (Array.isArray(node)) return node.flatMap((child) => findAll(child, predicate));
    if (!node?.props) return [];
    const children = findAll(node.props.children, predicate);
    return predicate(node) ? [node, ...children] : children;
  }
  const App = load(path.resolve(__dirname, "../src/AdminOrders.tsx")).default;
  App();
  loadEffect();
  await new Promise(setImmediate);
  stateIndex = 0;
  const screen = App();
  const byClass = (className) => findAll(screen, (node) => node.props.className === className);
  const [button] = byClass("orders-excel-button");

  return {
    requests,
    cards: byClass("orders-card").map((card) =>
      findAll(card, (node) => node.type === "h3" || node.type === "p")
        .slice(0, 3).map((node) => node.props.children),
    ),
    error: byClass("error")[0]?.props.children,
    exportDisabled: button.props.disabled,
    export() {
      button.props.onClick();
      return output;
    },
  };
}

async function exportOrders(orders) {
  return (await mountOrders(orders)).export();
}

test("exports two sheets in order", async () => {
  assert.deepEqual((await exportOrders([order])).book.map(({ name }) => name), ["Заказы", "Состав заказов"]);
});
test("exports empty sheets for an empty list and no item rows for an order without items", async () => {
  assert.deepEqual((await exportOrders([])).book.map(({ rows }) => rows), [[], []]);
  const { book } = await exportOrders([{ ...order, items: [] }]);
  assert.equal(book[0].rows.length, 1);
  assert.deepEqual(book[1].rows, []);
});
test("preserves order number, status, customer and email", async () => {
  const row = (await exportOrders([order])).book[0].rows[0];
  assert.deepEqual([row["Номер заказа"], row.Статус, row.Покупатель, row.Email],
    [15, "Новый", "Анна", order.email]);
});
test("fills in a missing phone but preserves a supplied number", async () => {
  const { rows } = (await exportOrders([order, { ...order, phone: "+70000000000" }])).book[0];
  assert.deepEqual(rows.map((row) => row.Телефон), ["Не указан", "+70000000000"]);
});
test("exports total and discount as numbers", async () => {
  const row = (await exportOrders([order])).book[0].rows[0];
  assert.deepEqual([row["Сумма заказа"], row.Скидка], [120.5, 2.5]);
});
test("formats the order and delivery dates in Russian locale", async () => {
  const row = (await exportOrders([order])).book[0].rows[0];
  assert.equal(row["Дата заказа"], new Date(order.order_date).toLocaleString("ru-RU"));
  assert.equal(row["Дата доставки"], new Date(order.delivery_date).toLocaleDateString("ru-RU"));
});
test("flattens items across orders, keeping the order number and calculating line cost", async () => {
  const second = { ...order, order_number: 16, items: [{ name: "Кабель", quantity: 3, price: "4.25" }] };
  const { rows } = (await exportOrders([order, second])).book[1];
  assert.deepEqual(rows.map((row) => [row["Номер заказа"], row.Товар, row.Стоимость]), [
    [15, "Мышь", 25], [16, "Кабель", 12.75],
  ]);
});
test("names the exported file using the UTC date", async () => {
  const before = new Date().toISOString().slice(0, 10);
  const { filename } = await exportOrders([order]);
  const after = new Date().toISOString().slice(0, 10);
  assert.ok([before, after].some((date) => filename === `NOVA_заказы_${date}.xlsx`));
});

const customerOrder = { ...order, id: 1, phone: "+70000000000" };
const anotherOrder = {
  ...order, id: 2, order_number: 16, name: "Иван", email: "ivan@example.test",
  phone: "+71111111111",
};

test("loads orders once and displays all customer contacts", async () => {
  const screen = await mountOrders([customerOrder]);
  assert.deepEqual(screen.requests, [{
    url: "http://localhost:3000/api/admin/orders",
    options: { credentials: "include" },
  }]);
  assert.deepEqual(screen.cards, [["Анна", order.email, customerOrder.phone]]);
});

for (const phone of [null, ""]) {
  test(`uses the card fallback for phone ${JSON.stringify(phone)}`, async () => {
    const screen = await mountOrders([{ ...customerOrder, phone }]);
    assert.deepEqual(screen.cards, [["Анна", order.email, "Телефон не указан"]]);
  });
}

test("cards keep the contacts of two customers separate", async () => {
  const screen = await mountOrders([customerOrder, anotherOrder]);
  assert.deepEqual(screen.cards, [
    ["Анна", order.email, customerOrder.phone],
    ["Иван", anotherOrder.email, anotherOrder.phone],
  ]);
});

test("exports all customer contacts on the orders sheet", async () => {
  const row = (await exportOrders([customerOrder])).book[0].rows[0];
  assert.deepEqual([row.Покупатель, row.Email, row.Телефон], [
    customerOrder.name, customerOrder.email, customerOrder.phone,
  ]);
});

test("exports the report fallback when the customer has no phone", async () => {
  const row = (await exportOrders([order])).book[0].rows[0];
  assert.equal(row.Телефон, "Не указан");
});

test("exports each line item with the correct order and customer", async () => {
  const rows = (await exportOrders([customerOrder, anotherOrder])).book[1].rows;
  assert.deepEqual(rows.map((row) => [row["Номер заказа"], row.Покупатель]), [
    [15, "Анна"], [16, "Иван"],
  ]);
});

test("shows a server error and disables export", async () => {
  const screen = await mountOrders({ message: "Заказы недоступны" }, false);
  assert.equal(screen.error, "Заказы недоступны");
  assert.equal(screen.exportDisabled, true);
  assert.deepEqual(screen.cards, []);
  assert.equal(screen.requests.length, 1);
});
