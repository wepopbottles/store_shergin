import type { ProductForm } from "./productForm";
import { parseProductSpecifications } from "./productSpecifications";

export function toProductSavePayload(product: ProductForm, images: readonly string[]) {
  return {
    name: product.name,
    description: product.description,
    price: Number(product.price),
    unit: product.unit,
    category: product.category,
    image: images[0] || null,
    images,
    specifications: parseProductSpecifications(product.specificationsText),
  };
}
