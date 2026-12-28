const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const ts = require("typescript");

const { outputText } = ts.transpileModule(
  readFileSync(resolve(__dirname, "../src/Reviews.tsx"), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
);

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

const reply = (data, ok = true) => ({ ok, json: async () => data });
const flush = () => new Promise(setImmediate);

function mountReviews({
  eligibility = async () => reply({ canReview: true }),
  submission = async () => reply({}),
} = {}) {
  const requests = [];
  const state = [];
  let index;
  let effect;
  const react = {
    useState(initial) {
      const slot = index++;
      if (!(slot in state)) state[slot] = initial;
      return [state[slot], (value) => { state[slot] = value; }];
    },
    useEffect(callback) { effect ??= callback; },
  };
  const jsx = (type, props) => ({ type, props });
  const fetch = async (url, options) => {
    requests.push({ url, options });
    if (options?.method === "POST") return submission();
    if (url.endsWith("/can-review")) return eligibility();
    return reply([]);
  };
  const exports = {};
  new Function("require", "exports", "fetch", outputText)((id) => {
      if (id === "./apiConfig") return require("../src/apiConfig.ts");
    if (id === "./dateFormatting") return require("../src/dateFormatting.ts");
    if (id === "react") return react;
    if (id === "react/jsx-runtime") return { jsx, jsxs: jsx };
    throw new Error(`Unexpected import: ${id}`);
  }, exports, fetch);

  function render() {
    index = 0;
    return exports.default({ productId: 42 });
  }

  function byType(type) {
    return find(render(), (node) => node.type === type);
  }

  render();
  effect();
  return {
    requests,
    hasForm: () => Boolean(byType("form")),
    comment: () => byType("textarea")?.props.value,
    rating: () => byType("select")?.props.value,
    hasText: (text) => Boolean(find(render(), (node) => node.props.children === text)),
    edit() {
      byType("textarea").props.onChange({ target: { value: "Хороший товар" } });
      byType("select").props.onChange({ target: { value: "4" } });
    },
    submit: () => byType("form").props.onSubmit({ preventDefault() {} }),
  };
}

const reviewUrl = "http://localhost:3000/api/products/42/reviews";
const eligibilityUrl = "http://localhost:3000/api/products/42/can-review";
const checkingMessage = "Проверяем возможность оставить отзыв...";

test("loads reviews and checks eligibility once for the current product", async () => {
  const screen = mountReviews();
  await flush();
  assert.deepEqual(screen.requests, [
    { url: reviewUrl, options: undefined },
    { url: eligibilityUrl, options: { credentials: "include" } },
  ]);
});

test("shows the eligibility check while the request is pending", async () => {
  let finish;
  const screen = mountReviews({ eligibility: () => new Promise((resolve) => { finish = resolve; }) });
  assert.equal(screen.hasText(checkingMessage), true);
  assert.equal(screen.hasForm(), false);
  finish(reply({ canReview: true }));
  await flush();
  assert.equal(screen.hasText(checkingMessage), false);
});

test("shows the form when the response grants eligibility", async () => {
  const screen = mountReviews();
  await flush();
  assert.equal(screen.hasForm(), true);
});

test("hides the form when the response denies eligibility", async () => {
  const screen = mountReviews({ eligibility: async () => reply({ canReview: false }) });
  await flush();
  assert.equal(screen.hasForm(), false);
  assert.equal(screen.hasText(checkingMessage), false);
});

test("finishes the check with the form hidden after a network failure", async () => {
  const screen = mountReviews({ eligibility: async () => { throw new Error("Offline"); } });
  await flush();
  assert.equal(screen.hasForm(), false);
  assert.equal(screen.hasText(checkingMessage), false);
  assert.equal(screen.requests.filter(({ url }) => url === eligibilityUrl).length, 1);
});

test("submits once and refreshes reviews and eligibility after success", async () => {
  const screen = mountReviews();
  await flush();
  screen.edit();
  screen.requests.length = 0;
  await screen.submit();
  assert.deepEqual(screen.requests, [
    { url: reviewUrl, options: {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ rating: 4, comment: "Хороший товар" }),
    } },
    { url: reviewUrl, options: undefined },
    { url: eligibilityUrl, options: { credentials: "include" } },
  ]);
  assert.equal(screen.hasText("Отзыв добавлен"), true);
  assert.equal(screen.comment(), "");
  assert.equal(screen.rating(), "5");
});

test("preserves the draft and skips refresh when the server rejects the review", async () => {
  const screen = mountReviews({ submission: async () => reply({ message: "Отзыв уже есть" }, false) });
  await flush();
  screen.edit();
  screen.requests.length = 0;
  await screen.submit();
  assert.equal(screen.hasText("Отзыв уже есть"), true);
  assert.equal(screen.comment(), "Хороший товар");
  assert.deepEqual(screen.requests.map(({ url, options }) => [url, options?.method]), [
    [reviewUrl, "POST"],
  ]);
});

test("shows the network error without retrying the submission", async () => {
  const screen = mountReviews({ submission: async () => { throw new Error("Offline"); } });
  await flush();
  screen.edit();
  screen.requests.length = 0;
  await screen.submit();
  assert.equal(screen.hasText("Не удалось подключиться к серверу"), true);
  assert.equal(screen.comment(), "Хороший товар");
  assert.deepEqual(screen.requests.map(({ url, options }) => [url, options?.method]), [
    [reviewUrl, "POST"],
  ]);
});
