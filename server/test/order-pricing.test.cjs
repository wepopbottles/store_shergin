const assert = require("node:assert/strict");
const { test } = require("node:test");
const { placeOrder } = require("../test-support/order-harness.cjs");

const cases = [
  ["new buyer pays full price", 120, 1, false, 120, 0, false],
  ["regular buyer receives 2 percent", 100, 1, true, 5200, 2, false],
  ["discount applies to the full quantity", 250, 3, true, 6000, 15, false],
  ["decimal price uses the same discount rule", 12.5, 1, true, 6000, 0.25, false],
  ["one cent below the threshold does not qualify", 100, 1, false, "4999.99", 0, false],
  ["exactly at the threshold does not qualify", 100, 1, false, "5000.00", 0, false],
  ["above threshold promotes without discounting the current order", 100, 1, false, "5000.01", 0, true],
  ["already regular buyer is not promoted again", 100, 1, true, 10000, 2, false],
];

for (const [name, price, quantity, isRegular, purchasesSum, discount, promoted] of cases) {
  test(name, async () => {
    const result = await placeOrder({ price, quantity, isRegular, purchasesSum });
    const subtotal = price * quantity;
    assert.equal(result.subtotal, subtotal);
    assert.equal(result.discount, discount);
    assert.equal(result.total, subtotal - discount);
    assert.deepEqual(result.orderInsert, [42, subtotal - discount, discount]);
    assert.equal(result.becameRegular, promoted);
    assert.equal(result.statusUpdates, Number(promoted));
    assert.equal(result.sessionRegular, isRegular || promoted);
  });
}
