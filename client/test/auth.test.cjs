const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

const { outputText } = ts.transpileModule(
  readFileSync(resolve(__dirname, "../src/Auth.tsx"), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
);
const user = { id: 1, name: "Анна", email: "anna@example.test" };
const root = "http://localhost:3000";
const flush = () => new Promise(setImmediate);

function find(node, predicate) {
  if (Array.isArray(node)) {
    for (const child of node) {
      const result = find(child, predicate);
      if (result) return result;
    }
    return undefined;
  }
  if (!node?.props) return undefined;
  return predicate(node) ? node : find(node.props.children, predicate);
}

function mountAuth({ session = null, rejectLogin = false } = {}) {
  const requests = [];
  const userChanges = [];
  const states = [];
  const dependencies = [];
  const effects = [];
  let stateIndex, effectIndex;
  const react = {
    useState(initial) {
      const index = stateIndex++;
      if (!(index in states)) states[index] = initial;
      return [states[index], (value) => { states[index] = value; }];
    },
    useEffect(effect, deps) {
      const index = effectIndex++;
      if (!dependencies[index] || deps.some((value, i) => !Object.is(value, dependencies[index][i]))) {
        dependencies[index] = deps;
        effects.push(effect);
      }
    },
  };
  const jsx = (type, props) => ({ type, props });
  const fetch = async (url, options) => {
    requests.push({ url, options });
    const path = new URL(url).pathname;
    let data;
    if (path === "/api/auth/me") data = { user: session };
    else if (path === "/api/captcha") data = { question: "1 + 1" };
    else if (path === "/api/login" && rejectLogin) {
      return { ok: false, json: async () => ({ message: "Вход отклонён" }) };
    } else if (path === "/api/login" || path === "/api/register") data = { user };
    else if (path === "/api/logout") data = {};
    else throw new Error(`Unexpected request: ${url}`);
    return { ok: true, json: async () => data };
  };
  const exports = {};
  new Function("require", "exports", "fetch", outputText)((id) => {
    if (id === "react") return react;
    if (id === "react/jsx-runtime") return { jsx, jsxs: jsx };
    if (id === "./apiConfig") return require("../src/apiConfig.ts");
    throw new Error(`Unexpected import: ${id}`);
  }, exports, fetch);

  function render() {
    stateIndex = effectIndex = 0;
    const tree = exports.default({ onUserChange: (value) => userChanges.push(value) });
    for (const effect of effects.splice(0)) effect();
    return tree;
  }

  function byClass(className) {
    return find(render(), (node) => node.props.className === className);
  }

  render();
  return {
    requests,
    userChanges,
    byClass,
    click(className) { return byClass(className).props.onClick(); },
    fill(placeholder, value) {
      find(render(), (node) => node.props.placeholder === placeholder)
        .props.onChange({ target: { value } });
    },
    form() { return find(render(), (node) => node.type === "form"); },
    submit() { return this.form().props.onSubmit({ preventDefault() {} }); },
  };
}

async function guest(options) {
  const screen = mountAuth(options);
  await flush();
  screen.click("profile-button");
  return screen;
}

function assertPost(screen, path, data) {
  const requests = screen.requests.filter(({ options }) => options?.method === "POST");
  assert.equal(requests.length, 1);
  const [{ url, options }] = requests;
  assert.equal(url, root + path);
  assert.equal(options.credentials, "include");
  if (data) assert.deepEqual(JSON.parse(options.body), data);
}

test("loads the current user once with session credentials", async () => {
  const screen = mountAuth({ session: user });
  await flush();
  assert.deepEqual(screen.requests, [{ url: root + "/api/auth/me", options: { credentials: "include" } }]);
  assert.deepEqual(screen.userChanges, [user]);
});

test("reports null once when there is no session", async () => {
  const screen = mountAuth();
  await flush();
  assert.equal(screen.requests.length, 1);
  assert.deepEqual(screen.userChanges, [null]);
});

test("a guest opens the login form without an extra request", async () => {
  const screen = await guest();
  assert.ok(screen.form());
  assert.equal(screen.byClass("profile-submit").props.children, "Войти");
  assert.equal(screen.requests.length, 1);
});

test("switching to registration requests one CAPTCHA", async () => {
  const screen = await guest();
  screen.click("profile-switch");
  screen.form();
  await flush();
  assert.deepEqual(screen.requests.slice(1), [
    { url: root + "/api/captcha", options: { credentials: "include" } },
  ]);
  assert.equal(screen.byClass("profile-submit").props.children, "Зарегистрироваться");
});

test("login posts once and notifies the parent", async () => {
  const screen = await guest();
  screen.fill("Email", user.email);
  screen.fill("Пароль", "test-password");
  await screen.submit();
  assertPost(screen, "/api/login", { email: user.email, password: "test-password" });
  assert.deepEqual(screen.userChanges, [null, user]);
});

test("registration posts the form once and notifies the parent", async () => {
  const screen = await guest();
  screen.click("profile-switch");
  const inputs = { Имя: user.name, Email: user.email, Телефон: "+70000000000", Пароль: "test-password", Ответ: "2" };
  for (const [placeholder, value] of Object.entries(inputs)) screen.fill(placeholder, value);
  await flush();
  await screen.submit();
  assertPost(screen, "/api/register", {
    name: user.name, email: user.email, phone: inputs.Телефон, password: inputs.Пароль, captchaAnswer: inputs.Ответ,
  });
  assert.deepEqual(screen.userChanges, [null, user]);
});

test("a rejected login shows the error and keeps current user state", async () => {
  const screen = await guest({ rejectLogin: true });
  await screen.submit();
  assertPost(screen, "/api/login", { email: "", password: "" });
  assert.equal(screen.byClass("profile-message").props.children, "Вход отклонён");
  assert.deepEqual(screen.userChanges, [null]);
  assert.ok(screen.form());
});

test("logout posts once, clears the current user and closes the panel", async () => {
  const screen = await guest();
  await screen.submit();
  screen.requests.length = 0;
  await screen.click("profile-logout");
  assertPost(screen, "/api/logout");
  assert.deepEqual(screen.userChanges, [null, user, null]);
  assert.equal(screen.byClass("profile-dropdown"), undefined);
});
