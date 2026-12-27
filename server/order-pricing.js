const REGULAR_CUSTOMER_DISCOUNT = 0.02;
const REGULAR_CUSTOMER_THRESHOLD = 5000;

function calculateOrderPricing(subtotal, isRegular) {
  const discount = isRegular ? subtotal * REGULAR_CUSTOMER_DISCOUNT : 0;
  return { discount, total: subtotal - discount };
}

function qualifiesAsRegularCustomer(isRegular, purchasesSum) {
  return !isRegular && purchasesSum > REGULAR_CUSTOMER_THRESHOLD;
}

module.exports = { calculateOrderPricing, qualifiesAsRegularCustomer };
