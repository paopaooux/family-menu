App<IAppOption>({
  globalData: {
    cloudEnvId: '',
    profile: null,
    isAdmin: false
  },
  onLaunch() {
    if (!wx.cloud) {
      wx.showModal({ title: '版本过低', content: '请升级微信后再使用', showCancel: false });
      return;
    }
    wx.cloud.init({
      env: this.globalData.cloudEnvId || undefined,
      traceUser: true
    });
  }
});
