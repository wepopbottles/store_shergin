type CatalogProduct = {
  name: string;
  description: string;
  category: string;
};

const allCategories = "Все товары";
const maxSuggestions = 5;

export function selectCatalogProducts<T extends CatalogProduct>(
  products: readonly T[],
  search: string,
  selectedCategory: string,
): T[] {
  const query = search.toLowerCase();
  const includeAllCategories = selectedCategory === allCategories;

  return products.filter((product) => {
    if (!includeAllCategories && product.category !== selectedCategory) return false;

    return product.name.toLowerCase().includes(query) ||
      product.description.toLowerCase().includes(query);
  });
}

export function selectSearchSuggestions<T extends Pick<CatalogProduct, "name">>(
  products: readonly T[],
  search: string,
): T[] {
  const query = search.trim().toLowerCase();
  return products
    .filter((product) => product.name.toLowerCase().includes(query))
    .slice(0, maxSuggestions);
}
