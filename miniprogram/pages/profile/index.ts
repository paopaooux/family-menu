import { callApi, showError } from '../../utils/api';

interface BootstrapResult { profile: UserProfile; isAdmin: boolean; }

Page({
  data: {
    nickname: '',
    avatarUrl: '',
    savedAvatarFileId: '',
    loading: true,
    saving: false
  },

  async onLoad() {
    try {
      const result = await callApi<BootstrapResult>('bootstrap');
      getApp<IAppOption>().globalData.profile = result.profile;
      getApp<IAppOption>().globalData.isAdmin = result.isAdmin;
      this.setData({
        nickname: result.profile.nickname || '',
        avatarUrl: result.profile.avatarFileId || '',
        savedAvatarFileId: result.profile.avatarFileId || ''
      });
    } catch (error) {
      showError(error);
    } finally {
      this.setData({ loading: false });
    }
  },

  onChooseAvatar(event: WechatMiniprogram.CustomEvent<{ avatarUrl: string }>) {
    this.setData({ avatarUrl: event.detail.avatarUrl });
  },

  onNicknameInput(event: WechatMiniprogram.Input) {
    this.setData({ nickname: event.detail.value });
  },

  async save() {
    const nickname = this.data.nickname.trim();
    if (!nickname || nickname.length > 20) {
      wx.showToast({ title: '请输入1至20字的昵称', icon: 'none' });
      return;
    }
    if (!this.data.avatarUrl) {
      wx.showToast({ title: '请选择头像', icon: 'none' });
      return;
    }

    this.setData({ saving: true });
    try {
      let avatarFileId = this.data.savedAvatarFileId;
      if (this.data.avatarUrl !== this.data.savedAvatarFileId) {
        const extension = this.data.avatarUrl.includes('.png') ? 'png' : 'jpg';
        const cloudPath = `avatars/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
        const upload = await wx.cloud.uploadFile({ cloudPath, filePath: this.data.avatarUrl });
        avatarFileId = upload.fileID;
      }
      const profile = await callApi<UserProfile>('saveProfile', { nickname, avatarFileId });
      getApp<IAppOption>().globalData.profile = profile;
      this.setData({ savedAvatarFileId: avatarFileId, avatarUrl: avatarFileId });
      wx.showToast({ title: '保存成功', icon: 'success' });
      setTimeout(() => wx.reLaunch({ url: '/pages/menu/index' }), 500);
    } catch (error) {
      showError(error);
    } finally {
      this.setData({ saving: false });
    }
  }
});
