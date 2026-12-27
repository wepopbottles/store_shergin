const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const ts = require("typescript");

const source = readFileSync(resolve(__dirname, "../src/Admin.tsx"), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});

function renderAdmin(products = []) {
  const states = [];
  const effects = [];
  const refs = [];
  const created = [];
  const revoked = [];
  const requests = [];
  let stateIndex, effectIndex, refIndex, dirty, tree;
  const item = { id: 1, name: "Товар", price: "10", images: products };
  const jsx = (type, props) => ({ type, props });
  const react = {
    useState(initial) {
      const index = stateIndex++;
      if (!(index in states)) states[index] = initial;
      return [states[index], (value) => {
        states[index] = typeof value === "function" ? value(states[index]) : value;
        dirty = true;
      }];
    },
    useRef(initial) {
      const index = refIndex++;
      return refs[index] ??= { current: initial };
    },
    useEffect(run, deps) {
      const index = effectIndex++;
      const previous = effects[index];
      if (!previous || deps.some((dep, i) => !Object.is(previous.deps[i], dep))) {
        effects[index] = { deps, run, cleanup: previous?.cleanup };
      }
    },
  };
  const exports = {};
  const url = {
    createObjectURL(file) {
      const value = `blob:${file.name}/${created.length + 1}`;
      created.push(value);
      return value;
    },
    revokeObjectURL(value) { revoked.push(value); },
  };
  const fetch = async (url, options) => {
    requests.push({ url, options });
    const body = url.endsWith("/me") ? { user: { is_admin: true } }
      : url.endsWith("/upload-images") ? { images: ["/uploaded.jpg"] }
      : options?.method ? {} : [item];
    return { ok: true, json: async () => body };
  };
  new Function("require", "exports", "URL", "fetch", outputText)((id) => {
      if (id === "./apiConfig") return require("../src/apiConfig.ts");
      if (id === "./formatRubles") return require("../src/formatRubles.ts");
    if (id === "react") return react;
    if (id === "react/jsx-runtime") return { jsx, jsxs: jsx };
    if (id === "./productSpecifications") {
      const modulePath = resolve(__dirname, "../src/productSpecifications.ts");
      return require(modulePath);
    }
    throw new Error(`Unexpected import: ${id}`);
  }, exports, url, fetch);

  function render() {
    do {
      dirty = false;
      stateIndex = effectIndex = refIndex = 0;
      tree = exports.default();
      for (const effect of effects) {
        if (!effect.run) continue;
        effect.cleanup?.();
        effect.cleanup = effect.run();
        effect.run = null;
      }
    } while (dirty);
  }
  function findAll(predicate, node) {
    if (Array.isArray(node)) return node.flatMap((child) => findAll(predicate, child));
    return node?.props ? [
      ...(predicate(node) ? [node] : []),
      ...findAll(predicate, node.props.children),
    ] : [];
  }
  return {
    created, revoked, requests,
    async mount() { render(); await new Promise(setImmediate); render(); },
    select(...names) {
      const target = { value: "selected", files: names.map((name) => new File(["image"], name)) };
      findAll((node) => node.props.type === "file", tree)[0].props.onChange({ target });
      render();
      return target.value;
    },
    previews() {
      return findAll((node) => node.type === "img" && node.props.alt?.startsWith("Новая"), tree)
        .map((node) => node.props.src);
    },
    click(label, index = 0) {
      findAll((node) => node.type === "button" && node.props.children === label, tree)[index].props.onClick();
      render();
    },
    unmount() { for (const effect of effects) effect.cleanup?.(); },
    enterSpecifications(value) {
      findAll((node) => node.type === "textarea" && typeof node.props.placeholder === "string"
        && node.props.placeholder.includes("характеристики"), tree)[0].props.onChange({ target: { value } });
      render();
    },
    async save() {
      await findAll((node) => node.type === "form", tree)[0].props.onSubmit({ preventDefault() {} });
      render();
    },
  };
}

async function setup(images) {
  const admin = renderAdmin(images);
  await admin.mount();
  return admin;
}

test("shows a preview and resets the file input", async () => {
  const admin = await setup();
  assert.equal(admin.select("front.jpg"), "");
  assert.match(admin.previews()[0], /^blob:front.jpg\//);
});

test("appends photos in selection order", async () => {
  const admin = await setup();
  admin.select("front.jpg");
  admin.select("side.jpg");
  assert.deepEqual(admin.previews().map((url) => url.split("/")[0]), ["blob:front.jpg", "blob:side.jpg"]);
});

test("removing the first photo keeps the remaining matching preview", async () => {
  const admin = await setup();
  admin.select("front.jpg", "side.jpg");
  admin.click("Удалить");
  assert.deepEqual(admin.previews().map((url) => url.split("/")[0]), ["blob:side.jpg"]);
});

test("allows ten photos but rejects an eleventh", async () => {
  const admin = await setup();
  admin.select(...Array.from({ length: 10 }, (_, i) => `${i}.jpg`));
  admin.select("extra.jpg");
  assert.equal(admin.previews().length, 10);
  assert.ok(admin.created.every((url) => !url.includes("extra.jpg")));
});

test("counts stored photos towards the limit", async () => {
  const admin = await setup(Array.from({ length: 9 }, (_, i) => `/${i}.jpg`));
  admin.click("Изменить");
  admin.select("front.jpg", "side.jpg");
  assert.deepEqual(admin.previews(), []);
  admin.select("front.jpg");
  assert.equal(admin.previews().length, 1);
});

test("cancelling edit clears previews and releases their URLs", async () => {
  const admin = await setup();
  admin.click("Изменить");
  admin.select("front.jpg");
  const [preview] = admin.previews();
  admin.click("Отмена");
  assert.deepEqual(admin.previews(), []);
  assert.ok(admin.revoked.includes(preview));
});

test("uploads only the remaining selected file and clears its preview", async () => {
  const admin = await setup();
  admin.select("front.jpg", "side.jpg");
  admin.click("Удалить");
  await admin.save();
  const uploads = admin.requests.filter(({ url }) => url.endsWith("/upload-images"));
  assert.equal(uploads.length, 1);
  assert.deepEqual(uploads[0].options.body.getAll("images").map(({ name }) => name), ["side.jpg"]);
  assert.deepEqual(admin.previews(), []);
});

test("unmount releases every allocated object URL", async () => {
  const admin = await setup();
  admin.select("front.jpg");
  admin.select("side.jpg");
  admin.unmount();
  assert.deepEqual([...admin.revoked].sort(), [...admin.created].sort());
});

const specificationCases = [
  ["empty input", "", {}],
  ["one specification", "Бренд: Samsung", { Бренд: "Samsung" }],
  ["surrounding spaces", "  Бренд  :  Samsung  ", { Бренд: "Samsung" }],
  ["missing separator", "Samsung", {}],
  ["empty key", ": Samsung", {}],
  ["empty value", "Бренд:   ", {}],
  ["colon inside the value", "Формат: 16:9", { Формат: "16:9" }],
  ["duplicate key", "Цвет: белый\nЦвет: чёрный", { Цвет: "чёрный" }],
];

for (const [name, input, expected] of specificationCases) {
  test(`specifications preserve the expected payload for ${name}`, async () => {
    const admin = await setup();
    admin.enterSpecifications(input);
    await admin.save();
    const saves = admin.requests.filter(({ options }) => options?.method === "POST");
    assert.equal(saves.length, 1);
    assert.deepEqual(JSON.parse(saves[0].options.body).specifications, expected);
  });
}
