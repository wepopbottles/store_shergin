const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const ts = require("typescript");

const src = resolve(__dirname, "../src");

function createAppRenderer(states, fetch) {
  let stateIndex;
  const jsx = (type, props, key) => ({ type, props, key });
  const react = {
    useState(initial) {
      const index = stateIndex++;
      if (!states.has(index)) states.set(index, initial);
      return [states.get(index), (value) => {
        states.set(index, typeof value === "function" ? value(states.get(index)) : value);
      }];
    },
    useEffect() {},
  };
  function load(filename) {
    const { outputText } = ts.transpileModule(readFileSync(resolve(src, filename), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    });
    const exports = {};
    new Function("require", "exports", "fetch", "window", outputText)((id) => {
      if (id === "./apiConfig") return require("../src/apiConfig.ts");
      if (id === "./formatRubles") return require("../src/formatRubles.ts");
      if (id === "react") return react;
      if (id === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (id === "./ordersApi" || id === "./orderConfirmation" || id === "./catalogSelection" || id === "./cart") return load(id + ".ts");
      if (["./MyOrders", "./Admin", "./Auth", "./ProductPage", "./AdminOrders", "./Profile", "./App.css"].includes(id)) return {};
      throw new Error(`Unexpected import: ${id}`);
    }, exports, fetch, { location: { pathname: "/" } });
    return exports;
  }
  const { default: App } = load("App.tsx");

  return () => {
    stateIndex = 0;
    return App();
  };
}

module.exports = { createAppRenderer };
