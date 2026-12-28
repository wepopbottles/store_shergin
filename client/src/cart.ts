export type CartItem = {
  productId: number;
  name: string;
  price: string;
  image: string;
  quantity: number;
};

type CartProduct = Pick<CartItem, "name" | "price" | "image"> & { id: number };

export function addCartProduct(
  items: readonly CartItem[],
  product: CartProduct,
): CartItem[] {
  if (items.some((item) => item.productId === product.id)) {
    return items.map((item) =>
      item.productId === product.id
        ? { ...item, quantity: item.quantity + 1 }
        : item,
    );
  }

  const { id: productId, name, price, image } = product;
  return [...items, { productId, name, price, image, quantity: 1 }];
}

export function changeCartQuantity(
  items: readonly CartItem[],
  productId: number,
  amount: number,
): CartItem[] {
  return items
    .map((item) =>
      item.productId === productId
        ? { ...item, quantity: item.quantity + amount }
        : item,
    )
    .filter((item) => item.quantity > 0);
}

export function removeCartProduct(
  items: readonly CartItem[],
  productId: number,
): CartItem[] {
  return items.filter((item) => item.productId !== productId);
}
