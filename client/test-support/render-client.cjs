const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const ts = require("typescript");
const xlsx = require("xlsx");

const src = resolve(__dirname, "../src");
function load(name, states = new Map(), writeFile = () => assert.fail("Unexpected export")) {
  let index = 0;
  const jsx = (type, props) => ({ type, props });
  const react = {
    useState(initial) { return [states.get(index++) ?? initial, () => {}]; },
    useEffect() {},
  };
  function requireSource(filename) {
    const { outputText } = ts.transpileModule(readFileSync(resolve(src, filename), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    });
    const exports = {};
    new Function("require", "exports", "window", outputText)((id) => {
      if (id === "react") return react;
      if (id === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (id === "xlsx") return { ...xlsx, writeFile };
      if (id === "./apiConfig") return require("../src/apiConfig.ts");
      if (["./Admin", "./Auth", "./AdminOrders", "./Profile", "./ProductPage", "./Reviews", "./App.css"].includes(id)) return {};
      return requireSource(id + ".ts");
    }, exports, { location: { pathname: "/" } });
    return exports;
  }
  return requireSource(name);
}

function byClass(node, name) {
  if (Array.isArray(node)) {
    for (const child of node) {
      const match = byClass(child, name);
      if (match) return match;
    }
  }
  if (!node?.props) return undefined;
  return node.props.className === name ? node : byClass(node.props.children, name);
}

function text(node) {
  if (Array.isArray(node)) return node.map(text).join("");
  if (node?.props) return text(node.props.children);
  return typeof node === "string" || typeof node === "number" ? String(node) : "";
}

module.exports = { load, byClass, text };
