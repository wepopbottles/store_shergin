const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createAppRenderer } = require("../test-support/app-harness.cjs");

function product(id, name, category, description = "") {
  return { id, name, category, description, price: "100", average_rating: 0 };
}

const products = [
  product(1, "Мышь", "Мыши"),
  product(2, "Клавиатура", "Клавиатуры", "В комплект входит мышь"),
  product(3, "Мышь беспроводная", "Мыши"),
  product(4, "Монитор", "Мониторы"),
];

function select({ items = products, query = "", category = "Все товары" } = {}) {
  const state = new Map([[0, items], [2, false], [5, true], [6, query], [7, category]]);
  const render = createAppRenderer(state, () => assert.fail("Unexpected HTTP request"));
  const ids = { catalog: [], suggestions: [] };

  function visit(node) {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!node?.props) return;
    if (node.props.className === "product-card") ids.catalog.push(node.key);
    if (node.props.className === "suggestion-item") ids.suggestions.push(node.key);
    visit(node.props.children);
  }
  visit(render());
  return ids;
}

test("empty query with all categories retains the catalog order", () => {
  assert.deepEqual(select().catalog, [1, 2, 3, 4]);
});
test("catalog matches product names regardless of case", () => {
  assert.deepEqual(select({ query: "мОНИТОР" }).catalog, [4]);
});
test("description-only matches appear in the catalog but not in suggestions", () => {
  const result = select({ query: "мышь" });
  assert.deepEqual(result.catalog, [1, 2, 3]);
  assert.deepEqual(result.suggestions, [1, 3]);
});
test("catalog excludes matching names in a different category", () => {
  assert.deepEqual(select({ query: "мышь", category: "Клавиатуры" }).catalog, [2]);
});
test("catalog excludes an item in the correct category if the text does not match", () => {
  assert.deepEqual(select({ query: "беспроводная", category: "Мыши" }).catalog, [3]);
});
test("empty query still applies the selected category", () => {
  assert.deepEqual(select({ category: "Мыши" }).catalog, [1, 3]);
});
test("suggestions trim the query while catalog search keeps its spaces", () => {
  const result = select({ query: "  Мышь  " });
  assert.deepEqual(result.suggestions, [1, 3]);
  assert.deepEqual(result.catalog, []);
});
test("suggestions keep the first five matches in input order", () => {
  const items = [7, 2, 9, 4, 1, 5].map((id) => product(id, `Мышь ${id}`, "Мыши"));
  assert.deepEqual(select({ items, query: "мышь" }).suggestions, [7, 2, 9, 4, 1]);
});
