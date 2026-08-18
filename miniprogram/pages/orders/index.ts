import { callApi, showError } from '../../utils/api';
import { formatDate } from '../../utils/date';

interface OrderItem { dishId: string; name: string; imageFileId: string; quantity: number; }
interface Order { _id: string; items: OrderItem[]; remark: string; createdAt: string; createdAtText?: string; }

Page({
  data: { orders: [] as Order[], loading: true },

  async onShow() { await this.load(); },

  async onPullDownRefresh() {
    await this.load();
    wx.stopPullDownRefresh();
  },

  async load() {
    try {
      const orders = await callApi<Order[]>('listMyOrders');
      this.setData({ orders: orders.map((order) => ({ ...order, createdAtText: formatDate(order.createdAt) })) });
    } catch (error) {
      showError(error);
    } finally {
      this.setData({ loading: false });
    }
  }
});
