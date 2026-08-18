import { callApi, showError } from '../../../utils/api';

interface DishDetail { _id: string; name: string; imageFileId: string; recipeUrl: string; isActive: boolean; }

Page({
  data: {
    id: '',
    name: '',
    imageUrl: '',
    savedImageFileId: '',
    recipeUrl: '',
    isActive: true,
    saving: false
  },

  async onLoad(options: Record<string, string | undefined>) {
    const id = options.id || '';
    if (!id) {
      wx.setNavigationBarTitle({ title: '新增菜品' });
      return;
    }
    this.setData({ id });
    try {
      const dish = await callApi<DishDetail>('adminGetDish', { id });
      this.setData({
        name: dish.name,
        imageUrl: dish.imageFileId,
        savedImageFileId: dish.imageFileId,
        recipeUrl: dish.recipeUrl || '',
        isActive: dish.isActive
      });
    } catch (error) {
      showError(error);
    }
  },

  onNameInput(event: WechatMiniprogram.Input) { this.setData({ name: event.detail.value }); },
  onUrlInput(event: WechatMiniprogram.Input) { this.setData({ recipeUrl: event.detail.value }); },
  onActiveChange(event: WechatMiniprogram.SwitchChange) { this.setData({ isActive: event.detail.value }); },

  async chooseImage() {
    try {
      const result = await wx.chooseMedia({ count: 1, mediaType: ['image'], sourceType: ['album', 'camera'] });
      if (result.tempFiles[0]) this.setData({ imageUrl: result.tempFiles[0].tempFilePath });
    } catch (error) {
      // 用户取消选择时无需提示。
    }
  },

  copyRecipe() {
    if (this.data.recipeUrl) wx.setClipboardData({ data: this.data.recipeUrl });
  },

  async save() {
    const name = this.data.name.trim();
    const recipeUrl = this.data.recipeUrl.trim();
    if (!name || name.length > 40) {
      wx.showToast({ title: '请输入1至40字的菜名', icon: 'none' });
      return;
    }
    if (!this.data.imageUrl) {
      wx.showToast({ title: '请上传菜品图片', icon: 'none' });
      return;
    }
    if (recipeUrl && !/^https?:\/\//i.test(recipeUrl)) {
      wx.showToast({ title: '做法链接格式不正确', icon: 'none' });
      return;
    }
    this.setData({ saving: true });
    try {
      let imageFileId = this.data.savedImageFileId;
      if (this.data.imageUrl !== this.data.savedImageFileId) {
        const extension = this.data.imageUrl.includes('.png') ? 'png' : 'jpg';
        const upload = await wx.cloud.uploadFile({
          cloudPath: `dishes/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`,
          filePath: this.data.imageUrl
        });
        imageFileId = upload.fileID;
      }
      await callApi('adminSaveDish', {
        id: this.data.id || undefined,
        name,
        imageFileId,
        recipeUrl,
        isActive: this.data.isActive
      });
      wx.showToast({ title: '保存成功', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 500);
    } catch (error) {
      showError(error);
    } finally {
      this.setData({ saving: false });
    }
  }
});
