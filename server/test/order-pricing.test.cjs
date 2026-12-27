const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

const serverPath = resolve(__dirname, "../server.js");
const serverSource = readFileSync(serverPath, "utf8");
const serverRequire = createRequire(serverPath);

async function placeOrder({ price, quantity = 1, isRegular, purchasesSum }) {
  const calls = [];
  const client = {
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.startsWith("SELECT is_regular")) return { rows: [{ is_regular: isRegular }] };
      if (sql.startsWith("SELECT id, price")) return { rows: [{ id: 7, price }] };
      if (sql.startsWith("INSERT INTO orders")) return { rows: [{ id: 15 }] };
      if (sql.includes("AS purchases_sum")) return { rows: [{ purchases_sum: purchasesSum }] };
      if (/^(BEGIN|COMMIT|ROLLBACK|INSERT INTO order_items|UPDATE users)/.test(sql)) return {};
      throw new Error(`Unexpected SQL: ${sql}`);
    },
    release() {},
  };

  let orderHandler;
  const app = {
    use() {},
    get() {},
    post(path, handler) {
      if (path === "/api/orders") orderHandler = handler;
    },
    put() {},
    delete() {},
    listen() {},
  };
  const express = Object.assign(() => app, { json() {}, static() {} });
  const multer = Object.assign(() => ({ array() {} }), { diskStorage() {} });
  const stubs = {
    "./db": { connect: async () => client },
    express,
    bcrypt: {},
    multer,
    cors() {},
    "express-session"() {},
    fs: { mkdirSync() {} },
  };
  runInNewContext(serverSource, {
    __dirname: resolve(__dirname, ".."),
    require: (name) => Object.hasOwn(stubs, name) ? stubs[name] : serverRequire(name),
    console,
    process: { env: { SESSION_SECRET: "test-only" } },
  }, { filename: serverPath });

  const user = { id: 42, is_regular: isRegular };
  let response;
  await orderHandler(
    { body: { items: [{ productId: 7, quantity }] }, session: { user } },
    { json: (body) => { response = body; } },
  );
  return {
    ...response,
    sessionRegular: user.is_regular,
    orderInsert: Array.from(calls.find(({ sql }) => sql.startsWith("INSERT INTO orders")).params),
    statusUpdates: calls.filter(({ sql }) => sql.startsWith("UPDATE users")).length,
  };
}

const cases = [
  ["new buyer pays full price", 120, 1, false, 120, 0, false],
  ["regular buyer receives 2 percent", 100, 1, true, 5200, 2, false],
  ["discount applies to the full quantity", 250, 3, true, 6000, 15, false],
  ["decimal price uses the same discount rule", 12.5, 1, true, 6000, 0.25, false],
  ["one cent below the threshold does not qualify", 100, 1, false, "4999.99", 0, false],
  ["exactly at the threshold does not qualify", 100, 1, false, "5000.00", 0, false],
  ["above threshold promotes without discounting the current order", 100, 1, false, "5000.01", 0, true],
  ["already regular buyer is not promoted again", 100, 1, true, 10000, 2, false],
];

for (const [name, price, quantity, isRegular, purchasesSum, discount, promoted] of cases) {
  test(name, async () => {
    const result = await placeOrder({ price, quantity, isRegular, purchasesSum });
    const subtotal = price * quantity;
    assert.equal(result.subtotal, subtotal);
    assert.equal(result.discount, discount);
    assert.equal(result.total, subtotal - discount);
    assert.deepEqual(result.orderInsert, [42, subtotal - discount, discount]);
    assert.equal(result.becameRegular, promoted);
    assert.equal(result.statusUpdates, Number(promoted));
    assert.equal(result.sessionRegular, isRegular || promoted);
  });
}
