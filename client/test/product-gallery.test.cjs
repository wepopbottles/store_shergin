const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const ts = require("typescript");

const { outputText } = ts.transpileModule(
  readFileSync(resolve(__dirname, "../src/ProductPage.tsx"), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
);

function findAll(node, predicate) {
  if (Array.isArray(node)) return node.flatMap((child) => findAll(child, predicate));
  if (!node?.props) return [];
  const children = findAll(node.props.children, predicate);
  return predicate(node) ? [node, ...children] : children;
}

async function mountProductPage(photos) {
  const states = [];
  const requests = [];
  let index;
  let effect;
  const react = {
    useState(initial) {
      const slot = index++;
      if (!(slot in states)) states[slot] = initial;
      return [states[slot], (value) => { states[slot] = value; }];
    },
    useEffect(callback) {
      effect ??= callback;
    },
  };
  const jsx = (type, props) => ({ type, props });
  const fetch = async (url) => {
    requests.push(url);
    return {
      ok: true,
      json: async () => ({ id: 42, name: "Товар", price: "100", average_rating: 0, ...photos }),
    };
  };
  const exports = {};
  new Function("require", "exports", "fetch", outputText)((id) => {
      if (id === "./apiConfig") return require("../src/apiConfig.ts");
      if (id === "./formatRubles") return require("../src/formatRubles.ts");
    if (id === "react") return react;
    if (id === "react/jsx-runtime") return { jsx, jsxs: jsx };
    if (id === "./Reviews" || id === "./App.css") return {};
    if (id === "./productPhotos") return require(resolve(__dirname, "../src/productPhotos.ts"));
    throw new Error(`Unexpected import: ${id}`);
  }, exports, fetch);

  function render() {
    index = 0;
    return exports.default({ productId: 42 });
  }

  render();
  effect();
  await new Promise(setImmediate);

  function thumbnails(tree) {
    return findAll(tree, (node) =>
      node.type === "button" && ["thumbnail", "thumbnail active"].includes(node.props.className),
    );
  }

  return {
    requests,
    clickThumbnail(position) {
      thumbnails(render())[position].props.onClick();
    },
    gallery() {
      const tree = render();
      const [main] = findAll(tree, (node) => node.props.className === "main-product-image");
      return {
        main: main.props.children.props.src ?? null,
        placeholder: main.props.children.props.children === "✦ NOVA",
        thumbnails: thumbnails(tree).map((node) => node.props.children.props.src),
        active: thumbnails(tree)
          .filter((node) => node.props.className === "thumbnail active")
          .map((node) => node.props.children.props.src),
      };
    },
  };
}

const cases = [
  ["uses the first photo and preserves thumbnail order", { images: ["a.jpg", "b.jpg"] }, ["a.jpg", "b.jpg"]],
  ["prefers the photo array to the legacy image", { images: ["a.jpg", "b.jpg"], image: "old.jpg" }, ["a.jpg", "b.jpg"]],
  ["falls back to the legacy image when the array is empty", { images: [], image: "old.jpg" }, ["old.jpg"]],
  ["supports records without an images field", { image: "old.jpg" }, ["old.jpg"]],
  ["shows a placeholder for an empty array and image", { images: [], image: "" }, []],
  ["shows a placeholder when both fields are missing", {}, []],
  ["marks the only thumbnail as active", { images: ["only.jpg"] }, ["only.jpg"]],
];

for (const [name, input, expected] of cases) {
  test(name, async () => {
    const page = await mountProductPage(input);
    assert.deepEqual(page.gallery(), {
      main: expected[0] ?? null,
      placeholder: expected.length === 0,
      thumbnails: expected,
      active: expected.slice(0, 1),
    });
    assert.deepEqual(page.requests, ["http://localhost:3000/api/products/42"]);
  });
}

test("selecting the second thumbnail updates the gallery without another request", async () => {
  const page = await mountProductPage({ images: ["a.jpg", "b.jpg"] });
  page.clickThumbnail(1);
  assert.deepEqual(page.gallery(), {
    main: "b.jpg",
    placeholder: false,
    thumbnails: ["a.jpg", "b.jpg"],
    active: ["b.jpg"],
  });
  assert.deepEqual(page.requests, ["http://localhost:3000/api/products/42"]);
});
