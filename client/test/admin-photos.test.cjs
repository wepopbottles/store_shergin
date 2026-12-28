const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const ts = require("typescript");
const { load } = require("../test-support/render-client.cjs");

const source = readFileSync(resolve(__dirname, "../src/Admin.tsx"), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
});

function renderAdmin(products = [], catalog) {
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
      : options?.method ? {} : (catalog ?? [item]);
    return { ok: true, json: async () => body };
  };
  new Function("require", "exports", "URL", "fetch", outputText)((id) => {
      if (id === "./apiConfig") return require("../src/apiConfig.ts");
      if (id === "./formatRubles") return require("../src/formatRubles.ts");
    if (id === "react") return react;
    if (id === "react/jsx-runtime") return { jsx, jsxs: jsx };
    if (id === "./productForm") return require("../src/productForm.ts");
    if (id === "./productSavePayload") return load("productSavePayload.ts");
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
    field(placeholder, value) {
      const [field] = findAll((node) => node.props.placeholder === placeholder, tree);
      if (value === undefined) return field.props.value;
      field.props.onChange({ target: { value } });
      render();
    },
    selectedCategory() {
      return findAll((node) => node.type === "select", tree)[0].props.value;
    },
    specificationText() {
      return findAll((node) => node.type === "textarea" &&
        node.props.placeholder?.includes("характеристики"), tree)[0].props.value;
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

const editableProducts = [
  { id: 1, name: "Мышь", description: "Проводная", price: "200", specifications: { Цвет: "чёрный", Вес: "80 г" } },
  { id: 2, name: "Кабель", description: "USB", price: "100", unit: "компл.", category: "Другое" },
];

async function setupProductForm() {
  const admin = renderAdmin([], editableProducts);
  await admin.mount();
  return admin;
}

function writes(admin) {
  return admin.requests.filter(({ options }) => ["POST", "PUT"].includes(options?.method));
}

test("edit action fills the product form without writing to the API", async () => {
  const admin = await setupProductForm();
  admin.click("Изменить");
  assert.deepEqual(["Название", "Описание", "Цена"].map((field) => admin.field(field)),
    ["Мышь", "Проводная", "200"]);
  assert.deepEqual(writes(admin), []);
});

test("edit form supplies the default unit and category", async () => {
  const admin = await setupProductForm();
  admin.click("Изменить");
  assert.equal(admin.field("Единица измерения"), "шт.");
  assert.equal(admin.selectedCategory(), "Другое");
});

test("edit form presents structured specifications as text", async () => {
  const admin = await setupProductForm();
  admin.click("Изменить");
  assert.equal(admin.specificationText(), "Цвет: чёрный\nВес: 80 г");
});

test("changing the name preserves the other fields", async () => {
  const admin = await setupProductForm();
  admin.click("Изменить");
  admin.field("Название", "Новая мышь");
  assert.deepEqual(["Название", "Описание", "Цена"].map((field) => admin.field(field)),
    ["Новая мышь", "Проводная", "200"]);
  assert.deepEqual(writes(admin), []);
});

test("switching products fills and saves the second product", async () => {
  const admin = await setupProductForm();
  admin.click("Изменить", 0);
  admin.field("Название", "Черновик");
  admin.click("Изменить", 1);
  assert.equal(admin.field("Название"), "Кабель");
  await admin.save();
  assert.deepEqual(writes(admin).map(({ url, options }) => [url, options.method]),
    [["http://localhost:3000/api/products/2", "PUT"]]);
});

test("cancel resets the form without writing", async () => {
  const admin = await setupProductForm();
  admin.click("Изменить");
  admin.click("Отмена");
  assert.deepEqual(["Название", "Описание", "Цена"].map((field) => admin.field(field)), ["", "", ""]);
  assert.deepEqual(writes(admin), []);
});

test("saving an edit sends one PUT with the modified fields", async () => {
  const admin = await setupProductForm();
  admin.click("Изменить");
  admin.field("Название", "Новая мышь");
  await admin.save();
  const [request] = writes(admin);
  assert.equal(writes(admin).length, 1);
  assert.equal(request.options.method, "PUT");
  assert.equal(request.url, "http://localhost:3000/api/products/1");
  const { name, description, price } = JSON.parse(request.options.body);
  assert.deepEqual({ name, description, price }, { name: "Новая мышь", description: "Проводная", price: 200 });
});

test("saving after cancellation creates a new product without the previous id", async () => {
  const admin = await setupProductForm();
  admin.click("Изменить");
  admin.click("Отмена");
  admin.field("Название", "Новый товар");
  admin.field("Цена", "50");
  await admin.save();
  const [request] = writes(admin);
  assert.equal(writes(admin).length, 1);
  assert.equal(request.options.method, "POST");
  assert.equal(request.url, "http://localhost:3000/api/products");
  assert.equal(JSON.parse(request.options.body).name, "Новый товар");
});

async function openProductForm(fields) {
  const admin = renderAdmin([], [{ id: 7, name: "Монитор", price: "100", ...fields }]);
  await admin.mount();
  admin.click("Изменить");
  return admin;
}

test("editing copies the product name and a zero price", async () => {
  const form = await openProductForm({ name: "Экран", price: "0" });
  assert.equal(form.field("Название"), "Экран");
  assert.equal(form.field("Цена"), "0");
});

test("editing copies the product description", async () => {
  const form = await openProductForm({ description: "Экран для работы" });
  assert.equal(form.field("Описание"), "Экран для работы");
});

test("editing initializes a missing description to an empty string", async () => {
  const form = await openProductForm({});
  assert.equal(form.field("Описание"), "");
});

test("editing preserves the unit and defaults an empty unit", async () => {
  const custom = await openProductForm({ unit: "компл." });
  const empty = await openProductForm({ unit: "" });
  assert.equal(custom.field("Единица измерения"), "компл.");
  assert.equal(empty.field("Единица измерения"), "шт.");
});

test("editing preserves the category and defaults an empty category", async () => {
  const custom = await openProductForm({ category: "Мониторы" });
  const empty = await openProductForm({ category: "" });
  assert.equal(custom.selectedCategory(), "Мониторы");
  assert.equal(empty.selectedCategory(), "Другое");
});

test("editing formats specifications on separate lines in order", async () => {
  const form = await openProductForm({ specifications: { Цвет: "чёрный", Частота: "60 Гц" } });
  assert.equal(form.specificationText(), "Цвет: чёрный\nЧастота: 60 Гц");
});

test("editing leaves empty and absent specifications blank", async () => {
  const missing = await openProductForm({});
  const empty = await openProductForm({ specifications: {} });
  assert.equal(missing.specificationText(), "");
  assert.equal(empty.specificationText(), "");
});

test("editing preserves colons inside specification values", async () => {
  const form = await openProductForm({ specifications: { Формат: "16:9" } });
  assert.equal(form.specificationText(), "Формат: 16:9");
});

async function productSaveBody(admin, method = "POST") {
  await admin.save();
  const requests = writes(admin).filter(({ url }) => /\/api\/products(?:\/\d+)?$/.test(url));
  assert.equal(requests.length, 1);
  assert.equal(requests[0].options.method, method);
  return JSON.parse(requests[0].options.body);
}

test("save payload sends the current name and description", async () => {
  const admin = await setup();
  admin.field("Название", "Монитор");
  admin.field("Описание", "Панель 27 дюймов");
  const { name, description } = await productSaveBody(admin);
  assert.deepEqual({ name, description }, { name: "Монитор", description: "Панель 27 дюймов" });
});

test("save payload preserves the product unit and category on edit", async () => {
  const admin = await openProductForm({ unit: "компл.", category: "Мониторы" });
  const { unit, category } = await productSaveBody(admin, "PUT");
  assert.deepEqual({ unit, category }, { unit: "компл.", category: "Мониторы" });
});

test("save payload converts a decimal price to a number", async () => {
  const admin = await setup();
  admin.field("Цена", "125.5");
  assert.equal((await productSaveBody(admin)).price, 125.5);
});

test("save payload preserves a numeric zero price", async () => {
  const admin = await openProductForm({ price: "0" });
  assert.equal((await productSaveBody(admin, "PUT")).price, 0);
});

test("save payload has no primary image when there are no photos", async () => {
  const admin = await setup();
  const { image, images } = await productSaveBody(admin);
  assert.equal(image, null);
  assert.deepEqual(images, []);
});

test("save payload keeps photo order and uses the first photo as primary", async () => {
  const admin = await setup(["/front.jpg", "/side.jpg"]);
  admin.click("Изменить");
  admin.select("new.jpg");
  const { image, images } = await productSaveBody(admin, "PUT");
  assert.equal(image, "/front.jpg");
  assert.deepEqual(images, ["/front.jpg", "/side.jpg", "/uploaded.jpg"]);
});

test("save payload serializes multiple specifications", async () => {
  const admin = await setup();
  admin.enterSpecifications("Цвет: чёрный\nФормат: 16:9");
  assert.deepEqual((await productSaveBody(admin)).specifications, { Цвет: "чёрный", Формат: "16:9" });
});

test("save payload includes an empty specification object for blank text", async () => {
  const admin = await openProductForm({ specifications: { Цвет: "чёрный" } });
  admin.enterSpecifications("  ");
  assert.deepEqual((await productSaveBody(admin, "PUT")).specifications, {});
});
