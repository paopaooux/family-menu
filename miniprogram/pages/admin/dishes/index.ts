import { callApi, showError } from '../../../utils/api';

interface AdminDish extends MenuDish { recipeUrl: string; isActive: boolean; updatedAt: string; }

Page({
  data: { dishes: [] as AdminDish[], loading: true },

  async onShow() { await this.load(); },

  async onPullDownRefresh() {
    await this.load();
    wx.stopPullDownRefresh();
  },

  async load() {
    try {
      const dishes = await callApi<AdminDish[]>('adminListDishes');
      this.setData({ dishes });
    } catch (error) {
      showError(error);
    } finally {
      this.setData({ loading: false });
    }
  },

  addDish() { wx.navigateTo({ url: '/pages/admin/dish-form/index' }); },

  editDish(event: WechatMiniprogram.TouchEvent) {
    wx.navigateTo({ url: `/pages/admin/dish-form/index?id=${event.currentTarget.dataset.id}` });
  },

  async toggleDish(event: WechatMiniprogram.SwitchChange) {
    const id = String(event.currentTarget.dataset.id);
    try {
      await callApi('adminToggleDish', { id, isActive: event.detail.value });
      await this.load();
    } catch (error) {
      showError(error);
      await this.load();
    }
  },

  noop() {}
});
