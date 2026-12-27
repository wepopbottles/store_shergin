const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const { dirname, resolve } = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

const serverPath = resolve(__dirname, "../server.js");
const serverSource = readFileSync(serverPath, "utf8");
const serverRequire = createRequire(serverPath);
const product = {
  name: "Клавиатура",
  description: "Механическая",
  price: "2399.50",
  unit: "компл.",
  image: "/front.jpg",
  images: ["/front.jpg", "/side.jpg"],
  specifications: { Цвет: "чёрный" },
  category: "Клавиатуры",
};
const expectedValues = [
  "Клавиатура", "Механическая", "2399.50", "компл.", "/front.jpg",
  ["/front.jpg", "/side.jpg"], { Цвет: "чёрный" }, "Клавиатуры",
];

async function saveProduct(method, body, rows = [{ id: 42 }]) {
  const calls = [];
  const handlers = new Map();
  const app = {
    use() {},
    get() {},
    post(path, ...callbacks) { handlers.set(`POST ${path}`, callbacks.at(-1)); },
    put(path, ...callbacks) { handlers.set(`PUT ${path}`, callbacks.at(-1)); },
    delete() {},
    listen() {},
  };
  const stubs = {
    "./db": {
      async query(sql, params) {
        calls.push({ sql, params: structuredClone(params) });
        return { rows };
      },
    },
    express: Object.assign(() => app, { json() {}, static() {} }),
    multer: Object.assign(() => ({ array() {} }), { diskStorage() {} }),
    bcrypt: {},
    cors() {},
    "express-session"() {},
    fs: { mkdirSync() {} },
  };
  runInNewContext(serverSource, {
    __dirname: dirname(serverPath),
    require: (name) => Object.hasOwn(stubs, name) ? stubs[name] : serverRequire(name),
    process: { env: { SESSION_SECRET: "test-only" } },
    console,
  }, { filename: serverPath });

  let status = 200;
  let response;
  const res = {
    status(code) { status = code; return this; },
    json(data) { response = structuredClone(data); },
  };
  const route = method === "POST" ? "/api/products" : "/api/products/:id";
  await handlers.get(`${method} ${route}`)({ body, params: { id: "42" } }, res);
  return { calls, status, response };
}

test("POST writes the eight supplied fields in SQL placeholder order", async () => {
  const { calls, status, response } = await saveProduct("POST", product);
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /^INSERT INTO products/);
  assert.deepEqual(calls[0].params, expectedValues);
  assert.equal(status, 200);
  assert.deepEqual(response, { id: 42 });
});

test("PUT writes the same eight fields and binds the id as parameter nine", async () => {
  const { calls, status } = await saveProduct("PUT", product);
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /WHERE id = \$9/);
  assert.deepEqual(calls[0].params, [...expectedValues, "42"]);
  assert.equal(status, 200);
});

const defaults = [
  ["POST", "unit", "", 3, "шт."],
  ["PUT", "category", "", 7, "Другое"],
  ["POST", "image", undefined, 4, null],
  ["PUT", "images", "/not-an-array.jpg", 5, []],
  ["POST", "specifications", undefined, 6, {}],
];

for (const [method, field, input, position, expected] of defaults) {
  test(`${method} supplies a default for ${field}`, async () => {
    const { calls, status } = await saveProduct(method, { ...product, [field]: input });
    const values = [...expectedValues];
    values[position] = expected;
    if (method === "PUT") values.push("42");
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].params, values);
    assert.equal(status, 200);
  });
}

test("PUT returns 404 after one query when the product does not exist", async () => {
  const { calls, status, response } = await saveProduct("PUT", product, []);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].params, [...expectedValues, "42"]);
  assert.equal(status, 404);
  assert.deepEqual(response, { message: "Товар не найден" });
});
