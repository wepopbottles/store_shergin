type EditableProduct = {
  name: string;
  price: string;
  description?: string | null;
  unit?: string | null;
  category?: string | null;
  specifications?: Record<string, string> | null;
};

export type ProductForm = {
  name: string;
  description: string;
  price: string;
  unit: string;
  category: string;
  specificationsText: string;
};

export function toProductForm(item: EditableProduct): ProductForm {
  return {
    name: item.name,
    description: item.description || "",
    price: item.price,
    unit: item.unit || "шт.",
    category: item.category || "Другое",
    specificationsText: Object.entries(item.specifications || {})
      .map(([key, value]) => `${key}: ${value}`)
      .join("\n"),
  };
}
