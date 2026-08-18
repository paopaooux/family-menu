const CART_KEY = 'family-menu-cart-v1';

export function getCart(): CartItem[] {
  const value = wx.getStorageSync<CartItem[]>(CART_KEY);
  return Array.isArray(value) ? value.filter((item) => item && item._id && item.quantity > 0) : [];
}

export function saveCart(items: CartItem[]): void {
  wx.setStorageSync(CART_KEY, items);
}

export function clearCart(): void {
  wx.removeStorageSync(CART_KEY);
}

export function cartCount(items = getCart()): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}
