import { callApi, showError } from '../../utils/api';
import { cartCount, getCart, saveCart } from '../../utils/cart';

interface BootstrapResult { profile: UserProfile; isAdmin: boolean; }

Page({
  data: {
    dishes: [] as Array<MenuDish & { quantity: number }>,
    cart: [] as CartItem[],
    cartCount: 0,
    nickname: '',
    isAdmin: false,
    loading: true
  },

  async onShow() {
    await this.load();
  },

  async onPullDownRefresh() {
    await this.load();
    wx.stopPullDownRefresh();
  },

  async load() {
    try {
      const bootstrap = await callApi<BootstrapResult>('bootstrap');
      if (!bootstrap.profile.profileComplete) {
        wx.redirectTo({ url: '/pages/profile/index' });
        return;
      }
      const menu = await callApi<MenuDish[]>('listMenu');
      const available = new Map(menu.map((dish) => [dish._id, dish]));
      const cart = getCart()
        .filter((item) => available.has(item._id))
        .map((item) => ({ ...available.get(item._id)!, quantity: item.quantity }));
      saveCart(cart);
      const quantities = new Map(cart.map((item) => [item._id, item.quantity]));
      const dishes = menu.map((dish) => ({ ...dish, quantity: quantities.get(dish._id) || 0 }));
      const app = getApp<IAppOption>();
      app.globalData.profile = bootstrap.profile;
      app.globalData.isAdmin = bootstrap.isAdmin;
      this.setData({
        dishes,
        cart,
        cartCount: cartCount(cart),
        nickname: bootstrap.profile.nickname,
        isAdmin: bootstrap.isAdmin
      });
    } catch (error) {
      showError(error);
    } finally {
      this.setData({ loading: false });
    }
  },

  changeQuantity(event: WechatMiniprogram.TouchEvent) {
    const { id, delta } = event.currentTarget.dataset as { id: string; delta: string };
    const dish = this.data.dishes.find((item) => item._id === id);
    if (!dish) return;
    const cart = [...this.data.cart];
    const index = cart.findIndex((item) => item._id === id);
    const next = (index >= 0 ? cart[index].quantity : 0) + Number(delta);
    if (next > 20) {
      wx.showToast({ title: '每道菜最多20份', icon: 'none' });
      return;
    }
    if (index >= 0 && next <= 0) cart.splice(index, 1);
    else if (index >= 0) cart[index] = { ...cart[index], quantity: next };
    else if (next > 0) cart.push({ ...dish, quantity: next });
    saveCart(cart);
    const quantities = new Map(cart.map((item) => [item._id, item.quantity]));
    const dishes = this.data.dishes.map((item) => ({ ...item, quantity: quantities.get(item._id) || 0 }));
    this.setData({ dishes, cart, cartCount: cartCount(cart) });
  },

  goCart() { wx.navigateTo({ url: '/pages/cart/index' }); },
  goOrders() { wx.navigateTo({ url: '/pages/orders/index' }); },
  goProfile() { wx.navigateTo({ url: '/pages/profile/index' }); },
  goAdmin() { wx.navigateTo({ url: '/pages/admin/orders/index' }); }
});
