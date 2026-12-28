const assert = require("node:assert/strict");
const { test } = require("node:test");
const { placeOrder } = require("../../server/test-support/order-harness.cjs");
const { load, byClass, text } = require("../test-support/render-client.cjs");

const expectedPercent = Number(process.env.TEST_LOYALTY_PERCENT ?? 2);
const expectedDiscount = (500 * expectedPercent) / 100;
const expectedTotal = 500 - expectedDiscount;

const fullPrice = () => placeOrder({ price: 500, isRegular: false, purchasesSum: 1000 });
const regular = () => placeOrder({ price: 500, isRegular: true, purchasesSum: 6000 });
const promoted = () => placeOrder({ price: 500, isRegular: false, purchasesSum: 5001 });
const { formatOrderConfirmation } = load("orderConfirmation.ts");

function formatReceipt({ order, ...receipt }) {
  return formatOrderConfirmation({ ...receipt, orderId: order.id });
}

function profile(user) {
  const states = new Map([[0, { name: "Анна", ...user }], [2, false]]);
  return load("Profile.tsx", states).default();
}

test("ordinary customers pay the full amount", async () => {
  const receipt = await fullPrice();
  assert.equal(receipt.discount, 0);
  assert.equal(receipt.total, 500);
});

test("regular customers get the expected discount", async () => {
  const receipt = await regular();
  assert.equal(receipt.discount, expectedDiscount);
  assert.equal(receipt.total, expectedTotal);
});

test("promotion does not change the current order price", async () => {
  const receipt = await promoted();
  assert.equal(receipt.becameRegular, true);
  assert.equal(receipt.discount, 0);
  assert.equal(receipt.total, 500);
});

test("confirmation advertises the rate on future orders after promotion", async () => {
  assert.ok(formatReceipt(await promoted()).includes(`В следующих заказах будет скидка ${expectedPercent}%.`));
});

test("confirmation omits the promotion announcement for unchanged status", async () => {
  assert.doesNotMatch(formatReceipt(await regular()), /Вы стали постоянным покупателем/);
});

test("regular customer profile shows the expected benefit", async () => {
  const { profile: user } = await regular();
  assert.ok(text(byClass(profile(user), "profile-benefit")).includes(`скидку ${expectedPercent}%`));
});

test("ordinary customer profile hides the benefit", async () => {
  const { profile: user } = await fullPrice();
  assert.equal(byClass(profile(user), "profile-benefit"), undefined);
});

test("confirmation displays the amounts actually applied to the order", async () => {
  assert.equal(formatReceipt(await regular()), `Заказ №15 оформлен. Сумма: ${expectedTotal} ₽. Скидка: ${expectedDiscount} ₽.`);
});
