function normalizeProductInput(input) {
  return {
    name: input.name,
    description: input.description,
    price: input.price,
    unit: input.unit || "шт.",
    image: input.image || null,
    images: Array.isArray(input.images) ? input.images : [],
    specifications: input.specifications || {},
    category: input.category || "Другое",
  };
}

function productWriteValues(product) {
  return [
    product.name,
    product.description,
    product.price,
    product.unit,
    product.image,
    product.images,
    product.specifications,
    product.category,
  ];
}

module.exports = { normalizeProductInput, productWriteValues };
