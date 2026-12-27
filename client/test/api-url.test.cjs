const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

const src = resolve(__dirname, "../src");
const configuredUrl = process.env.TEST_API_URL;
const expectedBase = (configuredUrl ?? "http://localhost:3000").replace(/\/+$/, "");
const user = { id: 1, name: "Анна", email: "anna@example.test", is_admin: true };
const photo = { id: 42, name: "Товар", price: "100", image: "/photo.jpg", average_rating: 0 };
const flush = () => new Promise(setImmediate);

function createClient(entry, props = {}, initialStates = []) {
  const requests = [];
  const states = initialStates.slice();
  const effects = [];
  let index = 0;
  const react = {
    useState(initial) {
      const slot = index++;
      if (!(slot in states)) states[slot] = initial;
      return [states[slot], (value) => { states[slot] = value; }];
    },
    useEffect(effect) { effects.push(effect); },
    useRef: (initial) => ({ current: initial }),
  };
  const jsx = (type, props) => ({ type, props });
  async function fetch(url, options) {
    const { pathname } = new URL(url);
    requests.push({ url, options });
    const data = pathname.endsWith("/auth/me") ? { user }
      : pathname === "/api/products" ? [photo]
      : pathname === "/api/products/42" ? photo
      : pathname.endsWith("/can-review") ? { canReview: true }
      : options?.method === "POST" ? { order: { id: 8 }, total: 100 }
      : [];
    return { ok: true, json: async () => data };
  }
  function load(filename) {
    const source = readFileSync(resolve(src, filename), "utf8")
      .replaceAll("import.meta.env", "__viteEnv");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    });
    const exports = {};
    new Function("require", "exports", "fetch", "window", "__viteEnv", outputText)((id) => {
      if (id === "react") return react;
      if (id === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (id === "./App.css" || ["./Reviews", "./Auth", "./Profile", "./AdminOrders", "./Admin", "./ProductPage"].includes(id)) return {};
      if (id === "xlsx") return {};
      return load(id + ".ts");
    }, exports, fetch, { location: { pathname: "/" } }, { VITE_API_URL: configuredUrl });
    return exports;
  }

  function render() {
    index = 0;
    return component.default(props);
  }

  const component = load(entry);
  return {
    requests, render, component,
    async mount() {
      render();
      for (const effect of effects.splice(0)) effect();
      await flush();
    },
  };
}

function find(node, predicate) {
  if (Array.isArray(node)) {
    for (const child of node) {
      const match = find(child, predicate);
      if (match) return match;
    }
  }
  if (!node?.props) return undefined;
  return predicate(node) ? node : find(node.props.children, predicate);
}

test("catalog loads from the chosen API base", async () => {
  const client = createClient("App.tsx");
  await client.mount();
  assert.deepEqual(client.requests.map(({ url }) => url), [expectedBase + "/api/products"]);
});

test("product page uses the correct path and product id", async () => {
  const client = createClient("ProductPage.tsx", { productId: 42 });
  await client.mount();
  assert.deepEqual(client.requests.map(({ url }) => url), [expectedBase + "/api/products/42"]);
});

test("profile loads user and orders with credentials", async () => {
  const client = createClient("Profile.tsx");
  await client.mount();
  assert.deepEqual(client.requests, ["/api/auth/me", "/api/my-orders"].map((path) => ({
    url: expectedBase + path, options: { credentials: "include" },
  })));
});

test("admin order list uses the configured origin and credentials", async () => {
  const client = createClient("AdminOrders.tsx");
  await client.mount();
  assert.deepEqual(client.requests, [{
    url: expectedBase + "/api/admin/orders", options: { credentials: "include" },
  }]);
});

test("checkout posts the same payload to the chosen API base", async () => {
  const client = createClient("ordersApi.ts");
  const items = [{ productId: 42, quantity: 2 }];
  await client.component.submitOrder(items);
  assert.deepEqual(client.requests, [{
    url: expectedBase + "/api/orders",
    options: { method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ items }) },
  }]);
});

test("review list and eligibility use the same API base", async () => {
  const client = createClient("Reviews.tsx", { productId: 42 });
  await client.mount();
  assert.deepEqual(client.requests, [
    { url: expectedBase + "/api/products/42/reviews", options: undefined },
    { url: expectedBase + "/api/products/42/can-review", options: { credentials: "include" } },
  ]);
});

test("review submission keeps the method, product id and payload", async () => {
  const client = createClient("Reviews.tsx", { productId: 42 }, [[], "4", "Удобно"]);
  await client.mount();
  const form = find(client.render(), (node) => node.type === "form");
  await form.props.onSubmit({ preventDefault() {} });
  const [request] = client.requests.filter(({ options }) => options?.method === "POST");
  assert.equal(request.url, expectedBase + "/api/products/42/reviews");
  assert.equal(request.options.credentials, "include");
  assert.deepEqual(JSON.parse(request.options.body), { rating: 4, comment: "Удобно" });
});

test("admin resolves relative photo paths and leaves absolute URLs intact", async () => {
  for (const [image, expected] of [
    ["/photo.jpg", expectedBase + "/photo.jpg"],
    ["https://cdn.example.test/photo.jpg", "https://cdn.example.test/photo.jpg"],
  ]) {
    photo.image = image;
    const client = createClient("Admin.tsx");
    await client.mount();
    const edit = find(client.render(), (node) => node.type === "button" && node.props.children === "Изменить");
    edit.props.onClick();
    const preview = find(client.render(), (node) => node.type === "img" && node.props.alt === "Фотография товара 1");
    assert.equal(preview.props.src, expected);
  }
});
