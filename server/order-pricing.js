const REGULAR_CUSTOMER_DISCOUNT_PERCENT = 2;
const REGULAR_CUSTOMER_THRESHOLD = 5000;

function calculateOrderPricing(subtotal, isRegular) {
  const discount = isRegular ? subtotal * (REGULAR_CUSTOMER_DISCOUNT_PERCENT / 100) : 0;
  return { discount, total: subtotal - discount };
}

function qualifiesAsRegularCustomer(isRegular, purchasesSum) {
  return !isRegular && purchasesSum > REGULAR_CUSTOMER_THRESHOLD;
}

module.exports = {
  REGULAR_CUSTOMER_DISCOUNT_PERCENT,
  calculateOrderPricing,
  qualifiesAsRegularCustomer,
};
