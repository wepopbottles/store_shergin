const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const { dirname, resolve } = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

const serverPath = resolve(__dirname, "../server.js");
const source = readFileSync(serverPath, "utf8");
const serverRequire = createRequire(serverPath);

function loadUpload() {
  let options;
  let storageOptions;
  let arrayArgs;
  let handler;
  const middleware = () => {};
  const app = {
    use() {}, get() {}, put() {}, delete() {}, listen() {},
    post(path, ...handlers) {
      if (path === "/api/admin/upload-images") {
        assert.equal(handlers[1], middleware);
        handler = handlers.at(-1);
      }
    },
  };
  const multer = Object.assign((config) => {
    options = config;
    return { array(...args) { arrayArgs = args; return middleware; } };
  }, {
    diskStorage(config) { storageOptions = config; return config; },
  });
  const stubs = {
    "./db": {},
    express: Object.assign(() => app, { json() {}, static() {} }),
    multer,
    bcrypt: {},
    cors() {},
    "express-session"() {},
    fs: { mkdirSync() {} },
  };
  runInNewContext(source, {
    __dirname: dirname(serverPath),
    require: (name) => Object.hasOwn(stubs, name) ? stubs[name] : serverRequire(name),
    process: { env: { SESSION_SECRET: "test-only" } },
    console,
  }, { filename: serverPath });

  return {
    options, storageOptions, arrayArgs,
    respond(files) {
      let status = 200;
      let body;
      handler({ files }, {
        status(code) { status = code; return this; },
        json(data) { body = structuredClone(data); },
      });
      return { status, body };
    },
  };
}

for (const mimetype of ["image/jpeg", "image/png", "image/webp", "image/gif"]) {
  test(`allows ${mimetype}`, () => {
    const { options } = loadUpload();
    const calls = [];
    options.fileFilter({}, { mimetype }, (...args) => calls.push(args));
    assert.deepEqual(calls, [[null, true]]);
  });
}

test("rejects PDF with the existing error", () => {
  const { options } = loadUpload();
  const calls = [];
  options.fileFilter({}, { mimetype: "application/pdf" }, (...args) => calls.push(args));
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0]?.message, "Можно загружать только изображения");
});

test("configures storage and keeps the field and upload limits", () => {
  const { options, storageOptions, arrayArgs } = loadUpload();
  assert.equal(options.storage, storageOptions);
  assert.deepEqual(arrayArgs, ["images", 10]);
  assert.equal(options.limits.fileSize, 5 * 1024 * 1024);
});

test("returns 400 for an empty upload", () => {
  assert.deepEqual(loadUpload().respond([]), {
    status: 400, body: { message: "Выберите фотографии" },
  });
});

test("returns the uploaded public paths in order", () => {
  assert.deepEqual(loadUpload().respond([{ filename: "front.jpg" }, { filename: "side.png" }]), {
    status: 200,
    body: {
      message: "Фотографии успешно загружены",
      images: ["/uploads/front.jpg", "/uploads/side.png"],
    },
  });
});
