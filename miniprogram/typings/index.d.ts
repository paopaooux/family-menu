/// <reference types="miniprogram-api-typings" />

interface UserProfile {
  _id?: string;
  nickname: string;
  avatarFileId: string;
  profileComplete: boolean;
}

interface IAppOption {
  globalData: {
    cloudEnvId: string;
    profile: UserProfile | null;
    isAdmin: boolean;
  };
}

interface MenuDish {
  _id: string;
  name: string;
  imageFileId: string;
}

interface CartItem extends MenuDish {
  quantity: number;
}
