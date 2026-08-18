import { callApi, showError } from '../../utils/api';
import { cartCount, clearCart, getCart, saveCart } from '../../utils/cart';

function newRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

Page({
  data: {
    items: [] as CartItem[],
    total: 0,
    remark: '',
    requestId: '',
    submitting: false
  },

  onShow() {
    const items = getCart();
    this.setData({ items, total: cartCount(items), requestId: this.data.requestId || newRequestId() });
  },

  changeQuantity(event: WechatMiniprogram.TouchEvent) {
    const { id, delta } = event.currentTarget.dataset as { id: string; delta: string };
    const items = [...this.data.items];
    const index = items.findIndex((item) => item._id === id);
    if (index < 0) return;
    const quantity = items[index].quantity + Number(delta);
    if (quantity > 20) {
      wx.showToast({ title: '每道菜最多20份', icon: 'none' });
      return;
    }
    if (quantity <= 0) items.splice(index, 1);
    else items[index] = { ...items[index], quantity };
    saveCart(items);
    this.setData({ items, total: cartCount(items), requestId: newRequestId() });
  },

  onRemarkInput(event: WechatMiniprogram.TextareaInput) {
    this.setData({ remark: event.detail.value, requestId: newRequestId() });
  },

  async submit() {
    if (!this.data.items.length || this.data.submitting) return;
    this.setData({ submitting: true });
    try {
      await callApi<{ orderId: string }>('submitOrder', {
        requestId: this.data.requestId,
        remark: this.data.remark.trim(),
        items: this.data.items.map((item) => ({ dishId: item._id, quantity: item.quantity }))
      });
      clearCart();
      wx.showToast({ title: '点单成功', icon: 'success' });
      setTimeout(() => wx.redirectTo({ url: '/pages/orders/index' }), 650);
    } catch (error) {
      showError(error);
    } finally {
      this.setData({ submitting: false });
    }
  },

  back() { wx.navigateBack(); }
});
