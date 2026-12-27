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

function exportOrders(orders) {
  const output = {};
  const jsx = (type, props) => ({ type, props });
  let stateIndex = 0;
  const stubs = {
    react: {
      useState: (initial) => [([orders, false][stateIndex++] ?? initial), () => {}],
      useEffect: () => {},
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
    new Function("require", "exports", outputText)((id) => {
      if (Object.hasOwn(stubs, id)) return stubs[id];
      return load(path.resolve(path.dirname(file), id + ".ts"));
    }, exports);
    return exports;
  }
  function findButton(node) {
    if (Array.isArray(node)) return node.map(findButton).find(Boolean);
    if (node?.type === "button" && node.props.children === "↓ Скачать Excel") return node;
    return node?.props ? findButton(node.props.children) : undefined;
  }
  const screen = load(path.resolve(__dirname, "../src/AdminOrders.tsx")).default();
  findButton(screen).props.onClick();
  return output;
}

test("exports two sheets in order", () => {
  assert.deepEqual(exportOrders([order]).book.map(({ name }) => name), ["Заказы", "Состав заказов"]);
});
test("exports an empty workbook structure for an empty order list", () => {
  assert.deepEqual(exportOrders([]).book.map(({ rows }) => rows), [[], []]);
});
test("preserves order number, customer and email", () => {
  const row = exportOrders([order]).book[0].rows[0];
  assert.deepEqual([row["Номер заказа"], row.Покупатель, row.Email], [15, "Анна", order.email]);
});
test("fills in a missing phone but preserves a supplied number", () => {
  const { rows } = exportOrders([order, { ...order, phone: "+70000000000" }]).book[0];
  assert.deepEqual(rows.map((row) => row.Телефон), ["Не указан", "+70000000000"]);
});
test("exports total and discount as numbers", () => {
  const row = exportOrders([order]).book[0].rows[0];
  assert.deepEqual([row["Сумма заказа"], row.Скидка], [120.5, 2.5]);
});
test("formats the order and delivery dates in Russian locale", () => {
  const row = exportOrders([order]).book[0].rows[0];
  assert.equal(row["Дата заказа"], new Date(order.order_date).toLocaleString("ru-RU"));
  assert.equal(row["Дата доставки"], new Date(order.delivery_date).toLocaleDateString("ru-RU"));
});
test("flattens items across orders, keeping the order number and calculating line cost", () => {
  const second = { ...order, order_number: 16, items: [{ name: "Кабель", quantity: 3, price: "4.25" }] };
  const { rows } = exportOrders([order, second]).book[1];
  assert.deepEqual(rows.map((row) => [row["Номер заказа"], row.Товар, row.Стоимость]), [
    [15, "Мышь", 25], [16, "Кабель", 12.75],
  ]);
});
test("names the exported file using the UTC date", () => {
  const before = new Date().toISOString().slice(0, 10);
  const { filename } = exportOrders([order]);
  const after = new Date().toISOString().slice(0, 10);
  assert.ok([before, after].some((date) => filename === `NOVA_заказы_${date}.xlsx`));
});
