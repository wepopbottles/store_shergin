const { readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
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
  let profileHandler;
  const app = {
    use() {},
    get(path, handler) {
      if (path === "/api/auth/me") profileHandler = handler;
    },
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
  let profile;
  profileHandler({ session: { user } }, { json: (body) => { profile = body.user; } });
  return {
    ...response,
    profile,
    sessionRegular: user.is_regular,
    orderInsert: Array.from(calls.find(({ sql }) => sql.startsWith("INSERT INTO orders")).params),
    statusUpdates: calls.filter(({ sql }) => sql.startsWith("UPDATE users")).length,
  };
}

module.exports = { placeOrder };
