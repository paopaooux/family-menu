import { callApi, showError } from '../../../utils/api';
import { formatDate } from '../../../utils/date';

interface AdminOrderItem { dishId: string; name: string; imageFileId: string; quantity: number; recipeUrl: string; }
interface AdminOrder {
  _id: string;
  userSnapshot: { nickname: string; avatarFileId: string };
  items: AdminOrderItem[];
  remark: string;
  createdAt: string;
  createdAtText?: string;
}

Page({
  data: { orders: [] as AdminOrder[], loading: true },

  async onShow() { await this.load(); },

  async onPullDownRefresh() {
    await this.load();
    wx.stopPullDownRefresh();
  },

  async load() {
    try {
      const orders = await callApi<AdminOrder[]>('adminListOrders');
      this.setData({ orders: orders.map((order) => ({ ...order, createdAtText: formatDate(order.createdAt) })) });
    } catch (error) {
      showError(error);
      setTimeout(() => wx.reLaunch({ url: '/pages/menu/index' }), 1000);
    } finally {
      this.setData({ loading: false });
    }
  },

  copyRecipe(event: WechatMiniprogram.TouchEvent) {
    const url = String(event.currentTarget.dataset.url || '');
    if (!url) return;
    wx.setClipboardData({ data: url });
  },

  goDishes() { wx.navigateTo({ url: '/pages/admin/dishes/index' }); }
});
